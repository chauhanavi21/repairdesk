package com.repairdesk;

import static com.repairdesk.Models.*;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.security.Principal;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.*;

@RestController @RequestMapping("/api")
class ApiController {
    private final Store store;private final WorkshopService workshop;private final CatalogService catalog;
    private final BillingService billing;private final AccountService accounts;private final boolean demo;
    ApiController(Store store,WorkshopService workshop,CatalogService catalog,BillingService billing,AccountService accounts,@Value("${repairdesk.demo}") boolean demo) {
        this.store=store;this.workshop=workshop;this.catalog=catalog;this.billing=billing;this.accounts=accounts;this.demo=demo;
    }
    @GetMapping("/session") Session session(Authentication auth,HttpServletRequest request) {
        Account user=auth!=null && !(auth instanceof AnonymousAuthenticationToken)?store.account(auth.getName()).orElse(null):null;
        return new Session(user!=null,user,((CsrfToken)request.getAttribute(CsrfToken.class.getName())).getToken(),demo);
    }
    @GetMapping("/overview") Overview overview() { return workshop.overview(); }
    @GetMapping("/jobs/{id}") Job job(@PathVariable long id) { return store.job(id); }
    @PostMapping("/jobs") @ResponseStatus(HttpStatus.CREATED)
    Job intake(@Valid @RequestBody JobInput input,Principal actor) { return workshop.intake(input,actor.getName()); }
    @PostMapping("/jobs/{id}/estimate") Job estimate(@PathVariable long id,@Valid @RequestBody QuoteInput input,Principal actor) { return workshop.quote(id,input,actor.getName()); }
    @PatchMapping("/jobs/{id}/status") Job status(@PathVariable long id,@Valid @RequestBody StatusInput input,Principal actor) { return workshop.status(id,input.status(),actor.getName()); }
    @PostMapping("/jobs/{id}/notes") @ResponseStatus(HttpStatus.CREATED)
    Note note(@PathVariable long id,@Valid @RequestBody NoteInput input,Principal actor) { return workshop.note(id,input,actor.getName()); }
    @PostMapping("/customers") @ResponseStatus(HttpStatus.CREATED)
    Customer customer(@Valid @RequestBody CustomerInput input,Principal actor) { return catalog.customer(input,actor.getName()); }
    @PostMapping("/parts") @ResponseStatus(HttpStatus.CREATED) @PreAuthorize("hasRole('OWNER')")
    Part part(@Valid @RequestBody PartInput input,Principal actor) { return catalog.part(input,actor.getName()); }
    @PostMapping("/parts/{id}/restock") @PreAuthorize("hasRole('OWNER')")
    Part restock(@PathVariable long id,@Valid @RequestBody RestockInput input,Principal actor) { return catalog.restock(id,input,actor.getName()); }
    @PostMapping("/invoices/{id}/payments") @ResponseStatus(HttpStatus.CREATED) @PreAuthorize("hasRole('OWNER')")
    Payment payment(@PathVariable long id,@Valid @RequestBody PaymentInput input,Principal actor) { return billing.payment(id,input,actor.getName()); }
    @GetMapping("/accounts") @PreAuthorize("hasRole('OWNER')") List<Account> accounts() { return store.accounts(); }
    @PostMapping("/accounts") @ResponseStatus(HttpStatus.CREATED) @PreAuthorize("hasRole('OWNER')")
    Account account(@Valid @RequestBody AccountInput input,Principal actor) { return accounts.create(input,actor.getName()); }
    @GetMapping("/portal/{token}") Portal portal(@PathVariable String token) { return workshop.portal(token); }
    @PostMapping("/portal/{token}/decision") Portal decision(@PathVariable String token,@Valid @RequestBody DecisionInput input) { return workshop.decision(token,input); }
    @GetMapping(value="/reports/jobs.csv",produces="text/csv") ResponseEntity<String> export() {
        var csv=new StringBuilder("\uFEFFWork order,Customer,Device,Status,Due date,Estimate cents\r\n");
        for(var job:store.jobsForExport()) {
            csv.append(job.id()).append(',').append(cell(job.customerName())).append(',').append(cell(job.deviceModel()))
                .append(',').append(job.status()).append(',').append(job.dueDate()).append(',').append(job.totalCents()).append("\r\n");
        }
        return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION,"attachment; filename=repairdesk-jobs.csv").contentType(new MediaType("text","csv",java.nio.charset.StandardCharsets.UTF_8)).body(csv.toString());
    }
    private static String cell(String value) { String safe=!value.isEmpty() && "=+-@\t\r\n".indexOf(value.charAt(0))>=0?"'"+value:value;return "\""+safe.replace("\"","\"\"")+"\""; }
}
