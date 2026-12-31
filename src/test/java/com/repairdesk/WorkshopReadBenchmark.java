package com.repairdesk;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.security.MessageDigest;
import java.util.Arrays;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest(properties={"debug=false", "spring.datasource.url=jdbc:h2:mem:repairdesk-benchmark;MODE=PostgreSQL;DB_CLOSE_DELAY=-1"})
@AutoConfigureMockMvc
@ActiveProfiles("test")
class WorkshopReadBenchmark {
    private static final int JOBS = 4_000;
    private static final int CLIENTS = 4;
    private static final int REQUESTS = 48;

    @Autowired MockMvc mvc;
    @Autowired Store store;

    @Test void measureWorkshopReads() throws Exception {
        seed();
        var jobs = store.db().queryForList("select id from work_orders order by id limit ?", Long.class, REQUESTS);
        String expectedCsv = csvDigest();
        for (int i = 0; i < CLIENTS; i++) {
            csvDigest();
            createNote(jobs.get(i), i);
        }

        measure("job CSV", IntStream.range(0, REQUESTS).<Callable<Long>>mapToObj(i -> () -> {
            long start = System.nanoTime();
            byte[] body = csv();
            long elapsed = System.nanoTime() - start;
            if (!expectedCsv.equals(digest(body))) {
                throw new IllegalStateException("CSV changed during the run");
            }
            return elapsed;
        }).toList());
        measure("create note", IntStream.range(0, REQUESTS).<Callable<Long>>mapToObj(i -> () -> {
            long start = System.nanoTime();
            createNote(jobs.get(i), CLIENTS + i);
            return System.nanoTime() - start;
        }).toList());
        System.out.println("CSV SHA-256 " + expectedCsv);
    }

    private void seed() {
        var db = store.db();
        long customer = store.insert("insert into customers(name,email,phone) values(?,?,?)", "Synthetic customer", "fixture@example.test", "555-0100");
        long technician = store.accounts().getFirst().id();
        long screen = store.insert("insert into parts(sku,name,quantity,price_cents,threshold) values(?,?,?,?,?)", "BENCH-S", "Screen", 10, 7_500, 1);
        long cable = store.insert("insert into parts(sku,name,quantity,price_cents,threshold) values(?,?,?,?,?)", "BENCH-C", "Cable", 10, 2_000, 1);
        db.update("""
            insert into work_orders(customer_id,technician_id,device_type,device_model,serial_number,issue,priority,due_date,portal_token,total_cents)
            select ?,?,'PHONE',concat('Demo device ',x),'Fixture serial',repeat('Diagnostic details. ',40),'STANDARD',date '2027-01-15',lpad(cast(x as varchar),64,'0'),9500
            from system_range(1, ?)
            """, customer, technician, JOBS);
        db.update("""
            insert into estimate_parts(job_id,line_number,part_id,part_name,quantity,unit_cents)
            select id,1,cast(? as bigint),'Screen',1,7500 from work_orders
            union all
            select id,2,cast(? as bigint),'Cable',1,2000 from work_orders
            """, screen, cable);
        db.update("""
            insert into job_notes(job_id,author,body)
            select j.id,'benchmark',concat('Synthetic diagnostic note ',n.x) from work_orders j cross join system_range(1,10) n
            """);
    }

    private byte[] csv() throws Exception {
        return mvc.perform(get("/api/reports/jobs.csv").with(user("benchmark").roles("TECHNICIAN")))
            .andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray();
    }

    private String csvDigest() throws Exception { return digest(csv()); }

    private static String digest(byte[] content) throws Exception {
        return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(content));
    }

    private void createNote(long job, int index) throws Exception {
        String body = "Benchmark note " + index;
        mvc.perform(post("/api/jobs/{id}/notes", job).with(user("benchmark").roles("TECHNICIAN")).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"body\":\"" + body + "\"}"))
            .andExpect(status().isCreated()).andExpect(jsonPath("$.jobId").value((int) job))
            .andExpect(jsonPath("$.body").value(body));
    }

    private static void measure(String task, List<Callable<Long>> requests) throws Exception {
        long[] durations = new long[requests.size()];
        try (var clients = Executors.newFixedThreadPool(CLIENTS)) {
            long start = System.nanoTime();
            var results = clients.invokeAll(requests);
            for (int i = 0; i < durations.length; i++) durations[i] = results.get(i).get();
            double seconds = (System.nanoTime() - start) / 1e9;
            Arrays.sort(durations);
            double medianMs = (durations[durations.length / 2 - 1] + durations[durations.length / 2]) / 2e6;
            double p95Ms = durations[(int) Math.ceil(durations.length * 0.95) - 1] / 1e6;
            System.out.printf(Locale.ROOT, "%s, p50 %.2f ms, p95 %.2f ms, %.2f requests/s%n", task, medianMs, p95Ms, durations.length / seconds);
        }
    }
}
