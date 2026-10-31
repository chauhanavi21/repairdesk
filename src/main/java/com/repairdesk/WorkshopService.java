package com.repairdesk;

import static com.repairdesk.Models.*;
import java.security.SecureRandom;
import java.time.*;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service @Transactional
class WorkshopService {
    private final Store store;
    private final BillingService billing;
    private static final SecureRandom RANDOM=new SecureRandom();
    WorkshopService(Store store,BillingService billing) { this.store=store;this.billing=billing; }

    @Transactional(readOnly=true)
    Overview overview() {
        var jobs=store.jobs();var parts=store.parts();var payments=store.payments();
        var stats=new Stats(jobs.stream().filter(j->j.status()!=Status.COLLECTED && j.status()!=Status.CANCELLED).count(),
            jobs.stream().filter(j->j.status()==Status.AWAITING_APPROVAL).count(),jobs.stream().filter(j->j.status()==Status.READY).count(),
            jobs.stream().filter(j->j.dueDate().isBefore(LocalDate.now()) && j.status()!=Status.COLLECTED && j.status()!=Status.CANCELLED).count(),
            payments.stream().mapToLong(Payment::amountCents).sum(),parts.stream().filter(p->p.available()<=p.threshold()).count());
        return new Overview(stats,jobs,store.customers(),parts,store.accounts(),store.invoices(),payments,store.notes(),store.movements(),store.activity(),Instant.now());
    }
    Job intake(JobInput input,String actor) {
        store.one("select * from customers where id=?",Store.CUSTOMER,input.customerId());
        store.one("select * from accounts where id=?",Store.ACCOUNT,input.technicianId());
        byte[] bytes=new byte[32];RANDOM.nextBytes(bytes);String token=HexFormat.of().formatHex(bytes);
        long id=store.insert("insert into work_orders(customer_id,technician_id,device_type,device_model,serial_number,issue,priority,due_date,portal_token) values(?,?,?,?,?,?,?,?,?)",
            input.customerId(),input.technicianId(),input.deviceType(),input.deviceModel().strip(),input.serialNumber().strip(),input.issue().strip(),input.priority(),input.dueDate(),token);
        store.log(actor,"JOB_RECEIVED","Received WO-"+id+": "+input.deviceModel().strip());return store.job(id);
    }
    Job quote(long id,QuoteInput input,String actor) {
        Job job=store.lockJob(id);
        require(Set.of(Status.INTAKE,Status.DIAGNOSING,Status.AWAITING_APPROVAL).contains(job.status()),"An approved estimate is locked. Only unapproved estimates can be revised.");
        require((input.partId()==null && input.partQuantity()==0)||(input.partId()!=null && input.partQuantity()>0),"Choose a part and positive quantity together, or leave both empty.");
        Part p=input.partId()==null?null:store.one("select * from parts where id=?",Store.PART,input.partId());
        long unit=p==null?0:p.priceCents(),subtotal=input.laborCents()+unit*input.partQuantity();
        require(subtotal<=100000000,"The estimate exceeds the supported maximum.");
        long tax=(subtotal*input.taxBasisPoints()+5000)/10000,total=subtotal+tax;
        store.db().update("update work_orders set quote_revision=quote_revision+1,quote_summary=?,labor_cents=?,part_id=?,part_name=?,part_quantity=?,part_unit_cents=?,tax_basis_points=?,tax_cents=?,total_cents=?,approval='NONE',status='AWAITING_APPROVAL' where id=?",
            input.summary().strip(),input.laborCents(),input.partId(),p==null?"":p.name(),input.partQuantity(),unit,input.taxBasisPoints(),tax,total,id);
        store.log(actor,"ESTIMATE_SENT","Prepared estimate revision "+(job.quoteRevision()+1)+" for WO-"+id);return store.job(id);
    }
    @Transactional(readOnly=true)
    Portal portal(String token) { return publicView(lookupToken(token)); }
    private Job lookupToken(String token) {
        if(!token.matches("[0-9a-f]{64}")) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Tracking link not found.");
        return store.token(token);
    }
    private Portal publicView(Job j) {
        var invoice=store.invoiceForJob(j.id()).map(i->new InvoiceSummary(i.id(),i.totalCents(),i.paidCents())).orElse(null);
        return new Portal(j.id(),j.customerName().split("\\s+")[0],j.deviceModel(),j.issue(),j.priority(),j.status(),j.dueDate(),
            j.quoteRevision(),j.quoteSummary(),j.laborCents(),j.partName(),j.partQuantity(),j.partUnitCents(),j.taxCents(),j.totalCents(),j.approval(),invoice);
    }
    Portal decision(String token,DecisionInput input) {
        Job j=store.lockJob(lookupToken(token).id());
        require(j.quoteRevision()==input.revision(),"This estimate has changed. Refresh to review the current version.");
        if(j.approval().equals(input.decision())) return publicView(j);
        require(j.status()==Status.AWAITING_APPROVAL,"This estimate is no longer awaiting a decision.");
        if(input.decision().equals("APPROVED") && j.partId()!=null) {
            Part p=store.lockPart(j.partId());require(p.available()>=j.partQuantity(),"The required part is currently unavailable. Please contact the workshop.");
            store.db().update("update parts set reserved=reserved+? where id=?",j.partQuantity(),p.id());
            store.movement(p.id(),j.id(),0,j.partQuantity(),"customer-portal","Estimate approved");
        }
        store.db().update("update work_orders set approval=?,status=? where id=?",input.decision(),input.decision().equals("APPROVED")?"APPROVED":"DIAGNOSING",j.id());
        store.log("customer-portal","ESTIMATE_"+input.decision(),"Customer "+input.decision().toLowerCase(Locale.ROOT)+" estimate revision "+input.revision()+" for WO-"+j.id());
        return publicView(store.job(j.id()));
    }
    Job status(long id,Status next,String actor) {
        Job j=store.lockJob(id);if(j.status()==next)return j;
        boolean cancellation=next==Status.CANCELLED && Set.of(Status.INTAKE,Status.DIAGNOSING,Status.AWAITING_APPROVAL,Status.APPROVED).contains(j.status());
        require(cancellation || (j.status()==Status.INTAKE && next==Status.DIAGNOSING)
            || (j.status()==Status.APPROVED && next==Status.IN_REPAIR) || (j.status()==Status.IN_REPAIR && next==Status.READY)
            || (j.status()==Status.READY && next==Status.COLLECTED),"This repair status transition is not allowed.");
        if(j.partId()!=null && (next==Status.IN_REPAIR || (cancellation && j.status()==Status.APPROVED))) {
            Part p=store.lockPart(j.partId());int consumed=next==Status.IN_REPAIR?j.partQuantity():0;
            require(p.reserved()>=j.partQuantity(),"The part reservation is inconsistent. Contact the workshop owner.");
            store.db().update("update parts set quantity=quantity-?,reserved=reserved-? where id=?",consumed,j.partQuantity(),p.id());
            store.movement(p.id(),j.id(),-consumed,-j.partQuantity(),actor,consumed>0?"Installed in repair":"Cancelled repair");
        }
        if(next==Status.READY) { billing.issue(j);store.log(actor,"INVOICE_ISSUED","Issued invoice for WO-"+id); }
        if(next==Status.COLLECTED) {
            Invoice invoice=store.invoiceForJob(id).orElseThrow(()->new ResponseStatusException(HttpStatus.CONFLICT,"An invoice is required before collection."));
            invoice=store.lockInvoice(invoice.id());require(invoice.paidCents()==invoice.totalCents(),"Settle the invoice before handing over the device.");
        }
        store.db().update("update work_orders set status=? where id=?",next.name(),id);
        store.log(actor,"JOB_"+next.name(),"WO-"+id+" · "+j.deviceModel()+" marked "+next.name().toLowerCase(Locale.ROOT).replace('_',' '));return store.job(id);
    }
    Note note(long id,NoteInput input,String actor) {
        store.lockJob(id);long noteId=store.insert("insert into job_notes(job_id,author,body) values(?,?,?)",id,actor,input.body().strip());
        store.log(actor,"NOTE_ADDED","Added an internal workshop note to WO-"+id);
        return store.notes().stream().filter(n->n.id()==noteId).findFirst().orElseThrow();
    }
    static void require(boolean condition,String message) { if(!condition)throw new ResponseStatusException(HttpStatus.CONFLICT,message); }
}
