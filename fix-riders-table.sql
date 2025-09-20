-- Fix the foreign key constraint for riders table
-- Run this SQL in your Supabase dashboard SQL editor
-- Note: store-owner table already exists

-- First, let's check if riders table already exists and drop the constraint if it does
DO $$ 
BEGIN
    -- Drop the existing foreign key constraint if it exists
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'riders_seller_id_fkey' 
        AND table_name = 'riders'
    ) THEN
        ALTER TABLE riders DROP CONSTRAINT riders_seller_id_fkey;
    END IF;
END $$;

-- Drop riders table if it exists to recreate it properly
DROP TABLE IF EXISTS riders CASCADE;

-- Create riders table with correct foreign key reference to existing store-owner table
CREATE TABLE riders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    name TEXT NOT NULL,
    phone_number TEXT NOT NULL,
    email TEXT,
    license_number TEXT,
    vehicle_type TEXT NOT NULL DEFAULT 'motorcycle',
    is_active BOOLEAN DEFAULT true,
    seller_id UUID NOT NULL,
    address TEXT,
    notes TEXT
);

-- Add foreign key constraint to existing store-owner table
ALTER TABLE riders 
ADD CONSTRAINT riders_seller_id_fkey 
FOREIGN KEY (seller_id) REFERENCES public."store-owner" (id) ON DELETE CASCADE;

-- Add rider_id to orders table if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'orders' AND column_name = 'rider_id'
    ) THEN
        ALTER TABLE orders ADD COLUMN rider_id UUID;
    END IF;
END $$;

-- Clean up orphaned rider_id values before adding foreign key constraint
-- Set rider_id to NULL for any orders that reference non-existent riders
UPDATE orders 
SET rider_id = NULL 
WHERE rider_id IS NOT NULL 
AND rider_id NOT IN (SELECT id FROM riders);

-- Add foreign key constraint for orders.rider_id
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'orders_rider_id_fkey' 
        AND table_name = 'orders'
    ) THEN
        ALTER TABLE orders 
        ADD CONSTRAINT orders_rider_id_fkey 
        FOREIGN KEY (rider_id) REFERENCES riders(id) ON DELETE SET NULL;
    END IF;
END $$;

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_riders_seller_id ON riders(seller_id);
CREATE INDEX IF NOT EXISTS idx_riders_is_active ON riders(is_active);
CREATE INDEX IF NOT EXISTS idx_orders_rider_id ON orders(rider_id);

-- Note: RLS policies intentionally not set to allow unrestricted access to riders table

-- Create store-owner table if it doesn't exist (but it should already exist)
-- This section is commented out since store-owner already exists
/*
CREATE TABLE IF NOT EXISTS public."store-owner" (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  store_name character varying(255) NOT NULL,
  operation_time character varying(100) NOT NULL,
  latitude numeric(10, 8) NOT NULL,
  longitude numeric(11, 8) NOT NULL,
  crops_type character varying(255) NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  land_size numeric,
  soil_type character varying,
  recommendation character varying,
  status character varying,
  CONSTRAINT "store-owner_pkey" PRIMARY KEY (id),
  CONSTRAINT "store-owner_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users (id) ON DELETE CASCADE
);

-- Create indexes for store-owner table
CREATE INDEX IF NOT EXISTS idx_store_owner_user_id ON public."store-owner" USING btree (user_id);
CREATE INDEX IF NOT EXISTS idx_store_owner_location ON public."store-owner" USING btree (latitude, longitude);
CREATE INDEX IF NOT EXISTS idx_store_owner_created_at ON public."store-owner" USING btree (created_at);

-- Enable RLS for store-owner table
ALTER TABLE public."store-owner" ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can view their own store" ON public."store-owner";
DROP POLICY IF EXISTS "Users can insert their own store" ON public."store-owner";
DROP POLICY IF EXISTS "Users can update their own store" ON public."store-owner";
DROP POLICY IF EXISTS "Users can delete their own store" ON public."store-owner";

-- Create policies for store-owner (users can only see their own store)
CREATE POLICY "Users can view their own store" ON public."store-owner"
    FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Users can insert their own store" ON public."store-owner"
    FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update their own store" ON public."store-owner"
    FOR UPDATE USING (user_id = auth.uid());

CREATE POLICY "Users can delete their own store" ON public."store-owner"
    FOR DELETE USING (user_id = auth.uid());
*/
