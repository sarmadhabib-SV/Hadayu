import React, { useState, useEffect, useRef } from 'react';
import { ScrollView, TouchableOpacity, View, Modal, TextInput } from 'react-native';
import { DateTime } from 'luxon';
import { storage } from '../lib/storage';
import { scheduleNotifications } from '../lib/notifications';
import { getUpcomingFastingDates } from '../lib/schedule';
import { fromISOString } from '../lib/time';
import { Schedule } from '../types';
import {
  Card,
  Row,
  SectionHeader,
  Body,
  Small,
  Pill,
  SecondaryButton,
} from '../ui/components';
import { useTheme } from '../ui/useTheme';

// Simple date picker component
const DatePickerButton: React.FC<{
  value: string;
  onSelect: (date: string) => void;
  placeholder: string;
  minimumDate?: string;
  maximumDate?: string;
}> = ({ value, onSelect, placeholder, minimumDate, maximumDate }) => {
  const theme = useTheme();
  const [showPicker, setShowPicker] = useState(false);
  const [tempDate, setTempDate] = useState(value || '');

  const handleConfirm = () => {
    if (tempDate) {
      onSelect(tempDate);
    }
    setShowPicker(false);
  };

  return (
    <>
      <TouchableOpacity
        onPress={() => {
          setTempDate(value || '');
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
          {value || placeholder}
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

interface FastingPlanModalProps {
  visible: boolean;
  onClose: () => void;
  onScheduleChange?: (schedule: Schedule) => void;
}

export default function FastingPlanModal({ visible, onClose, onScheduleChange }: FastingPlanModalProps) {
  const theme = useTheme();
  const [schedule, setSchedule] = useState<Schedule>({ type: 'Daily' });
  const [weeklyDays, setWeeklyDays] = useState<number[]>([]);
  const [dateRangeStart, setDateRangeStart] = useState<string>('');
  const [dateRangeEnd, setDateRangeEnd] = useState<string>('');
  const [specificDates, setSpecificDates] = useState<string[]>([]);
  const [upcomingDates, setUpcomingDates] = useState<Date[]>([]);
  const [settings, setSettings] = useState<any>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [tempNewDate, setTempNewDate] = useState('');

  useEffect(() => {
    if (visible) {
      loadSchedule();
      loadSettings();
    }
  }, [visible]);

  useEffect(() => {
    if (visible) {
      updatePreview();
    }
  }, [schedule, weeklyDays, dateRangeStart, dateRangeEnd, specificDates, visible]);

  // Auto-save when schedule changes, but use a ref to prevent infinite loops
  const prevScheduleRef = useRef<string>('');
  const isInitialLoadRef = useRef(true);
  
  useEffect(() => {
    if (visible) {
      const currentScheduleStr = JSON.stringify(buildSchedule());
      if (currentScheduleStr !== prevScheduleRef.current) {
        if (!isInitialLoadRef.current) {
          // Only auto-save if schedule actually changed (not initial load)
          autoSave();
        }
        prevScheduleRef.current = currentScheduleStr;
        isInitialLoadRef.current = false;
      }
    } else {
      // Reset when modal closes
      isInitialLoadRef.current = true;
      prevScheduleRef.current = '';
    }
  }, [schedule, weeklyDays, dateRangeStart, dateRangeEnd, specificDates, visible]);

  const loadSchedule = async () => {
    const loaded = await storage.getSchedule();
    if (loaded) {
      setSchedule(loaded);
      if (loaded.type === 'Weekly') {
        setWeeklyDays(loaded.weekdays);
      } else if (loaded.type === 'Date Range') {
        setDateRangeStart(loaded.startDate);
        setDateRangeEnd(loaded.endDate);
      } else if (loaded.type === 'Specific Dates') {
        setSpecificDates(loaded.dates);
      }
    } else {
      setSchedule({ type: 'Daily' });
      setWeeklyDays([]);
      setDateRangeStart('');
      setDateRangeEnd('');
      setSpecificDates([]);
    }
  };

  const loadSettings = async () => {
    const loaded = await storage.getSettings();
    setSettings(loaded);
  };

  const updatePreview = () => {
    const dates = getUpcomingFastingDates(schedule, 5);
    setUpcomingDates(dates);
  };

  const buildSchedule = (): Schedule => {
    switch (schedule.type) {
      case 'Daily':
        return { type: 'Daily' };
      case 'Weekly':
        return { type: 'Weekly', weekdays: weeklyDays };
      case 'Date Range':
        return {
          type: 'Date Range',
          startDate: dateRangeStart,
          endDate: dateRangeEnd,
        };
      case 'Specific Dates':
        return {
          type: 'Specific Dates',
          dates: specificDates,
        };
      default:
        return { type: 'Daily' };
    }
  };

  const autoSave = async () => {
    try {
      const finalSchedule = buildSchedule();
      await storage.saveSchedule(finalSchedule);
      // Don't call setSchedule here to avoid triggering the effect again
      // The schedule state is already correct from the user's action
      
      if (settings) {
        await scheduleNotifications(settings, finalSchedule);
      }

      if (onScheduleChange) {
        onScheduleChange(finalSchedule);
      }
    } catch (error) {
      console.error('Error auto-saving schedule:', error);
    }
  };

  const toggleWeekday = (day: number) => {
    const newDays = weeklyDays.includes(day)
      ? weeklyDays.filter((d) => d !== day)
      : [...weeklyDays, day].sort();
    setWeeklyDays(newDays);
    setSchedule({ type: 'Weekly', weekdays: newDays });
  };

  const handleDateRangeStart = (date: string) => {
    setDateRangeStart(date);
    if (date && dateRangeEnd) {
      if (date > dateRangeEnd) {
        setDateRangeEnd('');
      }
      setSchedule({ type: 'Date Range', startDate: date, endDate: dateRangeEnd });
    } else if (date) {
      setSchedule({ type: 'Date Range', startDate: date, endDate: dateRangeEnd });
    }
  };

  const handleDateRangeEnd = (date: string) => {
    if (dateRangeStart && date < dateRangeStart) {
      return;
    }
    setDateRangeEnd(date);
    if (dateRangeStart && date) {
      setSchedule({ type: 'Date Range', startDate: dateRangeStart, endDate: date });
    }
  };

  const handleAddDate = () => {
    if (tempNewDate && !specificDates.includes(tempNewDate)) {
      const newDates = [...specificDates, tempNewDate].sort();
      setSpecificDates(newDates);
      setSchedule({ type: 'Specific Dates', dates: newDates });
      setTempNewDate('');
      setShowDatePicker(false);
    }
  };

  const handleRemoveDate = (date: string) => {
    const newDates = specificDates.filter((d) => d !== date);
    setSpecificDates(newDates);
    setSchedule({ type: 'Specific Dates', dates: newDates });
  };

  const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const weekdayIndices = [1, 2, 3, 4, 5, 6, 0];

  const formatDateForDisplay = (date: Date): string => {
    return DateTime.fromJSDate(date).toFormat('MMM d, yyyy');
  };

  const scheduleTypeOptions: Schedule['type'][] = ['Daily', 'Weekly', 'Date Range', 'Specific Dates'];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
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
            borderTopLeftRadius: theme.radius.xl,
            borderTopRightRadius: theme.radius.xl,
            maxHeight: '90%',
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: theme.spacing.lg,
              borderBottomWidth: 1,
              borderBottomColor: theme.colors.border,
            }}
          >
            <SectionHeader>Fasting Plan</SectionHeader>
            <TouchableOpacity onPress={onClose}>
              <Body style={{ color: theme.colors.tint, fontWeight: '600' }}>Done</Body>
            </TouchableOpacity>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ padding: theme.spacing.lg }}
          >
            {/* Schedule Type Selector */}
            <Card style={{ marginBottom: theme.spacing.md }}>
              <SectionHeader>Which days do you fast?</SectionHeader>
              {scheduleTypeOptions.map((option, index) => {
                const isSelected = schedule.type === option;
                return (
                  <TouchableOpacity
                    key={option}
                    onPress={() => {
                      if (option === 'Weekly') {
                        setWeeklyDays([]);
                        setSchedule({ type: 'Weekly', weekdays: [] });
                      } else if (option === 'Date Range') {
                        setDateRangeStart('');
                        setDateRangeEnd('');
                        setSchedule({ type: 'Date Range', startDate: '', endDate: '' });
                      } else if (option === 'Specific Dates') {
                        setSpecificDates([]);
                        setSchedule({ type: 'Specific Dates', dates: [] });
                      } else {
                        setSchedule({ type: 'Daily' });
                      }
                    }}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      paddingVertical: theme.spacing.md,
                      ...(index < scheduleTypeOptions.length - 1 && {
                        borderBottomWidth: 1,
                        borderBottomColor: theme.colors.border,
                      }),
                    }}
                    activeOpacity={0.7}
                  >
                    <View
                      style={{
                        width: 24,
                        height: 24,
                        borderRadius: 12,
                        borderWidth: 2,
                        borderColor: isSelected ? theme.colors.tint : theme.colors.border,
                        marginRight: theme.spacing.md,
                        justifyContent: 'center',
                        alignItems: 'center',
                      }}
                    >
                      {isSelected && (
                        <View
                          style={{
                            width: 12,
                            height: 12,
                            borderRadius: 6,
                            backgroundColor: theme.colors.tint,
                          }}
                        />
                      )}
                    </View>
                    <Body style={{ flex: 1 }}>{option === 'Daily' ? 'Every day' : option}</Body>
                  </TouchableOpacity>
                );
              })}
            </Card>

            {/* Every Day - Helper Text */}
            {schedule.type === 'Daily' && (
              <Card style={{ marginBottom: theme.spacing.md }}>
                <Small style={{ color: theme.colors.subtext }}>
                  Fasting reminders will be active every day.
                </Small>
              </Card>
            )}

            {/* Weekly Configuration */}
            {schedule.type === 'Weekly' && (
              <Card style={{ marginBottom: theme.spacing.md }}>
                <SectionHeader>Select Weekdays</SectionHeader>
                <Row justify="flex-start" style={{ flexWrap: 'wrap', gap: theme.spacing.sm }}>
                  {weekdayIndices.map((dayIndex, idx) => {
                    const isSelected = weeklyDays.includes(dayIndex);
                    return (
                      <TouchableOpacity
                        key={dayIndex}
                        onPress={() => toggleWeekday(dayIndex)}
                        activeOpacity={0.7}
                      >
                        <Pill
                          style={{
                            backgroundColor: isSelected ? theme.colors.tint : 'transparent',
                            borderWidth: 1,
                            borderColor: isSelected ? theme.colors.tint : theme.colors.border,
                          }}
                          textStyle={{
                            color: isSelected ? '#FFFFFF' : theme.colors.text,
                          }}
                        >
                          {weekdays[idx]}
                        </Pill>
                      </TouchableOpacity>
                    );
                  })}
                </Row>
              </Card>
            )}

            {/* Date Range Configuration */}
            {schedule.type === 'Date Range' && (
              <Card style={{ marginBottom: theme.spacing.md }}>
                <SectionHeader>Date Range</SectionHeader>
                <Small style={{ marginBottom: theme.spacing.xs }}>Start Date</Small>
                <DatePickerButton
                  value={dateRangeStart}
                  onSelect={handleDateRangeStart}
                  placeholder="Select start date"
                  maximumDate={dateRangeEnd || undefined}
                />
                <View style={{ height: theme.spacing.md }} />
                <Small style={{ marginBottom: theme.spacing.xs }}>End Date</Small>
                <DatePickerButton
                  value={dateRangeEnd}
                  onSelect={handleDateRangeEnd}
                  placeholder="Select end date"
                  minimumDate={dateRangeStart || undefined}
                />
                {dateRangeStart && dateRangeEnd && (
                  <View style={{ marginTop: theme.spacing.md }}>
                    <Small style={{ color: theme.colors.subtext }}>
                      {formatDateForDisplay(fromISOString(dateRangeStart))} - {formatDateForDisplay(fromISOString(dateRangeEnd))}
                    </Small>
                  </View>
                )}
              </Card>
            )}

            {/* Specific Dates Configuration */}
            {schedule.type === 'Specific Dates' && (
              <Card style={{ marginBottom: theme.spacing.md }}>
                <SectionHeader>Specific Dates</SectionHeader>
                <TouchableOpacity
                  onPress={() => setShowDatePicker(true)}
                  style={{
                    backgroundColor: theme.colors.tint + '15',
                    borderRadius: theme.radius.md,
                    padding: theme.spacing.md,
                    alignItems: 'center',
                    marginBottom: theme.spacing.md,
                  }}
                >
                  <Body style={{ color: theme.colors.tint, fontWeight: '600' }}>Add date</Body>
                </TouchableOpacity>

                {specificDates.length > 0 && (
                  <Row justify="flex-start" style={{ flexWrap: 'wrap', gap: theme.spacing.sm }}>
                    {specificDates.map((date) => (
                      <View key={date} style={{ position: 'relative' }}>
                        <Pill
                          style={{
                            backgroundColor: theme.colors.background,
                            borderWidth: 1,
                            borderColor: theme.colors.border,
                            paddingRight: theme.spacing.lg,
                          }}
                        >
                          <Small>{formatDateForDisplay(fromISOString(date))}</Small>
                        </Pill>
                        <TouchableOpacity
                          onPress={() => handleRemoveDate(date)}
                          style={{
                            position: 'absolute',
                            right: theme.spacing.xs,
                            top: '50%',
                            marginTop: -8,
                            width: 16,
                            height: 16,
                            borderRadius: 8,
                            backgroundColor: theme.colors.subtext,
                            justifyContent: 'center',
                            alignItems: 'center',
                          }}
                        >
                          <Small style={{ color: '#FFFFFF', fontSize: 10, lineHeight: 12 }}>×</Small>
                        </TouchableOpacity>
                      </View>
                    ))}
                  </Row>
                )}

                {/* Date Picker Modal */}
                <Modal visible={showDatePicker} transparent animationType="slide">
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
                      <SectionHeader style={{ marginBottom: theme.spacing.md }}>Add Date</SectionHeader>
                      <View>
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
                          placeholder="YYYY-MM-DD"
                          placeholderTextColor={theme.colors.subtext}
                          value={tempNewDate}
                          onChangeText={setTempNewDate}
                          autoFocus
                        />
                        <Row justify="flex-end" style={{ gap: theme.spacing.sm }}>
                          <TouchableOpacity
                            onPress={() => {
                              setTempNewDate('');
                              setShowDatePicker(false);
                            }}
                            style={{
                              paddingHorizontal: theme.spacing.lg,
                              paddingVertical: theme.spacing.md,
                              borderRadius: theme.radius.md,
                              borderWidth: 1,
                              borderColor: theme.colors.border,
                              backgroundColor: 'transparent',
                            }}
                          >
                            <Body style={{ color: theme.colors.text }}>Cancel</Body>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={handleAddDate}
                            style={{
                              backgroundColor: theme.colors.tint,
                              paddingHorizontal: theme.spacing.lg,
                              paddingVertical: theme.spacing.md,
                              borderRadius: theme.radius.md,
                            }}
                          >
                            <Body style={{ color: '#FFFFFF', fontWeight: '600' }}>Add</Body>
                          </TouchableOpacity>
                        </Row>
                      </View>
                    </View>
                  </View>
                </Modal>
              </Card>
            )}

            {/* Preview Section */}
            <Card>
              <SectionHeader>Upcoming fasting days</SectionHeader>
              {upcomingDates.length === 0 ? (
                <Small style={{ color: theme.colors.subtext, fontStyle: 'italic' }}>
                  No upcoming fasting days found.
                </Small>
              ) : (
                <>
                  {upcomingDates.slice(0, 5).map((date, index) => {
                    const isLast = index === upcomingDates.slice(0, 5).length - 1;
                    return (
                      <View key={index}>
                        <Row
                          justify="space-between"
                          style={{ paddingVertical: theme.spacing.sm }}
                        >
                          <Body>{formatDateForDisplay(date)}</Body>
                          <Pill
                            style={{
                              backgroundColor: theme.colors.tint + '20',
                            }}
                          >
                            <Small
                              style={{
                                color: theme.colors.tint,
                                fontWeight: '600',
                              }}
                            >
                              Fasting
                            </Small>
                          </Pill>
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
                  {upcomingDates.length > 5 && (
                    <View style={{ marginTop: theme.spacing.sm }}>
                      <Small style={{ color: theme.colors.subtext }}>
                        + {upcomingDates.length - 5} more
                      </Small>
                    </View>
                  )}
                </>
              )}
            </Card>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

