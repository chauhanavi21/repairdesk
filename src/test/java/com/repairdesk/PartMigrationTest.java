package com.repairdesk;

import static com.repairdesk.Models.*;
import static org.assertj.core.api.Assertions.assertThat;
import java.util.UUID;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.transaction.support.TransactionTemplate;

class PartMigrationTest {
    @Test void versionOneEstimatesAndInvoicesRetainTheirSavedPricesAndReservations() {
        var dataSource=new DriverManagerDataSource(
            "jdbc:h2:mem:repairdesk_migration_"+UUID.randomUUID()+";MODE=PostgreSQL;DB_CLOSE_DELAY=-1","sa","");
        Flyway.configure().dataSource(dataSource).target("1").load().migrate();
        var db=new JdbcTemplate(dataSource);
        db.update("insert into accounts(id,name,email,password_hash,role) values(1,'Demo owner','owner@example.test','test-only','OWNER')");
        db.update("insert into customers(id,name,email,phone) values(1,'Demo customer','customer@example.test','555-0100')");
        db.update("insert into parts(id,sku,name,quantity,reserved,price_cents,threshold) values(1,'PART-1','Renamed catalog part',5,2,9900,1)");
        String job="""
            insert into work_orders(id,customer_id,technician_id,device_type,device_model,serial_number,issue,priority,
                status,due_date,portal_token,quote_revision,quote_summary,labor_cents,part_id,part_name,part_quantity,
                part_unit_cents,tax_cents,total_cents,approval)
            values(?,1,1,'PHONE','Fixture phone','','Repair','STANDARD',?,date '2026-12-01',?,1,'Replace part',1000,1,?,?,?,?,?,'APPROVED')
            """;
        db.update(job,1,"APPROVED","a".repeat(64),"Saved connector",2,1200,0,3400);
        db.update(job,2,"READY","b".repeat(64),"Invoiced connector",1,800,0,1800);
        db.update("""
            insert into invoices(id,job_id,customer_name,customer_email,device_model,labor_cents,part_name,part_quantity,
                part_unit_cents,tax_cents,total_cents,paid_cents)
            values(1,2,'Demo customer','customer@example.test','Fixture phone',1000,'Invoiced connector',1,800,0,1800,500)
            """);

        Flyway.configure().dataSource(dataSource).load().migrate();
        var store=new Store(db);
        var approved=store.job(1);
        assertThat(approved.status()).isEqualTo(Status.APPROVED);
        assertThat(approved.parts()).containsExactly(new PartLine(1L,"Saved connector",2,1200));
        assertThat(approved.partId()).isEqualTo(1L);
        assertThat(approved.totalCents()).isEqualTo(3400);
        assertThat(store.parts().getFirst().reserved()).isEqualTo(2);
        var existingInvoice=store.invoice(1);
        assertThat(existingInvoice.parts()).containsExactly(new PartLine(null,"Invoiced connector",1,800));
        assertThat(existingInvoice.partQuantity()).isEqualTo(1);
        assertThat(existingInvoice.totalCents()).isEqualTo(1800);
        assertThat(existingInvoice.paidCents()).isEqualTo(500);

        var workshop=new WorkshopService(store,new BillingService(store));
        var transaction=new TransactionTemplate(new DataSourceTransactionManager(dataSource));
        var started=transaction.execute(status->workshop.status(approved.id(),Status.IN_REPAIR,"test"));
        assertThat(started.status()).isEqualTo(Status.IN_REPAIR);
        assertThat(store.parts().getFirst().quantity()).isEqualTo(3);
        assertThat(store.parts().getFirst().reserved()).isZero();
    }
}
