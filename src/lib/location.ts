import * as Location from 'expo-location';
import { LocationData } from '../types';
import { storage } from './storage';

export const requestLocationPermission = async (): Promise<boolean> => {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    return status === 'granted';
  } catch (error) {
    console.error('Error requesting location permission:', error);
    return false;
  }
};

export const getCurrentLocation = async (): Promise<LocationData | null> => {
  try {
    const hasPermission = await requestLocationPermission();
    if (!hasPermission) {
      const lastLocation = await storage.getLastLocation();
      return lastLocation;
    }

    const location = await Location.getCurrentPositionAsync({});
    const { latitude, longitude } = location.coords;

    // Try to get reverse geocode for city/country
    let city: string | undefined;
    let country: string | undefined;

    try {
      const reverseGeocode = await Location.reverseGeocodeAsync({
        latitude,
        longitude,
      });
      if (reverseGeocode.length > 0) {
        city = reverseGeocode[0].city || undefined;
        country = reverseGeocode[0].country || undefined;
      }
    } catch (error) {
      console.error('Error reverse geocoding:', error);
    }

    const locationData: LocationData = {
      latitude,
      longitude,
      city,
      country,
      isAuto: true,
    };

    await storage.saveLastLocation(locationData);
    return locationData;
  } catch (error) {
    console.error('Error getting current location:', error);
    const lastLocation = await storage.getLastLocation();
    return lastLocation;
  }
};

export const validateManualLocation = (latitude: number, longitude: number): boolean => {
  return latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180;
};

