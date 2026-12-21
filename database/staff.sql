ALTER TABLE enquiries ADD COLUMN staff_note TEXT NOT NULL DEFAULT '';
CREATE TABLE academy_records (
    kind TEXT NOT NULL,
    id TEXT NOT NULL,
    detail TEXT NOT NULL CHECK (json_valid(detail)),
    PRIMARY KEY (kind, id)
) STRICT;
