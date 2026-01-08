import React, { useState, useEffect } from 'react';
import { ActivityIndicator, View, TouchableOpacity, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { storage } from '../lib/storage';
import { getCurrentTime, formatTime, formatCountdown } from '../lib/time';
import { getCurrentLocation } from '../lib/location';
import { getPlaceLabel, getLastPlaceLabel } from '../lib/geocode';
import { requestLocationPermission } from '../lib/location';
import { calculatePrayerTimes, getNextPrayer } from '../lib/prayer';
import { calculateFastingBoundaries } from '../lib/fasting';
import { isFastingDay, formatScheduleDisplay } from '../lib/schedule';
import FastingPlanModal from '../components/FastingPlanModal';
import { Settings, Schedule, PrayerTime, LocationData } from '../types';
import { naflStorage } from '../lib/naflStorage';
import { calculateNaflTimes, getAllPrayerEvents } from '../lib/nafl';
import { NaflSettings } from '../types/nafl';
import {
  Screen,
  Container,
  Card,
  Row,
  Spacer,
  Title,
  H1,
  H2,
  Body,
  Small,
  Pill,
} from '../ui/components';
import { useTheme } from '../ui/useTheme';
import { useResponsive } from '../ui/layout';

export default function HomeScreen() {
  const theme = useTheme();
  const { columns, isWide } = useResponsive();
  const navigation = useNavigation();
  
  const [currentTime, setCurrentTime] = useState<Date>(new Date());
  const [settings, setSettings] = useState<Settings | null>(null);
  const [schedule, setSchedule] = useState<Schedule | null>(null);
  const [prayerTimes, setPrayerTimes] = useState<PrayerTime | null>(null);
  const [naflSettings, setNaflSettings] = useState<NaflSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [locationName, setLocationName] = useState<string>('');
  const [locationLoading, setLocationLoading] = useState(false);
  const [showFastingPlanModal, setShowFastingPlanModal] = useState(false);

  useEffect(() => {
    loadData();
    const timeInterval = setInterval(() => {
      setCurrentTime(getCurrentTime());
    }, 1000);

    return () => clearInterval(timeInterval);
  }, []);

  useEffect(() => {
    if (settings && settings.location) {
      updatePrayerTimes();
    }
  }, [settings, currentTime]);

  const createDefaultSettings = (location: LocationData): Settings => ({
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
  });

  const loadData = async () => {
    try {
      const [loadedSettings, loadedSchedule, loadedNafl] = await Promise.all([
        storage.getSettings(),
        storage.getSchedule(),
        naflStorage.get(),
      ]);
      setNaflSettings(loadedNafl);

      if (!loadedSettings) {
        const fallbackLocation: LocationData = {
          latitude: 24.7136,
          longitude: 46.6753,
          city: 'Riyadh',
          country: 'Saudi Arabia',
          isAuto: false,
        };

        try {
          const location = await getCurrentLocation();
          const locationToUse = location || fallbackLocation;
          const defaultSettings = createDefaultSettings(locationToUse);
          await storage.saveSettings(defaultSettings);
          setSettings(defaultSettings);
        } catch (locationError) {
          console.error('Error getting location:', locationError);
          const defaultSettings = createDefaultSettings(fallbackLocation);
          await storage.saveSettings(defaultSettings);
          setSettings(defaultSettings);
        }
      } else {
        setSettings(loadedSettings);
      }

      setSchedule(loadedSchedule || { type: 'Daily' });
      
      const currentSettings = loadedSettings || (await storage.getSettings());
      if (currentSettings?.location) {
        const loc = currentSettings.location;
        
        // Show last label immediately if available
        const lastLabel = await getLastPlaceLabel();
        if (lastLabel) {
          setLocationName(lastLabel);
        } else {
          setLocationName('Locating…');
        }
        
        // Check permission and load location label
        setLocationLoading(true);
        try {
          const hasPermission = await requestLocationPermission();
          
          if (!hasPermission && !loc.isAuto) {
            // Manual location, no permission needed - force refresh to get exact location
            const placeLabel = await getPlaceLabel(loc.latitude, loc.longitude, true);
            setLocationName(placeLabel.label);
          } else if (!hasPermission) {
            // Permission denied
            setLocationName('Location off');
          } else {
            // Permission granted, get place label - force refresh to get exact location
            const placeLabel = await getPlaceLabel(loc.latitude, loc.longitude, true);
            setLocationName(placeLabel.label);
          }
        } catch (error) {
          console.error('Error getting place label:', error);
          setLocationName('Near you');
        } finally {
          setLocationLoading(false);
        }
      }
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const updatePrayerTimes = () => {
    if (!settings) return;

    const times = calculatePrayerTimes(
      currentTime,
      settings.location.latitude,
      settings.location.longitude,
      settings.calculationMethod,
      settings.highLatitudeRule,
      settings.school
    );
    setPrayerTimes(times);
  };

  if (loading || !settings || !prayerTimes) {
    return (
      <Screen>
        <Container>
          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
            <Body>Loading Hadayu...</Body>
            <Spacer size={theme.spacing.md} />
            <ActivityIndicator size="large" color={theme.colors.tint} />
            <Spacer size={theme.spacing.md} />
            <Small>
              {loading ? 'Loading data...' : !settings ? 'Waiting for settings...' : 'Calculating prayer times...'}
            </Small>
          </View>
        </Container>
      </Screen>
    );
  }

  try {
    // Get next prayer (obligatory or Nafl if enabled)
    let nextPrayer: { name: string; time: Date; isNafl?: boolean };
    
    if (naflSettings?.enabled && naflSettings.includeNaflInNextEvent) {
      // Calculate Nafl times and get next event from all prayers
      const tomorrow = new Date(currentTime);
      tomorrow.setDate(tomorrow.getDate() + 1);
      const tomorrowPrayerTimes = calculatePrayerTimes(
        tomorrow,
        settings.location.latitude,
        settings.location.longitude,
        settings.calculationMethod,
        settings.highLatitudeRule,
        settings.school
      );
      const naflTimes = calculateNaflTimes(prayerTimes, tomorrowPrayerTimes.fajr, naflSettings);
      const allEvents = getAllPrayerEvents(prayerTimes, naflTimes, currentTime);
      
      if (allEvents.length > 0) {
        nextPrayer = allEvents[0];
      } else {
        // Fallback to obligatory only
        nextPrayer = getNextPrayer(
          prayerTimes,
          currentTime,
          settings.location.latitude,
          settings.location.longitude,
          settings.calculationMethod,
          settings.highLatitudeRule,
          settings.school
        );
      }
    } else {
      // Use obligatory prayers only
      nextPrayer = getNextPrayer(
        prayerTimes,
        currentTime,
        settings.location.latitude,
        settings.location.longitude,
        settings.calculationMethod,
        settings.highLatitudeRule,
        settings.school
      );
    }

    const countdown = nextPrayer.time.getTime() - currentTime.getTime();
    const fastingToday = isFastingDay(currentTime, schedule);
    const boundaries = calculateFastingBoundaries(prayerTimes, settings.fastingBoundaries);

    // Calculate Nafl times for Home display
    const tomorrow = new Date(currentTime);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowPrayerTimes = calculatePrayerTimes(
      tomorrow,
      settings.location.latitude,
      settings.location.longitude,
      settings.calculationMethod,
      settings.highLatitudeRule,
      settings.school
    );
    const naflTimes = naflSettings?.enabled ? calculateNaflTimes(prayerTimes, tomorrowPrayerTimes.fajr, naflSettings) : null;

    // Get enabled Nafl prayers for Home (max 2)
    const enabledNafl: Array<{ name: string; start: Date; end: Date }> = [];
    if (naflSettings?.enabled && naflSettings.showNaflOnHome && naflTimes) {
      if (naflTimes.ishraq && naflSettings.items.ishraqEnabled) {
        enabledNafl.push({ name: 'Ishraq', start: naflTimes.ishraq.start, end: naflTimes.ishraq.end });
      }
      if (naflTimes.duha && naflSettings.items.duhaEnabled) {
        enabledNafl.push({ name: 'Duha (Chasht)', start: naflTimes.duha.start, end: naflTimes.duha.end });
      }
      if (naflTimes.tahajjud && naflSettings.items.tahajjudEnabled) {
        enabledNafl.push({ name: 'Tahajjud', start: naflTimes.tahajjud.start, end: naflTimes.tahajjud.end });
      }
      if (naflTimes.awwabin && naflSettings.items.awwabinEnabled) {
        enabledNafl.push({ name: 'Awwabin', start: naflTimes.awwabin.start, end: naflTimes.awwabin.end });
      }
    }
    const displayedNafl = enabledNafl.slice(0, 2);
    const hasMoreNafl = enabledNafl.length > 2;

    return (
      <Screen>
        <SafeAreaView edges={['top']} style={{ flex: 1 }}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ flexGrow: 1 }}
            scrollEnabled={true}
          >
            <Container style={{ paddingVertical: theme.spacing.lg }}>
              {/* Header */}
              <View style={{ marginBottom: theme.spacing.xl }}>
                <Row justify="flex-end" align="center" style={{ marginBottom: theme.spacing.md }}>
                  <Small style={{ color: theme.colors.subtext }}>
                    {locationLoading ? 'Locating…' : locationName || 'Locating…'}
                  </Small>
                </Row>
                <H1 style={{ fontSize: theme.fontSize.xxl, fontWeight: '700' }}>
                  {formatTime(currentTime, settings.timeFormat)}
                </H1>
              </View>

              {/* Cards Row - responsive */}
              {isWide ? (
                <Row justify="space-between" style={{ marginBottom: theme.spacing.md }}>
                  <View style={{ flex: 1, marginRight: theme.spacing.sm }}>
                    {/* Next Prayer Card */}
                    <Card>
                      <Small style={{ marginBottom: theme.spacing.sm, color: theme.colors.subtext }}>Next Prayer</Small>
                      <H2 style={{ color: theme.colors.tint, marginBottom: theme.spacing.xs, fontSize: theme.fontSize.lg }}>
                        {nextPrayer.name}
                        {nextPrayer.isNafl && (
                          <Small style={{ color: theme.colors.subtext, marginLeft: theme.spacing.xs, fontSize: theme.fontSize.sm }}>
                            (Optional)
                          </Small>
                        )}
                      </H2>
                      <Body style={{ marginBottom: theme.spacing.sm }}>
                        {formatTime(nextPrayer.time, settings.timeFormat)}
                      </Body>
                      <H1 style={{ 
                        fontSize: theme.fontSize.xl, 
                        color: theme.colors.tint,
                        fontFamily: 'monospace',
                        fontWeight: '600',
                        letterSpacing: 1,
                      }}>
                        {formatCountdown(countdown)}
                      </H1>
                    </Card>
                  </View>
                  <View style={{ flex: 1, marginLeft: theme.spacing.sm }}>
                    {/* Fasting Times Card */}
                    <Card style={{
                      backgroundColor: theme.colors.background,
                      borderWidth: 1,
                      borderColor: theme.colors.border,
                      shadowOpacity: 0,
                      elevation: 0,
                    }}>
                      <Small style={{ marginBottom: theme.spacing.sm }}>Fasting Times</Small>
                      <Row justify="space-between" style={{ marginBottom: theme.spacing.xs }}>
                        <Small>Suhoor ends</Small>
                        <Body style={{ fontWeight: '600' }}>
                          {formatTime(boundaries.suhoorEnd, settings.timeFormat)}
                        </Body>
                      </Row>
                      <Row justify="space-between" style={{ marginBottom: theme.spacing.xs }}>
                        <Small>Iftaar</Small>
                        <Body style={{ fontWeight: '600' }}>
                          {formatTime(boundaries.iftaar, settings.timeFormat)}
                        </Body>
                      </Row>
                      <View
                        style={{
                          marginTop: theme.spacing.sm,
                          paddingTop: theme.spacing.sm,
                          borderTopWidth: 1,
                          borderTopColor: theme.colors.border,
                        }}
                      >
                        <TouchableOpacity onPress={() => setShowFastingPlanModal(true)}>
                          <Row justify="space-between" align="center">
                            <Small style={{ color: theme.colors.subtext }}>
                              Fasting plan: {formatScheduleDisplay(schedule)}
                            </Small>
                            <Small style={{ color: theme.colors.tint }}>›</Small>
                          </Row>
                        </TouchableOpacity>
                      </View>
                    </Card>
                  </View>
                </Row>
              ) : (
                <>
                  {/* Next Prayer Card */}
                  <Card style={{ marginBottom: theme.spacing.md }}>
                    <Small style={{ marginBottom: theme.spacing.sm, color: theme.colors.subtext }}>Next Prayer</Small>
                    <H2 style={{ color: theme.colors.tint, marginBottom: theme.spacing.xs, fontSize: theme.fontSize.lg }}>
                      {nextPrayer.name}
                      {nextPrayer.isNafl && (
                        <Small style={{ color: theme.colors.subtext, marginLeft: theme.spacing.xs, fontSize: theme.fontSize.sm }}>
                          (Optional)
                        </Small>
                      )}
                    </H2>
                    <Body style={{ marginBottom: theme.spacing.sm }}>
                      {formatTime(nextPrayer.time, settings.timeFormat)}
                    </Body>
                    <H1 style={{ 
                      fontSize: theme.fontSize.xl, 
                      color: theme.colors.tint,
                      fontFamily: 'monospace',
                      fontWeight: '600',
                      letterSpacing: 1,
                    }}>
                      {formatCountdown(countdown)}
                    </H1>
                  </Card>

                  {/* Fasting Times Card */}
                  <Card style={{ 
                    marginBottom: theme.spacing.md,
                    backgroundColor: theme.colors.background,
                    borderWidth: 1,
                    borderColor: theme.colors.border,
                    shadowOpacity: 0,
                    elevation: 0,
                  }}>
                    <Small style={{ marginBottom: theme.spacing.sm }}>Fasting Times</Small>
                    <Row justify="space-between" style={{ marginBottom: theme.spacing.xs }}>
                      <Small>Suhoor ends</Small>
                      <Body style={{ fontWeight: '600' }}>
                        {formatTime(boundaries.suhoorEnd, settings.timeFormat)}
                      </Body>
                    </Row>
                    <Row justify="space-between" style={{ marginBottom: theme.spacing.xs }}>
                      <Small>Iftaar</Small>
                      <Body style={{ fontWeight: '600' }}>
                        {formatTime(boundaries.iftaar, settings.timeFormat)}
                      </Body>
                    </Row>
                    <View
                      style={{
                        marginTop: theme.spacing.sm,
                        paddingTop: theme.spacing.sm,
                        borderTopWidth: 1,
                        borderTopColor: theme.colors.border,
                      }}
                    >
                      <TouchableOpacity onPress={() => setShowFastingPlanModal(true)}>
                        <Row justify="space-between" align="center">
                          <Small style={{ color: theme.colors.subtext }}>
                            Fasting plan: {formatScheduleDisplay(schedule)}
                          </Small>
                          <Small style={{ color: theme.colors.tint }}>›</Small>
                        </Row>
                      </TouchableOpacity>
                    </View>
                  </Card>
                </>
              )}

              {/* Prayer Times Card - Compact List */}
              <Card style={{ marginBottom: theme.spacing.md }}>
                <Small style={{ marginBottom: theme.spacing.md }}>Prayer Times Today</Small>
                {['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'].map((prayerName, index) => {
                  const prayerTime = prayerTimes[prayerName.toLowerCase() as keyof PrayerTime] as Date;
                  const isLast = index === 4;
                  const isNextPrayer = nextPrayer.name === prayerName && !nextPrayer.isNafl;
                  
                  return (
                    <View key={prayerName}>
                      <Row
                        justify="space-between"
                        style={{ 
                          paddingVertical: theme.spacing.sm,
                          paddingHorizontal: isNextPrayer ? theme.spacing.sm : 0,
                          backgroundColor: isNextPrayer ? theme.colors.tint + '08' : 'transparent',
                          borderRadius: isNextPrayer ? theme.radius.sm : 0,
                          marginHorizontal: isNextPrayer ? -theme.spacing.sm : 0,
                        }}
                      >
                        <Body style={{
                          fontWeight: isNextPrayer ? '600' : '400',
                          color: isNextPrayer ? theme.colors.tint : theme.colors.text,
                        }}>
                          {prayerName}
                        </Body>
                        <Body style={{ fontWeight: '500' }}>
                          {formatTime(prayerTime, settings.timeFormat)}
                        </Body>
                      </Row>
                      {!isLast && (
                        <View
                          style={{
                            height: 1,
                            backgroundColor: theme.colors.border,
                          }}
                        />
                      )}
                    </View>
                  );
                })}
              </Card>

              {/* Optional Nafl Section - Subtle */}
              {naflSettings?.enabled && naflSettings.showNaflOnHome && displayedNafl.length > 0 && (
                <Card style={{ marginBottom: theme.spacing.md, backgroundColor: theme.colors.background, borderWidth: 1, borderColor: theme.colors.border }}>
                  <Row justify="space-between" align="center" style={{ marginBottom: theme.spacing.sm }}>
                    <Small style={{ color: theme.colors.subtext, fontSize: theme.fontSize.sm }}>Optional</Small>
                    {hasMoreNafl && (
                      <TouchableOpacity
                        onPress={() => {
                          navigation.navigate('PrayerTimes' as never);
                        }}
                      >
                        <Small style={{ color: theme.colors.tint, fontSize: theme.fontSize.xs }}>
                          View all →
                        </Small>
                      </TouchableOpacity>
                    )}
                  </Row>
                  {displayedNafl.map((nafl, index) => (
                    <View key={nafl.name}>
                      <Row justify="space-between" style={{ paddingVertical: theme.spacing.xs }}>
                        <Small style={{ color: theme.colors.subtext }}>
                          {nafl.name}
                        </Small>
                        <Small style={{ color: theme.colors.subtext, fontWeight: '500' }}>
                          {formatTime(nafl.start, settings.timeFormat)} - {formatTime(nafl.end, settings.timeFormat)}
                        </Small>
                      </Row>
                      {index < displayedNafl.length - 1 && (
                        <View
                          style={{
                            height: 1,
                            backgroundColor: theme.colors.border,
                            opacity: 0.3,
                          }}
                        />
                      )}
                    </View>
                  ))}
                </Card>
              )}
            </Container>
          </ScrollView>
        </SafeAreaView>
        <FastingPlanModal
          visible={showFastingPlanModal}
          onClose={() => {
            setShowFastingPlanModal(false);
            // Reload schedule when modal closes
            storage.getSchedule().then(setSchedule);
          }}
          onScheduleChange={(newSchedule) => {
            setSchedule(newSchedule);
          }}
        />
      </Screen>
    );
  } catch (error) {
    console.error('Error rendering HomeScreen:', error);
    return (
      <Screen>
        <Container>
          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
            <H2>Error loading prayer times</H2>
            <Spacer size={theme.spacing.sm} />
            <Small>{String(error)}</Small>
          </View>
        </Container>
      </Screen>
    );
  }
}
