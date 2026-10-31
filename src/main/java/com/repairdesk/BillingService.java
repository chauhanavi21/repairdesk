package com.repairdesk;

import static com.repairdesk.Models.*;
import java.util.Objects;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service @Transactional
class BillingService {
    private final Store store;
    BillingService(Store store) { this.store=store; }
    Invoice issue(Job job) {
        return store.invoiceForJob(job.id()).orElseGet(()->{
            long id=store.insert("insert into invoices(job_id,customer_name,customer_email,device_model,labor_cents,part_name,part_quantity,part_unit_cents,tax_cents,total_cents) values(?,?,?,?,?,?,?,?,?,?)",
                job.id(),job.customerName(),job.customerEmail(),job.deviceModel(),job.laborCents(),job.partName(),job.partQuantity(),job.partUnitCents(),job.taxCents(),job.totalCents());
            return store.invoice(id);
        });
    }
    Payment payment(long invoiceId,PaymentInput input,String actor) {
        Invoice original=store.invoice(invoiceId);
        // Collection and payments use the same lock order: job -> invoice.
        store.lockJob(original.jobId());Invoice invoice=store.lockInvoice(invoiceId);
        var existing=store.db().query("select * from payments where request_key=?",Store.PAYMENT,input.requestKey());
        if(!existing.isEmpty()) {
            Payment p=existing.getFirst();
            WorkshopService.require(p.invoiceId()==invoiceId && p.amountCents()==input.amountCents()
                && p.method().equals(input.method()) && p.reference().equals(input.reference().strip()),"This payment key was used with different details.");
            return p;
        }
        WorkshopService.require(input.amountCents()<=invoice.totalCents()-invoice.paidCents(),"Payment exceeds the outstanding invoice balance.");
        long id=store.insert("insert into payments(invoice_id,amount_cents,method,reference,request_key) values(?,?,?,?,?)",invoiceId,input.amountCents(),input.method(),input.reference().strip(),input.requestKey());
        store.db().update("update invoices set paid_cents=paid_cents+? where id=?",input.amountCents(),invoiceId);
        store.log(actor,"PAYMENT_RECORDED","Recorded payment of "+input.amountCents()+" cents for invoice INV-"+invoiceId);
        return store.one("select * from payments where id=?",Store.PAYMENT,id);
    }
}
