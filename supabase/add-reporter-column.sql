-- Add reporter_user_id column to store_reports table
-- This will allow users to track the status of reports they submitted

ALTER TABLE store_reports 
ADD COLUMN IF NOT EXISTS reporter_user_id uuid REFERENCES users(id);

-- Add index for faster queries
CREATE INDEX IF NOT EXISTS idx_store_reports_reporter_user_id 
ON store_reports(reporter_user_id);
