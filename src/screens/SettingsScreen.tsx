import React, { useState, useEffect, useContext, useRef } from 'react';
import {
  ScrollView,
  TextInput,
  Switch,
  Alert,
  ActivityIndicator,
  View,
  Platform,
  TouchableOpacity,
  Modal,
  FlatList,
  Pressable,
  KeyboardAvoidingView,
  Animated,
  PanResponder,
  Dimensions,
  Easing,
  StyleSheet,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Notifications from 'expo-notifications';
import { storage } from '../lib/storage';
import { getCurrentLocation } from '../lib/location';
import { scheduleNotifications, getScheduledNotificationCount } from '../lib/notifications';
import { naflStorage } from '../lib/naflStorage';
import { NaflSettings, DEFAULT_NAFL_SETTINGS } from '../types/nafl';
import {
  Settings,
  School,
  CalculationMethod,
  HighLatitudeRule,
  SuhoorMode,
  IftaarMode,
  TimeFormat,
  LocationData,
} from '../types';
import {
  Screen,
  Container,
  Card,
  Row,
  Spacer,
  SectionHeader,
  SettingRow,
  PrimaryButton,
  SecondaryButton,
  Body,
  Small,
} from '../ui/components';
import { useTheme } from '../ui/useTheme';
import { UISettingsContext } from '../ui/UISettingsProvider';
import { Selector } from '../ui/Selector';
import { ThemeMode, TextSize, ReduceMotion, Haptics } from '../types/ui';
import { searchCities, CityResult } from '../lib/citySearch';
import { getPlaceLabel } from '../lib/geocode';

type LocationMode = 'auto' | 'city' | 'manual';

type NaflPreset = 'default' | 'conservative' | 'minimal';

export default function SettingsScreen() {
  const theme = useTheme();
  const { settings: uiSettings, updateSettings: updateUISettings } = useContext(UISettingsContext);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [locationMode, setLocationMode] = useState<LocationMode>('auto');
  const [citySearchQuery, setCitySearchQuery] = useState('');
  const [citySearchResults, setCitySearchResults] = useState<CityResult[]>([]);
  const [isSearchingCities, setIsSearchingCities] = useState(false);
  const [searchTimeout, setSearchTimeout] = useState<NodeJS.Timeout | null>(null);
  const [currentLocationLabel, setCurrentLocationLabel] = useState<string>('');
  const [naflSettings, setNaflSettings] = useState<NaflSettings | null>(null);
  const [naflPreset, setNaflPreset] = useState<NaflPreset>('default');
  const [showAdvancedNafl, setShowAdvancedNafl] = useState(false);
  const [showAdvancedSection, setShowAdvancedSection] = useState(false);
  const [notificationCount, setNotificationCount] = useState<number>(0);
  const [rescheduling, setRescheduling] = useState(false);
  const [prayerNotificationsEnabled, setPrayerNotificationsEnabled] = useState(false);
  const [naflNotificationsEnabled, setNaflNotificationsEnabled] = useState(false);
  const [prayerNotifsMaster, setPrayerNotifsMaster] = useState<boolean>(false);
  const [prayerNotifs, setPrayerNotifs] = useState({
    fajr: false,
    dhuhr: false,
    asr: false,
    maghrib: false,
    isha: false,
  });
  const [showLocationModal, setShowLocationModal] = useState(false);
  const searchInputRef = useRef<TextInput>(null);
  const sheetAnimation = useRef(new Animated.Value(0)).current;
  const insets = useSafeAreaInsets();
  const screenHeight = Dimensions.get('window').height;

  useEffect(() => {
    loadSettings();
    loadNaflSettings();
    updateNotificationCount();
  }, []);

  useEffect(() => {
    if (settings) {
      setLocationMode(settings.location.isAuto ? 'auto' : 'city');
      if (!settings.location.isAuto) {
        // Set city search query to current location if available
        if (settings.location.city || settings.location.country) {
          setCitySearchQuery([settings.location.city, settings.location.country].filter(Boolean).join(', '));
        }
      }
      updateLocationLabel();
    }
  }, [settings]);

  useEffect(() => {
    if (settings) {
      // Check if any prayer notifications are enabled
      const hasPrayerNotifs = Object.values(settings.notifications).some((v, i) => {
        if (typeof v === 'boolean' && ['enableSuhoor', 'enableIftaar'].includes(Object.keys(settings.notifications)[i])) {
          return v;
        }
        return false;
      });
      setPrayerNotificationsEnabled(hasPrayerNotifs);
    }
  }, [settings]);

  useEffect(() => {
    if (naflSettings) {
      const hasNaflNotifs = Object.values(naflSettings.notifications).some(v => v === true);
      setNaflNotificationsEnabled(hasNaflNotifs);
    }
  }, [naflSettings]);

  const updateLocationLabel = async () => {
    if (!settings) return;
    try {
      const label = await getPlaceLabel(settings.location.latitude, settings.location.longitude);
      setCurrentLocationLabel(label.label);
    } catch (error) {
      setCurrentLocationLabel([settings.location.city, settings.location.country].filter(Boolean).join(', ') || 'Unknown location');
    }
  };

  const updateNotificationCount = async () => {
    const count = await getScheduledNotificationCount();
    setNotificationCount(count);
  };

  const handleRescheduleNotifications = async () => {
    if (!settings) return;
    setRescheduling(true);
    try {
      const schedule = await storage.getSchedule();
      await scheduleNotifications(settings, schedule, naflSettings || undefined);
      await updateNotificationCount();
      Alert.alert('Success', 'Notifications rescheduled successfully');
    } catch (error) {
      console.error('Error rescheduling notifications:', error);
      Alert.alert('Error', 'Failed to reschedule notifications');
    } finally {
      setRescheduling(false);
    }
  };

  const loadNaflSettings = async () => {
    try {
      const loaded = await naflStorage.get();
      setNaflSettings(loaded);
      // Determine preset based on current settings
      if (loaded) {
        const isDefault = loaded.offsets.ishraqStartBufferMin === 15 && loaded.offsets.ishraqEndBufferMin === 60 &&
          loaded.offsets.duhaStartBufferMin === 30 && loaded.offsets.duhaEndBufferMin === 12 &&
          loaded.offsets.tahajjudEndBufferMin === 10 && loaded.offsets.awwabinStartBufferMin === 20 &&
          loaded.offsets.awwabinEndBufferMin === 60;
        const isConservative = loaded.offsets.ishraqStartBufferMin === 20 && loaded.offsets.ishraqEndBufferMin === 70 &&
          loaded.offsets.duhaStartBufferMin === 45 && loaded.offsets.duhaEndBufferMin === 15 &&
          loaded.offsets.tahajjudEndBufferMin === 15 && loaded.offsets.awwabinStartBufferMin === 30 &&
          loaded.offsets.awwabinEndBufferMin === 90;
        const isMinimal = loaded.offsets.ishraqStartBufferMin === 10 && loaded.offsets.ishraqEndBufferMin === 55 &&
          loaded.offsets.duhaStartBufferMin === 20 && loaded.offsets.duhaEndBufferMin === 10 &&
          loaded.offsets.tahajjudEndBufferMin === 5 && loaded.offsets.awwabinStartBufferMin === 15 &&
          loaded.offsets.awwabinEndBufferMin === 45;
        
        if (isDefault) setNaflPreset('default');
        else if (isConservative) setNaflPreset('conservative');
        else if (isMinimal) setNaflPreset('minimal');
        else setNaflPreset('default');
      }
    } catch (error) {
      console.error('Error loading Nafl settings:', error);
    }
  };

  const applyNaflPreset = (preset: NaflPreset) => {
    if (!naflSettings) return;
    
    let offsets = { ...naflSettings.offsets };
    if (preset === 'default') {
      offsets = {
        ishraqStartBufferMin: 15, // 15 mins after sunrise (sun at 4-6 degrees = one spear's height)
        ishraqEndBufferMin: 60, // 60% of sunrise-to-Dhuhr OR 1h 45min before Dhuhr (whichever is earlier)
        duhaStartBufferMin: 30,
        duhaEndBufferMin: 12, // 12 minutes before Dhuhr (avoiding prohibited time at zenith)
        tahajjudEndBufferMin: 10,
        awwabinStartBufferMin: 20,
        awwabinEndBufferMin: 60,
      };
    } else if (preset === 'conservative') {
      offsets = {
        ishraqStartBufferMin: 20,
        ishraqEndBufferMin: 70, // 70% of sunrise-to-Dhuhr OR ~1.5h before Dhuhr (more conservative)
        duhaStartBufferMin: 45,
        duhaEndBufferMin: 15, // 15 minutes before Dhuhr
        tahajjudEndBufferMin: 15,
        awwabinStartBufferMin: 30,
        awwabinEndBufferMin: 90,
      };
    } else if (preset === 'minimal') {
      offsets = {
        ishraqStartBufferMin: 10,
        ishraqEndBufferMin: 55, // 55% of sunrise-to-Dhuhr OR ~2h before Dhuhr (minimal window)
        duhaStartBufferMin: 20,
        duhaEndBufferMin: 10, // 10 minutes before Dhuhr
        tahajjudEndBufferMin: 5,
        awwabinStartBufferMin: 15,
        awwabinEndBufferMin: 45,
      };
    }
    
    const newNafl = { ...naflSettings, offsets };
    saveNaflSettings(newNafl);
    setNaflPreset(preset);
  };

  const saveNaflSettings = async (newNaflSettings: NaflSettings) => {
    try {
      await naflStorage.save(newNaflSettings);
      setNaflSettings(newNaflSettings);
      
      // Reschedule notifications if settings changed
      if (settings) {
        const schedule = await storage.getSchedule();
        await scheduleNotifications(settings, schedule, newNaflSettings);
        await updateNotificationCount();
      }
    } catch (error) {
      console.error('Error saving Nafl settings:', error);
    }
  };

  const loadSettings = async () => {
    try {
      let loaded = await storage.getSettings();
      if (!loaded) {
        const location = await getCurrentLocation();
        if (location) {
          loaded = {
            location,
            school: 'Hanafi',
            calculationMethod: 'Karachi',
            highLatitudeRule: 'Angle Based',
            fastingBoundaries: {
              suhoorMode: 'At Fajr',
              imsakMinutes: 10,
              iftaarMode: 'At Maghrib',
              delayMinutes: 0,
            },
            notifications: {
              enableSuhoor: true,
              enableIftaar: true,
              suhoorLeadMinutes: 30,
              iftaarLeadMinutes: 30,
            },
            timeFormat: '24h',
          };
          await storage.saveSettings(loaded);
        } else {
          setLoading(false);
          return;
        }
      }
      setSettings(loaded);
    } catch (error) {
      console.error('Error loading settings:', error);
    } finally {
      setLoading(false);
    }
  };

  const saveSettings = async (newSettings: Settings) => {
    setSaving(true);
    try {
      await storage.saveSettings(newSettings);
      setSettings(newSettings);
      
      const schedule = await storage.getSchedule();
      await scheduleNotifications(newSettings, schedule, naflSettings || undefined);
      await updateNotificationCount();
    } catch (error) {
      console.error('Error saving settings:', error);
      Alert.alert('Error', 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const handleLocationModeChange = async (mode: LocationMode) => {
    setLocationMode(mode);
    if (mode === 'auto') {
      const location = await getCurrentLocation();
      if (location && settings) {
        const newSettings = { ...settings, location };
        await saveSettings(newSettings);
        await updateLocationLabel();
        setCitySearchQuery('');
        setCitySearchResults([]);
        setShowLocationModal(false);
      } else {
        Alert.alert('Error', 'Could not get location');
      }
    } else if (mode === 'city') {
      // Open location search modal when switching to city mode
      openSheet();
    }
  };

  const closeSheet = () => {
    Animated.timing(sheetAnimation, {
      toValue: 0,
      duration: 250,
      easing: Easing.out(Easing.ease),
      useNativeDriver: true,
    }).start(() => {
      setShowLocationModal(false);
      searchInputRef.current?.blur();
      sheetAnimation.setValue(0);
    });
  };

  const openSheet = () => {
    setShowLocationModal(true);
    // Small delay to ensure modal is mounted
    setTimeout(() => {
      Animated.spring(sheetAnimation, {
        toValue: 1,
        tension: 65,
        friction: 11,
        useNativeDriver: true,
      }).start();
    }, 10);
  };

  // Pan responder for swipe-to-dismiss (only on header/drag handle area)
  const headerPanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gestureState) => {
        return Math.abs(gestureState.dy) > 5 && gestureState.dy > 0;
      },
      onPanResponderMove: (_, gestureState) => {
        if (gestureState.dy > 0) {
          sheetAnimation.setValue(1 - gestureState.dy / screenHeight);
        }
      },
      onPanResponderRelease: (_, gestureState) => {
        if (gestureState.dy > 100 || gestureState.vy > 0.5) {
          closeSheet();
        } else {
          Animated.spring(sheetAnimation, {
            toValue: 1,
            tension: 65,
            friction: 11,
            useNativeDriver: true,
          }).start();
        }
      },
    })
  ).current;

  useEffect(() => {
    if (showLocationModal) {
      openSheet();
    } else {
      sheetAnimation.setValue(0);
    }
  }, [showLocationModal]);

  const handleCitySelect = async (city: CityResult) => {
    if (!settings) return;
    const location: LocationData = {
      latitude: city.latitude,
      longitude: city.longitude,
      city: city.name,
      country: city.country,
      isAuto: false,
    };
    const newSettings = { ...settings, location };
    await saveSettings(newSettings);
    setLocationMode('city');
    setCitySearchQuery(city.displayName);
    setCitySearchResults([]);
    closeSheet();
    await updateLocationLabel();
  };

  const handleClearSearch = () => {
    setCitySearchQuery('');
    setCitySearchResults([]);
    searchInputRef.current?.focus();
  };

  // Highlight matching text in results - returns parts for rendering
  const highlightMatch = (text: string, query: string): { before: string; match: string; after: string } => {
    if (!query || query.length < 2) return { before: text, match: '', after: '' };
    const lowerText = text.toLowerCase();
    const lowerQuery = query.toLowerCase();
    const index = lowerText.indexOf(lowerQuery);
    
    if (index === -1) return { before: text, match: '', after: '' };
    
    return {
      before: text.substring(0, index),
      match: text.substring(index, index + query.length),
      after: text.substring(index + query.length),
    };
  };

  const handleCitySearch = (query: string) => {
    setCitySearchQuery(query);
    
    // Clear existing timeout
    if (searchTimeout) {
      clearTimeout(searchTimeout);
    }
    
    if (query.trim().length < 2) {
      setCitySearchResults([]);
      setIsSearchingCities(false);
      return;
    }
    
    // Show loading immediately for better UX
    setIsSearchingCities(true);
    
    // Debounce search by 80ms for instant-feeling autocomplete
    const timeout = setTimeout(async () => {
      try {
        const results = await searchCities(query);
        setCitySearchResults(results);
      } catch (error) {
        console.error('Error searching cities:', error);
        setCitySearchResults([]);
      } finally {
        setIsSearchingCities(false);
      }
    }, 150);
    
    setSearchTimeout(timeout);
  };

  useEffect(() => {
    return () => {
      if (searchTimeout) {
        clearTimeout(searchTimeout);
      }
    };
  }, [searchTimeout]);


  if (loading || !settings) {
    return (
      <Screen>
        <Container>
          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
            <ActivityIndicator size="large" color={theme.colors.tint} />
          </View>
        </Container>
      </Screen>
    );
  }

  return (
    <Screen>
      <Container>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingVertical: theme.spacing.lg }}
        >
          {/* 1. Location Section */}
          <Card style={{ marginBottom: theme.spacing.md }}>
            <SectionHeader>Location</SectionHeader>
            {currentLocationLabel && (
              <Small style={{ marginBottom: theme.spacing.md, color: theme.colors.subtext }}>
                {currentLocationLabel}
              </Small>
            )}
            <Small style={{ marginBottom: theme.spacing.sm }}>Location Mode</Small>
            <Selector<'auto' | 'city'>
              value={locationMode === 'manual' ? 'city' : (locationMode === 'auto' ? 'auto' : 'city')}
              options={['auto', 'city']}
              onSelect={(mode) => {
                handleLocationModeChange(mode as LocationMode);
                if (mode === 'auto') {
                  setCitySearchQuery('');
                  setCitySearchResults([]);
                }
              }}
              displayMap={{ auto: 'Use Current Location', city: 'Select location' }}
            />
            {locationMode === 'city' && (
              <>
                <Spacer size={theme.spacing.md} />
                <TouchableOpacity
                  onPress={openSheet}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    backgroundColor: theme.colors.background,
                    borderRadius: theme.radius.lg,
                    borderWidth: 1,
                    borderColor: theme.colors.border,
                    padding: theme.spacing.md,
                    minHeight: 44,
                  }}
                  activeOpacity={0.6}
                >
                  <View style={{ flex: 1 }}>
                    {citySearchQuery ? (
                      <Body style={{ color: theme.colors.text, fontSize: theme.fontSize.base }}>
                        {citySearchQuery}
                      </Body>
                    ) : (
                      <Body style={{ color: theme.colors.subtext, fontSize: theme.fontSize.base }}>
                        Tap to select location...
                      </Body>
                    )}
                  </View>
                  <Body style={{ color: theme.colors.tint, marginLeft: theme.spacing.sm }}>→</Body>
                </TouchableOpacity>
              </>
            )}
          </Card>

          {/* 2. Prayer Calculation Section */}
          <Card style={{ marginBottom: theme.spacing.md }}>
            <SectionHeader>Prayer Calculation</SectionHeader>
            <Small style={{ marginBottom: theme.spacing.sm }}>Calculation Method</Small>
            <Selector<CalculationMethod>
              value={settings.calculationMethod}
              options={['Karachi', 'MWL', 'ISNA', 'Egypt', 'Umm al-Qura', 'Moonsighting Committee']}
              onSelect={(calculationMethod) => {
                const newSettings = { ...settings, calculationMethod };
                saveSettings(newSettings);
              }}
            />
            <Spacer size={theme.spacing.lg} />
            <Small style={{ marginBottom: theme.spacing.sm }}>School</Small>
            <Selector<School>
              value={settings.school}
              options={['Hanafi', "Shafi'i", 'Jafari']}
              onSelect={(school) => {
                const newSettings = { ...settings, school };
                saveSettings(newSettings);
              }}
            />
            <Spacer size={theme.spacing.lg} />
            <Small style={{ marginBottom: theme.spacing.sm }}>High Latitude Rule</Small>
            <Selector<HighLatitudeRule>
              value={settings.highLatitudeRule}
              options={['None', 'Middle of the Night', 'Seventh of the Night', 'Angle Based']}
              onSelect={(highLatitudeRule) => {
                const newSettings = { ...settings, highLatitudeRule };
                saveSettings(newSettings);
              }}
            />
          </Card>

          {/* 3. Fasting Section */}
          <Card style={{ marginBottom: theme.spacing.md }}>
            <SectionHeader>Fasting</SectionHeader>
            <Small style={{ marginBottom: theme.spacing.sm }}>Suhoor Boundary</Small>
            <Selector<SuhoorMode>
              value={settings.fastingBoundaries.suhoorMode}
              options={['At Fajr', 'Imsak']}
              onSelect={(suhoorMode) => {
                const newSettings = {
                  ...settings,
                  fastingBoundaries: { ...settings.fastingBoundaries, suhoorMode },
                };
                saveSettings(newSettings);
              }}
            />
            {settings.fastingBoundaries.suhoorMode === 'Imsak' && (
              <>
                <Spacer size={theme.spacing.sm} />
                <Small style={{ marginBottom: theme.spacing.xs }}>Imsak (minutes before Fajr)</Small>
                <TextInput
                  style={{
                    backgroundColor: theme.colors.background,
                    borderRadius: theme.radius.md,
                    padding: theme.spacing.md,
                    fontSize: theme.fontSize.base,
                    color: theme.colors.text,
                    borderWidth: 1,
                    borderColor: theme.colors.border,
                  }}
                  value={settings.fastingBoundaries.imsakMinutes.toString()}
                  onChangeText={(text) => {
                    const minutes = parseInt(text) || 0;
                    const newSettings = {
                      ...settings,
                      fastingBoundaries: {
                        ...settings.fastingBoundaries,
                        imsakMinutes: minutes,
                      },
                    };
                    saveSettings(newSettings);
                  }}
                  keyboardType="numeric"
                />
              </>
            )}
            <Spacer size={theme.spacing.lg} />
            <Small style={{ marginBottom: theme.spacing.sm }}>Iftaar Boundary</Small>
            <Selector<IftaarMode>
              value={settings.fastingBoundaries.iftaarMode}
              options={['At Maghrib', 'Delay']}
              onSelect={(iftaarMode) => {
                const newSettings = {
                  ...settings,
                  fastingBoundaries: { ...settings.fastingBoundaries, iftaarMode },
                };
                saveSettings(newSettings);
              }}
            />
            {settings.fastingBoundaries.iftaarMode === 'Delay' && (
              <>
                <Spacer size={theme.spacing.sm} />
                <Small style={{ marginBottom: theme.spacing.xs }}>Delay (minutes after Maghrib)</Small>
                <TextInput
                  style={{
                    backgroundColor: theme.colors.background,
                    borderRadius: theme.radius.md,
                    padding: theme.spacing.md,
                    fontSize: theme.fontSize.base,
                    color: theme.colors.text,
                    borderWidth: 1,
                    borderColor: theme.colors.border,
                  }}
                  value={settings.fastingBoundaries.delayMinutes.toString()}
                  onChangeText={(text) => {
                    const minutes = parseInt(text) || 0;
                    const newSettings = {
                      ...settings,
                      fastingBoundaries: {
                        ...settings.fastingBoundaries,
                        delayMinutes: minutes,
                      },
                    };
                    saveSettings(newSettings);
                  }}
                  keyboardType="numeric"
                />
              </>
            )}
          </Card>

          {/* 4. Nafl (Optional) Section */}
          {naflSettings && (
            <Card style={{ marginBottom: theme.spacing.md }}>
              <SectionHeader>Nafl (Optional)</SectionHeader>
              <SettingRow label="Enable optional (Nafl) prayers">
                <Switch
                  value={naflSettings.enabled}
                  onValueChange={(value) => {
                    const newNafl = { ...naflSettings, enabled: value };
                    saveNaflSettings(newNafl);
                  }}
                  trackColor={{ false: theme.colors.border, true: theme.colors.tint + '80' }}
                  thumbColor={naflSettings.enabled ? theme.colors.tint : theme.colors.subtext}
                />
              </SettingRow>
              {naflSettings.enabled && (
                <>
                  <Spacer size={theme.spacing.md} />
                  <Small style={{ marginBottom: theme.spacing.sm }}>Preset</Small>
                  <Selector<NaflPreset>
                    value={naflPreset}
                    options={['default', 'conservative', 'minimal']}
                    onSelect={applyNaflPreset}
                    displayMap={{ default: 'Default', conservative: 'Conservative', minimal: 'Minimal' }}
                  />
                  <Spacer size={theme.spacing.md} />
                  <SettingRow label="Show Nafl on Home">
                    <Switch
                      value={naflSettings.showNaflOnHome}
                      onValueChange={(value) => {
                        const newNafl = { ...naflSettings, showNaflOnHome: value };
                        saveNaflSettings(newNafl);
                      }}
                      trackColor={{ false: theme.colors.border, true: theme.colors.tint + '80' }}
                      thumbColor={naflSettings.showNaflOnHome ? theme.colors.tint : theme.colors.subtext}
                    />
                  </SettingRow>
                  <Spacer size={theme.spacing.sm} />
                  <SettingRow label="Include Nafl in Next Event">
                    <Switch
                      value={naflSettings.includeNaflInNextEvent}
                      onValueChange={(value) => {
                        const newNafl = { ...naflSettings, includeNaflInNextEvent: value };
                        saveNaflSettings(newNafl);
                      }}
                      trackColor={{ false: theme.colors.border, true: theme.colors.tint + '80' }}
                      thumbColor={naflSettings.includeNaflInNextEvent ? theme.colors.tint : theme.colors.subtext}
                    />
                  </SettingRow>
                  <Spacer size={theme.spacing.md} />
                  <Small style={{ marginBottom: theme.spacing.sm }}>Enable Nafl prayers</Small>
                  <SettingRow label="Ishraq">
                    <Switch
                      value={naflSettings.items.ishraqEnabled}
                      onValueChange={(value) => {
                        const newNafl = {
                          ...naflSettings,
                          items: { ...naflSettings.items, ishraqEnabled: value },
                        };
                        saveNaflSettings(newNafl);
                      }}
                      trackColor={{ false: theme.colors.border, true: theme.colors.tint + '80' }}
                      thumbColor={naflSettings.items.ishraqEnabled ? theme.colors.tint : theme.colors.subtext}
                    />
                  </SettingRow>
                  <SettingRow label="Duha (Chasht)">
                    <Switch
                      value={naflSettings.items.duhaEnabled}
                      onValueChange={(value) => {
                        const newNafl = {
                          ...naflSettings,
                          items: { ...naflSettings.items, duhaEnabled: value },
                        };
                        saveNaflSettings(newNafl);
                      }}
                      trackColor={{ false: theme.colors.border, true: theme.colors.tint + '80' }}
                      thumbColor={naflSettings.items.duhaEnabled ? theme.colors.tint : theme.colors.subtext}
                    />
                  </SettingRow>
                  <SettingRow label="Tahajjud">
                    <Switch
                      value={naflSettings.items.tahajjudEnabled}
                      onValueChange={(value) => {
                        const newNafl = {
                          ...naflSettings,
                          items: { ...naflSettings.items, tahajjudEnabled: value },
                        };
                        saveNaflSettings(newNafl);
                      }}
                      trackColor={{ false: theme.colors.border, true: theme.colors.tint + '80' }}
                      thumbColor={naflSettings.items.tahajjudEnabled ? theme.colors.tint : theme.colors.subtext}
                    />
                  </SettingRow>
                  <SettingRow label="Awwabin">
                    <Switch
                      value={naflSettings.items.awwabinEnabled}
                      onValueChange={(value) => {
                        const newNafl = {
                          ...naflSettings,
                          items: { ...naflSettings.items, awwabinEnabled: value },
                        };
                        saveNaflSettings(newNafl);
                      }}
                      trackColor={{ false: theme.colors.border, true: theme.colors.tint + '80' }}
                      thumbColor={naflSettings.items.awwabinEnabled ? theme.colors.tint : theme.colors.subtext}
                    />
                  </SettingRow>
                  <Spacer size={theme.spacing.md} />
                  <TouchableOpacity
                    onPress={() => setShowAdvancedNafl(!showAdvancedNafl)}
                    style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: theme.spacing.sm }}
                  >
                    <Small style={{ color: theme.colors.subtext }}>Advanced</Small>
                    <Small style={{ color: theme.colors.subtext }}>{showAdvancedNafl ? '−' : '+'}</Small>
                  </TouchableOpacity>
                  {showAdvancedNafl && (
                    <>
                      <Spacer size={theme.spacing.sm} />
                      <Small style={{ marginBottom: theme.spacing.sm }}>Timing offsets (minutes)</Small>
                      {naflSettings.items.ishraqEnabled && (
                        <>
                          <Spacer size={theme.spacing.sm} />
                          <Small style={{ marginBottom: theme.spacing.xs }}>Ishraq Start (minutes after sunrise)</Small>
                          <TextInput
                            style={{
                              backgroundColor: theme.colors.background,
                              borderRadius: theme.radius.md,
                              padding: theme.spacing.md,
                              fontSize: theme.fontSize.base,
                              color: theme.colors.text,
                              borderWidth: 1,
                              borderColor: theme.colors.border,
                              marginBottom: theme.spacing.sm,
                            }}
                            value={naflSettings.offsets.ishraqStartBufferMin.toString()}
                            onChangeText={(text) => {
                              const minutes = parseInt(text) || 15;
                              const newNafl = {
                                ...naflSettings,
                                offsets: { ...naflSettings.offsets, ishraqStartBufferMin: minutes },
                              };
                              saveNaflSettings(newNafl);
                            }}
                            keyboardType="numeric"
                          />
                          <Small style={{ marginBottom: theme.spacing.xs }}>Ishraq End (% of sunrise to Dhuhr, 0-100)</Small>
                          <TextInput
                            style={{
                              backgroundColor: theme.colors.background,
                              borderRadius: theme.radius.md,
                              padding: theme.spacing.md,
                              fontSize: theme.fontSize.base,
                              color: theme.colors.text,
                              borderWidth: 1,
                              borderColor: theme.colors.border,
                            }}
                            value={naflSettings.offsets.ishraqEndBufferMin.toString()}
                            onChangeText={(text) => {
                              const percent = parseInt(text) || 60;
                              const clampedPercent = Math.max(25, Math.min(75, percent)); // Clamp between 25% and 75%
                              const newNafl = {
                                ...naflSettings,
                                offsets: { ...naflSettings.offsets, ishraqEndBufferMin: clampedPercent },
                              };
                              saveNaflSettings(newNafl);
                            }}
                            keyboardType="numeric"
                          />
                        </>
                      )}
                      {naflSettings.items.duhaEnabled && (
                        <>
                          <Spacer size={theme.spacing.sm} />
                          <Small style={{ marginBottom: theme.spacing.xs }}>Duha Start (minutes after sunrise)</Small>
                          <TextInput
                            style={{
                              backgroundColor: theme.colors.background,
                              borderRadius: theme.radius.md,
                              padding: theme.spacing.md,
                              fontSize: theme.fontSize.base,
                              color: theme.colors.text,
                              borderWidth: 1,
                              borderColor: theme.colors.border,
                              marginBottom: theme.spacing.sm,
                            }}
                            value={naflSettings.offsets.duhaStartBufferMin.toString()}
                            onChangeText={(text) => {
                              const minutes = parseInt(text) || 30;
                              const newNafl = {
                                ...naflSettings,
                                offsets: { ...naflSettings.offsets, duhaStartBufferMin: minutes },
                              };
                              saveNaflSettings(newNafl);
                            }}
                            keyboardType="numeric"
                          />
                          <Small style={{ marginBottom: theme.spacing.xs }}>Duha End (minutes before Dhuhr)</Small>
                          <TextInput
                            style={{
                              backgroundColor: theme.colors.background,
                              borderRadius: theme.radius.md,
                              padding: theme.spacing.md,
                              fontSize: theme.fontSize.base,
                              color: theme.colors.text,
                              borderWidth: 1,
                              borderColor: theme.colors.border,
                            }}
                            value={naflSettings.offsets.duhaEndBufferMin.toString()}
                            onChangeText={(text) => {
                              const minutes = parseInt(text) || 12;
                              const newNafl = {
                                ...naflSettings,
                                offsets: { ...naflSettings.offsets, duhaEndBufferMin: minutes },
                              };
                              saveNaflSettings(newNafl);
                            }}
                            keyboardType="numeric"
                          />
                        </>
                      )}
                      {naflSettings.items.tahajjudEnabled && (
                        <>
                          <Spacer size={theme.spacing.sm} />
                          <Small style={{ marginBottom: theme.spacing.xs }}>Tahajjud End (minutes before Fajr)</Small>
                          <TextInput
                            style={{
                              backgroundColor: theme.colors.background,
                              borderRadius: theme.radius.md,
                              padding: theme.spacing.md,
                              fontSize: theme.fontSize.base,
                              color: theme.colors.text,
                              borderWidth: 1,
                              borderColor: theme.colors.border,
                            }}
                            value={naflSettings.offsets.tahajjudEndBufferMin.toString()}
                            onChangeText={(text) => {
                              const minutes = parseInt(text) || 10;
                              const newNafl = {
                                ...naflSettings,
                                offsets: { ...naflSettings.offsets, tahajjudEndBufferMin: minutes },
                              };
                              saveNaflSettings(newNafl);
                            }}
                            keyboardType="numeric"
                          />
                        </>
                      )}
                      {naflSettings.items.awwabinEnabled && (
                        <>
                          <Spacer size={theme.spacing.sm} />
                          <Small style={{ marginBottom: theme.spacing.xs }}>Awwabin Start (minutes after Maghrib)</Small>
                          <TextInput
                            style={{
                              backgroundColor: theme.colors.background,
                              borderRadius: theme.radius.md,
                              padding: theme.spacing.md,
                              fontSize: theme.fontSize.base,
                              color: theme.colors.text,
                              borderWidth: 1,
                              borderColor: theme.colors.border,
                              marginBottom: theme.spacing.sm,
                            }}
                            value={naflSettings.offsets.awwabinStartBufferMin.toString()}
                            onChangeText={(text) => {
                              const minutes = parseInt(text) || 20;
                              const newNafl = {
                                ...naflSettings,
                                offsets: { ...naflSettings.offsets, awwabinStartBufferMin: minutes },
                              };
                              saveNaflSettings(newNafl);
                            }}
                            keyboardType="numeric"
                          />
                          <Small style={{ marginBottom: theme.spacing.xs }}>Awwabin End (minutes after Maghrib)</Small>
                          <TextInput
                            style={{
                              backgroundColor: theme.colors.background,
                              borderRadius: theme.radius.md,
                              padding: theme.spacing.md,
                              fontSize: theme.fontSize.base,
                              color: theme.colors.text,
                              borderWidth: 1,
                              borderColor: theme.colors.border,
                            }}
                            value={naflSettings.offsets.awwabinEndBufferMin.toString()}
                            onChangeText={(text) => {
                              const minutes = parseInt(text) || 60;
                              const newNafl = {
                                ...naflSettings,
                                offsets: { ...naflSettings.offsets, awwabinEndBufferMin: minutes },
                              };
                              saveNaflSettings(newNafl);
                            }}
                            keyboardType="numeric"
                          />
                        </>
                      )}
                    </>
                  )}
                </>
              )}
            </Card>
          )}

          
          {/* 6. Appearance Section */}
          {/* 5. Notifications Section */}
          <Card style={{ marginBottom: theme.spacing.md }}>
            <SectionHeader>Notifications</SectionHeader>

            {/* Fasting Reminders */}
            <Small style={{ marginBottom: theme.spacing.sm, fontWeight: '600' }}>Fasting Reminders</Small>
            <SettingRow label="Suhoor reminder">
              <Switch
                value={settings.notifications.enableSuhoor}
                onValueChange={(value) => {
                  const newSettings = {
                    ...settings,
                    notifications: {
                      ...settings.notifications,
                      enableSuhoor: value,
                    },
                  };
                  saveSettings(newSettings);
                  updateNotificationCount();
                }}
                trackColor={{ false: theme.colors.border, true: theme.colors.tint + '80' }}
                thumbColor={settings.notifications.enableSuhoor ? theme.colors.tint : theme.colors.subtext}
              />
            </SettingRow>
            {settings.notifications.enableSuhoor && (
              <>
                <Spacer size={theme.spacing.sm} />
                <Small style={{ marginBottom: theme.spacing.xs }}>Lead minutes (Suhoor)</Small>
                <TextInput
                  style={{
                    backgroundColor: theme.colors.background,
                    borderRadius: theme.radius.md,
                    padding: theme.spacing.md,
                    fontSize: theme.fontSize.base,
                    color: theme.colors.text,
                    borderWidth: 1,
                    borderColor: theme.colors.border,
                    marginBottom: theme.spacing.md,
                  }}
                  value={settings.notifications.suhoorLeadMinutes.toString()}
                  onChangeText={(text) => {
                    const minutes = parseInt(text) || 0;
                    const newSettings = {
                      ...settings,
                      notifications: {
                        ...settings.notifications,
                        suhoorLeadMinutes: minutes,
                      },
                    };
                    saveSettings(newSettings);
                  }}
                  keyboardType="numeric"
                />
              </>
            )}
            <Spacer size={theme.spacing.md} />
            <SettingRow label="Iftaar reminder">
              <Switch
                value={settings.notifications.enableIftaar}
                onValueChange={(value) => {
                  const newSettings = {
                    ...settings,
                    notifications: {
                      ...settings.notifications,
                      enableIftaar: value,
                    },
                  };
                  saveSettings(newSettings);
                  updateNotificationCount();
                }}
                trackColor={{ false: theme.colors.border, true: theme.colors.tint + '80' }}
                thumbColor={settings.notifications.enableIftaar ? theme.colors.tint : theme.colors.subtext}
              />
            </SettingRow>
            {settings.notifications.enableIftaar && (
              <>
                <Spacer size={theme.spacing.sm} />
                <Small style={{ marginBottom: theme.spacing.xs }}>Lead minutes (Iftaar)</Small>
                <TextInput
                  style={{
                    backgroundColor: theme.colors.background,
                    borderRadius: theme.radius.md,
                    padding: theme.spacing.md,
                    fontSize: theme.fontSize.base,
                    color: theme.colors.text,
                    borderWidth: 1,
                    borderColor: theme.colors.border,
                    marginBottom: theme.spacing.md,
                  }}
                  value={settings.notifications.iftaarLeadMinutes.toString()}
                  onChangeText={(text) => {
                    const minutes = parseInt(text) || 0;
                    const newSettings = {
                      ...settings,
                      notifications: {
                        ...settings.notifications,
                        iftaarLeadMinutes: minutes,
                      },
                    };
                    saveSettings(newSettings);
                  }}
                  keyboardType="numeric"
                />
              </>
            )}

            <Spacer size={theme.spacing.lg} />

            {/* Prayer Reminders */}
            <Small style={{ marginBottom: theme.spacing.sm, fontWeight: '600' }}>Prayer Reminders</Small>
            <SettingRow label="Enable prayer reminders">
              <Switch
                value={prayerNotifsMaster}
                onValueChange={(value) => setPrayerNotifsMaster(value)}
                trackColor={{ false: theme.colors.border, true: theme.colors.tint + '80' }}
                thumbColor={prayerNotifsMaster ? theme.colors.tint : theme.colors.subtext}
              />
            </SettingRow>
            <Spacer size={theme.spacing.sm} />
            {(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const).map((p) => (
              <SettingRow key={p} label={p.charAt(0).toUpperCase() + p.slice(1)}>
                <Switch
                  value={prayerNotifs[p]}
                  onValueChange={(value) => setPrayerNotifs((prev) => ({ ...prev, [p]: value }))}
                  disabled={!prayerNotifsMaster}
                  trackColor={{ false: theme.colors.border, true: theme.colors.tint + '80' }}
                  thumbColor={prayerNotifs[p] ? theme.colors.tint : theme.colors.subtext}
                />
              </SettingRow>
            ))}
            <Small style={{ color: theme.colors.subtext, marginTop: theme.spacing.xs }}>
              Prayer reminders are optional and start off.
            </Small>

            <Spacer size={theme.spacing.lg} />

            {/* Nafl Reminders */}
            <Small style={{ marginBottom: theme.spacing.sm, fontWeight: '600' }}>Nafl Reminders</Small>
            {naflSettings && (
              <>
                <SettingRow label="Enable Nafl reminders">
                  <Switch
                    value={naflNotificationsEnabled}
                    onValueChange={(value) => {
                      if (!naflSettings) return;
                      const updated = {
                        ...naflSettings,
                        notifications: {
                          ...naflSettings.notifications,
                          ishraqEnabled: value,
                          duhaEnabled: value,
                          tahajjudEnabled: value,
                          awwabinEnabled: value,
                        },
                      };
                      saveNaflSettings(updated);
                    }}
                    trackColor={{ false: theme.colors.border, true: theme.colors.tint + '80' }}
                    thumbColor={naflNotificationsEnabled ? theme.colors.tint : theme.colors.subtext}
                  />
                </SettingRow>
                <Spacer size={theme.spacing.sm} />
                <SettingRow label="Ishraq">
                  <Switch
                    value={naflSettings.notifications.ishraqEnabled}
                    onValueChange={(value) => {
                      const newNafl = {
                        ...naflSettings,
                        notifications: { ...naflSettings.notifications, ishraqEnabled: value },
                      };
                      saveNaflSettings(newNafl);
                    }}
                    trackColor={{ false: theme.colors.border, true: theme.colors.tint + '80' }}
                    thumbColor={naflSettings.notifications.ishraqEnabled ? theme.colors.tint : theme.colors.subtext}
                  />
                </SettingRow>
                <SettingRow label="Duha (Chasht)">
                  <Switch
                    value={naflSettings.notifications.duhaEnabled}
                    onValueChange={(value) => {
                      const newNafl = {
                        ...naflSettings,
                        notifications: { ...naflSettings.notifications, duhaEnabled: value },
                      };
                      saveNaflSettings(newNafl);
                    }}
                    trackColor={{ false: theme.colors.border, true: theme.colors.tint + '80' }}
                    thumbColor={naflSettings.notifications.duhaEnabled ? theme.colors.tint : theme.colors.subtext}
                  />
                </SettingRow>
                <SettingRow label="Tahajjud">
                  <Switch
                    value={naflSettings.notifications.tahajjudEnabled}
                    onValueChange={(value) => {
                      const newNafl = {
                        ...naflSettings,
                        notifications: { ...naflSettings.notifications, tahajjudEnabled: value },
                      };
                      saveNaflSettings(newNafl);
                    }}
                    trackColor={{ false: theme.colors.border, true: theme.colors.tint + '80' }}
                    thumbColor={naflSettings.notifications.tahajjudEnabled ? theme.colors.tint : theme.colors.subtext}
                  />
                </SettingRow>
                <SettingRow label="Awwabin">
                  <Switch
                    value={naflSettings.notifications.awwabinEnabled}
                    onValueChange={(value) => {
                      const newNafl = {
                        ...naflSettings,
                        notifications: { ...naflSettings.notifications, awwabinEnabled: value },
                      };
                      saveNaflSettings(newNafl);
                    }}
                    trackColor={{ false: theme.colors.border, true: theme.colors.tint + '80' }}
                    thumbColor={naflSettings.notifications.awwabinEnabled ? theme.colors.tint : theme.colors.subtext}
                  />
                </SettingRow>
              </>
            )}

            <Spacer size={theme.spacing.lg} />
            <PrimaryButton
              onPress={handleRescheduleNotifications}
              disabled={rescheduling || saving}
              style={{ marginBottom: theme.spacing.sm }}
            >
              {rescheduling ? 'Rescheduling...' : 'Reschedule notifications now'}
            </PrimaryButton>
            <Small style={{ color: theme.colors.subtext, textAlign: 'center' }}>
              Scheduled: {notificationCount} upcoming alerts
            </Small>
          </Card>

          <Card style={{ marginBottom: theme.spacing.md }}>
            <SectionHeader>Appearance</SectionHeader>
            <Small style={{ marginBottom: theme.spacing.sm }}>Theme</Small>
            <Selector<ThemeMode>
              value={uiSettings.themeMode}
              options={['system', 'light', 'dark']}
              onSelect={(value) => updateUISettings({ themeMode: value })}
              displayMap={{ system: 'System', light: 'Light', dark: 'Dark' }}
            />
            <Spacer size={theme.spacing.lg} />
            <Small style={{ marginBottom: theme.spacing.sm }}>Text Size</Small>
            <Selector<TextSize>
              value={uiSettings.textSize}
              options={['system', 'small', 'default', 'large']}
              onSelect={(value) => updateUISettings({ textSize: value })}
              displayMap={{ system: 'System', small: 'Small', default: 'Default', large: 'Large' }}
            />
            <Spacer size={theme.spacing.lg} />
            <Small style={{ marginBottom: theme.spacing.sm }}>Reduce Motion</Small>
            <Selector<ReduceMotion>
              value={uiSettings.reduceMotion}
              options={['system', 'on', 'off']}
              onSelect={(value) => updateUISettings({ reduceMotion: value })}
              displayMap={{ system: 'System', on: 'On', off: 'Off' }}
            />
            {Platform.OS !== 'web' && (
              <>
                <Spacer size={theme.spacing.lg} />
                <Small style={{ marginBottom: theme.spacing.sm }}>Haptics</Small>
                <Selector<Haptics>
                  value={uiSettings.haptics}
                  options={['on', 'off']}
                  onSelect={(value) => updateUISettings({ haptics: value })}
                  displayMap={{ on: 'On', off: 'Off' }}
                />
              </>
            )}
          </Card>

          {/* 7. Advanced Section */}
          <Card style={{ marginBottom: theme.spacing.md }}>
            <TouchableOpacity
              onPress={() => setShowAdvancedSection(!showAdvancedSection)}
              style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: theme.spacing.sm }}
            >
              <SectionHeader>Advanced</SectionHeader>
              <Small style={{ color: theme.colors.subtext }}>{showAdvancedSection ? '−' : '+'}</Small>
            </TouchableOpacity>
            {showAdvancedSection && (
              <>
                <Small style={{ marginBottom: theme.spacing.sm }}>Time Format</Small>
                <Selector<TimeFormat>
                  value={settings.timeFormat}
                  options={['12h', '24h']}
                  onSelect={(timeFormat) => {
                    const newSettings = { ...settings, timeFormat };
                    saveSettings(newSettings);
                  }}
                />
                {Platform.OS !== 'web' && (
                  <>
                    <Spacer size={theme.spacing.lg} />
                    <Body style={{ marginBottom: theme.spacing.md, color: theme.colors.subtext }}>
                      Push notifications require a server. Coming soon.
                    </Body>
                    <PrimaryButton
                      onPress={async () => {
                        try {
                          const token = await Notifications.getExpoPushTokenAsync();
                          Alert.alert('Expo Push Token', token.data, [
                            { text: 'OK' },
                            { text: 'Copy', onPress: () => {
                              console.log('Token:', token.data);
                            }},
                          ]);
                        } catch (error) {
                          Alert.alert('Error', 'Failed to get push token');
                        }
                      }}
                      style={{ marginBottom: theme.spacing.sm }}
                    >
                      Generate Expo Push Token (Debug)
                    </PrimaryButton>
                    <Small style={{ color: theme.colors.subtext, textAlign: 'center' }}>
                      This token is for debugging only. Push notifications require a backend server.
                    </Small>
                  </>
                )}
              </>
            )}
          </Card>
        </ScrollView>
      </Container>

      {/* Location Search Bottom Sheet */}
      <Modal
        visible={showLocationModal}
        transparent={true}
        animationType="none"
        onRequestClose={closeSheet}
      >
        <View style={{ flex: 1 }}>
          {/* Dimmed Backdrop */}
          <Animated.View
            style={{
              ...StyleSheet.absoluteFillObject,
              backgroundColor: 'rgba(0, 0, 0, 0.5)',
              opacity: sheetAnimation,
            }}
          >
            <Pressable
              style={{ flex: 1 }}
              onPress={closeSheet}
            />
          </Animated.View>

          {/* Bottom Sheet */}
          <Animated.View
            style={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              right: 0,
              transform: [
                {
                  translateY: sheetAnimation.interpolate({
                    inputRange: [0, 1],
                    outputRange: [screenHeight, 0],
                  }),
                },
              ],
              maxHeight: screenHeight * 0.85,
              borderTopLeftRadius: theme.radius.xl,
              borderTopRightRadius: theme.radius.xl,
              backgroundColor: theme.colors.card,
              shadowColor: '#000',
              shadowOffset: { width: 0, height: -4 },
              shadowOpacity: 0.25,
              shadowRadius: 16,
              elevation: 16,
              overflow: 'hidden',
            }}
          >
            <SafeAreaView edges={['bottom']} style={{ flex: 1 }}>
              <KeyboardAvoidingView
                style={{ flex: 1 }}
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
              >
                {/* Drag Handle & Header - Swipeable area */}
                <View
                  {...headerPanResponder.panHandlers}
                  style={{
                    paddingTop: theme.spacing.md,
                    paddingBottom: theme.spacing.sm,
                    paddingHorizontal: theme.spacing.lg,
                    backgroundColor: theme.colors.card,
                  }}
                >
                  {/* Drag Handle */}
                  <View
                    style={{
                      alignItems: 'center',
                      paddingBottom: theme.spacing.sm,
                    }}
                  >
                    <View
                      style={{
                        width: 40,
                        height: 4,
                        borderRadius: 2,
                        backgroundColor: theme.colors.border,
                      }}
                    />
                  </View>

                  {/* Header */}
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <TouchableOpacity
                      onPress={closeSheet}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                      <Body style={{ color: theme.colors.tint, fontSize: theme.fontSize.base }}>Cancel</Body>
                    </TouchableOpacity>
                    <Body style={{ fontSize: theme.fontSize.lg, fontWeight: '600', color: theme.colors.text }}>
                      Select location
                    </Body>
                    <View style={{ width: 60 }} />
                  </View>
                </View>

                {/* Search Input - Fixed at top */}
                <View
                  style={{
                    paddingHorizontal: theme.spacing.lg,
                    paddingBottom: theme.spacing.md,
                    backgroundColor: theme.colors.card,
                  }}
                >
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      backgroundColor: theme.colors.background,
                      borderRadius: theme.radius.lg,
                      borderWidth: 1,
                      borderColor: theme.colors.border,
                      overflow: 'hidden',
                    }}
                  >
                    <TextInput
                      ref={searchInputRef}
                      style={{
                        flex: 1,
                        padding: theme.spacing.md,
                        fontSize: theme.fontSize.base,
                        color: theme.colors.text,
                        minHeight: 44,
                      }}
                      placeholder="Search for a location..."
                      placeholderTextColor={theme.colors.subtext}
                      value={citySearchQuery}
                      onChangeText={handleCitySearch}
                      autoCorrect={false}
                      autoCapitalize="words"
                      returnKeyType="search"
                      autoFocus
                    />
                    {citySearchQuery.length > 0 && (
                      <TouchableOpacity
                        onPress={handleClearSearch}
                        style={{
                          padding: theme.spacing.sm,
                          marginRight: theme.spacing.xs,
                        }}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      >
                        <View
                          style={{
                            width: 18,
                            height: 18,
                            borderRadius: 9,
                            backgroundColor: theme.colors.subtext + '30',
                            justifyContent: 'center',
                            alignItems: 'center',
                          }}
                        >
                          <Small style={{ color: theme.colors.subtext, fontSize: 12, lineHeight: 12 }}>×</Small>
                        </View>
                      </TouchableOpacity>
                    )}
                    {isSearchingCities && (
                      <View style={{ padding: theme.spacing.sm, marginRight: theme.spacing.xs }}>
                        <ActivityIndicator size="small" color={theme.colors.tint} />
                      </View>
                    )}
                  </View>
                </View>

                {/* Results List - Scrollable */}
                <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
                  {isSearchingCities && citySearchResults.length === 0 && citySearchQuery.trim().length >= 2 ? (
                    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: theme.spacing.xl }}>
                      <ActivityIndicator size="small" color={theme.colors.tint} />
                      <Small style={{ color: theme.colors.subtext, marginTop: theme.spacing.md }}>
                        Searching...
                      </Small>
                    </View>
                  ) : citySearchQuery.trim().length < 2 ? (
                    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: theme.spacing.xl }}>
                      <Small style={{ color: theme.colors.subtext, textAlign: 'center' }}>
                        Start typing to search for a location
                      </Small>
                      <Small style={{ color: theme.colors.subtext, marginTop: theme.spacing.xs, textAlign: 'center', fontSize: theme.fontSize.xs }}>
                        Type at least 2 characters
                      </Small>
                    </View>
                  ) : citySearchResults.length > 0 ? (
                    <FlatList
                      data={citySearchResults}
                      keyExtractor={(item, index) => `${item.latitude}-${item.longitude}-${index}`}
                      renderItem={({ item, index }) => {
                        const parts = item.displayName.split(',');
                        const cityName = parts[0].trim();
                        const location = parts.slice(1).join(',').trim();
                        const highlighted = highlightMatch(cityName, citySearchQuery);
                        
                        return (
                          <TouchableOpacity
                            onPress={() => handleCitySelect(item)}
                            activeOpacity={0.6}
                            style={{
                              paddingVertical: theme.spacing.md,
                              paddingHorizontal: theme.spacing.lg,
                              backgroundColor: 'transparent',
                              borderBottomWidth: index < citySearchResults.length - 1 ? 0.5 : 0,
                              borderBottomColor: theme.colors.border,
                            }}
                          >
                            <View style={{ flex: 1 }}>
                              <Body style={{ fontSize: theme.fontSize.base, color: theme.colors.text, marginBottom: 2 }}>
                                {highlighted.before}
                                {highlighted.match && (
                                  <Body style={{ fontWeight: '600', color: theme.colors.tint }}>
                                    {highlighted.match}
                                  </Body>
                                )}
                                {highlighted.after}
                              </Body>
                              {location && (
                                <Small style={{ color: theme.colors.subtext, fontSize: theme.fontSize.sm }}>
                                  {location}
                                </Small>
                              )}
                            </View>
                          </TouchableOpacity>
                        );
                      }}
                      style={{ flex: 1 }}
                      keyboardShouldPersistTaps="handled"
                      showsVerticalScrollIndicator={true}
                      bounces={true}
                      contentContainerStyle={{ paddingBottom: insets.bottom + theme.spacing.lg }}
                    />
                  ) : (
                    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: theme.spacing.xl }}>
                      <Small style={{ color: theme.colors.subtext, textAlign: 'center' }}>
                        No results found
                      </Small>
                      <Small style={{ color: theme.colors.subtext, marginTop: theme.spacing.xs, textAlign: 'center', fontSize: theme.fontSize.xs }}>
                        Try a different search
                      </Small>
                    </View>
                  )}
                </View>
              </KeyboardAvoidingView>
            </SafeAreaView>
          </Animated.View>
        </View>
      </Modal>
    </Screen>
  );
}
