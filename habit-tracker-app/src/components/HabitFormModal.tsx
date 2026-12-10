import React, { useState, useMemo } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Modal, TextInput, Dimensions, Platform, LayoutAnimation, Alert } from 'react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';
import DateTimePicker from '@react-native-community/datetimepicker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { ScrollView } from 'react-native-gesture-handler';
import { useTranslation } from 'react-i18next';
import { formatDateKey, parseDateKey, type Habit, type HabitDraft, type HabitType } from '../../habitsStore';
import { requestNotificationPermission, openNotificationSettings } from '../../notifications';
import { FONTS } from '../../fonts';
import { AVAILABLE_COLORS, COLOR_ROWS, ICON_CATEGORIES, ICON_CATEGORY_LABEL_KEYS } from '../constants/habitOptions';
import { type FrequencyType, everyWeekDay, formatMonthDaysDisplay, formatMonthInterval, describeWeekDays } from '../utils/frequency';
import CustomTimePickerModal from './CustomTimePickerModal';
import AnimatedSwitch from './AnimatedSwitch';
import { toLocaleTag } from '../utils/locale';
import { useSettingsStore } from '../stores/settingsStore';
import { rotateWeekDays } from '../utils/week';
import { formatReminderTime } from '../utils/time';
import { useTheme } from '../theme/useTheme';
import type { ThemeColors } from '../theme/colors';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const getRandomItem = <T,>(array: T[]): T => {
  return array[Math.floor(Math.random() * array.length)];
};

interface HabitFormState {
  type: HabitType;
  icon: string;
  color: string;
  title: string;
  description: string;
  frequencyType: FrequencyType;
  weekDays: boolean[];
  monthDays: number[];
  monthInterval: number;
  frequencyDisplay: string;
  timeOfDay?: 'Morning' | 'Afternoon' | 'Evening';
  taskDate: Date;
  reminderEnabled: boolean;
  reminderHour: string;
  reminderMinute: string;
  reminderPeriod: 'AM' | 'PM';
}

const MAX_MONTH_INTERVAL = 12;

type FrequencyBackup = Pick<HabitFormState, 'frequencyType' | 'weekDays' | 'monthDays' | 'monthInterval' | 'frequencyDisplay'>;

const makeInitialForm = (habit: Habit | undefined, everyday: string): HabitFormState => {
  if (!habit) {
    return {
      type: 'Build a habit',
      icon: getRandomItem(ICON_CATEGORIES.All),
      color: getRandomItem(AVAILABLE_COLORS),
      title: '',
      description: '',
      frequencyType: 'days_of_week',
      weekDays: everyWeekDay(),
      monthDays: [],
      monthInterval: 1,
      frequencyDisplay: everyday,
      timeOfDay: undefined,
      taskDate: new Date(),
      reminderEnabled: false,
      reminderHour: '5',
      reminderMinute: '00',
      reminderPeriod: 'AM',
    };
  }
  return {
    type: habit.type || 'Build a habit',
    icon: habit.icon,
    color: habit.color,
    title: habit.title,
    description: habit.description || '',
    frequencyType: !habit.selectedWeekDays && habit.selectedMonthDays ? 'days_of_month' : 'days_of_week',
    weekDays: habit.selectedWeekDays ? [...habit.selectedWeekDays] : everyWeekDay(),
    monthDays: habit.selectedMonthDays ? [...habit.selectedMonthDays] : [],
    monthInterval: habit.monthInterval ?? 1,
    frequencyDisplay: habit.frequency || everyday,
    timeOfDay: habit.timeOfDay,
    taskDate: habit.targetDate ? parseDateKey(habit.targetDate) : new Date(),
    reminderEnabled: !!habit.reminder,
    reminderHour: habit.reminder ? habit.reminder.hour : '5',
    reminderMinute: habit.reminder ? habit.reminder.minute : '00',
    reminderPeriod: habit.reminder ? habit.reminder.period : 'AM',
  };
};

