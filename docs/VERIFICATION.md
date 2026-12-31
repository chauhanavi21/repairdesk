# Verification record

Verified locally on November 30, 2026, on Windows with Java 27.0.1 targeting Java 21, Maven 3.9.9, Node 24, and headless Chrome.

| Check | Result |
|---|---|
| Database and business integration tests | 22 passed |
| HTTP, security, and privacy integration tests | 12 passed |
| Database migration test | 1 passed on H2 |
| Browser workflow checks | 38 passed |
| Responsive layouts | Eight staff screens at 360, 390, 768, 1024, 1440, and 1920 px. The estimate editor fits at 390 px. |
| Customer portal | Anonymous approval, named part shortage, private-field exclusion, itemized invoice, collected status, and settled balance |
| Invoices | Saved part quantities and prices, exact tax, payment receipt, and printable PDF generated in Chrome |
| Browser errors | No JavaScript exceptions or CSP violations |
| Build | Executable Spring Boot JAR |
| Docker / PostgreSQL | Configuration provided; not executed here |
| Hosted CI | Maven and Chrome workflow in [GitHub Actions](https://github.com/chauhanavi21/repairdesk/actions) |

The Java suite covers exact-cent tax rounding, stale decisions, decline and revision, retries, all-or-nothing reservation and cancellation, legacy single-part estimates and invoices, immutable invoice lines, payments and collection, roles, CSRF, CSV safety, and portal privacy. The concurrency checks include two customers approving overlapping estimates with parts entered in opposite orders.

The browser suite uses the app, database, HTTP API, and Chrome DOM. It builds a two-part estimate on a phone-sized screen, shows the customer a named shortage, receives stock, and approves the same revision. It then installs the parts, issues and prints an itemized invoice, records payment, and collects the device. The suite also exercises staff permissions, search, export, and session recovery.

The generated PDF was checked for a PDF signature and nontrivial content size. PDF text extraction was not performed because no extraction library was installed. Browser checks do not constitute a load benchmark, accessibility certification, or jurisdiction-specific accounting validation.

Run `mvnw verify` and `node scripts/browser-test.mjs` to reproduce. The October 31 baseline includes [36 recorded browser checks](browser-results.json), the [workshop overview](screenshots/overview.png), [customer portal](screenshots/customer-portal.png), [repair board](screenshots/repair-board.png), [invoice](screenshots/invoice.png), [sign-in screen](screenshots/login.png), and [phone layout](screenshots/mobile.png). Generated browser profiles and databases are ignored by Git.

## Workshop read benchmark

Run `./mvnw -B -ntp -Dtest=WorkshopReadBenchmark test` (use `mvnw.cmd` on Windows). The benchmark uses disposable in-memory H2 data with 4,000 work orders, two estimate lines per order, and 40,000 private notes. It measures each workload with four concurrent clients through Spring MockMvc, checks generated notes and CSV content, and prints latency and throughput. MockMvc exercises the application and database in-process.

The December 30 results are medians from three local runs per version, using 48 measured requests per route.

| Route | p50 before | p50 after | p95 before | p95 after | Requests/s before | Requests/s after |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Jobs CSV | 29.41 ms | 22.95 ms | 81.05 ms | 41.24 ms | 125.95 | 161.49 |
| Add note | 17.87 ms | 12.47 ms | 24.25 ms | 33.71 ms | 207.80 | 258.82 |

All six runs returned the same CSV bytes. The updated CSV query reads six fields from work orders and customers, using the existing keys. The updated note path keeps the work-order lock and reads the inserted note by primary key. The H2 note query scan count dropped from 40,001 to 2. The note endpoint handled more requests per second in this workload, while its measured tail latency increased.

These operations serve current workshop data synchronously. Note creation and its audit entry commit together. The existing PostgreSQL deployment profile uses one app instance, with sessions held in that instance. A multi-instance deployment would need a session-routing or shared-session design and separate load measurements with PostgreSQL.
