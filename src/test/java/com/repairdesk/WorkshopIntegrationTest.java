package com.repairdesk;

import static com.repairdesk.Models.*;
import static org.assertj.core.api.Assertions.*;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.*;
import org.junit.jupiter.api.RepeatedTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.web.server.ResponseStatusException;

@SpringBootTest(properties="debug=false") @ActiveProfiles("test")
class WorkshopIntegrationTest {
    @Autowired Store store;@Autowired WorkshopService workshop;@Autowired CatalogService catalog;@Autowired BillingService billing;
    Job job() { var c=catalog.customer(new CustomerInput("Test customer","customer@example.test","555-0100"),"test");return workshop.intake(new JobInput(c.id(),store.accounts().getFirst().id(),"LAPTOP","Test laptop","S-123","No charge","STANDARD",LocalDate.now()),"test"); }
    Part part(int quantity) { return part("USB-C port",quantity,2499); }
    Part part(String name,int quantity,long priceCents) {
        return catalog.part(new PartInput("P-"+UUID.randomUUID(),name,quantity,priceCents,2),"test");
    }
    Job quote(Job j,Part p) { return workshop.quote(j.id(),new QuoteInput("Replace the charging connector",5000,p==null?null:p.id(),p==null?0:1,825),"test"); }
    Job multiQuote(Job j,QuotePartInput... parts) {
        return workshop.quote(j.id(),new QuoteInput("Fit the replacement parts",5000,null,0,825,List.of(parts)),"test");
    }
    Job ready() {var j=quote(job(),part(3));workshop.decision(j.portalToken(),new DecisionInput(j.quoteRevision(),"APPROVED"));workshop.status(j.id(),Status.IN_REPAIR,"test");return workshop.status(j.id(),Status.READY,"test");}
    void conflict(Runnable action) {assertThatThrownBy(action::run).isInstanceOf(ResponseStatusException.class).satisfies(e->assertThat(((ResponseStatusException)e).getStatusCode().value()).isEqualTo(409));}
    @Test void estimateUsesExactCentsAndHalfUpTax() { var j=quote(job(),part(3));assertThat(j.taxCents()).isEqualTo(619);assertThat(j.totalCents()).isEqualTo(8118);assertThat(j.quoteRevision()).isEqualTo(1); }
    @Test void customerApprovalReservesButDoesNotConsumeParts() {
        var p=part(2);var j=quote(job(),p);workshop.decision(j.portalToken(),new DecisionInput(1,"APPROVED"));var after=store.lockPart(p.id());
        assertThat(after.quantity()).isEqualTo(2);assertThat(after.reserved()).isEqualTo(1);
    }
    @Test void approvalRetryDoesNotReserveTwice() {var p=part(2);var j=quote(job(),p);for(int n=0;n<2;n++)workshop.decision(j.portalToken(),new DecisionInput(1,"APPROVED"));assertThat(store.parts().stream().filter(x->x.id()==p.id()).findFirst().orElseThrow().reserved()).isEqualTo(1);}
    @Test void oldEstimateRevisionCannotBeApproved() {var j=quote(job(),part(3));workshop.quote(j.id(),new QuoteInput("Revised repair",6000,null,0,0),"test");conflict(()->workshop.decision(j.portalToken(),new DecisionInput(1,"APPROVED")));}
    @Test void declinedEstimateCanBeRevisedButCannotStartRepair() {var j=quote(job(),null);workshop.decision(j.portalToken(),new DecisionInput(1,"DECLINED"));assertThat(store.job(j.id()).status()).isEqualTo(Status.DIAGNOSING);conflict(()->workshop.status(j.id(),Status.IN_REPAIR,"test"));assertThat(quote(j,null).quoteRevision()).isEqualTo(2);}
    @Test void insufficientPartsRollBackApproval() {var j=quote(job(),part(0));conflict(()->workshop.decision(j.portalToken(),new DecisionInput(1,"APPROVED")));assertThat(store.job(j.id()).status()).isEqualTo(Status.AWAITING_APPROVAL);}
    @Test void cancellationReleasesReservedParts() {var p=part(2);var j=quote(job(),p);workshop.decision(j.portalToken(),new DecisionInput(1,"APPROVED"));workshop.status(j.id(),Status.CANCELLED,"test");var after=store.parts().stream().filter(x->x.id()==p.id()).findFirst().orElseThrow();assertThat(after.reserved()).isZero();assertThat(after.quantity()).isEqualTo(2);}
    @Test void startingRepairConsumesReservedPartExactlyOnce() {var p=part(2);var j=quote(job(),p);workshop.decision(j.portalToken(),new DecisionInput(1,"APPROVED"));for(int n=0;n<2;n++)workshop.status(j.id(),Status.IN_REPAIR,"test");var after=store.parts().stream().filter(x->x.id()==p.id()).findFirst().orElseThrow();assertThat(after.reserved()).isZero();assertThat(after.quantity()).isEqualTo(1);}
    @Test void approvedEstimateCannotBeEdited() {var j=quote(job(),null);workshop.decision(j.portalToken(),new DecisionInput(1,"APPROVED"));conflict(()->workshop.quote(j.id(),new QuoteInput("Changed",1,null,0,0),"test"));}
    @Test void cannotCancelAnInstalledRepair() {var j=quote(job(),null);workshop.decision(j.portalToken(),new DecisionInput(1,"APPROVED"));workshop.status(j.id(),Status.IN_REPAIR,"test");conflict(()->workshop.status(j.id(),Status.CANCELLED,"test"));}
    @Test void readinessCreatesOnlyOneImmutableInvoice() {var j=ready();var first=store.invoiceForJob(j.id()).orElseThrow();workshop.status(j.id(),Status.READY,"test");store.db().update("update parts set price_cents=999999 where id=?",j.partId());assertThat(store.invoiceForJob(j.id()).orElseThrow()).isEqualTo(first);}
    @Test void partialPaymentBlocksCollectionUntilSettled() {var j=ready();var invoice=store.invoiceForJob(j.id()).orElseThrow();billing.payment(invoice.id(),new PaymentInput(1000,"CASH","Deposit",UUID.randomUUID().toString()),"test");conflict(()->workshop.status(j.id(),Status.COLLECTED,"test"));billing.payment(invoice.id(),new PaymentInput(invoice.totalCents()-1000,"CARD","Terminal receipt",UUID.randomUUID().toString()),"test");assertThat(workshop.status(j.id(),Status.COLLECTED,"test").status()).isEqualTo(Status.COLLECTED);}
    @Test void paymentRetriesAreIdempotentAndRejectDifferentPayload() {var invoice=store.invoiceForJob(ready().id()).orElseThrow();var input=new PaymentInput(1000,"CASH","Receipt-1",UUID.randomUUID().toString());var first=billing.payment(invoice.id(),input,"test");assertThat(billing.payment(invoice.id(),input,"test").id()).isEqualTo(first.id());assertThat(store.invoice(invoice.id()).paidCents()).isEqualTo(1000);conflict(()->billing.payment(invoice.id(),new PaymentInput(2000,"CASH","Receipt-1",input.requestKey()),"test"));}
    @Test void overpaymentIsRejectedWithoutChangingBalance() {var invoice=store.invoiceForJob(ready().id()).orElseThrow();conflict(()->billing.payment(invoice.id(),new PaymentInput(invoice.totalCents()+1,"CASH","Too much",UUID.randomUUID().toString()),"test"));assertThat(store.invoice(invoice.id()).paidCents()).isZero();}
    @Test void noChargeRepairCanBeCollectedWithoutPayment() {var j=workshop.quote(job().id(),new QuoteInput("Warranty repair",0,null,0,0),"test");workshop.decision(j.portalToken(),new DecisionInput(1,"APPROVED"));workshop.status(j.id(),Status.IN_REPAIR,"test");workshop.status(j.id(),Status.READY,"test");assertThat(workshop.status(j.id(),Status.COLLECTED,"test").status()).isEqualTo(Status.COLLECTED);}
    @Test void stockLedgerMatchesReservationAndConsumption() {var p=part(5);var j=quote(job(),p);workshop.decision(j.portalToken(),new DecisionInput(1,"APPROVED"));workshop.status(j.id(),Status.IN_REPAIR,"test");catalog.restock(p.id(),new RestockInput(4,"Supplier delivery"),"test");var movements=store.movements().stream().filter(m->m.partId()==p.id()).toList();assertThat(movements.stream().mapToInt(Movement::quantityDelta).sum()).isEqualTo(8);assertThat(movements.stream().mapToInt(Movement::reservedDelta).sum()).isZero();}
    @Test void simultaneousApprovalsCannotOverbookOnePart() throws Exception {
        var p=part(1);var a=quote(job(),p);var b=quote(job(),p);var start=new CyclicBarrier(2);
        try(var executor=Executors.newFixedThreadPool(2)) {
            var one=executor.submit(()->approveAtBarrier(start,a));var two=executor.submit(()->approveAtBarrier(start,b));
            assertThat((one.get(20,TimeUnit.SECONDS)?1:0)+(two.get(20,TimeUnit.SECONDS)?1:0)).isEqualTo(1);
        }
        assertThat(store.parts().stream().filter(x->x.id()==p.id()).findFirst().orElseThrow().reserved()).isEqualTo(1);
    }
    @Test void shortageRollsBackEveryReservationAndCancellationReleasesEveryPart() {
        var screen=part("Replacement screen",2,10999);
        var adhesive=part("Adhesive kit",0,425);
        var j=multiQuote(job(),new QuotePartInput(screen.id(),1),new QuotePartInput(adhesive.id(),2));
        var approval=new DecisionInput(j.quoteRevision(),"APPROVED");
        assertThatThrownBy(()->workshop.decision(j.portalToken(),approval))
            .isInstanceOfSatisfying(ResponseStatusException.class,error->{
                assertThat(error.getStatusCode().value()).isEqualTo(409);
                assertThat(error.getReason()).contains("Adhesive kit");
            });
        assertThat(store.job(j.id()).status()).isEqualTo(Status.AWAITING_APPROVAL);
        assertThat(store.lockPart(screen.id()).reserved()).isZero();
        assertThat(store.movements()).noneMatch(m->Long.valueOf(j.id()).equals(m.jobId()));

        catalog.restock(adhesive.id(),new RestockInput(2,"Supplier delivery"),"test");
        for(int retry=0;retry<2;retry++)workshop.decision(j.portalToken(),approval);
        assertThat(store.lockPart(screen.id()).reserved()).isEqualTo(1);
        assertThat(store.lockPart(adhesive.id()).reserved()).isEqualTo(2);
        for(int retry=0;retry<2;retry++)workshop.status(j.id(),Status.CANCELLED,"test");
        assertThat(store.lockPart(screen.id()).available()).isEqualTo(2);
        assertThat(store.lockPart(adhesive.id()).available()).isEqualTo(2);
        assertThat(store.movements().stream().filter(m->Long.valueOf(j.id()).equals(m.jobId())))
            .hasSize(4).allMatch(m->m.quantityDelta()==0);
    }

