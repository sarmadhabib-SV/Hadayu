import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const CACHE_KEY_PREFIX = 'hadayu_place_cache_';
const LAST_LABEL_KEY = 'hadayu_last_label';
const CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

interface CachedPlace {
  label: string;
  precision: 'exact' | 'approx' | 'unknown';
  ts: number;
}

const getCacheKey = (lat: number, lon: number): string => {
  // Round to 3 decimals (~100m precision)
  const roundedLat = lat.toFixed(3);
  const roundedLon = lon.toFixed(3);
  return `${CACHE_KEY_PREFIX}${roundedLat},${roundedLon}`;
};

const getCachedPlace = async (lat: number, lon: number): Promise<CachedPlace | null> => {
  try {
    const key = getCacheKey(lat, lon);
    const cached = await AsyncStorage.getItem(key);
    if (!cached) return null;

    const data: CachedPlace = JSON.parse(cached);
    const age = Date.now() - data.ts;

    if (age > CACHE_TTL_MS) {
      // Expired, remove it
      await AsyncStorage.removeItem(key);
      return null;
    }

    return data;
  } catch (error) {
    console.error('Error reading place cache:', error);
    return null;
  }
};

const saveCachedPlace = async (lat: number, lon: number, label: string, precision: 'exact' | 'approx' | 'unknown'): Promise<void> => {
  try {
    const key = getCacheKey(lat, lon);
    const data: CachedPlace = { label, precision, ts: Date.now() };
    await AsyncStorage.setItem(key, JSON.stringify(data));
    // Also store as last label for quick display
    await AsyncStorage.setItem(LAST_LABEL_KEY, label);
  } catch (error) {
    console.error('Error saving place cache:', error);
  }
};

const getLastLabel = async (): Promise<string | null> => {
  try {
    return await AsyncStorage.getItem(LAST_LABEL_KEY);
  } catch (error) {
    return null;
  }
};

const buildPlaceLabel = (address: Location.LocationGeocodedAddress): { label: string; precision: 'exact' | 'approx' | 'unknown' } | null => {
  const parts: string[] = [];

  // Try city first, then district, subregion, or region (in priority order)
  const locality = address.city || address.district || address.subregion || address.region;
  if (locality && locality.trim()) {
    parts.push(locality.trim());
  }

  // Try region/state (if different from locality and not already added)
  const region = address.region;
  if (region && region.trim() && region !== locality && !parts.includes(region.trim())) {
    parts.push(region.trim());
  }

  // Try country
  const country = address.country;
  if (country && country.trim() && !parts.includes(country.trim())) {
    parts.push(country.trim());
  }

  // If we have at least city/locality + region/state or country, it's exact
  if (parts.length >= 2) {
    return { label: parts.join(', '), precision: 'exact' };
  } else if (parts.length === 1) {
    // Single part could be exact if it's a well-known city, but mark as approx to be safe
    return { label: parts[0], precision: 'approx' };
  }

  // Try to build from any available fields
  const allFields = [
    address.street,
    address.streetNumber,
    address.postalCode,
    address.name,
    address.city,
    address.district,
    address.subregion,
    address.region,
    address.country,
  ].filter((f): f is string => f !== null && f !== undefined && f.trim() !== '');

  if (allFields.length > 0) {
    // Use first meaningful field
    return { label: allFields[0].trim(), precision: 'approx' };
  }

  return null;
};

// Web-compatible reverse geocoding using OpenStreetMap Nominatim
// Note: Nominatim requires 1 second delay between requests
let lastNominatimRequest = 0;

