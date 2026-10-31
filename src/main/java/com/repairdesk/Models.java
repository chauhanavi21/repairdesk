package com.repairdesk;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.validation.constraints.*;
import java.time.*;
import java.util.List;

final class Models {
    private Models() {}
    enum Role { OWNER, TECHNICIAN }
    enum Status { INTAKE, DIAGNOSING, AWAITING_APPROVAL, APPROVED, IN_REPAIR, READY, COLLECTED, CANCELLED }
    record Account(long id,String name,String email,@JsonIgnore String passwordHash,Role role) {}
    record Customer(long id,String name,String email,String phone,Instant createdAt) {}
    record Part(long id,String sku,String name,int quantity,int reserved,long priceCents,int threshold) {
        public int available() { return quantity-reserved; }
    }
    record Job(long id,long customerId,String customerName,String customerEmail,long technicianId,String technicianName,
        String deviceType,String deviceModel,String serialNumber,String issue,String priority,Status status,LocalDate dueDate,
        String portalToken,int quoteRevision,String quoteSummary,long laborCents,Long partId,String partName,int partQuantity,
        long partUnitCents,int taxBasisPoints,long taxCents,long totalCents,String approval,Instant createdAt) {}
    record Note(long id,long jobId,String author,String body,Instant createdAt) {}
    record Movement(long id,long partId,Long jobId,int quantityDelta,int reservedDelta,String actor,String reason,Instant createdAt) {}
    record Invoice(long id,long jobId,String customerName,String customerEmail,String deviceModel,long laborCents,
        String partName,int partQuantity,long partUnitCents,long taxCents,long totalCents,long paidCents,Instant createdAt) {}
    record Payment(long id,long invoiceId,long amountCents,String method,String reference,Instant createdAt) {}
    record Audit(long id,String actor,String action,String detail,Instant createdAt) {}
    record Stats(long activeJobs,long awaitingApproval,long readyForPickup,long overdueJobs,long collectedPaymentsCents,long lowStockParts) {}
    record Overview(Stats stats,List<Job> jobs,List<Customer> customers,List<Part> parts,List<Account> technicians,
        List<Invoice> invoices,List<Payment> payments,List<Note> notes,List<Movement> movements,List<Audit> activity,Instant generatedAt) {}
    // Public tracking deliberately excludes customer contact, device serial, token, internal notes, and other jobs.
    record Portal(long jobId,String customerFirstName,String deviceModel,String issue,String priority,Status status,LocalDate dueDate,
        int quoteRevision,String quoteSummary,long laborCents,String partName,int partQuantity,long partUnitCents,
        long taxCents,long totalCents,String approval,InvoiceSummary invoice) {}
    record InvoiceSummary(long id,long totalCents,long paidCents) {}
    record Session(boolean authenticated,Account user,String csrfToken,boolean demo) {}

    record CustomerInput(@NotBlank @Size(max=100) String name,@NotBlank @Email @Size(max=180) String email,
        @NotBlank @Size(max=30) String phone) {}
    record PartInput(@NotBlank @Pattern(regexp="[A-Za-z0-9_-]{1,40}") String sku,
        @NotBlank @Size(max=100) String name,@Min(0) @Max(1000000) int quantity,
        @Min(0) @Max(10000000) long priceCents,@Min(0) @Max(1000000) int threshold) {}
    record RestockInput(@Min(1) @Max(1000000) int quantity,@NotBlank @Size(max=200) String reason) {}
    record JobInput(@Positive long customerId,@Positive long technicianId,
        @NotNull @Pattern(regexp="PHONE|LAPTOP|TABLET|CONSOLE|OTHER") String deviceType,
        @NotBlank @Size(max=120) String deviceModel,@NotNull @Size(max=80) String serialNumber,
        @NotBlank @Size(max=1500) String issue,@NotNull @Pattern(regexp="STANDARD|URGENT") String priority,
        @NotNull LocalDate dueDate) {}
    record StatusInput(@NotNull Status status) {}
    record QuoteInput(@NotBlank @Size(max=1500) String summary,@Min(0) @Max(10000000) long laborCents,
        @Positive Long partId,@Min(0) @Max(10000) int partQuantity,@Min(0) @Max(2500) int taxBasisPoints) {}
    record DecisionInput(@Min(1) int revision,@NotNull @Pattern(regexp="APPROVED|DECLINED") String decision) {}
    record NoteInput(@NotBlank @Size(max=1500) String body) {}
    record PaymentInput(@Min(1) @Max(100000000) long amountCents,
        @NotNull @Pattern(regexp="CASH|CARD|BANK_TRANSFER") String method,@NotBlank @Size(max=120) String reference,
        @NotBlank @Pattern(regexp="[A-Za-z0-9_-]{1,80}") String requestKey) {}
    record AccountInput(@NotBlank @Size(max=80) String name,@NotBlank @Email @Size(max=180) String email,
        @NotBlank @Size(min=12,max=72) String password,@NotNull Role role) {}
}