    @Test void installationAndInvoiceUseTheApprovedItemOrderAndSavedPrices() {
        var screen=part("Replacement screen",2,10999);
        var adhesive=part("Adhesive kit",3,425);
        var j=multiQuote(job(),new QuotePartInput(adhesive.id(),2),new QuotePartInput(screen.id(),1));
        assertThat(j.taxCents()).isEqualTo(1390);
        assertThat(j.totalCents()).isEqualTo(18239);
        store.db().update("update parts set name='New catalog name',price_cents=15999 where id=?",screen.id());

        workshop.decision(j.portalToken(),new DecisionInput(j.quoteRevision(),"APPROVED"));
        for(int retry=0;retry<2;retry++)workshop.status(j.id(),Status.IN_REPAIR,"test");
        assertThat(store.lockPart(screen.id())).satisfies(p->{
            assertThat(p.quantity()).isEqualTo(1);
            assertThat(p.reserved()).isZero();
        });
        assertThat(store.lockPart(adhesive.id())).satisfies(p->{
            assertThat(p.quantity()).isEqualTo(1);
            assertThat(p.reserved()).isZero();
        });
        for(int retry=0;retry<2;retry++)workshop.status(j.id(),Status.READY,"test");
        var invoice=store.invoiceForJob(j.id()).orElseThrow();
        var expected=List.of(new PartLine(null,"Adhesive kit",2,425),new PartLine(null,"Replacement screen",1,10999));
        assertThat(invoice.parts()).isEqualTo(expected);
        assertThat(invoice.totalCents()).isEqualTo(j.totalCents());
        assertThat(workshop.portal(j.portalToken()).invoice().parts()).isEqualTo(expected);
        assertThat(workshop.overview().jobs()).contains(store.job(j.id()));
        assertThat(workshop.overview().invoices()).contains(invoice);
    }

