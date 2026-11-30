# HTTP API

Base: `http://localhost:8090/api`. Money is integer USD cents, timestamps are ISO-8601, due dates are `YYYY-MM-DD`, and enum values are uppercase. Unknown JSON fields are rejected.

## Session and CSRF

`GET /session` is public and returns `{ authenticated, user, csrfToken, demo }`. Retain its session cookie. Submit `POST /auth/login` as form-encoded `email` and `password`, with `X-CSRF-TOKEN`. Success returns 204. Fetch `/session` again after login for the new token. Send the cookie/token with every mutation. `POST /auth/logout` returns 204 and invalidates the session.

Staff reads require a session. Customer portal reads require the correct per-job token and no staff session. Public decisions still require a CSRF session/token from `/session`.

## Endpoint list

| Method | Path | Access |
|---|---|---|
| GET | `/session` | Public |
| POST | `/auth/login`, `/auth/logout` | CSRF; login accepts form data |
| GET | `/overview` | Staff; all lists, statistics, notes, latest 100 stock movements, latest 50 audit entries |
| GET | `/jobs/{id}` | Staff |
| POST | `/customers` | Staff |
| POST | `/jobs` | Staff |
| POST | `/jobs/{id}/estimate` | Staff |
| PATCH | `/jobs/{id}/status` | Staff |
| POST | `/jobs/{id}/notes` | Staff; internal only |
| POST | `/parts` | Owner |
| POST | `/parts/{id}/restock` | Owner |
| POST | `/invoices/{id}/payments` | Owner |
| GET / POST | `/accounts` | Owner |
| GET | `/portal/{token}` | Valid tracking token |
| POST | `/portal/{token}/decision` | Valid tracking token + CSRF |
| GET | `/reports/jobs.csv` | Staff; exports all work orders |

`GET /actuator/health` is outside `/api` and returns aggregate public health without database details. Creates return 201; reads/updates/decisions return 200. Idempotent payment replays also return 201 with the existing receipt.

## Create a customer

```json
{ "name": "Taylor Reed", "email": "taylor@example.org", "phone": "503-555-0190" }
```

Required: name ≤100 characters, valid email ≤180, phone ≤30. The app stores customer contact details but does not send messages.

## Add a part

```json
{ "sku": "USBC-001", "name": "USB-C connector", "quantity": 8, "priceCents": 2499, "threshold": 3 }
```

SKUs are unique and normalized to uppercase (1–40 letters/digits/hyphens/underscores). Price is 0–10,000,000 cents; initial quantity and threshold are 0–1,000,000. The response contains `quantity` and `reserved`; available is their difference.

Receive stock with:

```json
{ "quantity": 5, "reason": "Supplier delivery DEL-104" }
```

Each receipt is 1–1,000,000 units; on hand cannot exceed 10,000,000. A reason is required, at most 200 characters.

## Intake a device

```json
{
  "customerId": 1,
  "technicianId": 2,
  "deviceType": "LAPTOP",
  "deviceModel": "ThinkPad T14",
  "serialNumber": "SERIAL-123",
  "issue": "Does not charge through USB-C.",
  "priority": "STANDARD",
  "dueDate": "2026-11-05"
}
```

Use actual IDs from the overview. Types: `PHONE`, `LAPTOP`, `TABLET`, `CONSOLE`, `OTHER`. Priorities: `STANDARD`, `URGENT`. Model ≤120, serial ≤80 (may be empty, not null), issue ≤1500. The assigned account can be an owner or technician. Dates may be in the past to represent overdue/backfilled work.

The staff response includes a `portalToken`. Share the link `http://localhost:8090/#track/<portalToken>` privately with the customer. It is bearer access to this repair.

## Prepare/revise an estimate

```json
{
  "summary": "Replace the charging connector and fit new adhesive.",
  "laborCents": 5000,
  "parts": [{ "partId": 1, "quantity": 1 }, { "partId": 2, "quantity": 2 }],
  "taxBasisPoints": 825
}
```

Use `parts: []` for labor only. An estimate accepts up to 100 distinct part IDs with quantities from 1 to 10,000. Earlier clients can still send the singular `partId` and `partQuantity` instead of `parts`. Summary is required (≤1500). Labor is 0–10,000,000 cents, tax is 0–2500 basis points, and the pre-tax subtotal can be up to 100,000,000 cents. Availability is checked when the customer approves.

The server saves each part's name and unit price, calculates tax and total, increments `quoteRevision`, and sets `AWAITING_APPROVAL`. Only intake, diagnosis, and pending approval jobs can receive estimates.

Estimate and invoice responses list saved lines in `parts`, in the order entered. Lines include `name`, `quantity`, and `unitCents`. Staff estimate lines also include `partId`. The legacy singular response fields represent one-part estimates and invoices and are empty or zero with zero or multiple parts.

## Customer decision

```json
{ "revision": 1, "decision": "APPROVED" }
```

Decisions are `APPROVED` or `DECLINED`. A stale revision returns 409. Approval reserves all parts together. A shortage returns 409 with the unavailable part's name and rolls back the decision and reservations. Decline returns to diagnosis. Identical repeated decisions are idempotent. `/portal/{token}` returns the customer's estimate, progress, and itemized invoice with balance when issued.

## Progress a repair

```json
{ "status": "IN_REPAIR" }
```

Transitions: intake → diagnosing; approved → in repair; in repair → ready; ready → collected. Preparing an estimate moves to awaiting approval, and the customer's decision moves to approved/diagnosing. Intake, diagnosis, pending approval, and approved jobs can be cancelled. Current-state retries are harmless. Collection requires a settled invoice.

Add an internal note with:

```json
{ "body": "Power delivery verified with bench supply. No board corrosion observed." }
```

Notes require 1–1500 nonblank characters and are excluded from customer tracking.

## Record a payment receipt

```json
{
  "amountCents": 8118,
  "method": "CARD",
  "reference": "Terminal receipt 1042",
  "requestKey": "fc523a3a-f792-4869-86aa-262bf9dc4449"
}
```

Methods: `CASH`, `CARD`, `BANK_TRANSFER`. This records an external receipt; it does not initiate a card charge. Positive amounts are capped at the outstanding balance and 100,000,000 cents per entry. Reference ≤120 nonblank characters; request keys are 1–80 letters/digits/hyphens/underscores.

Retry the same key/body after an uncertain network result. Identical replays return the original receipt; changed details return 409. The paid balance and receipt are committed atomically.

## Add staff

```json
{ "name": "Morgan Reed", "email": "morgan@example.org", "password": "ChooseYourOwn!Password", "role": "TECHNICIAN" }
```

Roles are `OWNER` and `TECHNICIAN`. Passwords require 12+ characters and at most 72 UTF-8 bytes. Emails are lowercase in storage; password hashes never appear in JSON.

## Error handling

Validation/business errors use `application/problem+json` with `status`, `title`, and `detail`. Status codes: 400 invalid data/unknown field; 401 authentication required/invalid credentials; 403 permission or CSRF error; 404 unknown record/tracking token; 409 lifecycle, stock, balance, uniqueness, or concurrent update conflict. Security filters use a bare 401 or a JSON `detail` message for invalid login/403.

Lists are currently delivered through `/overview` and filtered in the browser; there is no paginated list/query API yet. CSV exports the entire job list, regardless of view filters, and neutralizes spreadsheet formula prefixes.
