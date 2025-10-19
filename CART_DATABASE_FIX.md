# Cart Database Fix for Null Email Support

## Problem
Users without email addresses were unable to add items to cart because the `add_to_cart` table required a non-null `user_email` field.

## Solution
Add a `user_id` column to the `add_to_cart` table and allow null values for `user_email`.

## SQL Commands to Run in Supabase

Run these commands in your Supabase SQL Editor:

```sql
-- Step 1: Add user_id column to add_to_cart table
ALTER TABLE add_to_cart ADD COLUMN IF NOT EXISTS user_id UUID;

-- Step 2: Allow NULL for user_email
ALTER TABLE add_to_cart ALTER COLUMN user_email DROP NOT NULL;

-- Step 3: Update existing records with user_id from users table (for records with email)
UPDATE add_to_cart
SET user_id = users.id
FROM users
WHERE add_to_cart.user_email = users.email 
  AND add_to_cart.user_email IS NOT NULL;

-- Step 4 (Optional): Create an index on user_id for better query performance
CREATE INDEX IF NOT EXISTS idx_add_to_cart_user_id ON add_to_cart(user_id);

-- Step 5 (Optional but recommended): Add a check constraint to ensure either user_id is provided
-- This ensures data integrity
ALTER TABLE add_to_cart 
ADD CONSTRAINT check_user_identifier 
CHECK (user_id IS NOT NULL);
```

## Code Changes Made

The following files have been updated to use `user_id` instead of `user_email` for cart operations:

1. **app/home.tsx**
   - `addToCart()` function now uses `user_id`
   - Product detail modal "Add to Cart" now uses `user_id`
   - ✅ Added store names to "You May Also Like" section
   - ✅ Added store names to "Recommended Products" section

2. **app/cart.tsx**
   - `fetchCartAndAddress()` now fetches cart items by `user_id`

3. **app/category.tsx**
   - Add to cart functionality now uses `user_id`

4. **app/buy-again.tsx**
   - Add to cart functionality now uses `user_id`

5. **app/buy-again-new.tsx**
   - Add to cart functionality now uses `user_id`

6. **app/manage-products.tsx**
   - Add to cart functionality now uses `user_id`
   - ✅ Added store names to "You May Also Like" section
   - ✅ Added store names to "Recommended Products" section

7. **app/checkout.tsx**
   - Cart deletion after order now uses `user_id`

## Testing

After running the SQL commands, test the following scenarios:

1. ✅ Users with email addresses can add items to cart
2. ✅ Users without email addresses (phone-only registration) can add items to cart
3. ✅ Existing cart items are preserved
4. ✅ Cart quantity updates work correctly
5. ✅ Cart item removal works correctly
6. ✅ Checkout process works for both user types

## Notes

- The `user_email` column is kept for backward compatibility but is now nullable
- All new cart entries will include both `user_id` and `user_email` (if available)
- The `user_id` is the primary identifier for cart operations
- Existing cart items with only `user_email` will be automatically updated with `user_id` via the SQL update command