    @Test void competingApprovalsWithReversedPartOrdersReserveOnlyOneCompleteEstimate() throws Exception {
        var screen=part("Replacement screen",1,10999);
        var adhesive=part("Adhesive kit",1,425);
        var screenLine=new QuotePartInput(screen.id(),1);
        var kitLine=new QuotePartInput(adhesive.id(),1);
        var first=multiQuote(job(),screenLine,kitLine);
        var reverse=multiQuote(job(),kitLine,screenLine);
        var start=new CyclicBarrier(2);
        try(var executor=Executors.newFixedThreadPool(2)) {
            var one=executor.submit(()->approveAtBarrier(start,first));
            var two=executor.submit(()->approveAtBarrier(start,reverse));
            assertThat((one.get(20,TimeUnit.SECONDS)?1:0)+(two.get(20,TimeUnit.SECONDS)?1:0)).isEqualTo(1);
        }
        assertThat(store.lockPart(screen.id()).reserved()).isEqualTo(1);
        assertThat(store.lockPart(adhesive.id()).reserved()).isEqualTo(1);
        assertThat(List.of(store.job(first.id()).status(),store.job(reverse.id()).status()))
            .containsExactlyInAnyOrder(Status.APPROVED,Status.AWAITING_APPROVAL);
    }

    @Test void revisingAnEstimateReplacesItsLinesAndOnlyCurrentRevisionCanReserveStock() {
        var screen=part("Replacement screen",1,10999);
        var adhesive=part("Adhesive kit",1,425);
        var j=multiQuote(job(),new QuotePartInput(screen.id(),1),new QuotePartInput(adhesive.id(),1));
        var revised=multiQuote(j,new QuotePartInput(adhesive.id(),1));
        assertThat(revised.quoteRevision()).isEqualTo(2);
        assertThat(revised.parts()).extracting(PartLine::partId).containsExactly(adhesive.id());
        conflict(()->workshop.decision(j.portalToken(),new DecisionInput(1,"APPROVED")));
        workshop.decision(j.portalToken(),new DecisionInput(2,"APPROVED"));
        assertThat(store.lockPart(screen.id()).reserved()).isZero();
        assertThat(store.lockPart(adhesive.id()).reserved()).isEqualTo(1);
    }