const buildDraft = (form: HabitFormState, everyday: string): HabitDraft => {
  const isQuit = form.type === 'Quit a habit';
  const isTask = form.type === 'Task';
  return {
    title: form.title,
    description: isQuit ? '' : form.description,
    icon: form.icon,
    color: form.color,
    type: form.type,
    frequency: isQuit ? everyday : form.frequencyDisplay,
    selectedWeekDays: isQuit ? everyWeekDay() : form.frequencyType === 'days_of_week' ? [...form.weekDays] : undefined,
    selectedMonthDays: isQuit ? undefined : form.frequencyType === 'days_of_month' ? [...form.monthDays] : undefined,
    monthInterval: !isQuit && form.frequencyType === 'days_of_month' && form.monthInterval > 1 ? form.monthInterval : undefined,
    targetDate: isTask ? formatDateKey(form.taskDate) : undefined,
    timeOfDay: isQuit ? undefined : form.timeOfDay,
    reminder: form.reminderEnabled
      ? { hour: form.reminderHour, minute: form.reminderMinute, period: form.reminderPeriod }
      : undefined,
  };
};

const HabitFormBody: React.FC<{
  habit?: Habit;
  onClose: () => void;
  onSave: (draft: HabitDraft) => void;
}> = ({ habit, onClose, onSave }) => {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const currentLocale = toLocaleTag(i18n.language);
  const WEEK_DAYS = useMemo(() => [t('sunday'), t('monday'), t('tuesday'), t('wednesday'), t('thursday'), t('friday'), t('saturday')], [t]);
  const weekStartsOn = useSettingsStore((s) => s.weekStartsOn);
  const weekDayOrder = useMemo(() => rotateWeekDays([0, 1, 2, 3, 4, 5, 6], weekStartsOn), [weekStartsOn]);

  const [form, setForm] = useState<HabitFormState>(() => makeInitialForm(habit, t('everyday')));
  const patch = (changes: Partial<HabitFormState>) => setForm((f) => ({ ...f, ...changes }));
  const [isIconPickerOpen, setIsIconPickerOpen] = useState(false);
  const [activeIconCategory, setActiveIconCategory] = useState<keyof typeof ICON_CATEGORIES>('All');
  const [isFrequencyModalOpen, setIsFrequencyModalOpen] = useState(false);
  const [isIntervalOpen, setIsIntervalOpen] = useState(false);
  const [frequencyBackup, setFrequencyBackup] = useState<FrequencyBackup | null>(null);
  const [isReminderPickerVisible, setIsReminderPickerVisible] = useState(false);
  const [isDatePickerVisible, setIsDatePickerVisible] = useState(false);

  const toggleSwitch = async () => {
    const turningOn = !form.reminderEnabled;
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setForm((f) => ({ ...f, reminderEnabled: !f.reminderEnabled }));
    if (!turningOn) return;
    if (!useSettingsStore.getState().notificationsEnabled) {
      Alert.alert(
        t('remindersBlockedTitle'),
        t('notificationsMutedBody', { settings: t('settings'), reminders: t('reminders') }),
        [{ text: t('done') }]
      );
      return;
    }
    const granted = await requestNotificationPermission();
    if (!granted) {
      Alert.alert(t('remindersBlockedTitle'), t('remindersBlockedBody'), [
        { text: t('notNow'), style: 'cancel' },
        { text: t('openSettings'), onPress: openNotificationSettings },
      ]);
    }
  };

  const handleReminderSaveTime = (hour: string, minute: string, period: 'AM' | 'PM') => {
    patch({ reminderHour: hour, reminderMinute: minute, reminderPeriod: period });
    setIsReminderPickerVisible(false);
  };

  const toggleWeekDaySelection = (index: number) => {
    setForm((f) => {
      const weekDays = [...f.weekDays];
      weekDays[index] = !weekDays[index];
      return { ...f, weekDays, frequencyDisplay: describeWeekDays(weekDays, t) };
    });
  };

  const toggleMonthDaySelection = (day: number) => {
    setForm((f) => {
      const monthDays = f.monthDays.includes(day) ? f.monthDays.filter((d) => d !== day) : [...f.monthDays, day];
      return { ...f, monthDays, frequencyDisplay: formatMonthDaysDisplay(monthDays, t, f.monthInterval) };
    });
  };

  const changeMonthInterval = (delta: number) => {
    setForm((f) => {
      const monthInterval = Math.min(MAX_MONTH_INTERVAL, Math.max(1, f.monthInterval + delta));
      return { ...f, monthInterval, frequencyDisplay: formatMonthDaysDisplay(f.monthDays, t, monthInterval) };
    });
  };

  const openFrequencyModal = () => {
    setFrequencyBackup({
      frequencyType: form.frequencyType,
      weekDays: [...form.weekDays],
      monthDays: [...form.monthDays],
      monthInterval: form.monthInterval,
      frequencyDisplay: form.frequencyDisplay,
    });
    setIsIntervalOpen(false);
    setIsFrequencyModalOpen(true);
  };

  const cancelFrequencyModal = () => {
    if (frequencyBackup) patch(frequencyBackup);
    setIsFrequencyModalOpen(false);
  };

  const handleCloseFrequencyModal = () => {
    if (form.frequencyType === 'days_of_week') {
      if (form.weekDays.filter(Boolean).length === 0) return;
    } else if (form.frequencyType === 'days_of_month') {
      if (form.monthDays.length === 0) return;
    }
    setIsFrequencyModalOpen(false);
  };

  const handleTaskDateChange = (_event: any, selectedDate?: Date) => {
    if (Platform.OS === 'android') setIsDatePickerVisible(false);
    if (selectedDate) patch({ taskDate: selectedDate });
  };

  const handleTaskDateDismiss = () => {
    setIsDatePickerVisible(false);
  };

  const handleSave = () => {
    if (!form.title.trim()) return;
    onSave(buildDraft(form, t('everyday')));
  };

  return (
    <>
      <SafeAreaView style={styles.createHabitModalContainer}>
        <View style={styles.createHabitHeader}>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Ionicons name="close" size={26} color={colors.text} />
          </TouchableOpacity>

          <View style={styles.dropdownWrapper}>
            <Text style={styles.dropdownTitle}>{t(form.type)}</Text>
          </View>

          <View style={{ width: 26 }} />
        </View>

        <ScrollView style={styles.createHabitBody} showsVerticalScrollIndicator={false}>
          <View style={styles.iconSelectionSection}>
            <View style={[styles.iconBoxBackground, { backgroundColor: form.color + '15' }]}>
              <TouchableOpacity
                style={[styles.iconCircleButton, { backgroundColor: form.color }]}
                onPress={() => setIsIconPickerOpen(true)}
              >
                <Ionicons name={form.icon as any} size={28} color={colors.onPrimary} />
              </TouchableOpacity>
            </View>
          </View>

          {!habit && (
            <View style={styles.typeSelectorContainer}>
              {(['Build a habit', 'Quit a habit', 'Task'] as const).map((type) => {
                const isSelected = form.type === type;
                const displayLabel = type === 'Build a habit' ? t('build') : type === 'Quit a habit' ? t('quit') : t('task');

                return (
                  <TouchableOpacity
                    key={type}
                    style={[
                      styles.typeSelectorButton,
                      isSelected && styles.typeSelectorButtonSelected
                    ]}
                    onPress={() => patch({ type })}
                  >
                    <Text style={[styles.typeSelectorText, isSelected && { color: form.color }]}>
                      {displayLabel}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          <View style={styles.formGroup}>
            <Text style={styles.fieldLabel}>
              {form.type === 'Task' ? t('taskName') : habit ? t('habitName') : t('newHabit')}
            </Text>
            <TextInput
              style={styles.formInput}
              value={form.title}
              onChangeText={(v) => patch({ title: v })}
            />
          </View>

          {form.type !== 'Quit a habit' && (
            <View style={styles.formGroup}>
              <Text style={styles.fieldLabel}>{t('description')}</Text>
              <TextInput
                style={styles.formInput}
                value={form.description}
                onChangeText={(v) => patch({ description: v })}
                multiline={true}
              />
            </View>
          )}

          <View style={styles.formGroup}>
            <Text style={styles.fieldLabel}>{t('color')}</Text>
            <View style={styles.colorGrid}>
              {COLOR_ROWS.map((row, rowIndex) => (
                <View key={rowIndex} style={styles.colorRow}>
                  {row.map((color) => {
                    const isSelected = form.color === color;
                    return (
                      <TouchableOpacity
                        key={`${color}-${isSelected}`}
                        style={[styles.colorOption, { backgroundColor: color }, isSelected && styles.colorOptionSelected]}
                        onPress={() => patch({ color })}
                      >
                        {isSelected && <Ionicons name="checkmark" size={18} color={colors.onPrimary} />}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ))}
            </View>
          </View>

          {form.type !== 'Task' && (
            <View style={styles.formGroup}>
              <Text style={styles.fieldLabel}>{t('frequency')}</Text>
              {form.type === 'Quit a habit' ? (
                <TouchableOpacity style={[styles.frequencyInputSelector, { backgroundColor: colors.inactive }]}>
                  <Text style={styles.frequencyValueText}>{t('everyday')}</Text>
                  <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                </TouchableOpacity>
              ) : (
                <TouchableOpacity style={styles.frequencyInputSelector} onPress={openFrequencyModal}>
                  <Text style={styles.frequencyValueText}>{form.frequencyDisplay}</Text>
                  <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                </TouchableOpacity>
              )}
            </View>
          )}

          {form.type !== 'Quit a habit' && (
            <View style={styles.formGroup}>
              <Text style={styles.fieldLabel}>{t('timeOfDay')}</Text>
              <View style={styles.timeOfDayContainer}>
                {(['Morning', 'Afternoon', 'Evening'] as const).map((time) => {
                  const isSelected = form.timeOfDay === time;
                  const displayTime = time === 'Morning' ? (t('morning')) :
                    time === 'Afternoon' ? (t('afternoon')) :
                      (t('evening'));
                  return (
                    <TouchableOpacity
                      key={time}
                      style={[
                        styles.timeOfDayButton,
                        isSelected && { backgroundColor: form.color, borderColor: form.color }
                      ]}
                      onPress={() => patch({ timeOfDay: isSelected ? undefined : time })}
                    >
                      <Text style={[styles.timeOfDayText, isSelected && { color: colors.onPrimary }]}>
                        {displayTime}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          {form.type === 'Task' && (
            <View style={styles.formGroup}>
              <Text style={styles.fieldLabel}>{t('when')}</Text>
              <TouchableOpacity
                style={styles.frequencyInputSelector}
                onPress={() => setIsDatePickerVisible(true)}
              >
                <Text style={styles.frequencyValueText}>
                  {t('doItOn')}: {form.taskDate.toLocaleDateString(currentLocale, { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })}
                </Text>
                <Ionicons name="calendar-outline" size={18} color={colors.textMuted} />
              </TouchableOpacity>

              {isDatePickerVisible && (
                <DateTimePicker
                  value={form.taskDate}
                  mode="date"
                  display="default"
                  onValueChange={handleTaskDateChange}
                  onDismiss={handleTaskDateDismiss}
                />
              )}
              {Platform.OS === 'ios' && isDatePickerVisible && (
                <TouchableOpacity
                  style={{ marginTop: 8, alignItems: 'flex-end', paddingRight: 10 }}
                  onPress={() => setIsDatePickerVisible(false)}
                >
                  <Text style={{ color: form.color, fontFamily: FONTS.semiBold }}>{t('done')}</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          <View style={styles.formGroup}>
            <Text style={styles.fieldLabel}>{t('reminder')}</Text>
            <View style={styles.reminderCardContainer}>
              <View style={styles.reminderHeaderRow}>
                <Text style={styles.frequencyValueText}>{t('reminder')}</Text>
                <AnimatedSwitch
                  value={form.reminderEnabled}
                  onValueChange={toggleSwitch}
                  activeColor={form.color}
                />
              </View>

              {form.reminderEnabled && (
                <Animated.View
                  entering={FadeInUp.duration(200)}
                  style={styles.reminderExpandedContent}>
                  <View style={styles.reminderDivider} />
                  <TouchableOpacity style={styles.reminderTimeButton} onPress={() => setIsReminderPickerVisible(true)}>
                    <Text style={styles.reminderTimeButtonText}>
                      {formatReminderTime({ hour: form.reminderHour, minute: form.reminderMinute, period: form.reminderPeriod })}
                    </Text>
                  </TouchableOpacity>
                </Animated.View>
              )}
              <CustomTimePickerModal
                visible={isReminderPickerVisible}
                reminderSelectedHour={form.reminderHour}
                reminderSelectedMinute={form.reminderMinute}
                reminderSelectedPeriod={form.reminderPeriod}
                onConfirm={(h, m, p) => handleReminderSaveTime(h, m, p)}
                onClose={() => setIsReminderPickerVisible(false)}
              />
            </View>
          </View>
        </ScrollView>

        <View style={styles.createHabitFooter}>
          <TouchableOpacity style={[styles.saveHabitButton, { backgroundColor: form.color }]} onPress={handleSave}>
            <Text style={styles.saveButtonText}>{habit ? t('edit') : t('saveHabit')}</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      <Modal visible={isIconPickerOpen} transparent={false} animationType="slide" statusBarTranslucent={true} onRequestClose={() => setIsIconPickerOpen(false)}>
        <SafeAreaView style={styles.fullscreenModalContainer}>
          <View style={styles.fullscreenModalHeader}>
            <TouchableOpacity onPress={() => setIsIconPickerOpen(false)}>
              <Ionicons name="close" size={26} color={colors.text} />
            </TouchableOpacity>
            <Text style={styles.fullscreenModalTitle}>{t('selectIcon')}</Text>
            <TouchableOpacity onPress={() => setIsIconPickerOpen(false)}>
              <Text style={styles.headerDoneText}>{t('done')}</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.categoryNavbar}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryNavContent}>
              {(Object.keys(ICON_CATEGORIES) as Array<keyof typeof ICON_CATEGORIES>).map((cat) => {
                const isActive = activeIconCategory === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    style={[styles.categoryTab, isActive && styles.categoryTabActive]}
                    onPress={() => setActiveIconCategory(cat)}
                  >
                    <Text style={[styles.categoryTabText, isActive && styles.categoryTabTextActive]}>
                      {t(ICON_CATEGORY_LABEL_KEYS[cat])}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          <ScrollView style={styles.iconScrollContainer} showsVerticalScrollIndicator={false}>
            <View style={styles.iconCategoryGrid}>
              {ICON_CATEGORIES[activeIconCategory].map((iconName) => {
                const isSelected = form.icon === iconName;
                return (
                  <TouchableOpacity
                    key={iconName}
                    style={[
                      styles.iconTile,
                      isSelected && { borderColor: form.color, backgroundColor: form.color + '15' }]}
                    onPress={() => {
                      patch({ icon: iconName })
                    }}
                  >
                    <Ionicons name={iconName as any} size={30} color={isSelected ? form.color : colors.text} />
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>
        </SafeAreaView>
      </Modal>

      <Modal visible={isFrequencyModalOpen} animationType="slide" transparent={false} statusBarTranslucent={true} onRequestClose={cancelFrequencyModal}>
        <SafeAreaView style={styles.fullscreenModalContainer}>
          <View style={styles.fullscreenModalHeader}>
            <TouchableOpacity
              onPress={cancelFrequencyModal}
            >
              <Ionicons name="close" size={26} color={colors.text} />
            </TouchableOpacity>
            <Text style={styles.fullscreenModalTitle}>{t('frequency')}</Text>
            <TouchableOpacity
              onPress={handleCloseFrequencyModal}
            >
              <Text style={styles.headerDoneText}>{t('done')}</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.frequencyBody} showsVerticalScrollIndicator={false}>
            <TouchableOpacity
              style={styles.frequencyOptionCard}
              onPress={() => {
                patch({ frequencyType: 'days_of_week', frequencyDisplay: describeWeekDays(form.weekDays, t) });
              }}
            >
              <View style={styles.frequencyOptionHeader}>
                <Ionicons
                  name={form.frequencyType === 'days_of_week' ? 'radio-button-on' : 'radio-button-off'}
                  size={20}
                  color={form.frequencyType === 'days_of_week' ? form.color : colors.textMuted}
                />
                <Text style={styles.frequencyOptionTitle}>{t('specificDaysOfTheWeek')}</Text>
              </View>

              {form.frequencyType === 'days_of_week' && (
                <View style={styles.weekDaysPickerRow} >
                  {weekDayOrder.map((idx) => {
                    const day = WEEK_DAYS[idx];
                    const isSelected = form.weekDays[idx];
                    return (
                      <TouchableOpacity
                        key={idx}
                        style={[
                          styles.weekDayCircle,
                          isSelected && { backgroundColor: form.color }
                        ]}
                        onPress={() => toggleWeekDaySelection(idx)}
                      >
                        <Text style={[styles.weekDayCircleText, isSelected && { color: colors.onPrimary }]}>
                          {day}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.frequencyOptionCard}
              onPress={() => {
                patch({ frequencyType: 'days_of_month', frequencyDisplay: formatMonthDaysDisplay(form.monthDays, t, form.monthInterval) });
              }}
            >
              <View style={styles.frequencyOptionHeader}>
                <Ionicons
                  name={form.frequencyType === 'days_of_month' ? 'radio-button-on' : 'radio-button-off'}
                  size={20}
                  color={form.frequencyType === 'days_of_month' ? form.color : colors.textMuted}
                />
                <Text style={styles.frequencyOptionTitle}>{t('specificDaysOfTheMonth')}</Text>
              </View>

              {form.frequencyType === 'days_of_month' && (
                <View style={styles.monthDaysGridContainer}>
                  <View style={[styles.monthDaysRow, styles.monthDaysRowFirst]}>
                    {[1, 2, 3, 4, 5].map((day) => {
                      const isSelected = form.monthDays.includes(day);
                      return (
                        <TouchableOpacity
                          key={day}
                          style={[
                            styles.monthDayCircle,
                            isSelected && { backgroundColor: form.color }
                          ]}
                          onPress={() => toggleMonthDaySelection(day)}
                        >
                          <Text style={[styles.monthDayText, isSelected && { color: colors.onPrimary }]}>
                            {day}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {[
                    [6, 7, 8, 9, 10, 11, 12],
                    [13, 14, 15, 16, 17, 18, 19],
                    [20, 21, 22, 23, 24, 25, 26],
                  ].map((rowDays, rowIndex) => (
                    <View key={rowIndex} style={styles.monthDaysRow}>
                      {rowDays.map((day) => {
                        const isSelected = form.monthDays.includes(day);
                        return (
                          <TouchableOpacity
                            key={day}
                            style={[
                              styles.monthDayCircle,
                              isSelected && { backgroundColor: form.color },
                            ]}
                            onPress={() => toggleMonthDaySelection(day)}
                          >
                            <Text style={[styles.monthDayText, isSelected && { color: colors.onPrimary }]}>
                              {day}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  ))}
                  <View style={[styles.monthDaysRow, styles.monthDaysRowEnd, styles.monthDaysRowLast]}>
                    {[27, 28, 29, 30, 31].map((day) => {
                      const isSelected = form.monthDays.includes(day);
                      return (
                        <TouchableOpacity
                          key={day}
                          style={[
                            styles.monthDayCircle,
                            isSelected && { backgroundColor: form.color },
                          ]}
                          onPress={() => toggleMonthDaySelection(day)}
                        >
                          <Text style={[styles.monthDayText, isSelected && { color: colors.onPrimary }]}>
                            {day}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <TouchableOpacity
                    style={styles.intervalRow}
                    onPress={() => setIsIntervalOpen((open) => !open)}
                    accessibilityRole="button"
                  >
                    <Text style={styles.intervalLabel}>{t('interval')}</Text>
                    <View style={styles.intervalValue}>
                      <Text style={styles.intervalValueText}>{formatMonthInterval(form.monthInterval, t)}</Text>
                      <Ionicons name={isIntervalOpen ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textMuted} />
                    </View>
                  </TouchableOpacity>

                  {isIntervalOpen && (
                    <View style={styles.intervalStepper}>
                      <Text style={styles.intervalStepperText}>{t('everyInterval')}</Text>
                      <TouchableOpacity
                        style={[styles.stepperButton, form.monthInterval <= 1 && styles.stepperButtonDisabled]}
                        onPress={() => changeMonthInterval(-1)}
                        disabled={form.monthInterval <= 1}
                        accessibilityLabel="-1"
                      >
                        <Ionicons name="remove" size={20} color={colors.text} />
                      </TouchableOpacity>
                      <Text style={[styles.intervalNumber, { color: form.color }]}>{form.monthInterval}</Text>
                      <TouchableOpacity
                        style={[styles.stepperButton, form.monthInterval >= MAX_MONTH_INTERVAL && styles.stepperButtonDisabled]}
                        onPress={() => changeMonthInterval(1)}
                        disabled={form.monthInterval >= MAX_MONTH_INTERVAL}
                        accessibilityLabel="+1"
                      >
                        <Ionicons name="add" size={20} color={colors.text} />
                      </TouchableOpacity>
                      <Text style={styles.intervalStepperText}>
                        {form.monthInterval === 1 ? t('monthSingular') : t('monthPlural')}
                      </Text>
                    </View>
                  )}
                </View>
              )}
            </TouchableOpacity>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </>
  );
};

const HabitFormModal = React.memo<{
  visible: boolean;
  sessionKey: number;
  habit?: Habit;
  onClose: () => void;
  onSave: (draft: HabitDraft) => void;
}>(({ visible, sessionKey, habit, onClose, onSave }) => (
  <Modal visible={visible} animationType="slide" transparent={false} statusBarTranslucent={true} onRequestClose={onClose}>
    <HabitFormBody key={sessionKey} habit={habit} onClose={onClose} onSave={onSave} />
  </Modal>
));

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    saveButtonText: { color: colors.onPrimary, fontSize: 15, fontFamily: FONTS.bold },
    createHabitModalContainer: {
      flex: 1,
      backgroundColor: colors.surface,
    },
    createHabitHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.fill,
      zIndex: 10,
    },
    closeButton: {
      padding: 4,
    },
    dropdownWrapper: {
      position: 'relative',
      alignItems: 'center',
      justifyContent: 'center'
    },
    dropdownTitle: {
      fontSize: 17,
      fontFamily: FONTS.bold,
      color: colors.text,
    },
    createHabitBody: {
      flex: 1,
      paddingHorizontal: 20,
      paddingTop: 20,
    },
    iconSelectionSection: {
      alignItems: 'center',
      marginBottom: 24,
    },
    iconBoxBackground: {
      width: 72,
      height: 72,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconCircleButton: {
      width: 52,
      height: 52,
      borderRadius: 26,
      alignItems: 'center',
      justifyContent: 'center',
    },
    typeSelectorContainer: {
      flexDirection: 'row',
      backgroundColor: colors.fill,
      borderRadius: 16,
      padding: 4,
      marginBottom: 24,
    },
    typeSelectorButton: {
      flex: 1,
      paddingVertical: 12,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center'
    },
    typeSelectorButtonSelected: {
      backgroundColor: colors.surfaceElevated,
      shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 2,
    },
    typeSelectorText: {
      fontSize: 15,
      fontFamily: FONTS.semiBold,
      color: colors.textSecondary,
    },
    formGroup: {
      marginBottom: 24,
    },
    fieldLabel: {
      fontSize: 15,
      fontFamily: FONTS.bold,
      color: colors.text,
      marginBottom: 8,
    },
    formInput: {
      backgroundColor: colors.surfaceMuted,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      paddingHorizontal: 16,
      paddingVertical: 12,
      fontSize: 15,
      fontFamily: FONTS.regular,
      color: colors.text,
    },
    frequencyInputSelector: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      backgroundColor: colors.surfaceMuted,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      paddingHorizontal: 16,
      paddingVertical: 14,
    },
    frequencyValueText: { fontSize: 15, fontFamily: FONTS.semiBold, color: colors.text },
    colorGrid: {
      gap: 12,
      marginTop: 4,
    },
    colorRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    colorOption: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
    },
    colorOptionSelected: {
      borderWidth: 3,
      borderColor: colors.surface,
      shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.25,
      shadowRadius: 4,
      elevation: 4,
    },
    timeOfDayContainer: {
      flexDirection: 'row',
      gap: 8
    },
    timeOfDayButton: {
      flex: 1,
      paddingVertical: 12,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceMuted,
      alignItems: 'center',
      justifyContent: 'center'
    },
    timeOfDayText: {
      fontSize: 14,
      fontFamily: FONTS.semiBold,
      color: colors.text,
    },
    createHabitFooter: {
      padding: 20,
      borderTopWidth: 1,
      borderTopColor: colors.fill,
    },
    saveHabitButton: {
      paddingVertical: 14,
      borderRadius: 14,
      alignItems: 'center',
    },
    fullscreenModalContainer: { flex: 1, backgroundColor: colors.surface },
    fullscreenModalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: colors.fill,
    },
    fullscreenModalTitle: { fontSize: 18, fontFamily: FONTS.bold, color: colors.text },
    headerDoneText: { fontSize: 16, fontFamily: FONTS.bold, color: colors.primary },
    categoryNavbar: {
      borderBottomWidth: 1,
      borderBottomColor: colors.fill,
      backgroundColor: colors.surfaceMuted,
    },
    categoryNavContent: { paddingHorizontal: 8 },
    categoryTab: {
      paddingHorizontal: 12,
      paddingTop: 12,
      paddingBottom: 10,
      borderBottomWidth: 2,
      borderBottomColor: 'transparent',
    },
    categoryTabActive: { borderBottomColor: colors.primary },
    categoryTabText: { fontSize: 13, fontFamily: FONTS.semiBold, color: colors.textSecondary },
    categoryTabTextActive: { color: colors.primary, fontFamily: FONTS.bold },
    iconScrollContainer: { flex: 1, padding: 16 },
    iconCategoryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center', marginBottom: 25 },
    iconTile: {
      width: (SCREEN_WIDTH - 64) / 6,
      height: (SCREEN_WIDTH - 64) / 6,
      borderRadius: 16,
      backgroundColor: colors.surfaceMuted,
      borderWidth: 1.5,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center'
    },
    frequencyBody: { flex: 1, padding: 16 },
    frequencyOptionCard: {
      backgroundColor: colors.surfaceMuted,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
      padding: 16,
      marginBottom: 12,
    },
    frequencyOptionHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    frequencyOptionTitle: { fontSize: 15, fontFamily: FONTS.semiBold, color: colors.text },
    weekDaysPickerRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 },
    weekDayCircle: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: colors.inactive,
      alignItems: 'center',
      justifyContent: 'center',
    },
    weekDayCircleText: { fontSize: 13, fontFamily: FONTS.bold, color: colors.textSecondary },
    monthDaysGridContainer: {
      marginTop: 16,
      alignItems: 'center',
      width: '100%'
    },
    monthDaysRow: {
      flexDirection: 'row',
      justifyContent: 'center',
      gap: 8,
      marginBottom: 8,
      width: '100%'
    },
    monthDaysRowFirst: {
      justifyContent: 'flex-end',
      paddingRight: 9
    },
    monthDaysRowEnd: {
      justifyContent: 'flex-start',
      paddingLeft: 9
    },
    monthDaysRowLast: { marginBottom: 0 },
    intervalRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      width: '100%',
      marginTop: 16,
      paddingTop: 14,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    intervalLabel: { fontSize: 15, fontFamily: FONTS.semiBold, color: colors.text },
    intervalValue: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    intervalValueText: { fontSize: 14, fontFamily: FONTS.medium, color: colors.textSecondary },
    intervalStepper: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 14,
      marginTop: 14,
      paddingVertical: 10,
      width: '100%',
      borderRadius: 14,
      backgroundColor: colors.inactive,
    },
    intervalStepperText: { fontSize: 15, fontFamily: FONTS.semiBold, color: colors.text },
    stepperButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surface,
    },
    stepperButtonDisabled: { opacity: 0.35 },
    intervalNumber: { minWidth: 28, textAlign: 'center', fontSize: 22, fontFamily: FONTS.extraBold },
    monthDayCircle: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: colors.inactive,
      alignItems: 'center',
      justifyContent: 'center',
    },
    monthDayText: {
      fontSize: 13,
      fontFamily: FONTS.bold,
      color: colors.textSecondary,
    },
    reminderCardContainer: {
      backgroundColor: colors.surfaceMuted,
      borderRadius: 16,
      paddingHorizontal: 16,
      paddingVertical: 5,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: 'hidden',
    },
    reminderHeaderRow: {
      paddingVertical: 9,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    reminderDivider: {
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      zIndex: 10,
      marginBottom: 16
    },
    reminderExpandedContent: {
      paddingBottom: 12,
    },
    reminderTimeButton: {
      backgroundColor: colors.inactive,
      paddingVertical: 12,
      marginHorizontal: 45,
      borderRadius: 10,
      alignItems: 'center',
    },
    reminderTimeButtonText: {
      fontSize: 16,
      fontFamily: FONTS.semiBold,
      color: colors.text,
    },
  });
  
export default HabitFormModal;
