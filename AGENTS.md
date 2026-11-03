# RepairDesk project context

- This repository was requested as a separate, local Java project. Do not create a hosted repository, configure a remote, or push unless the user explicitly asks for it.
- Keep commits small, meaningful, and logically grouped. Avoid empty commits and artificial splits.
- Java 21 / Spring Boot / Spring JDBC / Flyway backend; native JavaScript, HTML, CSS frontend served by one JAR. H2 file storage locally; PostgreSQL profile supplied.
- Frontend is native ES modules with no build step: `static/js/components` (reusable UI), `views`, `dialogs`, `main.js`. New static paths must be allowed in `SecurityConfig` or the sign-in page returns 401. Colours come from CSS variables in `css/tokens.css` (light and dark); do not hard-code hex colours in components. Sidebar logo size is set only in `css/theme.css`.
- All monetary values are integer USD cents. Tax is basis points, rounded half up. Preserve estimate price snapshots and immutable invoice amounts.
- Customer estimate approval must match the current revision. Approval reserves parts; starting repair consumes them; pre-repair cancellation releases reservations. Never permit stock overbooking.
- Invoice payments are recorded external receipts, not card charges. Preserve idempotency, prevent overpayment, and require a settled invoice before collection.
- Public tracking must not expose customer contact details, serial numbers, private notes, staff details, or other customers' jobs. Preserve CSRF protections and token entropy.
- Run meaningful Java integration checks with `mvnw verify` and UI workflows with `node scripts/browser-test.mjs`. The latter creates its own scratch database and headless browser.
- Keep generated databases, caches, test profiles, and secrets out of Git. Do not claim Docker/PostgreSQL or CI runs that were not performed.
