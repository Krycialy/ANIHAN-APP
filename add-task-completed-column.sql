-- Add completed column to add_task table
-- Run this SQL in your Supabase dashboard SQL editor

-- Add completed column to track task completion status
ALTER TABLE add_task 
ADD COLUMN IF NOT EXISTS completed BOOLEAN DEFAULT FALSE;

-- Create index for better performance when filtering by completion status
CREATE INDEX IF NOT EXISTS idx_add_task_completed ON add_task(completed);

-- Create index for user_id and completed combination for efficient queries
CREATE INDEX IF NOT EXISTS idx_add_task_user_completed ON add_task(user_id, completed);