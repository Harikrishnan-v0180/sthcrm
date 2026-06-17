-- M11 extension: Support manual call recording uploads
ALTER TABLE call_logs ADD COLUMN upload_notes TEXT;
