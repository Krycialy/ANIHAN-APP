-- Add ID Type and Location columns to users table
-- Run this in your Supabase SQL Editor

-- Add id_type column (to store which type of ID was uploaded)
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS id_type TEXT NULL;

-- Add latitude column (for shipping fee calculation)
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION NULL;

-- Add longitude column (for shipping fee calculation)
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION NULL;

-- Add comments for documentation
COMMENT ON COLUMN users.id_type IS 'Type of ID uploaded: National ID, TIN ID, Passport, Driver''s License, or Voter''s ID';
COMMENT ON COLUMN users.latitude IS 'Latitude coordinate of user location for shipping fee calculation';
COMMENT ON COLUMN users.longitude IS 'Longitude coordinate of user location for shipping fee calculation';

-- Optional: Create index on location columns for faster queries
CREATE INDEX IF NOT EXISTS idx_users_location ON users(latitude, longitude);

-- Optional: Add constraint to ensure both coordinates are set together
ALTER TABLE users 
ADD CONSTRAINT check_coordinates 
CHECK (
  (latitude IS NULL AND longitude IS NULL) OR 
  (latitude IS NOT NULL AND longitude IS NOT NULL)
);

-- Verify the changes
SELECT column_name, data_type, is_nullable 
FROM information_schema.columns 
WHERE table_name = 'users' 
AND column_name IN ('id_type', 'latitude', 'longitude');