const reverseGeocodeWeb = async (lat: number, lon: number): Promise<{ label: string; precision: 'exact' | 'approx' | 'unknown' } | null> => {
  try {
    // Respect Nominatim's rate limit (1 request per second)
    const now = Date.now();
    const timeSinceLastRequest = now - lastNominatimRequest;
    if (timeSinceLastRequest < 1000) {
      await new Promise(resolve => setTimeout(resolve, 1000 - timeSinceLastRequest));
    }
    lastNominatimRequest = Date.now();
    
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=18&addressdetails=1`;
    console.log('Fetching from Nominatim:', url);
    
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Hadayu/1.0', // Required by Nominatim
        'Accept-Language': 'en',
      },
    });
    
    if (!response.ok) {
      console.error('Nominatim API error:', response.status, response.statusText);
      const text = await response.text();
      console.error('Response body:', text);
      return null;
    }
    
    const data = await response.json();
    console.log('Nominatim response:', JSON.stringify(data, null, 2));
    
    if (data && data.address) {
      const addr = data.address;
      const parts: string[] = [];
      
      // Build label from address components (prioritize city/town/village)
      if (addr.city || addr.town || addr.village) {
        parts.push(addr.city || addr.town || addr.village);
      } else if (addr.municipality || addr.county) {
        parts.push(addr.municipality || addr.county);
      } else if (addr.suburb || addr.neighbourhood) {
        parts.push(addr.suburb || addr.neighbourhood);
      }
      
      // Add state/region
      if (addr.state || addr.region) {
        const state = addr.state || addr.region;
        if (state && !parts.includes(state)) {
          parts.push(state);
        }
      }
      
      // Add country
      if (addr.country) {
        if (!parts.includes(addr.country)) {
          parts.push(addr.country);
        }
      }
      
      if (parts.length >= 2) {
        const label = parts.join(', ');
        console.log('Built label from address:', label);
        return { label, precision: 'exact' };
      } else if (parts.length === 1) {
        console.log('Built label (approx):', parts[0]);
        return { label: parts[0], precision: 'approx' };
      }
      
      // Fallback to display_name if available
      if (data.display_name) {
        console.log('Using display_name:', data.display_name);
        // Extract city, state from display_name
        const displayParts = data.display_name.split(',');
        if (displayParts.length >= 2) {
          return { label: displayParts.slice(0, 2).join(', ').trim(), precision: 'exact' };
        }
        return { label: displayParts[0].trim(), precision: 'approx' };
      }
    }
    
    console.warn('Nominatim returned data but no usable address');
    return null;
  } catch (error) {
    console.error('Error with Nominatim reverse geocode:', error);
    return null;
  }
};

const reverseGeocodeWithRetry = async (lat: number, lon: number): Promise<{ label: string; precision: 'exact' | 'approx' | 'unknown' } | null> => {
  // On web, use Nominatim API
  if (Platform.OS === 'web') {
    console.log('Using Nominatim for web reverse geocode');
    const delays = [600, 1200, 2000];
    
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        console.log(`Nominatim attempt ${attempt + 1}/3 for ${lat}, ${lon}`);
        const result = await reverseGeocodeWeb(lat, lon);
        if (result) {
          console.log('Nominatim success:', result);
          return result;
        }
        
        if (attempt < 2) {
          console.log(`Waiting ${delays[attempt]}ms before retry...`);
          await new Promise(resolve => setTimeout(resolve, delays[attempt]));
        }
      } catch (error) {
        console.error(`Error with Nominatim (attempt ${attempt + 1}):`, error);
        if (attempt < 2) {
          await new Promise(resolve => setTimeout(resolve, delays[attempt]));
        }
      }
    }
    
    return null;
  }
  
  // On native, use expo-location
  const delays = [600, 1200, 2000]; // ms
  
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      console.log(`Reverse geocode attempt ${attempt + 1}/3 for ${lat}, ${lon}`);
      const results = await Location.reverseGeocodeAsync({
        latitude: lat,
        longitude: lon,
      });

      console.log(`Reverse geocode returned ${results.length} results`);
      
      if (results.length > 0) {
        console.log('First result:', JSON.stringify(results[0], null, 2));
        const result = buildPlaceLabel(results[0]);
        if (result) {
          console.log('Built label:', result);
          return result;
        } else {
          console.warn('buildPlaceLabel returned null for result:', results[0]);
        }
      } else {
        console.warn('Reverse geocode returned empty results array');
      }

      // If not last attempt, wait before retrying
      if (attempt < 2) {
        console.log(`Waiting ${delays[attempt]}ms before retry...`);
        await new Promise(resolve => setTimeout(resolve, delays[attempt]));
      }
    } catch (error) {
      console.error(`Error reverse geocoding (attempt ${attempt + 1}):`, error);
      // If not last attempt, wait before retrying
      if (attempt < 2) {
        await new Promise(resolve => setTimeout(resolve, delays[attempt]));
      }
    }
  }

  console.error('All reverse geocode attempts failed');
  return null;
};

export interface PlaceLabelResult {
  label: string;
  precision: 'exact' | 'approx' | 'unknown';
}

export const getPlaceLabel = async (lat: number, lon: number, forceRefresh: boolean = false): Promise<PlaceLabelResult> => {
  // Check cache first (unless forcing refresh)
  if (!forceRefresh) {
    const cached = await getCachedPlace(lat, lon);
    if (cached && cached.label !== 'Near you' && cached.precision !== 'unknown') {
      // Only return cached if it's a real location, not a fallback
      return { label: cached.label, precision: cached.precision };
    }
    // If cached value is "Near you", clear it and try again
    if (cached && cached.label === 'Near you') {
      const key = getCacheKey(lat, lon);
      await AsyncStorage.removeItem(key);
    }
  }

  // Try reverse geocoding with retry
  console.log('Attempting reverse geocode for:', lat, lon);
  const result = await reverseGeocodeWithRetry(lat, lon);

  if (result && result.precision !== 'unknown') {
    // Only cache successful results (exact or approx)
    await saveCachedPlace(lat, lon, result.label, result.precision);
    console.log('Reverse geocode success:', result.label);
    return result;
  }

  // If we got a result but it's unknown, try to build a better label from what we have
  if (result && result.precision === 'unknown') {
    // Don't cache unknown results, but return them
    return result;
  }

  // Last resort: try one more time with a longer delay
  console.log('Reverse geocode failed, retrying with longer delay...');
  await new Promise(resolve => setTimeout(resolve, 2000));
  const retryResult = await reverseGeocodeWithRetry(lat, lon);
  
  if (retryResult && retryResult.precision !== 'unknown') {
    await saveCachedPlace(lat, lon, retryResult.label, retryResult.precision);
    console.log('Reverse geocode success on retry:', retryResult.label);
    return retryResult;
  }

  // Fallback - but don't cache it
  console.warn('Reverse geocode failed after all retries, returning "Near you"');
  return { label: 'Near you', precision: 'unknown' };
};

export const getLastPlaceLabel = async (): Promise<string | null> => {
  return await getLastLabel();
};
