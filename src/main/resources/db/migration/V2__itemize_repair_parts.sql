CREATE TABLE estimate_parts (
 job_id BIGINT NOT NULL REFERENCES work_orders(id),
 line_number INTEGER NOT NULL CHECK(line_number>0),
 part_id BIGINT NOT NULL REFERENCES parts(id),
 part_name VARCHAR(100) NOT NULL,
 quantity INTEGER NOT NULL CHECK(quantity>0),
 unit_cents BIGINT NOT NULL CHECK(unit_cents>=0),
 PRIMARY KEY(job_id,line_number),
 UNIQUE(job_id,part_id)
);

CREATE TABLE invoice_parts (
 invoice_id BIGINT NOT NULL REFERENCES invoices(id),
 line_number INTEGER NOT NULL CHECK(line_number>0),
 part_name VARCHAR(100) NOT NULL,
 quantity INTEGER NOT NULL CHECK(quantity>0),
 unit_cents BIGINT NOT NULL CHECK(unit_cents>=0),
 PRIMARY KEY(invoice_id,line_number)
);

INSERT INTO estimate_parts(job_id,line_number,part_id,part_name,quantity,unit_cents)
 SELECT id,1,part_id,part_name,part_quantity,part_unit_cents FROM work_orders WHERE part_id IS NOT NULL;

INSERT INTO invoice_parts(invoice_id,line_number,part_name,quantity,unit_cents)
 SELECT id,1,part_name,part_quantity,part_unit_cents FROM invoices WHERE part_quantity>0;

-- Existing columns remain for an additive migration. New invoices store their lines in invoice_parts.
ALTER TABLE invoices ALTER COLUMN part_name SET DEFAULT '';
ALTER TABLE invoices ALTER COLUMN part_quantity SET DEFAULT 0;
ALTER TABLE invoices ALTER COLUMN part_unit_cents SET DEFAULT 0;
