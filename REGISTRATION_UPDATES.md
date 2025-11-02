# Registration Form Updates - ID Type & Location Features

## Summary of Changes

### 1. **ID Type Selection Dropdown**
- Added dropdown to select ID type when uploading identification document
- Available options:
  - National ID
  - TIN ID
  - Passport
  - Driver's License
  - Voter's ID

### 2. **Map Location Picker**
- Added map picker for users to pin their exact location
- Stores latitude and longitude coordinates
- Purpose: Calculate accurate shipping fees based on distance
- Features:
  - "Use Current Location" button (requires location permission)
  - Sample location setter for demo purposes
  - Displays coordinates after selection

## Database Schema Changes

### New Columns Added to `users` Table:

```sql
-- ID Type column
id_type TEXT NULL
-- Stores: 'National ID', 'TIN ID', 'Passport', 'Driver's License', or 'Voter's ID'

-- Location coordinates
latitude DOUBLE PRECISION NULL
longitude DOUBLE PRECISION NULL
-- Both coordinates must be set together or both NULL
```

### How to Apply Database Changes:

1. Open your Supabase Dashboard
2. Go to SQL Editor
3. Run the SQL file: `supabase/add-id-type-and-location-columns.sql`
4. This will add the 3 new columns to your users table

## Files Modified

### `app/register.tsx`
**Added:**
- State variables for `idType`, `latitude`, `longitude`
- ID type dropdown modal
- Map picker modal (with demo implementation)
- Validation for both new fields
- Updated database insert to include new fields

**UI Changes:**
- ID Type dropdown appears after certificate upload
- Map picker button with location icon
- Shows coordinates after location is pinned
- Both fields are required (marked with *)

## Validation Rules

Both fields are now **required** during registration:
1. User must select an ID type from dropdown
2. User must pin their location on the map
3. Registration will not proceed without these fields

## Next Steps for Production

### Map Integration (Current = Demo)
To use a real map in production, you'll need to integrate a mapping library:

**Option 1: Google Maps**
```bash
npx expo install react-native-maps
```

**Option 2: Mapbox**
```bash
npx expo install @rnmapbox/maps
```

**Option 3: Expo Location (for coordinates only)**
```bash
npx expo install expo-location
```

### Sample Implementation with Expo Location:
```typescript
import * as Location from 'expo-location';

const getCurrentLocation = async () => {
  let { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') {
    showAlert('Permission denied', 'Cannot access location');
    return;
  }

  let location = await Location.getCurrentPositionAsync({});
  setLatitude(location.coords.latitude);
  setLongitude(location.coords.longitude);
};
```

## Usage Example

After a user registers with these new fields, their data will include:

```json
{
  "full_name": "Juan Dela Cruz",
  "phone_number": "+639123456789",
  "id_type": "National ID",
  "latitude": 13.7565,
  "longitude": 121.0583,
  ...other fields
}
```

## Shipping Fee Calculation

With latitude and longitude stored, you can now:

1. **Calculate distance** between seller and buyer using Haversine formula
2. **Set shipping rates** based on distance brackets:
   - 0-5km: ₱50
   - 5-10km: ₱80
   - 10-20km: ₱120
   - 20km+: ₱150

3. **Example distance calculation function:**
```typescript
function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c; // Distance in km
}
```

## Testing

1. Run the SQL migration in Supabase
2. Test registration flow with new fields
3. Verify ID type dropdown works
4. Test location picker (currently uses demo/sample data)
5. Check database to confirm new columns are populated

## Notes

- The current map picker is a **placeholder/demo** implementation
- In production, integrate a proper map library for better UX
- Location coordinates will be used for calculating shipping fees
- ID type helps with verification and compliance
