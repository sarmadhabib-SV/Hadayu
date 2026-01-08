import React, { useState, useEffect } from 'react';
import { ScrollView, ActivityIndicator, View, TouchableOpacity, Modal, TextInput, Switch } from 'react-native';
import { DateTime } from 'luxon';
import { storage } from '../lib/storage';
import { calculatePrayerTimes, getNextPrayer } from '../lib/prayer';
import { formatTime, addDays, toISOString, fromISOString } from '../lib/time';
import { calculateFastingBoundaries } from '../lib/fasting';
import { Settings, PrayerTime } from '../types';
import { naflStorage } from '../lib/naflStorage';
import { calculateNaflTimes } from '../lib/nafl';
import { NaflSettings } from '../types/nafl';
import {
  Screen,
  Container,
  Card,
  Row,
  Spacer,
  SectionHeader,
  Body,
  Small,
  Pill,
  SecondaryButton,
} from '../ui/components';
import { useTheme } from '../ui/useTheme';

type Mode = 'Today' | 'Tomorrow' | 'Pick Date' | '7-Day';

// Date picker component
const DatePickerButton: React.FC<{
  value: Date;
  onSelect: (date: Date) => void;
  placeholder: string;
}> = ({ value, onSelect, placeholder }) => {
  const theme = useTheme();
  const [showPicker, setShowPicker] = useState(false);
  const [tempDate, setTempDate] = useState('');

  const handleConfirm = () => {
    if (tempDate) {
      const date = fromISOString(tempDate);
      onSelect(date);
    }
    setShowPicker(false);
  };

  const formatDateDisplay = (date: Date): string => {
    return DateTime.fromJSDate(date).toFormat('EEE, MMM d');
  };

  return (
    <>
      <TouchableOpacity
        onPress={() => {
          setTempDate(value ? toISOString(value) : '');
          setShowPicker(true);
        }}
        style={{
          backgroundColor: theme.colors.background,
          borderRadius: theme.radius.md,
          padding: theme.spacing.md,
          borderWidth: 1,
          borderColor: theme.colors.border,
        }}
      >
        <Body style={{ color: value ? theme.colors.text : theme.colors.subtext }}>
          {value ? formatDateDisplay(value) : placeholder}
        </Body>
      </TouchableOpacity>

      <Modal visible={showPicker} transparent animationType="slide">
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(0,0,0,0.5)',
            justifyContent: 'flex-end',
          }}
        >
          <View
            style={{
              backgroundColor: theme.colors.card,
              borderTopLeftRadius: theme.radius.lg,
              borderTopRightRadius: theme.radius.lg,
              padding: theme.spacing.lg,
            }}
          >
            <Small style={{ marginBottom: theme.spacing.sm }}>Enter date (YYYY-MM-DD)</Small>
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
              placeholder="2024-01-01"
              placeholderTextColor={theme.colors.subtext}
              value={tempDate}
              onChangeText={setTempDate}
              autoFocus
            />
            <Row justify="flex-end" style={{ gap: theme.spacing.sm }}>
              <SecondaryButton onPress={() => setShowPicker(false)}>Cancel</SecondaryButton>
              <TouchableOpacity
                onPress={handleConfirm}
                style={{
                  backgroundColor: theme.colors.tint,
                  paddingHorizontal: theme.spacing.lg,
                  paddingVertical: theme.spacing.md,
                  borderRadius: theme.radius.md,
                }}
              >
                <Body style={{ color: '#FFFFFF', fontWeight: '600' }}>Confirm</Body>
              </TouchableOpacity>
            </Row>
          </View>
        </View>
      </Modal>
    </>
  );
};

