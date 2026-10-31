package com.repairdesk;

import static com.repairdesk.Models.*;
import java.sql.*;
import java.time.Instant;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.*;
import org.springframework.stereotype.Repository;
import org.springframework.web.server.ResponseStatusException;

@Repository
class Store {
    final JdbcTemplate db;
    Store(JdbcTemplate db) { this.db=db; }
    JdbcTemplate db() { return db; }
    static Instant time(ResultSet r) throws SQLException { return r.getTimestamp("created_at").toInstant(); }
    static Long nullableId(ResultSet r,String column) throws SQLException { return r.getObject(column,Long.class); }
    static final RowMapper<Account> ACCOUNT=(r,n)->new Account(r.getLong("id"),r.getString("name"),r.getString("email"),r.getString("password_hash"),Role.valueOf(r.getString("role")));
    static final RowMapper<Customer> CUSTOMER=(r,n)->new Customer(r.getLong("id"),r.getString("name"),r.getString("email"),r.getString("phone"),time(r));
    static final RowMapper<Part> PART=(r,n)->new Part(r.getLong("id"),r.getString("sku"),r.getString("name"),r.getInt("quantity"),r.getInt("reserved"),r.getLong("price_cents"),r.getInt("threshold"));
    static final String JOB_SQL="select j.*,c.name customer_name,c.email customer_email,a.name technician_name from work_orders j join customers c on c.id=j.customer_id join accounts a on a.id=j.technician_id";
    static final RowMapper<Job> JOB=(r,n)->new Job(r.getLong("id"),r.getLong("customer_id"),r.getString("customer_name"),r.getString("customer_email"),r.getLong("technician_id"),r.getString("technician_name"),r.getString("device_type"),r.getString("device_model"),r.getString("serial_number"),r.getString("issue"),r.getString("priority"),Status.valueOf(r.getString("status")),r.getDate("due_date").toLocalDate(),r.getString("portal_token"),r.getInt("quote_revision"),r.getString("quote_summary"),r.getLong("labor_cents"),nullableId(r,"part_id"),r.getString("part_name"),r.getInt("part_quantity"),r.getLong("part_unit_cents"),r.getInt("tax_basis_points"),r.getLong("tax_cents"),r.getLong("total_cents"),r.getString("approval"),time(r));
    static final RowMapper<Invoice> INVOICE=(r,n)->new Invoice(r.getLong("id"),r.getLong("job_id"),r.getString("customer_name"),r.getString("customer_email"),r.getString("device_model"),r.getLong("labor_cents"),r.getString("part_name"),r.getInt("part_quantity"),r.getLong("part_unit_cents"),r.getLong("tax_cents"),r.getLong("total_cents"),r.getLong("paid_cents"),time(r));
    static final RowMapper<Payment> PAYMENT=(r,n)->new Payment(r.getLong("id"),r.getLong("invoice_id"),r.getLong("amount_cents"),r.getString("method"),r.getString("reference"),time(r));
    <T> T one(String sql,RowMapper<T> mapper,Object... args) {
        return db.query(sql,mapper,args).stream().findFirst().orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Record not found."));
    }
    Optional<Account> account(String email) { return db.query("select * from accounts where lower(email)=lower(?)",ACCOUNT,email).stream().findFirst(); }
    List<Account> accounts() { return db.query("select * from accounts order by id",ACCOUNT); }
    List<Customer> customers() { return db.query("select * from customers order by id desc",CUSTOMER); }
    List<Part> parts() { return db.query("select * from parts order by id",PART); }
    List<Job> jobs() { return db.query(JOB_SQL+" order by j.id desc",JOB); }
    Job job(long id) { return one(JOB_SQL+" where j.id=?",JOB,id); }
    Job token(String token) { return one(JOB_SQL+" where j.portal_token=?",JOB,token); }
    Job lockJob(long id) { one("select id from work_orders where id=? for update",(r,n)->r.getLong(1),id);return job(id); }
    Part lockPart(long id) { return one("select * from parts where id=? for update",PART,id); }
    Invoice invoice(long id) { return one("select * from invoices where id=?",INVOICE,id); }
    Invoice lockInvoice(long id) { return one("select * from invoices where id=? for update",INVOICE,id); }
    Optional<Invoice> invoiceForJob(long id) { return db.query("select * from invoices where job_id=?",INVOICE,id).stream().findFirst(); }
    List<Invoice> invoices() { return db.query("select * from invoices order by id desc",INVOICE); }
    List<Payment> payments() { return db.query("select * from payments order by id desc",PAYMENT); }
    List<Note> notes() { return db.query("select * from job_notes order by id desc",(r,n)->new Note(r.getLong("id"),r.getLong("job_id"),r.getString("author"),r.getString("body"),time(r))); }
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