    private boolean approveAtBarrier(CyclicBarrier start,Job j) throws Exception {start.await(10,TimeUnit.SECONDS);try{workshop.decision(j.portalToken(),new DecisionInput(1,"APPROVED"));return true;}catch(ResponseStatusException e){if(e.getStatusCode().value()!=409)throw e;return false;}}
    @RepeatedTest(6) void concurrentPaymentsCannotExceedBalance() throws Exception {
        var invoice=store.invoiceForJob(ready().id()).orElseThrow();var barrier=new CyclicBarrier(2);
        try(var executor=Executors.newFixedThreadPool(2)) {
            Callable<Boolean> pay=()->{barrier.await(10,TimeUnit.SECONDS);try{billing.payment(invoice.id(),new PaymentInput(6000,"CASH","Parallel",UUID.randomUUID().toString()),"test");return true;}catch(ResponseStatusException e){if(e.getStatusCode().value()!=409)throw e;return false;}};
            var a=executor.submit(pay);var b=executor.submit(pay);assertThat((a.get(20,TimeUnit.SECONDS)?1:0)+(b.get(20,TimeUnit.SECONDS)?1:0)).isEqualTo(1);
        }
        assertThat(store.invoice(invoice.id()).paidCents()).isEqualTo(6000);
        assertThat(store.payments()).filteredOn(payment->payment.invoiceId()==invoice.id()).hasSize(1);
    }

    @Test void concurrentRetriesRecordAnInvoicePaymentOnce() throws Exception {
        var invoice=store.invoiceForJob(ready().id()).orElseThrow();
        var input=new PaymentInput(6000,"CASH","Parallel retry",UUID.randomUUID().toString());
        var barrier=new CyclicBarrier(2);
        Callable<Payment> pay=()->{
            barrier.await(10,TimeUnit.SECONDS);
            return billing.payment(invoice.id(),input,"test");
        };
        try(var executor=Executors.newFixedThreadPool(2)) {
            var first=executor.submit(pay);
            var second=executor.submit(pay);
            assertThat(first.get(20,TimeUnit.SECONDS)).isEqualTo(second.get(20,TimeUnit.SECONDS));
        }
        assertThat(store.invoice(invoice.id()).paidCents()).isEqualTo(6000);
        assertThat(store.payments()).filteredOn(payment->payment.invoiceId()==invoice.id()).hasSize(1);
    }
}
