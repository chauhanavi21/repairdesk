package com.repairdesk;

import static com.repairdesk.Models.*;
import java.sql.*;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.*;
import org.springframework.stereotype.Repository;
import org.springframework.web.server.ResponseStatusException;

@Repository
class Store {
    record JobExport(long id,String customerName,String deviceModel,Status status,LocalDate dueDate,long totalCents) {}

    final JdbcTemplate db;
    Store(JdbcTemplate db) { this.db=db; }
    JdbcTemplate db() { return db; }
    static Instant time(ResultSet r) throws SQLException { return r.getTimestamp("created_at").toInstant(); }
    static Long nullableId(ResultSet r,String column) throws SQLException { return r.getObject(column,Long.class); }
    static final RowMapper<Account> ACCOUNT=(r,n)->new Account(r.getLong("id"),r.getString("name"),r.getString("email"),r.getString("password_hash"),Role.valueOf(r.getString("role")));
    static final RowMapper<Customer> CUSTOMER=(r,n)->new Customer(r.getLong("id"),r.getString("name"),r.getString("email"),r.getString("phone"),time(r));
    static final RowMapper<Part> PART=(r,n)->new Part(r.getLong("id"),r.getString("sku"),r.getString("name"),r.getInt("quantity"),r.getInt("reserved"),r.getLong("price_cents"),r.getInt("threshold"));
    private static final String JOB_SQL="""
        select j.*, c.name customer_name, c.email customer_email, a.name technician_name,
            l.line_number, l.part_id line_part_id, l.part_name line_name, l.quantity line_quantity, l.unit_cents line_unit_cents
        from work_orders j join customers c on c.id=j.customer_id join accounts a on a.id=j.technician_id
        left join estimate_parts l on l.job_id=j.id
        """;
    private static final String INVOICE_SQL="""
        select i.*, l.line_number, cast(null as bigint) line_part_id,
            l.part_name line_name, l.quantity line_quantity, l.unit_cents line_unit_cents
        from invoices i left join invoice_parts l on l.invoice_id=i.id
        """;
    private static final PartRowMapper<Job> JOB=(r,lines)->new Job(
        r.getLong("id"),r.getLong("customer_id"),r.getString("customer_name"),r.getString("customer_email"),
        r.getLong("technician_id"),r.getString("technician_name"),r.getString("device_type"),r.getString("device_model"),
        r.getString("serial_number"),r.getString("issue"),r.getString("priority"),Status.valueOf(r.getString("status")),
        r.getDate("due_date").toLocalDate(),r.getString("portal_token"),r.getInt("quote_revision"),
        r.getString("quote_summary"),r.getLong("labor_cents"),lines,r.getInt("tax_basis_points"),r.getLong("tax_cents"),
        r.getLong("total_cents"),r.getString("approval"),time(r));
    private static final PartRowMapper<Invoice> INVOICE=(r,lines)->new Invoice(
        r.getLong("id"),r.getLong("job_id"),r.getString("customer_name"),r.getString("customer_email"),
        r.getString("device_model"),r.getLong("labor_cents"),lines,r.getLong("tax_cents"),r.getLong("total_cents"),
        r.getLong("paid_cents"),time(r));
    static final RowMapper<Payment> PAYMENT=(r,n)->new Payment(r.getLong("id"),r.getLong("invoice_id"),r.getLong("amount_cents"),r.getString("method"),r.getString("reference"),time(r));
    private static final RowMapper<Note> NOTE=(r,n)->new Note(r.getLong("id"),r.getLong("job_id"),r.getString("author"),r.getString("body"),time(r));
    <T> T one(String sql,RowMapper<T> mapper,Object... args) {
        return required(db.query(sql,mapper,args));
    }
    private static <T> T required(List<T> rows) {
        return rows.stream().findFirst().orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Record not found."));
    }
    @FunctionalInterface
    private interface PartRowMapper<T> { T map(ResultSet row,List<PartLine> lines) throws SQLException; }

