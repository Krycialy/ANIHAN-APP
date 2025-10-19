-- Migration: Allow NULL email in password_reset_codes for phone-only users
-- Date: 2025-10-19
-- Purpose: Support password reset for users with phone numbers but no email

-- Step 1: Allow NULL email (currently NOT NULL)
ALTER TABLE password_reset_codes 
ALTER COLUMN email DROP NOT NULL;

-- Step 2: Add constraint to ensure at least one identifier (email OR phone_number) exists
-- This prevents rows with both NULL values
ALTER TABLE password_reset_codes 
ADD CONSTRAINT check_email_or_phone 
CHECK (email IS NOT NULL OR phone_number IS NOT NULL);

-- Step 3: Create index on phone_number for faster lookups
-- Only indexes rows where phone_number is not NULL (partial index)
CREATE INDEX IF NOT EXISTS idx_password_reset_codes_phone 
ON password_reset_codes(phone_number) 
WHERE phone_number IS NOT NULL;

-- Step 4: Verify the changes
-- This query should show email as nullable
-- Run this to confirm: SELECT column_name, is_nullable FROM information_schema.columns WHERE table_name = 'password_reset_codes';