export default function PrayerTimesScreen() {
  const theme = useTheme();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [naflSettings, setNaflSettings] = useState<NaflSettings | null>(null);
  const [schedule, setSchedule] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<Mode>('Today');
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [showFastingTimes, setShowFastingTimes] = useState(false);
  const [showNafl, setShowNafl] = useState(false);
  const [currentTime, setCurrentTime] = useState<Date>(new Date());

  useEffect(() => {
    loadSettings();
    const timeInterval = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timeInterval);
  }, []);

  useEffect(() => {
    if (settings && naflSettings !== null) {
      setLoading(false);
    }
  }, [settings, naflSettings]);

  const loadSettings = async () => {
    try {
      const [loaded, loadedNafl, loadedSchedule] = await Promise.all([
        storage.getSettings(),
        naflStorage.get(),
        storage.getSchedule(),
      ]);
      if (loaded) {
        setSettings(loaded);
        setNaflSettings(loadedNafl);
        setSchedule(loadedSchedule);
      } else {
        setLoading(false);
      }
    } catch (error) {
      console.error('Error loading settings:', error);
      setLoading(false);
    }
  };

  const getDateForMode = (): Date => {
    const today = new Date();
    switch (mode) {
      case 'Today':
        return today;
      case 'Tomorrow':
        return addDays(today, 1);
      case 'Pick Date':
        return selectedDate;
      default:
        return today;
    }
  };

  const calculateTimesForDate = (date: Date): { prayerTimes: PrayerTime; naflTimes: any; boundaries: any } | null => {
    if (!settings) return null;

    const prayerTimes = calculatePrayerTimes(
      date,
      settings.location.latitude,
      settings.location.longitude,
      settings.calculationMethod,
      settings.highLatitudeRule,
      settings.school
    );

    const tomorrowDate = addDays(date, 1);
    const tomorrowPrayerTimes = calculatePrayerTimes(
      tomorrowDate,
      settings.location.latitude,
      settings.location.longitude,
      settings.calculationMethod,
      settings.highLatitudeRule,
      settings.school
    );

    let naflTimes = null;
    if (naflSettings?.enabled) {
      naflTimes = calculateNaflTimes(prayerTimes, tomorrowPrayerTimes.fajr, naflSettings);
      // Always return an object (even if empty) for consistency
      if (!naflTimes) {
        naflTimes = {};
      }
    }

    const boundaries = calculateFastingBoundaries(prayerTimes, settings.fastingBoundaries);

    return { prayerTimes, naflTimes, boundaries };
  };

  const getNextPrayerForDate = (prayerTimes: PrayerTime, date: Date): { name: string; time: Date } | null => {
    if (!settings) return null;
    
    // Use current time if viewing today, otherwise use start of the selected date
    const dateCopy = new Date(date);
    const referenceTime = mode === 'Today' ? currentTime : new Date(dateCopy.setHours(0, 0, 0, 0));
    
    return getNextPrayer(
      prayerTimes,
      referenceTime,
      settings.location.latitude,
      settings.location.longitude,
      settings.calculationMethod,
      settings.highLatitudeRule,
      settings.school
    );
  };

  const renderModeSelector = () => {
    const modes: Mode[] = ['Today', 'Tomorrow', 'Pick Date', '7-Day'];
    
    return (
      <Card style={{ marginBottom: theme.spacing.md }}>
        <Row justify="space-between" style={{ flexWrap: 'wrap', gap: theme.spacing.xs }}>
          {modes.map((m) => (
            <TouchableOpacity
              key={m}
              onPress={() => setMode(m)}
              style={{ flex: 1, minWidth: '22%' }}
            >
              <Pill
                style={{
                  backgroundColor: mode === m ? theme.colors.tint : 'transparent',
                  borderWidth: 1,
                  borderColor: mode === m ? theme.colors.tint : theme.colors.border,
                  alignItems: 'center',
                }}
                textStyle={{
                  color: mode === m ? '#FFFFFF' : theme.colors.text,
                }}
              >
                {m}
              </Pill>
            </TouchableOpacity>
          ))}
        </Row>
      </Card>
    );
  };

  const renderSingleDayView = (date: Date, showDateLabel: boolean = false) => {
    const times = calculateTimesForDate(date);
    if (!times || !settings) return null;

    const { prayerTimes, naflTimes, boundaries } = times;
    const nextPrayer = getNextPrayerForDate(prayerTimes, date);
    const prayerNames = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];

    const formatDateLabel = (d: Date): string => {
      return DateTime.fromJSDate(d).toFormat('EEE, MMM d');
    };

    return (
      <>
        {showDateLabel && mode === 'Pick Date' && (
          <Card style={{ marginBottom: theme.spacing.md }}>
            <Body style={{ fontWeight: '600', fontSize: theme.fontSize.lg }}>
              {formatDateLabel(date)}
            </Body>
          </Card>
        )}

        {/* Obligatory Prayers */}
        <Card style={{ marginBottom: theme.spacing.md }}>
          <Small style={{ marginBottom: theme.spacing.md }}>Prayer Times</Small>
          {prayerNames.map((prayerName, index) => {
            const prayerTime = prayerTimes[prayerName.toLowerCase() as keyof PrayerTime] as Date;
            const isLast = index === prayerNames.length - 1;
            const isNext = nextPrayer?.name === prayerName;
            
            return (
              <View key={prayerName}>
                <Row
                  justify="space-between"
                  style={{ 
                    paddingVertical: theme.spacing.sm,
                    paddingHorizontal: isNext ? theme.spacing.sm : 0,
                    backgroundColor: isNext ? theme.colors.tint + '08' : 'transparent',
                    borderRadius: isNext ? theme.radius.sm : 0,
                    marginHorizontal: isNext ? -theme.spacing.sm : 0,
                  }}
                >
                  <Body style={{
                    fontWeight: isNext ? '600' : '400',
                    color: isNext ? theme.colors.tint : theme.colors.text,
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

        {/* Fasting Times */}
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
          <Row justify="space-between">
            <Small>Iftaar</Small>
            <Body style={{ fontWeight: '600' }}>
              {formatTime(boundaries.iftaar, settings.timeFormat)}
            </Body>
          </Row>
        </Card>

        {/* Nafl Windows */}
        {naflSettings?.enabled && naflTimes && (
          <Card style={{ marginBottom: theme.spacing.md }}>
            <Small style={{ marginBottom: theme.spacing.md, color: theme.colors.subtext }}>Optional</Small>
            {naflTimes.ishraq && naflSettings.items.ishraqEnabled && (
              <View>
                <Row justify="space-between" style={{ paddingVertical: theme.spacing.sm }}>
                  <Small style={{ color: theme.colors.subtext }}>Ishraq</Small>
                  <Small style={{ color: theme.colors.subtext, fontWeight: '500' }}>
                    {formatTime(naflTimes.ishraq.start, settings.timeFormat)} - {formatTime(naflTimes.ishraq.end, settings.timeFormat)}
                  </Small>
                </Row>
                <View style={{ height: 1, backgroundColor: theme.colors.border }} />
              </View>
            )}
            {naflTimes.duha && naflSettings.items.duhaEnabled && (
              <View>
                <Row justify="space-between" style={{ paddingVertical: theme.spacing.sm }}>
                  <Small style={{ color: theme.colors.subtext }}>Duha (Chasht)</Small>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Small style={{ color: theme.colors.subtext, fontWeight: '500' }}>
                      {formatTime(naflTimes.duha.start, settings.timeFormat)} - {formatTime(naflTimes.duha.end, settings.timeFormat)}
                    </Small>
                    {naflTimes.duha.recommended && (
                      <Small style={{ color: theme.colors.subtext, marginTop: theme.spacing.xs, fontSize: theme.fontSize.xs }}>
                        Best: {formatTime(naflTimes.duha.recommended, settings.timeFormat)}
                      </Small>
                    )}
                  </View>
                </Row>
                <View style={{ height: 1, backgroundColor: theme.colors.border }} />
              </View>
            )}
            {naflTimes.tahajjud && naflSettings.items.tahajjudEnabled && (
              <View>
                <Row justify="space-between" style={{ paddingVertical: theme.spacing.sm }}>
                  <Small style={{ color: theme.colors.subtext }}>Tahajjud</Small>
                  <Small style={{ color: theme.colors.subtext, fontWeight: '500' }}>
                    {formatTime(naflTimes.tahajjud.start, settings.timeFormat)} - {formatTime(naflTimes.tahajjud.end, settings.timeFormat)}
                  </Small>
                </Row>
                <View style={{ height: 1, backgroundColor: theme.colors.border }} />
              </View>
            )}
            {naflTimes.awwabin && naflSettings.items.awwabinEnabled && (
              <View>
                <Row justify="space-between" style={{ paddingVertical: theme.spacing.sm }}>
                  <Small style={{ color: theme.colors.subtext }}>Awwabin</Small>
                  <Small style={{ color: theme.colors.subtext, fontWeight: '500' }}>
                    {formatTime(naflTimes.awwabin.start, settings.timeFormat)} - {formatTime(naflTimes.awwabin.end, settings.timeFormat)}
                  </Small>
                </Row>
              </View>
            )}
          </Card>
        )}
      </>
    );
  };

  const renderSevenDayView = () => {
    if (!settings) return null;

    const today = new Date();
    const prayerNames = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
    const days: Array<{ date: Date; prayerTimes: PrayerTime; boundaries?: any; naflTimes?: any }> = [];

    for (let i = 0; i < 7; i++) {
      const date = addDays(today, i);
      const times = calculateTimesForDate(date);
      if (times) {
        days.push({
          date,
          prayerTimes: times.prayerTimes,
          boundaries: times.boundaries,
          naflTimes: times.naflTimes,
        });
      }
    }

    const formatDayLabel = (date: Date): string => {
      const dt = DateTime.fromJSDate(date);
      if (DateTime.fromJSDate(today).hasSame(dt, 'day')) {
        return 'Today';
      }
      if (DateTime.fromJSDate(addDays(today, 1)).hasSame(dt, 'day')) {
        return 'Tomorrow';
      }
      return dt.toFormat('EEE, MMM d');
    };

    return (
      <>
        {/* Toggles */}
        <Card style={{ marginBottom: theme.spacing.md }}>
          <Row justify="space-between" align="center" style={{ marginBottom: theme.spacing.sm }}>
            <Small>Show fasting times</Small>
            <Switch
              value={showFastingTimes}
              onValueChange={setShowFastingTimes}
              trackColor={{ false: theme.colors.border, true: theme.colors.tint + '80' }}
              thumbColor={showFastingTimes ? theme.colors.tint : theme.colors.subtext}
            />
          </Row>
          <Row justify="space-between" align="center">
            <Small>Show Nafl windows</Small>
            <Switch
              value={showNafl}
              onValueChange={setShowNafl}
              trackColor={{ false: theme.colors.border, true: theme.colors.tint + '80' }}
              thumbColor={showNafl ? theme.colors.tint : theme.colors.subtext}
            />
          </Row>
        </Card>

        {/* 7-Day Table */}
        <Card>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View>
              {/* Header Row */}
              <Row style={{ marginBottom: theme.spacing.sm, paddingBottom: theme.spacing.sm, borderBottomWidth: 1, borderBottomColor: theme.colors.border }}>
                <View style={{ width: 100 }}>
                  <Small style={{ fontWeight: '600' }}>Day</Small>
                </View>
                {prayerNames.map((name) => (
                  <View key={name} style={{ width: 70, alignItems: 'center' }}>
                    <Small style={{ fontWeight: '600' }}>{name}</Small>
                  </View>
                ))}
              </Row>

              {/* Data Rows */}
              {days.map((day, dayIndex) => {
                // Check if there are any Nafl windows to show
                const shouldShowNafl = showNafl && naflSettings?.enabled && day.naflTimes;
                const hasNaflWindows = shouldShowNafl && (
                  (day.naflTimes.ishraq && naflSettings.items.ishraqEnabled) ||
                  (day.naflTimes.duha && naflSettings.items.duhaEnabled) ||
                  (day.naflTimes.tahajjud && naflSettings.items.tahajjudEnabled) ||
                  (day.naflTimes.awwabin && naflSettings.items.awwabinEnabled)
                );
                
                return (
                  <View key={dayIndex}>
                    <Row style={{ paddingVertical: theme.spacing.sm }}>
                      <View style={{ width: 100 }}>
                        <Small>{formatDayLabel(day.date)}</Small>
                      </View>
                      {prayerNames.map((prayerName) => {
                        const prayerTime = day.prayerTimes[prayerName.toLowerCase() as keyof PrayerTime] as Date;
                        return (
                          <View key={prayerName} style={{ width: 70, alignItems: 'center' }}>
                            <Small style={{ fontSize: theme.fontSize.xs }}>
                              {formatTime(prayerTime, settings.timeFormat)}
                            </Small>
                          </View>
                        );
                      })}
                    </Row>
                    {showFastingTimes && day.boundaries && (
                      <Row style={{ paddingVertical: theme.spacing.xs, paddingLeft: 100, backgroundColor: theme.colors.background + '40' }}>
                        <Small style={{ fontSize: theme.fontSize.xs, color: theme.colors.subtext }}>
                          Suhoor: {formatTime(day.boundaries.suhoorEnd, settings.timeFormat)} • Iftaar: {formatTime(day.boundaries.iftaar, settings.timeFormat)}
                        </Small>
                      </Row>
                    )}
                    {hasNaflWindows && (
                      <View style={{ paddingVertical: theme.spacing.xs, paddingLeft: 100, backgroundColor: theme.colors.background + '40' }}>
                        {day.naflTimes.ishraq && naflSettings.items.ishraqEnabled && (
                          <Small style={{ fontSize: theme.fontSize.xs, color: theme.colors.subtext, marginBottom: theme.spacing.xs }}>
                            Ishraq: {formatTime(day.naflTimes.ishraq.start, settings.timeFormat)} - {formatTime(day.naflTimes.ishraq.end, settings.timeFormat)}
                          </Small>
                        )}
                        {day.naflTimes.duha && naflSettings.items.duhaEnabled && (
                          <Small style={{ fontSize: theme.fontSize.xs, color: theme.colors.subtext, marginBottom: theme.spacing.xs }}>
                            Duha (Chasht): {formatTime(day.naflTimes.duha.start, settings.timeFormat)} - {formatTime(day.naflTimes.duha.end, settings.timeFormat)}
                            {day.naflTimes.duha.recommended && ` (Best: ${formatTime(day.naflTimes.duha.recommended, settings.timeFormat)})`}
                          </Small>
                        )}
                        {day.naflTimes.tahajjud && naflSettings.items.tahajjudEnabled && (
                          <Small style={{ fontSize: theme.fontSize.xs, color: theme.colors.subtext, marginBottom: theme.spacing.xs }}>
                            Tahajjud: {formatTime(day.naflTimes.tahajjud.start, settings.timeFormat)} - {formatTime(day.naflTimes.tahajjud.end, settings.timeFormat)}
                          </Small>
                        )}
                        {day.naflTimes.awwabin && naflSettings.items.awwabinEnabled && (
                          <Small style={{ fontSize: theme.fontSize.xs, color: theme.colors.subtext }}>
                            Awwabin: {formatTime(day.naflTimes.awwabin.start, settings.timeFormat)} - {formatTime(day.naflTimes.awwabin.end, settings.timeFormat)}
                          </Small>
                        )}
                      </View>
                    )}
                    {dayIndex < days.length - 1 && (
                      <View style={{ height: 1, backgroundColor: theme.colors.border, marginLeft: 100 }} />
                    )}
                  </View>
                );
              })}
            </View>
          </ScrollView>
        </Card>
      </>
    );
  };

  if (loading) {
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

  if (!settings) {
    return (
      <Screen>
        <Container>
          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
            <Body>Please configure settings first</Body>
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
          {renderModeSelector()}

          {mode === 'Pick Date' && (
            <Card style={{ marginBottom: theme.spacing.md }}>
              <Small style={{ marginBottom: theme.spacing.xs }}>Select Date</Small>
              <DatePickerButton
                value={selectedDate}
                onSelect={setSelectedDate}
                placeholder="Select a date"
              />
            </Card>
          )}

          {mode === '7-Day' ? renderSevenDayView() : renderSingleDayView(getDateForMode(), mode === 'Pick Date')}
        </ScrollView>
      </Container>
    </Screen>
  );
}
