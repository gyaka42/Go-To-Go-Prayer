import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppBackground } from "@/components/AppBackground";
import { useI18n } from "@/i18n/I18nProvider";
import {
  getThreeMonthsSeasonRange,
  localDateKey,
  ThreeMonthsSeasonMonth,
  ThreeMonthsSeasonMonthId,
  ThreeMonthsSeasonRange
} from "@/ramadan/calendar";
import { RamadanStatusModal } from "@/ramadan/components/RamadanStatusModal";
import { getRamadanPreviewDate, useRamadanPreview } from "@/ramadan/RamadanPreviewProvider";
import { RamadanTimingRow } from "@/ramadan/timings";
import {
  getRamadanState,
  getThreeMonthsTrackerState,
  RamadanFastStatus,
  RamadanState,
  saveRamadanState,
  saveThreeMonthsTrackerState,
  ThreeMonthsGoalKey,
  ThreeMonthsMetricKey,
  ThreeMonthsTrackerEntry,
  ThreeMonthsTrackerState
} from "@/services/storage";
import { useAppTheme } from "@/theme/ThemeProvider";

const GOALS: Array<{
  key: ThreeMonthsGoalKey;
  icon: keyof typeof Ionicons.glyphMap;
  metric?: ThreeMonthsMetricKey;
  unit?: "pages" | "count";
}> = [
  { key: "fasting", icon: "moon-outline" },
  { key: "tahajjud", icon: "sparkles-outline" },
  { key: "ishraq", icon: "sunny-outline" },
  { key: "duha", icon: "partly-sunny-outline" },
  { key: "awwabin", icon: "cloudy-night-outline" },
  { key: "quran", icon: "book-outline", metric: "quranPages", unit: "pages" },
  { key: "salawat", icon: "heart-outline", metric: "salawatCount", unit: "count" },
  { key: "istighfar", icon: "leaf-outline", metric: "istighfarCount", unit: "count" },
  { key: "book", icon: "library-outline", metric: "bookPages", unit: "pages" }
];

const EMPTY_ENTRY: ThreeMonthsTrackerEntry = {
  fasting: false,
  tahajjud: false,
  ishraq: false,
  duha: false,
  awwabin: false,
  quran: false,
  salawat: false,
  istighfar: false,
  book: false,
  quranPages: 0,
  salawatCount: 0,
  istighfarCount: 0,
  bookPages: 0,
  updatedAt: 0
};

