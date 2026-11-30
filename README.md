# RepairDesk

**Good repairs start with a clearer desk.** A complete Java application for independent phone, laptop, and console repair shops: device intake, diagnosis, customer-approved estimates, parts usage, repair progress, printable invoices, and payment receipts.

This project solves a workshop's daily problem: keeping devices, customers, approvals, and money in agreement. It is a separate application and local Git repository from ReliefOps, with a different business domain, workflows, customer portal, and interface. The repository is hosted at https://github.com/chauhanavi21/repairdesk.

![RepairDesk workshop overview](docs/screenshots/overview.png)

[Customer tracking and approval](docs/screenshots/customer-portal.png) · [Repair board](docs/screenshots/repair-board.png) · [Invoice](docs/screenshots/invoice.png) · [Phone layout](docs/screenshots/mobile.png)

## Start the workshop

You need **JDK 21+**. The included Maven Wrapper downloads Maven/dependencies on first use. The frontend is served by Java and requires no Node/npm build.

**Windows PowerShell**

```powershell
cd repairdesk
.\scripts\start.ps1
```

**macOS / Linux**

```sh
cd repairdesk
sh scripts/start.sh
```

Open **http://localhost:8090** and select **Explore the demo shop**.

| Account | Role | Password |
|---|---|---|
| `owner@repairdesk.local` | Owner | `RepairDemo!2026` |
| `tech@repairdesk.local` | Technician | `RepairDemo!2026` |
| `alex@repairdesk.local` | Technician | `RepairDemo!2026` |

The default demo contains fictional customers, six devices at different stages, a parts catalog, estimates, invoices, and an external payment example. It persists in `data/repairdesk.mv.db`. Stop with Ctrl+C. To run a built JAR without rebuilding:

```sh
java -jar target/repairdesk-1.0.0.jar --debug=false
```

PowerShell supports `scripts/start.ps1 -SkipBuild` and `-Port 8091`. The default port is 8090, so it can run alongside ReliefOps on 8080.

## What works

| Area | Features |
|---|---|
| Overview | Open repairs, overdue jobs, pending approvals, ready devices, recorded payments, repair pipeline, recent activity |
| Work orders | Intake device/customer/serial/issue/due date, assign technician, search, filter, inspect details, internal notes, CSV export |
| Repair board | Received/diagnosis, estimates/approval, on the bench, ready for pickup |
| Customers | Register contact details and browse each customer's work order history |
| Estimates | Labor, multiple replacement parts, saved unit prices, basis-point tax, exact-cent calculation, versioned revisions |
| Customer portal | Private per-repair tracking link, progress, itemized estimate and invoice, explicit approve/decline, invoice balance |
| Parts | SKU catalog, available/reserved/on-hand counts, receipt reasons, low-stock warnings, stock movement ledger |
| Invoices | Issued automatically when ready; immutable amount snapshots, line items, recorded receipts, browser printing/PDF |
| Payments | Partial/full external receipts, methods/references, duplicate-request handling, overpayment prevention |
| Staff | Owner and technician sign-in, session logout, owner-managed account creation/listing, permission enforcement |
| Audit | Staff/customer actor, action, detail, and timestamp stored with each business mutation |

## Walk through a complete repair

1. Sign in as the owner; add a customer and a replacement part, or use the seeded records.
2. Create a **New work order**. Record the device model, reported issue, serial, technician, and due date.
3. Open it, start diagnosis, add a private note, and prepare an estimate. Use **Add part** for each replacement part and its quantity.
4. Open its **customer tracking link** in a private/incognito browser. Review and approve the estimate.
5. Approval reserves every required part together. Back in the workshop, **Start repair** consumes those reservations from stock.
6. Mark the repair **Ready for pickup**. RepairDesk issues an invoice snapshot.
7. Open the invoice, print it or save it as PDF, and record payment received at the shop.
8. **Collect device** completes the job only after the invoice is settled. The customer link reflects the final status and balance.

Declining an estimate returns the job to diagnosis. A revised estimate needs a new approval. If a part is short, the portal identifies it and approval rolls back. Cancelling before installation releases every reservation. Repairs already in progress must complete through the current workflow.

## Stack and structure

**Java 21 · Spring Boot 3.5.7 · Spring MVC · Spring Security · Spring JDBC · Flyway · H2 / PostgreSQL · native JavaScript/CSS/SVG.** Browser and backend are one executable JAR, with no hosted runtime APIs, web fonts, map service, email service, or payment gateway.

```text
src/main/java/com/repairdesk/
  RepairDeskApplication.java   entry point
  Models.java                  validated inputs, lifecycle, immutable response records
  Store.java                   SQL queries, generated IDs, row locks, audit and stock ledger
  WorkshopService.java         estimates, approvals, repair transitions, customer privacy
  CatalogService.java          customers, parts, receipts
  BillingService.java          invoice snapshots and idempotent payments
  AccountService.java          staff provisioning and password hashing
  ApiController.java           staff/portal HTTP API and CSV
  ApiErrors.java                safe error responses
  SecurityConfig.java          sessions, roles, CSRF, response headers
  Bootstrap.java               fictional demo / first-owner setup
src/main/resources/            configuration and migrations
  static/js/                   browser app as ES modules: components/, views/, dialogs/, theme
  static/css/                  tokens (light/dark), layout, components, responsive, print
src/test/                      real database and HTTP integration tests
scripts/                       launchers and isolated real-Chrome workflow tests
docs/                          architecture, API, operations, verification
```

## Build and verify

```powershell
# Windows
.\mvnw.cmd -B -ntp verify
```

```sh
# macOS / Linux
sh ./mvnw -B -ntp verify
```

The integration suite uses an in-memory test database. For browser checks, install **Node 22+** and Chrome/Edge:

```sh
node scripts/browser-test.mjs
```

This starts its own Java server, database, free ports, and hidden headless browser. It exercises actual customer/staff workflows, generates an invoice PDF, checks six viewport widths, verifies permissions and privacy, and saves screenshots/results under `test-results/`. It does not alter the normal demo database. Set `CHROME_BIN` if needed.

See [verification results](docs/VERIFICATION.md) for checks actually performed.

**35 Java tests and 38 browser checks** passed locally, including the database migration, competing stock approvals, itemized invoice printing, and role restrictions.

## Deployment files

```sh
# Local demonstration with persistent data
docker compose up --build

# PostgreSQL configuration: fill in .env first
docker compose -f compose.production.yaml up --build -d
```

Copy `.env.example` to `.env` and choose your own database password and initial owner credentials. The production profile disables demo setup and requires HTTPS for Secure session cookies. Both Compose files expose the app on loopback for a host-side reverse proxy. Docker and PostgreSQL configuration are provided, but have not been executed here.

Read the [architecture](docs/ARCHITECTURE.md), [API reference](docs/API.md), and [operations guide](docs/OPERATIONS.md).

## Practical boundaries

This is a functional end-to-end workshop/portfolio application. Payment forms record receipts for funds received elsewhere; they never charge cards. Tracking links are bearer access to one job, so share them privately; expiry/revocation is not implemented. Invoices are issued at the ready stage. Returns/refunds, post-installation cancellation, account recovery/deactivation, attachments, automated messages, multi-shop tenancy, shared sessions, pagination, and country-specific tax/accounting rules are extension points. Operational deployment still needs appropriate identity, backup, security/dependency review, and local accounting validation.
