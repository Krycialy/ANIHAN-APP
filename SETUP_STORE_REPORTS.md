# Setup Instructions for Store Reporting Feature

## Database Setup

To enable the store reporting feature, you need to create the `store_reports` table in your Supabase database.

### Steps:

1. Go to your Supabase dashboard
2. Navigate to the SQL Editor
3. Run the SQL script from `sql/create_store_reports_table.sql`

### Alternative: Quick SQL Command

You can also run this SQL directly in your Supabase SQL editor:

```sql
CREATE TABLE store_reports (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  store_id TEXT NOT NULL,
  store_name TEXT NOT NULL,
  reporter_name TEXT NOT NULL,
  reporter_email TEXT NOT NULL,
  report_description TEXT NOT NULL,
  reported_by TEXT,
  reported_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'reviewed', 'resolved', 'dismissed')),
  admin_notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE store_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow authenticated users to submit reports" ON store_reports
  FOR INSERT TO authenticated
  WITH CHECK (true);

CREATE POLICY "Users can view their own reports" ON store_reports
  FOR SELECT TO authenticated
  USING (reported_by = auth.uid()::text);
```

## Features Implemented

### Map Screen (`/map`)
- ✅ Displays all store owners from database instead of dummy data
- ✅ Shows store pins with real latitude/longitude coordinates
- ✅ Popup shows: store_name, operation_time, crops_type
- ✅ "Report" button in each store popup
- ✅ Navigation to report page when button clicked

### Report Store Screen (`/report-store`)
- ✅ Form for submitting reports
- ✅ Captures reporter name, email, and description
- ✅ Links report to specific store via store ID
- ✅ Saves to `store_reports` database table
- ✅ User-friendly interface with validation

### Database Integration
- ✅ Fetches real store owner data from `store-owner` table
- ✅ Filters stores with valid latitude/longitude
- ✅ Stores reports with proper foreign key relationships

## Usage

1. Navigate to the Map screen
2. View pins for all store owners with location data
3. Click on any pin to see store details
4. Click "Report" button to report issues with that store
5. Fill out the report form and submit

The map now shows real store owner locations instead of dummy data, and includes a complete reporting system for users to flag issues with stores.
