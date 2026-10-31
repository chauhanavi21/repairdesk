# Verification record

Verified locally on October 31, 2026, on Windows with Java 27.0.1 targeting Java 21, Maven 3.9.9, Node 24, and real headless Chrome.

| Check | Result |
|---|---|
| Database/business integration tests | 18 passed |
| HTTP/security/privacy integration tests | 10 passed |
| Browser workflow checks | 36 passed |
| Responsive layouts | Eight staff screens at 360, 390, 768, 1024, 1440, and 1920 px; no document overflow |
| Customer portal | Anonymous approval, private-field exclusion, collected status, settled balance, phone layout |
| Invoices | Issued snapshot, exact tax, payment receipt, printable PDF generated in Chrome |
| Browser errors | No JavaScript exceptions or CSP violations |
| Build | Executable Spring Boot JAR |
| Docker / PostgreSQL | Configuration provided; not executed here |
| Hosted CI | Workflow provided; not run; repository remains local |

The Java suite covers exact-cent tax rounding, quote revisions and stale decisions, decline/revision, reservation retries, stock shortages, cancellation release, consumption retries, locked estimates, immutable invoices, partial payment, overpayment, idempotent receipts, zero-charge collection, stock ledger reconciliation, simultaneous approvals for one part, concurrent payments against one balance, sessions/logout, roles, CSRF, validation, portal privacy, CSV safety, and bad-token 404s.

The browser suite uses the actual app, database, HTTP API, and Chrome DOM. It creates a customer, part, and work order; diagnoses and estimates; signs out and approves as an anonymous customer; resumes staff work; installs the part; issues/prints an invoice; rejects unpaid collection; records payment; collects the device; receives stock; checks history/search/export/audit; creates a technician; verifies access restrictions; and restores a session after reload.

The generated PDF was checked for a PDF signature and nontrivial content size. PDF text extraction was not performed because no extraction library was installed. Browser checks do not constitute a load benchmark, accessibility certification, or jurisdiction-specific accounting validation.

Run `mvnw verify` and `node scripts/browser-test.mjs` to reproduce. Retained evidence includes the [36 browser results](browser-results.json), [workshop overview](screenshots/overview.png), [customer portal](screenshots/customer-portal.png), [repair board](screenshots/repair-board.png), [invoice](screenshots/invoice.png), [sign-in screen](screenshots/login.png), and [phone layout](screenshots/mobile.png). Generated scratch profiles/databases are ignored by Git.
