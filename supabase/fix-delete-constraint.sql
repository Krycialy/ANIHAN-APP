-- Fix foreign key constraint to allow product deletion
-- This script will modify the order_items table to handle product deletions properly

-- Step 1: Drop the existing foreign key constraint
ALTER TABLE order_items 
DROP CONSTRAINT IF EXISTS order_items_product_id_fkey;

-- Step 2: Add new foreign key constraint with ON DELETE SET NULL
-- This means when a product is deleted, the product_id in order_items becomes NULL
-- The order history remains, but the product reference is removed
ALTER TABLE order_items
ADD CONSTRAINT order_items_product_id_fkey 
FOREIGN KEY (product_id) 
REFERENCES my_products(id) 
ON DELETE SET NULL;

-- Alternative: If you want to prevent deletion of products with orders entirely:
-- ALTER TABLE order_items
-- ADD CONSTRAINT order_items_product_id_fkey 
-- FOREIGN KEY (product_id) 
-- REFERENCES my_products(id) 
-- ON DELETE RESTRICT;

-- Alternative: If you want to delete order items when product is deleted (NOT RECOMMENDED):
-- ALTER TABLE order_items
-- ADD CONSTRAINT order_items_product_id_fkey 
-- FOREIGN KEY (product_id) 
-- REFERENCES my_products(id) 
-- ON DELETE CASCADE;
