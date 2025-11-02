-- Add certificate_type column to store-owner table
-- This stores the type of ID/certificate uploaded by sellers

ALTER TABLE "store-owner" 
ADD COLUMN IF NOT EXISTS certificate_type TEXT NULL;

-- Add a comment to document the column
COMMENT ON COLUMN "store-owner".certificate_type IS 'Type of certificate uploaded: Indigency, RSBSA, BIR, or Barangay Certificate';
