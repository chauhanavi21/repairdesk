# Running and maintaining RepairDesk

## Local setup

JDK 21+ is the only runtime prerequisite. Start with `scripts/start.ps1` or `sh scripts/start.sh`; the Maven Wrapper downloads dependencies on first use. Launchers keep their Maven installation/cache inside the project (`.tools/` and `.m2/`). The packaged app has no external runtime APIs and needs no npm build.

The default URL is `http://localhost:8090`, bound to `127.0.0.1`. To change the port, use the PowerShell `-Port` parameter, `PORT`, or `--server.port=8091`. Static frontend edits require rebuilding the JAR.

The local database is `data/repairdesk.mv.db` relative to the process working directory. Normal restarts preserve customers, jobs, approvals, notes, invoices, and receipts. Stop with Ctrl+C before copying an H2 database file. Do not open the same H2 file from multiple application processes.

A clean additional demo can use a separate file without removing an existing database:

```sh
java -jar target/repairdesk-1.0.0.jar '--spring.datasource.url=jdbc:h2:file:./data/second-shop;MODE=PostgreSQL;DB_CLOSE_ON_EXIT=FALSE' --server.port=8091 --debug=false
```

The seeded scenario is fictional. Demo accounts are created only if there are no accounts; demo jobs are inserted only if demo mode is enabled and no work orders exist.

## Production configuration

Activate `prod`. Set these environment variables:

| Variable | Meaning |
|---|---|
| `DATABASE_URL` | JDBC PostgreSQL URL |
| `DATABASE_USER` / `DATABASE_PASSWORD` | Database credentials |
| `REPAIRDESK_OWNER_EMAIL` | Initial owner on an empty database |
| `REPAIRDESK_OWNER_PASSWORD` | Initial owner password (12+ characters, at most 72 UTF-8 bytes) |
| `SERVER_ADDRESS` | Loopback by default; `0.0.0.0` inside a container |
| `PORT` | 8090 by default |

Non-demo startup refuses to provision an empty account table without valid owner credentials. Demo users and jobs are not seeded in production. Existing accounts are not changed by updating the bootstrap environment variables.

Flyway creates/upgrades the database. Add a new numbered SQL migration for schema changes; do not change a migration already applied to a real database. Database constraints, not Hibernate schema generation, maintain the stored invariants.

## Docker and HTTPS

`docker compose up --build` runs the demo with persistent H2 storage. For PostgreSQL, copy `.env.example` to `.env`, fill in secrets, and run `docker compose -f compose.production.yaml up --build -d`.

The Docker image builds/tests with JDK 21 and runs as a non-root account. Compose binds the app to host loopback. The `prod` profile uses Secure cookies, so place an HTTPS reverse proxy in front of it. A containerized proxy can reach `app:8090` on a shared Docker network. Configure forwarded headers according to your proxy trust boundary; the application does not trust arbitrary forwarded headers by default.

Docker and PostgreSQL files have not been executed in this workspace. Sessions are in one server's memory; restarting signs staff out but does not remove database records. Use one app instance until shared session storage and bootstrap coordination are added.

## Backups and health

For local H2 backups, stop Java and copy `data/repairdesk.mv.db` to a separate backup location. For PostgreSQL, use `pg_dump` and verify a `pg_restore` into a separate database. Back up before migrations and test recovery before relying on the app operationally.

`GET /actuator/health` checks aggregate health, including database connectivity, without exposing details. Application logs go to stdout/stderr. Business audit events and stock movement rows are stored in the database with their operations.

## Validation and test artifacts

- `mvnw verify` runs database/HTTP integration tests, then packages an executable JAR.
- `node scripts/browser-test.mjs` needs Node 22+ and Chrome/Edge. It starts its own Java process with a unique file database, a hidden headless browser, and dynamically chosen ports. It stops its own process tree afterward, including Windows Java launcher children.
- Browser screenshots, an invoice PDF, and JSON results are saved under `test-results/<run>/`. They do not touch normal demo data. Set `CHROME_BIN` if necessary.
- A GitHub Actions workflow is supplied in `.github/workflows`. It has not been run on GitHub from this repository, so treat the CI status as unverified.

## Deployment scope

Tracking tokens grant access to one repair and have no expiry/revocation yet. Keep them private. Use established procedures for staff access, accounting, payment receipt verification, backups, and dependency updates. The current UI has no password recovery/deactivation, payment refunds/credit notes, or exceptions for cancelled repairs after parts have been installed. Add those workflows before adopting a policy that requires them.
