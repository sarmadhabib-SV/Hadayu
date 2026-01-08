import { Platform } from 'react-native';

export interface CityResult {
  name: string;
  country?: string;
  latitude: number;
  longitude: number;
  displayName: string;
}

// Forward geocoding using Nominatim
export const searchCities = async (query: string): Promise<CityResult[]> => {
  if (!query || query.trim().length < 2) {
    return [];
  }

  try {
    // Use Nominatim with better search parameters
    // Use 'q' parameter for flexible matching - Nominatim handles partial matches well
    const trimmedQuery = query.trim();
    
    const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(trimmedQuery)}&limit=20&addressdetails=1&extratags=1&dedupe=1`;
    
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Hadayu/1.0',
      },
    });

    if (!response.ok) {
      return [];
    }

    const data = await response.json();
    
    // Process and rank results
    const results = data
      .map((item: any) => {
        const city = item.address?.city || item.address?.town || item.address?.village || item.address?.municipality || '';
        const country = item.address?.country || '';
        const state = item.address?.state || item.address?.region || '';
        const name = item.name || city || '';
        
        // Build display name
        let displayName = name;
        if (city && name !== city) {
          displayName = `${city}, ${state || country || ''}`.replace(/,\s*$/, '');
        } else if (city) {
          displayName = city;
          if (state) displayName += `, ${state}`;
          if (country && state !== country) displayName += `, ${country}`;
        } else if (name) {
          displayName = name;
          if (country) displayName += `, ${country}`;
        }
        
        return {
          name: city || name || '',
          country: country,
          latitude: parseFloat(item.lat),
          longitude: parseFloat(item.lon),
          displayName: displayName.trim() || item.display_name || '',
          importance: item.importance || 0, // Nominatim importance score
        };
      })
      .filter((item: CityResult & { importance?: number }) => item.name || item.displayName)
      // Sort by importance (higher is better) and then alphabetically
      .sort((a: CityResult & { importance?: number }, b: CityResult & { importance?: number }) => {
        if (b.importance !== undefined && a.importance !== undefined) {
          return b.importance - a.importance;
        }
        return a.displayName.localeCompare(b.displayName);
      })
      .slice(0, 12) // Limit to top 12 for better variety
      .map(({ importance, ...rest }: CityResult & { importance?: number }) => rest); // Remove importance from final result

    return results as CityResult[];
  } catch (error) {
    console.error('Error searching cities:', error);
    return [];
  }
};

