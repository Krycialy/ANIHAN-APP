# Database Schema Update for Return Requests

## Table: `return_requests`

### New Column to Add

You need to add a new column to store the proof image as base64:

```sql
-- Add proof_image column to return_requests table
ALTER TABLE return_requests
ADD COLUMN proof_image TEXT;
```

### Complete Table Schema (for reference)

Your `return_requests` table should have the following structure:

```sql
CREATE TABLE IF NOT EXISTS return_requests (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  refund_amount DECIMAL(10, 2) NOT NULL,
  proof_image TEXT,  -- NEW COLUMN: Base64 encoded image
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

### Column Details

- **Column Name:** `proof_image`
- **Data Type:** `TEXT`
- **Nullable:** Yes (optional)
- **Description:** Stores the proof image as a base64-encoded string
- **Usage:** Contains images of damaged products, receipts, or other proof for return/refund requests

### Migration SQL

If you're using Supabase or PostgreSQL, run this migration:

```sql
-- Step 1: Add the column
ALTER TABLE return_requests
ADD COLUMN IF NOT EXISTS proof_image TEXT;

-- Step 2: Add a comment for documentation
COMMENT ON COLUMN return_requests.proof_image IS 'Base64 encoded proof image for return/refund request';
```

### Indexes (Optional but Recommended)

If you want to optimize queries:

```sql
-- Add index on order_id if not already present
CREATE INDEX IF NOT EXISTS idx_return_requests_order_id ON return_requests(order_id);

-- Add index on user_id if not already present
CREATE INDEX IF NOT EXISTS idx_return_requests_user_id ON return_requests(user_id);

-- Add index on status for filtering
CREATE INDEX IF NOT EXISTS idx_return_requests_status ON return_requests(status);
```

### How to Apply in Supabase

1. Go to your Supabase project dashboard
2. Navigate to **SQL Editor**
3. Create a new query
4. Paste the migration SQL:
   ```sql
   ALTER TABLE return_requests
   ADD COLUMN IF NOT EXISTS proof_image TEXT;
   ```
5. Click **Run** or press `Ctrl+Enter`

### Verification

After running the migration, verify the column was added:

```sql
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'return_requests'
ORDER BY ordinal_position;
```

You should see `proof_image` listed with type `TEXT` and `is_nullable = YES`.

---

## What Changed in the App

The return-refund screen now includes:

1. **Image Picker**: Users can select an image from their gallery
2. **Image Preview**: Shows the selected image before submission
3. **Remove Image**: Users can remove and reselect the image
4. **Validation**: Proof image is required before submitting a return request
5. **Base64 Storage**: Images are converted to base64 and stored in the database

### New Dependencies Used

- `expo-image-picker`: For selecting images from the device gallery
- Base64 encoding: Built-in with expo-image-picker

No additional npm packages need to be installed as `expo-image-picker` is part of the Expo SDK.
