# Quick Start: Apply Password Reset Database Changes

## IMPORTANT: Run this migration BEFORE testing phone-only password reset!

### Option 1: Using Supabase Dashboard (Recommended)

1. Go to your Supabase Dashboard: https://app.supabase.com
2. Select your project
3. Click on "SQL Editor" in the left sidebar
4. Click "New Query"
5. Copy and paste this SQL:

```sql
-- Allow NULL email in password_reset_codes
ALTER TABLE password_reset_codes 
ALTER COLUMN email DROP NOT NULL;

-- Ensure at least one identifier exists
ALTER TABLE password_reset_codes 
ADD CONSTRAINT check_email_or_phone 
CHECK (email IS NOT NULL OR phone_number IS NOT NULL);

-- Create index for phone lookups
CREATE INDEX IF NOT EXISTS idx_password_reset_codes_phone 
ON password_reset_codes(phone_number) 
WHERE phone_number IS NOT NULL;
```

6. Click "Run" or press `Ctrl+Enter`
7. Verify success message appears

### Option 2: Using Supabase CLI

```bash
# Navigate to your project
cd "c:\Users\Ken Ryan\anihan-app"

# Apply the migration
supabase db push
```

### Option 3: Using Direct SQL File

If you have the migration file in `supabase/migrations/`:

```bash
psql -h <your-supabase-host> -U postgres -d postgres -f supabase/migrations/20251019_allow_null_email_password_reset.sql
```

---

## Verify Migration Success

Run this query to verify the changes:

```sql
SELECT 
    column_name, 
    is_nullable, 
    data_type 
FROM information_schema.columns 
WHERE table_name = 'password_reset_codes' 
ORDER BY ordinal_position;
```

**Expected Result:**
- `email` column should show `is_nullable = 'YES'`
- `phone_number` column should show `is_nullable = 'YES'`
- Constraint `check_email_or_phone` should exist

---

## Test After Migration

1. **Test phone-only user password reset**:
   - Go to forgot password screen
   - Enter a phone number (format: 09XXXXXXXXX)
   - Verify code appears in modal
   - Copy and paste code
   - Reset password successfully

2. **Test email user password reset**:
   - Go to forgot password screen
   - Enter an email address
   - Verify code sent to email
   - Verify code also shown in modal
   - Reset password successfully

---

## Rollback (If Needed)

If you need to rollback the changes:

```sql
-- Remove the constraint
ALTER TABLE password_reset_codes 
DROP CONSTRAINT IF EXISTS check_email_or_phone;

-- Make email NOT NULL again
ALTER TABLE password_reset_codes 
ALTER COLUMN email SET NOT NULL;

-- Remove the index
DROP INDEX IF EXISTS idx_password_reset_codes_phone;
```

**⚠️ Warning**: Only rollback if necessary, as this will break phone-only password reset functionality.

---

## Troubleshooting

### Error: "column email contains null values"
This means there are already NULL emails in the table. Clean them up first:
```sql
DELETE FROM password_reset_codes WHERE email IS NULL;
```
Then run the migration again.

### Error: "constraint already exists"
The constraint was already added. Check if it's working:
```sql
SELECT conname FROM pg_constraint WHERE conname = 'check_email_or_phone';
```

### Error: "index already exists"
The index was already created. Verify it exists:
```sql
SELECT indexname FROM pg_indexes WHERE indexname = 'idx_password_reset_codes_phone';
```

---

## Status Check

After running the migration, update this checklist:

- [ ] Migration SQL executed successfully
- [ ] Verified email column is nullable
- [ ] Verified check constraint exists
- [ ] Verified index exists
- [ ] Tested phone-only password reset
- [ ] Tested email password reset
- [ ] No errors in application logs

---

**Ready to apply?** Run the SQL in your Supabase Dashboard now! ✅
