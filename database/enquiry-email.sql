CREATE TABLE enquiry_email (
    reference TEXT PRIMARY KEY REFERENCES enquiries(reference) ON DELETE CASCADE,
    retry_after INTEGER NOT NULL DEFAULT 0,
    sent_at TEXT
) STRICT;

CREATE INDEX enquiry_email_pending ON enquiry_email(retry_after) WHERE sent_at IS NULL;

CREATE TRIGGER enqueue_enquiry_email AFTER INSERT ON enquiries
BEGIN
    INSERT INTO enquiry_email (reference) VALUES (NEW.reference);
END;
