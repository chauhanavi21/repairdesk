# Architecture and business rules

## A workshop application

RepairDesk is a single Java server serving a native browser application and a JSON API. Its central business object is a customer's device work order. The staff workspace manages it; a separate public view grants narrowly scoped access through an opaque tracking token.

```mermaid
flowchart LR
    Staff[Staff workspace] --> Security[Sessions + role checks + CSRF]
    Customer[Customer tracking / approval] --> Portal[Per-job token + CSRF]
    Security --> API[REST controllers and validated records]
    Portal --> API
    API --> Workshop[Workshop service]
    API --> Catalog[Catalog service]
    API --> Billing[Billing service]
    Workshop --> Billing
    Workshop --> Store[Spring JDBC store]
    Catalog --> Store
    Billing --> Store
    Store --> DB[(H2 / PostgreSQL)]
    Flyway[Flyway migrations] --> DB
```

The application uses explicit SQL through Spring JDBC. Immutable Java records represent input and output. Services own transactions; controllers validate requests and enforce owner-only operations. All business mutations and their audit/stock ledger records commit together.

## Lifecycle

```mermaid
stateDiagram-v2
    [*] --> INTAKE
    INTAKE --> DIAGNOSING: Initial inspection
    INTAKE --> AWAITING_APPROVAL: Prepare estimate
    DIAGNOSING --> AWAITING_APPROVAL: Prepare / revise estimate
    AWAITING_APPROVAL --> AWAITING_APPROVAL: Send new revision
    AWAITING_APPROVAL --> APPROVED: Customer approves current revision
    AWAITING_APPROVAL --> DIAGNOSING: Customer declines
    APPROVED --> IN_REPAIR: Install parts / start repair
    IN_REPAIR --> READY: Quality check + invoice
    READY --> COLLECTED: Settled invoice + handover
    INTAKE --> CANCELLED
    DIAGNOSING --> CANCELLED
    AWAITING_APPROVAL --> CANCELLED
    APPROVED --> CANCELLED: Release reserved parts
```

Reapplying the current status has no additional effect. Installed repairs cannot be cancelled or moved backward through this workflow. A cancelled or collected work order remains in history.

## Estimates and approval

- An estimate contains labor, ordered replacement part lines with their saved names and unit prices, a tax rate, and a public repair summary.
- Each send/revision increments `quoteRevision`; the customer must approve the current revision.
- Approval reserves every quoted quantity in one transaction. Insufficient stock returns 409 with the part name and rolls back all reservations.
- A declined estimate returns to diagnosis and must be revised before a new decision.
- Once approved, the financial scope is locked. Subsequent catalog price changes do not change the estimate or invoice.
- Repeating the same decision for the same revision returns the existing result, without reserving twice.

## Stock rules

| Event | On-hand change | Reservation change |
|---|---|---|
| Register opening stock | `+opening quantity` | None |
| Receive supplier stock | `+received quantity` | None |
| Customer approves | None | `+repair quantity` |
| Start repair | `-repair quantity` | `-repair quantity` |
| Cancel approved repair | None | `-repair quantity` |

Available stock is on hand minus reservations. Low-stock warnings use available stock at or below the threshold. Each stock event adds a ledger row for each affected part with quantity and reservation deltas. The initial stock row makes ledger sums reconcile with the current balances. The overview includes the latest 100 movements across the shop.

## Billing and exact arithmetic

All API/database money is integer **USD cents**. Rates use **basis points**: `825` means 8.25%.

```text
parts subtotal = sum(saved unit cents × quantity for each part)
subtotal = labor cents + parts subtotal
tax cents = floor((subtotal × tax basis points + 5000) / 10000)
total cents = subtotal + tax cents
```

The formula implements half-up rounding for nonnegative amounts. Browser forms convert decimal dollar strings into integer cents without using floating-point multiplication for input parsing.

Marking a job ready issues one invoice, enforced by a unique `job_id`. Customer identity, device description, labor, saved part lines, tax, and total are copied into the invoice. Only the paid amount changes afterward.

The Flyway migration copies saved single-part estimates and invoices into `estimate_parts` and `invoice_parts`. Queries join those tables to their parent records in line order. The stock and payment ledgers record movements and receipts.

Payment records contain amount, method, external receipt reference, and a unique idempotency key. Replaying the same request returns its original receipt. Reusing its key for a different amount/reference/method/invoice returns 409. Receipts cannot exceed the remaining balance. A no-charge invoice is already settled and needs no artificial payment entry.

Collection requires `paidCents == totalCents`. Payments and collection lock the job before locking the invoice, preventing a concurrent check from accepting an unsettled invoice.

## Concurrency and atomicity

Quote updates, decisions, notes, and stage transitions lock the work order row. Approval, installation, and cancellation acquire part locks in ascending part ID order. Payments lock **job → invoice**. Catalog receipts lock their single part. These orders prevent two approvals from reserving the same available stock or two payments from exceeding the balance.

The store reads current values after acquiring locks. SQL constraints enforce nonnegative stock, reservations within stock, nonnegative money, and payments within invoice totals. Failures roll back the entire transaction, including audit/ledger entries. Concurrent payment keys on different invoices can race to the unique constraint; the losing transaction rolls back and returns 409.

## Roles and public views

| Capability | Technician | Owner | Customer tracking link |
|---|---|---|---|
| Read workshop operations | Yes | Yes | One public repair view |
| Add customer / intake / diagnose / estimate / notes | Yes | Yes | No |
| Progress approved repairs / collection | Yes | Yes | No |
| Create parts / receive stock | No | Yes | No |
| Record payment receipts | No | Yes | No |
| Create/list staff | No | Yes | No |
| Approve/decline an estimate | Through customer link | Through customer link | Current revision of that job |

Tracking tokens contain 32 cryptographically random bytes encoded as 64 hexadecimal characters. Browser links use `#track/<token>` so the token is not in the initial document request. The browser subsequently requests the token-specific API view. Referrer policy is `no-referrer`, and security responses are not cached.

The public DTO excludes customer email/phone/full surname, serial numbers, tracking token, technician identity, internal notes, staff accounts, other jobs, and private payment references. It includes the customer's first name, device/issue, estimate, progress, and the itemized invoice with its balance. The customer part lines show the saved name, quantity, and unit price. Tracking tokens currently have no expiry/revocation mechanism; possession grants access to that repair.

Staff authentication uses BCrypt cost 12 and server sessions. Cookies are HttpOnly and SameSite=Lax; the production profile adds Secure. Spring Security rotates the session at login. CSRF remains enabled for login/logout, staff mutations, and anonymous customer decisions. User strings are HTML-escaped and CSV formula prefixes are neutralized.

## Growth paths

The current design targets one small workshop and one Java process. Larger deployments can add organizational tenancy, paginated queries, shared session storage, token rotation, account recovery/deactivation, refunds/credit notes, attachments, actual message transport, and jurisdiction-specific tax/invoice rules.