function dateAtStart(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function monthForDate(range: ThreeMonthsSeasonRange, date: Date): ThreeMonthsSeasonMonth | null {
  const key = localDateKey(date);
  return range.months.find((month) => month.days.some((day) => localDateKey(day) === key)) ?? null;
}

function dateIsRamadan(range: ThreeMonthsSeasonRange, date: Date): boolean {
  const key = localDateKey(date);
  return range.ramadan.days.some((day) => localDateKey(day) === key);
}

type Summary = {
  completed: number;
  fasting: number;
  quranPages: number;
  salawatCount: number;
  istighfarCount: number;
  bookPages: number;
};

export default function ThreeMonthsTrackerRoute() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { t, localeTag } = useI18n();
  const { previewMode, previewFastEntries, setPreviewFastStatus } = useRamadanPreview();
  const [tracker, setTracker] = useState<ThreeMonthsTrackerState | null>(null);
  const [ramadanState, setRamadanState] = useState<RamadanState | null>(null);
  const [selectedMonthId, setSelectedMonthId] = useState<ThreeMonthsSeasonMonthId>("rajab");
  const [selectedDateKey, setSelectedDateKey] = useState("");
  const [showGoalSettings, setShowGoalSettings] = useState(false);
  const [selectedRamadanDay, setSelectedRamadanDay] = useState<RamadanTimingRow | null>(null);
  const now = new Date();

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void Promise.all([getThreeMonthsTrackerState(), getRamadanState()]).then(
        ([savedTracker, savedRamadan]) => {
          if (!active) return;
          setTracker(previewMode ? { ...savedTracker, entries: {}, updatedAt: Date.now() } : savedTracker);
          setRamadanState(
            previewMode
              ? { ...savedRamadan, days: previewFastEntries, dailyPlans: {}, updatedAt: Date.now() }
              : savedRamadan
          );
        }
      );
      return () => {
        active = false;
      };
    }, [previewMode])
  );

  const range = useMemo(
    () => (ramadanState ? getThreeMonthsSeasonRange(now, ramadanState.dateCorrection) : null),
    [ramadanState?.dateCorrection]
  );
  const displayNow = useMemo(
    () => (range && previewMode ? getRamadanPreviewDate(range, previewMode) ?? now : now),
    [previewMode, range]
  );

  useEffect(() => {
    if (!range || selectedDateKey) return;
    const activeMonth = monthForDate(range, displayNow) ?? range.months[0];
    const initialDate = activeMonth.days.some((day) => localDateKey(day) === localDateKey(displayNow))
      ? displayNow
      : activeMonth.start;
    setSelectedMonthId(activeMonth.id);
    setSelectedDateKey(localDateKey(initialDate));
  }, [displayNow, range, selectedDateKey]);

  const selectedMonth = range?.months.find((month) => month.id === selectedMonthId) ?? null;
  const selectedDate = selectedMonth?.days.find((day) => localDateKey(day) === selectedDateKey) ?? null;
  const selectedEntry = (selectedDateKey && tracker?.entries[selectedDateKey]) || EMPTY_ENTRY;
  const isFutureDate = Boolean(selectedDate && dateAtStart(selectedDate) > dateAtStart(displayNow));

  const enabledGoals = useMemo(
    () => GOALS.filter((goal) => tracker?.enabledGoals[goal.key]),
    [tracker?.enabledGoals]
  );

  const goalCompleted = useCallback(
    (date: Date, goalKey: ThreeMonthsGoalKey) => {
      const key = localDateKey(date);
      if (goalKey === "fasting" && range && dateIsRamadan(range, date)) {
        const status = ramadanState?.days[key]?.status;
        return status === "fasted" || status === "made_up";
      }
      return tracker?.entries[key]?.[goalKey] === true;
    },
    [ramadanState?.days, range, tracker?.entries]
  );

  const summarize = useCallback(
    (days: Date[]): Summary => {
      return days.reduce<Summary>(
        (summary, date) => {
          const key = localDateKey(date);
          const entry = tracker?.entries[key] ?? EMPTY_ENTRY;
          for (const goal of enabledGoals) {
            if (goalCompleted(date, goal.key)) summary.completed += 1;
          }
          if (goalCompleted(date, "fasting")) summary.fasting += 1;
          summary.quranPages += entry.quranPages;
          summary.salawatCount += entry.salawatCount;
          summary.istighfarCount += entry.istighfarCount;
          summary.bookPages += entry.bookPages;
          return summary;
        },
        { completed: 0, fasting: 0, quranPages: 0, salawatCount: 0, istighfarCount: 0, bookPages: 0 }
      );
    },
    [enabledGoals, goalCompleted, tracker?.entries]
  );

  const monthSummary = useMemo(
    () => summarize(selectedMonth?.days ?? []),
    [selectedMonth, summarize]
  );
  const seasonDays = useMemo(() => range?.months.flatMap((month) => month.days) ?? [], [range]);
  const seasonSummary = useMemo(() => summarize(seasonDays), [seasonDays, summarize]);
  const selectedCompleted = selectedDate
    ? enabledGoals.filter((goal) => goalCompleted(selectedDate, goal.key)).length
    : 0;

  const formatDate = useCallback(
    (date: Date, options?: Intl.DateTimeFormatOptions) => {
      try {
        return new Intl.DateTimeFormat(
          localeTag,
          options ?? { weekday: "long", day: "numeric", month: "long", year: "numeric" }
        ).format(date);
      } catch {
        return `${date.getDate()}-${date.getMonth() + 1}-${date.getFullYear()}`;
      }
    },
    [localeTag]
  );

  const saveTracker = useCallback(async (next: ThreeMonthsTrackerState) => {
    setTracker(next);
    if (!previewMode) {
      await saveThreeMonthsTrackerState(next);
    }
  }, [previewMode]);

  const updateEntry = useCallback(
    (dateKey: string, updates: Partial<ThreeMonthsTrackerEntry>) => {
      if (!tracker) return;
      const previous = tracker.entries[dateKey] ?? EMPTY_ENTRY;
      void saveTracker({
        ...tracker,
        entries: {
          ...tracker.entries,
          [dateKey]: { ...previous, ...updates, updatedAt: Date.now() }
        },
        updatedAt: Date.now()
      });
    },
    [saveTracker, tracker]
  );

  const toggleGoalEnabled = useCallback(
    (goalKey: ThreeMonthsGoalKey) => {
      if (!tracker) return;
      const currentlyEnabled = tracker.enabledGoals[goalKey];
      if (currentlyEnabled && enabledGoals.length === 1) return;
      void saveTracker({
        ...tracker,
        enabledGoals: { ...tracker.enabledGoals, [goalKey]: !currentlyEnabled },
        updatedAt: Date.now()
      });
    },
    [enabledGoals.length, saveTracker, tracker]
  );

  const setRamadanFastStatus = useCallback(
    (dateKey: string, status: RamadanFastStatus | null) => {
      if (!ramadanState) return;
      const days = { ...ramadanState.days };
      if (status) {
        days[dateKey] = { status, updatedAt: Date.now() };
      } else {
        delete days[dateKey];
      }
      const next = { ...ramadanState, days, updatedAt: Date.now() };
      setRamadanState(next);
      setSelectedRamadanDay(null);
      if (previewMode) {
        setPreviewFastStatus(dateKey, status);
      } else {
        void saveRamadanState(next);
      }
    },
    [previewMode, ramadanState, setPreviewFastStatus]
  );

  const handleGoalPress = useCallback(
    (goalKey: ThreeMonthsGoalKey) => {
      if (!selectedDate || isFutureDate || !range) return;
      if (goalKey === "fasting" && dateIsRamadan(range, selectedDate)) {
        setSelectedRamadanDay({
          date: selectedDate,
          dateKey: localDateKey(selectedDate),
          timings: null,
          source: "missing"
        });
        return;
      }
      updateEntry(selectedDateKey, { [goalKey]: !selectedEntry[goalKey] });
    },
    [isFutureDate, range, selectedDate, selectedDateKey, selectedEntry, updateEntry]
  );

  const handleMetricChange = useCallback(
    (goalKey: ThreeMonthsGoalKey, metricKey: ThreeMonthsMetricKey, rawValue: string) => {
      if (isFutureDate) return;
      const numericValue = Math.min(99999, Number(rawValue.replace(/\D/g, "")) || 0);
      updateEntry(selectedDateKey, {
        [metricKey]: numericValue,
        [goalKey]: numericValue > 0
      });
    },
    [isFutureDate, selectedDateKey, updateEntry]
  );

  const selectMonth = useCallback((month: ThreeMonthsSeasonMonth) => {
    setSelectedMonthId(month.id);
    const todayInMonth = month.days.find((day) => localDateKey(day) === localDateKey(displayNow));
    setSelectedDateKey(localDateKey(todayInMonth ?? month.start));
  }, [displayNow]);

  if (!tracker || !ramadanState || !range || !selectedMonth || !selectedDate) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
        <View style={styles.centered}><ActivityIndicator color={colors.accent} /></View>
      </SafeAreaView>
    );
  }

  const renderSummary = (summary: Summary) => (
    <View style={styles.summaryGrid}>
      {([
        ["checkmark-done-outline", summary.completed, t("three_months.completed_goals")],
        ["moon-outline", summary.fasting, t("three_months.goal_fasting")],
        ["book-outline", summary.quranPages, t("three_months.quran_pages")],
        ["heart-outline", summary.salawatCount, t("three_months.salawat_count")],
        ["leaf-outline", summary.istighfarCount, t("three_months.istighfar_count")],
        ["library-outline", summary.bookPages, t("three_months.book_pages")]
      ] as const).map(([icon, value, label]) => (
        <View key={String(label)} style={[styles.summaryItem, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
          <Ionicons name={icon} size={17} color={colors.accent} />
          <Text style={[styles.summaryValue, { color: colors.textPrimary }]}>{value}</Text>
          <Text style={[styles.summaryLabel, { color: colors.textSecondary }]} numberOfLines={2}>{label}</Text>
        </View>
      ))}
    </View>
  );

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <View style={styles.root}>
        <AppBackground />
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("ramadan.back")}
            style={[styles.circleButton, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}
            onPress={() => router.back()}
          >
            <Ionicons name="chevron-back" size={24} color={colors.textPrimary} />
          </Pressable>
          <View style={styles.headerText}>
            <Text style={[styles.title, { color: colors.textPrimary }]}>{t("three_months.title")}</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{t("three_months.subtitle")}</Text>
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {previewMode ? (
            <View style={[styles.previewNotice, { backgroundColor: colors.accentSoft, borderColor: colors.accent }]}>
              <Ionicons name="flask-outline" size={19} color={colors.accent} />
              <Text style={[styles.previewNoticeText, { color: colors.textPrimary }]}>{t("three_months.preview_active")}</Text>
            </View>
          ) : null}
          <View style={[styles.hero, { backgroundColor: colors.accentSoft, borderColor: colors.accent }]}>
            <View style={styles.heroIcon}><Ionicons name="calendar-outline" size={22} color={colors.accent} /></View>
            <View style={styles.heroText}>
              <Text style={[styles.heroTitle, { color: colors.textPrimary }]}>{t("three_months.season_summary")}</Text>
              <Text style={[styles.heroSubtitle, { color: colors.textSecondary }]}>
                {formatDate(range.start, { day: "numeric", month: "long" })} – {formatDate(range.end, { day: "numeric", month: "long", year: "numeric" })}
              </Text>
            </View>
            <Text style={[styles.heroCount, { color: colors.accent }]}>{seasonSummary.completed}</Text>
          </View>

          <View style={styles.monthTabs}>
            {range.months.map((month) => {
              const selected = month.id === selectedMonthId;
              return (
                <Pressable
                  key={month.id}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  style={[
                    styles.monthTab,
                    { backgroundColor: selected ? colors.accent : colors.card, borderColor: selected ? colors.accent : colors.cardBorder }
                  ]}
                  onPress={() => selectMonth(month)}
                >
                  <Text style={[styles.monthTabText, { color: selected ? "#FFFFFF" : colors.textPrimary }]}>
                    {t(`three_months.month_${month.id}`)}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={[styles.calendarCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
            <View style={styles.calendarHeader}>
              <View>
                <Text style={[styles.sectionCardTitle, { color: colors.textPrimary }]}>{t(`three_months.month_${selectedMonth.id}`)}</Text>
                <Text style={[styles.cardSubtitle, { color: colors.textSecondary }]}>{selectedMonth.days.length} {t("ramadan.days")}</Text>
              </View>
              <Text style={[styles.calendarHint, { color: colors.textSecondary }]}>{t("three_months.select_day")}</Text>
            </View>
            <View style={styles.dayGrid}>
              {selectedMonth.days.map((date, index) => {
                const key = localDateKey(date);
                const selected = key === selectedDateKey;
                const future = dateAtStart(date) > dateAtStart(now);
                const completed = enabledGoals.filter((goal) => goalCompleted(date, goal.key)).length;
                return (
                  <Pressable
                    key={key}
                    accessibilityRole="button"
                    accessibilityLabel={formatDate(date)}
                    style={[
                      styles.dayButton,
                      { borderColor: selected ? colors.accent : colors.cardBorder },
                      selected && { backgroundColor: colors.accentSoft },
                      future && styles.dayButtonFuture
                    ]}
                    onPress={() => setSelectedDateKey(key)}
                  >
                    <Text style={[styles.dayNumber, { color: colors.textPrimary }]}>{index + 1}</Text>
                    <View style={[styles.dayDot, { backgroundColor: completed > 0 ? colors.accent : colors.cardBorder }]} />
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.selectedDayHeader}>
            <View style={styles.selectedDayText}>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>{formatDate(selectedDate)}</Text>
              <Text style={[styles.cardSubtitle, { color: colors.textSecondary }]}>
                {t("three_months.day_progress", { completed: selectedCompleted, total: enabledGoals.length })}
              </Text>
            </View>
            <Text style={[styles.dayPercent, { color: colors.accent }]}>
              {enabledGoals.length ? Math.round((selectedCompleted / enabledGoals.length) * 100) : 0}%
            </Text>
          </View>
          {isFutureDate ? (
            <View style={[styles.notice, { backgroundColor: colors.accentSoft }]}>
              <Ionicons name="information-circle-outline" size={18} color={colors.accent} />
              <Text style={[styles.noticeText, { color: colors.textSecondary }]}>{t("three_months.future_day")}</Text>
            </View>
          ) : null}

          <View style={[styles.goalCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
            {enabledGoals.map((goal, index) => {
              const completed = selectedDate ? goalCompleted(selectedDate, goal.key) : false;
              const metricValue = goal.metric ? selectedEntry[goal.metric] : 0;
              return (
                <View
                  key={goal.key}
                  style={[styles.goalRow, index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.cardBorder }]}
                >
                  <Pressable
                    accessibilityRole={goal.metric ? "button" : "checkbox"}
                    accessibilityState={goal.metric ? undefined : { checked: completed, disabled: isFutureDate }}
                    style={styles.goalMain}
                    disabled={Boolean(goal.metric) || isFutureDate}
                    onPress={() => handleGoalPress(goal.key)}
                  >
                    <Ionicons
                      name={completed ? "checkmark-circle" : goal.icon}
                      size={23}
                      color={completed ? "#22C55E" : colors.accent}
                    />
                    <View style={styles.goalText}>
                      <Text style={[styles.goalTitle, { color: colors.textPrimary }]}>{t(`three_months.goal_${goal.key}`)}</Text>
                      <Text style={[styles.goalHint, { color: colors.textSecondary }]}>{t(`three_months.goal_${goal.key}_hint`)}</Text>
                    </View>
                  </Pressable>
                  {goal.metric ? (
                    <View style={[styles.metricWrap, { borderColor: colors.cardBorder, backgroundColor: colors.background }]}>
                      <TextInput
                        accessibilityLabel={t(`three_months.goal_${goal.key}`)}
                        editable={!isFutureDate}
                        keyboardType="number-pad"
                        maxLength={5}
                        value={metricValue > 0 ? String(metricValue) : ""}
                        placeholder="0"
                        placeholderTextColor={colors.textSecondary}
                        style={[styles.metricInput, { color: colors.textPrimary }]}
                        onChangeText={(value) => handleMetricChange(goal.key, goal.metric!, value)}
                      />
                      <Text style={[styles.metricUnit, { color: colors.textSecondary }]}>{t(`three_months.${goal.unit}`)}</Text>
                    </View>
                  ) : null}
                  {goal.key === "quran" ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t("ramadan.open_activity")}
                      style={[styles.openButton, { backgroundColor: colors.accentSoft }]}
                      onPress={() => router.push("/quran" as never)}
                    >
                      <Ionicons name="arrow-forward" size={16} color={colors.accent} />
                    </Pressable>
                  ) : null}
                </View>
              );
            })}
          </View>

          <Pressable
            accessibilityRole="button"
            style={[styles.settingsButton, { borderColor: colors.cardBorder }]}
            onPress={() => setShowGoalSettings((value) => !value)}
          >
            <Ionicons name="options-outline" size={19} color={colors.accent} />
            <Text style={[styles.settingsButtonText, { color: colors.textPrimary }]}>
              {showGoalSettings ? t("three_months.hide_goal_settings") : t("three_months.choose_goals")}
            </Text>
            <Ionicons name={showGoalSettings ? "chevron-up" : "chevron-down"} size={18} color={colors.textSecondary} />
          </Pressable>
          {showGoalSettings ? (
            <View style={styles.goalSettingsGrid}>
              {GOALS.map((goal) => {
                const enabled = tracker.enabledGoals[goal.key];
                return (
                  <Pressable
                    key={goal.key}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: enabled }}
                    style={[
                      styles.goalSettingChip,
                      { backgroundColor: enabled ? colors.accentSoft : colors.card, borderColor: enabled ? colors.accent : colors.cardBorder }
                    ]}
                    onPress={() => toggleGoalEnabled(goal.key)}
                  >
                    <Ionicons name={enabled ? "checkmark-circle" : goal.icon} size={17} color={enabled ? colors.accent : colors.textSecondary} />
                    <Text style={[styles.goalSettingText, { color: colors.textPrimary }]} numberOfLines={1}>{t(`three_months.goal_${goal.key}`)}</Text>
                  </Pressable>
                );
              })}
              <Text style={[styles.settingsHint, { color: colors.textSecondary }]}>{t("three_months.at_least_one_goal")}</Text>
            </View>
          ) : null}

          <Text style={[styles.summaryTitle, { color: colors.textPrimary }]}>{t("three_months.month_summary")}</Text>
          {renderSummary(monthSummary)}
          <Text style={[styles.summaryTitle, { color: colors.textPrimary }]}>{t("three_months.overall_summary")}</Text>
          {renderSummary(seasonSummary)}
        </ScrollView>
      </View>

      <RamadanStatusModal
        selectedDay={selectedRamadanDay}
        range={range.ramadan}
        entries={ramadanState.days}
        formatDate={formatDate}
        onSelect={setRamadanFastStatus}
        onClose={() => setSelectedRamadanDay(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  root: { flex: 1, width: "100%", maxWidth: 860, alignSelf: "center", paddingHorizontal: 20 },
  centered: { flex: 1, alignItems: "center", justifyContent: "center" },
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 10, paddingBottom: 14 },
  circleButton: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  headerText: { flex: 1 },
  title: { fontSize: 24, fontWeight: "900" },
  subtitle: { marginTop: 2, fontSize: 12, lineHeight: 16 },
  scrollContent: { paddingBottom: 34 },
  previewNotice: { marginBottom: 10, borderWidth: 1, borderRadius: 13, paddingHorizontal: 12, paddingVertical: 10, flexDirection: "row", alignItems: "center", gap: 8 },
  previewNoticeText: { flex: 1, fontSize: 12, lineHeight: 16, fontWeight: "700" },
  hero: { borderWidth: 1, borderRadius: 20, padding: 15, flexDirection: "row", alignItems: "center", gap: 11 },
  heroIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: "#FFFFFF55", alignItems: "center", justifyContent: "center" },
  heroText: { flex: 1 },
  heroTitle: { fontSize: 16, fontWeight: "900" },
  heroSubtitle: { marginTop: 3, fontSize: 12 },
  heroCount: { fontSize: 26, fontWeight: "900" },
  monthTabs: { flexDirection: "row", gap: 8, marginTop: 14 },
  monthTab: { flex: 1, minHeight: 42, borderRadius: 13, borderWidth: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 5 },
  monthTabText: { fontSize: 13, fontWeight: "800" },
  calendarCard: { marginTop: 12, borderWidth: 1, borderRadius: 18, padding: 14 },
  calendarHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  sectionCardTitle: { fontSize: 18, fontWeight: "900" },
  cardSubtitle: { marginTop: 2, fontSize: 12, lineHeight: 16 },
  calendarHint: { fontSize: 11, fontWeight: "700" },
  dayGrid: { marginTop: 13, flexDirection: "row", flexWrap: "wrap", gap: 7 },
  dayButton: { width: "12.2%", aspectRatio: 1, minWidth: 35, borderRadius: 11, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  dayButtonFuture: { opacity: 0.48 },
  dayNumber: { fontSize: 13, fontWeight: "800" },
  dayDot: { width: 4, height: 4, borderRadius: 2, marginTop: 3 },
  selectedDayHeader: { marginTop: 20, marginBottom: 9, flexDirection: "row", alignItems: "center" },
  selectedDayText: { flex: 1 },
  sectionTitle: { fontSize: 18, fontWeight: "900", textTransform: "capitalize" },
  dayPercent: { fontSize: 22, fontWeight: "900" },
  notice: { marginBottom: 9, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9, flexDirection: "row", alignItems: "center", gap: 7 },
  noticeText: { flex: 1, fontSize: 12, lineHeight: 16 },
  goalCard: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 14, overflow: "hidden" },
  goalRow: { minHeight: 66, flexDirection: "row", alignItems: "center", paddingVertical: 9 },
  goalMain: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 10 },
  goalText: { flex: 1 },
  goalTitle: { fontSize: 14, fontWeight: "800" },
  goalHint: { marginTop: 2, fontSize: 10, lineHeight: 14 },
  metricWrap: { minWidth: 82, height: 42, marginLeft: 8, borderWidth: 1, borderRadius: 12, flexDirection: "row", alignItems: "center", paddingHorizontal: 8 },
  metricInput: { minWidth: 32, padding: 0, textAlign: "right", fontSize: 15, fontWeight: "800" },
  metricUnit: { marginLeft: 4, fontSize: 9, fontWeight: "700" },
  openButton: { width: 34, height: 34, marginLeft: 6, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  settingsButton: { minHeight: 48, marginTop: 10, borderWidth: 1, borderRadius: 14, paddingHorizontal: 13, flexDirection: "row", alignItems: "center", gap: 9 },
  settingsButtonText: { flex: 1, fontSize: 13, fontWeight: "800" },
  goalSettingsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 7, marginTop: 9 },
  goalSettingChip: { width: "48.8%", minHeight: 40, borderWidth: 1, borderRadius: 12, paddingHorizontal: 10, flexDirection: "row", alignItems: "center", gap: 7 },
  goalSettingText: { flex: 1, fontSize: 11, fontWeight: "700" },
  settingsHint: { width: "100%", marginTop: 2, fontSize: 10, lineHeight: 14 },
  summaryTitle: { marginTop: 22, marginBottom: 9, fontSize: 18, fontWeight: "900" },
  summaryGrid: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  summaryItem: { width: "31.8%", minHeight: 92, borderWidth: 1, borderRadius: 14, padding: 9, alignItems: "center", justifyContent: "center" },
  summaryValue: { marginTop: 3, fontSize: 19, fontWeight: "900" },
  summaryLabel: { marginTop: 2, textAlign: "center", fontSize: 9, lineHeight: 12 }
});