    // Callers order by the parent ID and line number so the parent and its line snapshots come from one query.
    private <T> List<T> itemized(String sql,PartRowMapper<T> mapper,Object... args) {
        return db.query(sql,rs->{
            List<T> parents=new ArrayList<>();
            List<PartLine> lines=List.of();
            long previousId=0;
            while(rs.next()) {
                long id=rs.getLong("id");
                if(parents.isEmpty() || id!=previousId) {
                    lines=new ArrayList<>();
                    parents.add(mapper.map(rs,Collections.unmodifiableList(lines)));
                    previousId=id;
                }
                if(rs.getInt("line_number")!=0) {
                    lines.add(new PartLine(nullableId(rs,"line_part_id"),rs.getString("line_name"),
                        rs.getInt("line_quantity"),rs.getLong("line_unit_cents")));
                }
            }
            return parents;
        },args);
    }
    Optional<Account> account(String email) { return db.query("select * from accounts where lower(email)=lower(?)",ACCOUNT,email).stream().findFirst(); }
    List<Account> accounts() { return db.query("select * from accounts order by id",ACCOUNT); }
    List<Customer> customers() { return db.query("select * from customers order by id desc",CUSTOMER); }
    List<Part> parts() { return db.query("select * from parts order by id",PART); }
    Map<Long,Part> partsById(List<QuotePartInput> requested) {
        if(requested.isEmpty())return Map.of();
        String placeholders=String.join(",",Collections.nCopies(requested.size(),"?"));
        Object[] ids=requested.stream().map(QuotePartInput::partId).toArray();
        Map<Long,Part> parts=new HashMap<>();
        for(Part part:db.query("select * from parts where id in ("+placeholders+")",PART,ids)) parts.put(part.id(),part);
        return parts;
    }
    List<Job> jobs() { return itemized(JOB_SQL+" order by j.id desc,l.line_number",JOB); }
    List<JobExport> jobsForExport() {
        return db.query("""
            select j.id,c.name customer_name,j.device_model,j.status,j.due_date,j.total_cents
              from work_orders j join customers c on c.id=j.customer_id
             order by j.id desc
            """,(r,n)->new JobExport(r.getLong("id"),r.getString("customer_name"),r.getString("device_model"),
                Status.valueOf(r.getString("status")),r.getDate("due_date").toLocalDate(),r.getLong("total_cents")));
    }
    Job job(long id) { return required(itemized(JOB_SQL+" where j.id=? order by l.line_number",JOB,id)); }
    Job token(String token) { return required(itemized(JOB_SQL+" where j.portal_token=? order by l.line_number",JOB,token)); }
    void lockJobRow(long id) { one("select id from work_orders where id=? for update",(r,n)->r.getLong(1),id); }
    Job lockJob(long id) { lockJobRow(id);return job(id); }
    Part lockPart(long id) { return one("select * from parts where id=? for update",PART,id); }
    Invoice invoice(long id) { return required(itemized(INVOICE_SQL+" where i.id=? order by l.line_number",INVOICE,id)); }
    void lockInvoiceRow(long id) { one("select id from invoices where id=? for update",(r,n)->r.getLong(1),id); }
    Invoice lockInvoice(long id) { lockInvoiceRow(id);return invoice(id); }
    Optional<Invoice> invoiceForJob(long id) { return itemized(INVOICE_SQL+" where i.job_id=? order by l.line_number",INVOICE,id).stream().findFirst(); }
    List<Invoice> invoices() { return itemized(INVOICE_SQL+" order by i.id desc,l.line_number",INVOICE); }
    void replaceEstimateParts(long jobId,List<PartLine> lines) {
        db.update("delete from estimate_parts where job_id=?",jobId);
        if(lines.isEmpty())return;
        List<Object[]> rows=new ArrayList<>(lines.size());
        for(PartLine line:lines) rows.add(new Object[]{jobId,rows.size()+1,line.partId(),line.name(),line.quantity(),line.unitCents()});
        db.batchUpdate("insert into estimate_parts(job_id,line_number,part_id,part_name,quantity,unit_cents) values(?,?,?,?,?,?)",rows);
    }
    void copyInvoiceParts(long invoiceId,long jobId) {
        db.update("""
            insert into invoice_parts(invoice_id,line_number,part_name,quantity,unit_cents)
            select ?,line_number,part_name,quantity,unit_cents from estimate_parts where job_id=?
            """,invoiceId,jobId);
    }
    List<Payment> payments() { return db.query("select * from payments order by id desc",PAYMENT); }
    List<Note> notes() { return db.query("select * from job_notes order by id desc",NOTE); }
    Note note(long id) { return one("select * from job_notes where id=?",NOTE,id); }
    List<Movement> movements() { return db.query("select * from stock_movements order by id desc limit 100",(r,n)->new Movement(r.getLong("id"),r.getLong("part_id"),nullableId(r,"job_id"),r.getInt("quantity_delta"),r.getInt("reserved_delta"),r.getString("actor"),r.getString("reason"),time(r))); }
    List<Audit> activity() { return db.query("select * from audit_events order by id desc limit 50",(r,n)->new Audit(r.getLong("id"),r.getString("actor"),r.getString("action"),r.getString("detail"),time(r))); }
    long insert(String sql,Object... args) {
        var key=new org.springframework.jdbc.support.GeneratedKeyHolder();
        db.update(connection->{var statement=connection.prepareStatement(sql,new String[]{"id"});for(int i=0;i<args.length;i++)statement.setObject(i+1,args[i]);return statement;},key);
        return Objects.requireNonNull(key.getKey()).longValue();
    }
    void log(String actor,String action,String detail) { db.update("insert into audit_events(actor,action,detail) values(?,?,?)",actor,action,detail); }
    void movement(long part,Long job,int quantity,int reserved,String actor,String reason) { db.update("insert into stock_movements(part_id,job_id,quantity_delta,reserved_delta,actor,reason) values(?,?,?,?,?,?)",part,job,quantity,reserved,actor,reason); }
}
