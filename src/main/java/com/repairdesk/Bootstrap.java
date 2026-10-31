package com.repairdesk;

import static com.repairdesk.Models.*;
import java.time.LocalDate;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.*;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
class Bootstrap implements ApplicationRunner {
    private final Store store;private final AccountService accounts;private final CatalogService catalog;
    private final WorkshopService workshop;private final BillingService billing;private final boolean demo;
    private final String ownerEmail,ownerPassword;
    Bootstrap(Store store,AccountService accounts,CatalogService catalog,WorkshopService workshop,BillingService billing,
        @Value("${repairdesk.demo}") boolean demo,@Value("${repairdesk.owner-email}") String ownerEmail,@Value("${repairdesk.owner-password}") String ownerPassword) {
        this.store=store;this.accounts=accounts;this.catalog=catalog;this.workshop=workshop;this.billing=billing;this.demo=demo;this.ownerEmail=ownerEmail;this.ownerPassword=ownerPassword;
    }
    @Override @Transactional public void run(ApplicationArguments args) {
        if(store.accounts().isEmpty()) {
            if(demo) {
                accounts.create(new AccountInput("Jamie Parker","owner@repairdesk.local","RepairDemo!2026",Role.OWNER),"setup");
                accounts.create(new AccountInput("Morgan Lee","tech@repairdesk.local","RepairDemo!2026",Role.TECHNICIAN),"setup");
                accounts.create(new AccountInput("Alex Chen","alex@repairdesk.local","RepairDemo!2026",Role.TECHNICIAN),"setup");
            } else {
                if(!ownerEmail.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$") || ownerEmail.length()>180 || ownerPassword.length()<12)
                    throw new IllegalStateException("First startup needs REPAIRDESK_OWNER_EMAIL and REPAIRDESK_OWNER_PASSWORD (12+ characters, max 72 UTF-8 bytes).");
                accounts.create(new AccountInput("Workshop owner",ownerEmail,ownerPassword,Role.OWNER),"setup");
            }
        }
        if(!demo || !store.jobs().isEmpty())return;
        String actor="demo-setup";long tech=store.account("tech@repairdesk.local").orElse(store.accounts().getFirst()).id();
        var battery=catalog.part(new PartInput("BAT-MBP-13","MacBook Pro battery",12,8900,3),actor);
        var screen=catalog.part(new PartInput("DSP-IP14","iPhone 14 display",8,12900,3),actor);
        var usb=catalog.part(new PartInput("USBC-PORT","USB-C charging port",3,2400,4),actor);
        var thermal=catalog.part(new PartInput("THRM-KIT","Thermal service kit",18,1800,5),actor);
        catalog.part(new PartInput("FAN-SW","Switch cooling fan",2,3200,3),actor);
        String[] names={"Olivia Bennett","Ethan Williams","Sofia Martinez","Noah Thompson","Amelia Wilson","Liam Anderson"};
        String[] devices={"MacBook Pro 13-inch","iPhone 14 · Midnight","Dell XPS 15","Nintendo Switch OLED","iPad Air 5","Lenovo ThinkPad T14"};
        String[] types={"LAPTOP","PHONE","LAPTOP","CONSOLE","TABLET","LAPTOP"};
        String[] issues={"Battery drains quickly and device shuts down below 20%.","Cracked display; touch is intermittent.","Overheating and loud fan during everyday use.","Dust buildup and fan noise during longer sessions.","Charging connector is loose; inspect before estimating.","Laptop does not charge from either USB-C port."};
        for(int n=0;n<names.length;n++) {
            var c=catalog.customer(new CustomerInput(names[n],"customer"+(n+1)+"@example.test","503-555-010"+n),actor);
            var j=workshop.intake(new JobInput(c.id(),tech,types[n],devices[n],"DEMO-"+(100+n),issues[n],n==1||n==5?"URGENT":"STANDARD",LocalDate.now().plusDays(n==5?-1:n<3?1:3)),actor);
            if(n==4)continue;
            workshop.status(j.id(),Status.DIAGNOSING,actor);workshop.note(j.id(),new NoteInput("Initial inspection complete. Accessories documented at intake. Demo record."),actor);
            if(n==5)continue;
            Part p=n==0?battery:n==1?screen:thermal;
            j=workshop.quote(j.id(),new QuoteInput(n==0?"Replace the battery, verify charge cycles, and run a full power diagnostic.":n==1?"Replace display assembly, calibrate touch, and run quality checks.":"Clean cooling system, service thermal interface, and run stability tests.",n==1?6500:8500,p.id(),1,0),actor);
            if(n==0)continue;
            workshop.decision(j.portalToken(),new DecisionInput(j.quoteRevision(),"APPROVED"));workshop.status(j.id(),Status.IN_REPAIR,actor);
            if(n==1)continue;
            workshop.status(j.id(),Status.READY,actor);
            if(n==3) {
                var invoice=store.invoiceForJob(j.id()).orElseThrow();billing.payment(invoice.id(),new PaymentInput(invoice.totalCents(),"CARD","Demo terminal receipt",UUID.randomUUID().toString()),actor);
                workshop.status(j.id(),Status.COLLECTED,actor);
            }
        }
        store.log(actor,"DEMO_READY","Fictional workshop scenario loaded. No real customers or card charges.");
    }
}
