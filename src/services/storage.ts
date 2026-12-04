import AsyncStorage from "@react-native-async-storage/async-storage";
import { CachedLocation, CachedQibla, CachedTimings, PRAYER_NAMES, Settings } from "@/types/prayer";
import { MosquesSettings } from "@/types/mosque";
import { isValidCachedTimings } from "@/services/timingValidation";
import type { FaithAnswer, FaithAnswerMode, FaithCitation, FaithHistoryItem, FaithPerspective } from "@/types/faith";

const SETTINGS_KEY = "settings:v1";
const LATEST_CACHE_KEY = "timings:latest:v1";
const QIBLA_CACHE_PREFIX = "qibla";
const LATEST_QIBLA_CACHE_KEY = "qibla:latest:v1";
const LATEST_LOCATION_CACHE_KEY = "location:latest:v1";
const HOME_DATE_MODE_KEY = "home:date_mode:v1";
const MOSQUES_CACHE_PREFIX = "mosques:cache:v1";
const MOSQUES_SETTINGS_KEY = "mosques:settings:v1";
const MOSQUES_FAVORITES_KEY = "mosques:favorites:v1";
const MOSQUES_DEFAULT_KEY = "mosques:default:v1";
const CONTENT_FAVORITES_KEY = "content:favorites:v1";
const RECENT_CONTENT_KEY = "content:recent:v1";
const RECENT_CONTENT_LIST_KEY = "content:recent:list:v1";
const AUDIO_PROGRESS_PREFIX = "audio:progress:v1";
const READING_SETTINGS_KEY = "reading:settings:v1";
const ZIKR_STATE_KEY = "zikr:state:v2";
const ZIKR_STATE_V1_KEY = "zikr:state:v1";
const ZIKR_SETTINGS_KEY = "zikr:settings:v1";
const QAZA_STATE_V2_KEY = "qaza:state:v2";
const QAZA_STATE_V1_KEY = "qaza:state:v1";
const ONBOARDING_SEEN_KEY = "onboarding:seen:v1";
const FAITH_INSTALLATION_ID_KEY = "faith:installation_id:v1";
const FAITH_HISTORY_KEY = "faith:history:v1";
const FAITH_DAILY_USAGE_KEY = "faith:daily_usage:v1";
const RAMADAN_STATE_KEY = "ramadan:state:v1";
const THREE_MONTHS_TRACKER_KEY = "three_months:tracker:v1";
const MAX_FAITH_HISTORY_ITEMS = 20;

export type FaithDailyUsage = {
  dateKey: string;
  count: number;
};

export type RamadanFastStatus = "fasted" | "make_up_later" | "excused" | "made_up";
export type RamadanReminderMinutes = 5 | 10 | 15 | 30 | 60;
export type RamadanNotificationSettings = {
  imsakEnabled: boolean;
  iftarEnabled: boolean;
  imsakMinutesBefore: RamadanReminderMinutes;
  iftarMinutesBefore: RamadanReminderMinutes;
  playSound: boolean;
  vibration: boolean;
};
export type RamadanDayEntry = {
  status: RamadanFastStatus;
  updatedAt: number;
};
export type RamadanDailyPlanKey = "quran" | "zikr" | "dua" | "charity";
export type RamadanDailyPlanEntry = Record<RamadanDailyPlanKey, boolean> & {
  updatedAt: number;
};
export type RamadanState = {
  dateCorrection: -1 | 0 | 1;
  notifications: RamadanNotificationSettings;
  days: Record<string, RamadanDayEntry>;
  dailyPlans: Record<string, RamadanDailyPlanEntry>;
  updatedAt: number;
};

export type ThreeMonthsGoalKey =
  | "fasting"
  | "tahajjud"
  | "ishraq"
  | "duha"
  | "awwabin"
  | "quran"
  | "salawat"
  | "istighfar"
  | "book";
export type ThreeMonthsMetricKey =
  | "quranPages"
  | "salawatCount"
  | "istighfarCount"
  | "bookPages";
export type ThreeMonthsTrackerEntry = Record<ThreeMonthsGoalKey, boolean> &
  Record<ThreeMonthsMetricKey, number> & {
    updatedAt: number;
  };
export type ThreeMonthsTrackerState = {
  enabledGoals: Record<ThreeMonthsGoalKey, boolean>;
  entries: Record<string, ThreeMonthsTrackerEntry>;
  updatedAt: number;
};

export type HomeDateMode = "gregorian" | "hijri";
export type ZikrKey = "subhanallah" | "alhamdulillah" | "allahuakbar" | "la_ilaha_illallah" | "custom";
export type ZikrEntry = {
  count: number;
  target: number;
  updatedAt: number;
  label?: string;
  subtitle?: string;
};
export type ZikrState = {
  activeKey: ZikrKey;
  entries: Record<ZikrKey, ZikrEntry>;
  updatedAt: number;
};
export type ZikrSettings = {
  hapticsEnabled: boolean;
};
export type QazaKey = "fajr" | "dhuhr" | "asr" | "maghrib" | "isha" | "witr";
export type QazaEventType = "inc" | "dec" | "quick_add" | "reset" | "set_goal";
type QazaSnapshot = {
  remaining: Record<QazaKey, number>;
  completed: number;
  goal: number;
};
export type QazaEvent = {
  id: string;
  type: QazaEventType;
  at: number;
  prayerKey?: QazaKey;
  delta?: Partial<Record<QazaKey, number>>;
  snapshotBefore?: QazaSnapshot;
  snapshotAfter?: QazaSnapshot;
};
export type QazaStateV2 = {
  remaining: Record<QazaKey, number>;
  completed: number;
  goal: number;
  events: QazaEvent[];
  updatedAt: number;
};
export type QazaState = QazaStateV2;
export type ContentFavoriteKind = "quran_surah" | "namaz_dua" | "namaz_asir";
export type ContentFavorite = {
  id: string;
  kind: ContentFavoriteKind;
  route: string;
  title: string;
  titleKey?: string;
  subtitle?: string;
  scrollY?: number;
  ayahNumber?: number;
  updatedAt: number;
};
export type AudioProgress = {
  id: string;
  positionMillis: number;
  durationMillis?: number;
  trackIndex?: number;
  updatedAt: number;
};
export type ReadingTextSize = "small" | "medium" | "large";
export type ReadingSettings = {
  textSize: ReadingTextSize;
  showTranslation: boolean;
  showTransliteration: boolean;
};

function sanitizeRamadanStatus(value: unknown): RamadanFastStatus | null {
  return value === "fasted" || value === "make_up_later" || value === "excused" || value === "made_up"
    ? value
    : null;
}

function createDefaultRamadanState(): RamadanState {
  return {
    dateCorrection: 0,
    notifications: {
      imsakEnabled: false,
      iftarEnabled: false,
      imsakMinutesBefore: 30,
      iftarMinutesBefore: 15,
      playSound: true,
      vibration: true
    },
    days: {},
    dailyPlans: {},
    updatedAt: Date.now()
  };
}

function sanitizeRamadanReminderMinutes(
  value: unknown,
  fallback: RamadanReminderMinutes
): RamadanReminderMinutes {
  return value === 5 || value === 10 || value === 15 || value === 30 || value === 60
    ? value
    : fallback;
}

function sanitizeRamadanState(value: Partial<RamadanState> | null | undefined): RamadanState {
  const defaults = createDefaultRamadanState();
  const days: Record<string, RamadanDayEntry> = {};
  const dailyPlans: Record<string, RamadanDailyPlanEntry> = {};
  if (value?.days && typeof value.days === "object") {
    for (const [dateKey, entry] of Object.entries(value.days)) {
      const status = sanitizeRamadanStatus(entry?.status);
      if (!/^\d{2}-\d{2}-\d{4}$/.test(dateKey) || !status) {
        continue;
      }
      days[dateKey] = {
        status,
        updatedAt:
          typeof entry?.updatedAt === "number" && Number.isFinite(entry.updatedAt)
            ? entry.updatedAt
            : Date.now()
      };
    }
  }
  if (value?.dailyPlans && typeof value.dailyPlans === "object") {
    for (const [dateKey, entry] of Object.entries(value.dailyPlans)) {
      if (!/^\d{2}-\d{2}-\d{4}$/.test(dateKey) || !entry || typeof entry !== "object") {
        continue;
      }
      dailyPlans[dateKey] = {
        quran: entry.quran === true,
        zikr: entry.zikr === true,
        dua: entry.dua === true,
        charity: entry.charity === true,
        updatedAt:
          typeof entry.updatedAt === "number" && Number.isFinite(entry.updatedAt)
            ? entry.updatedAt
            : Date.now()
      };
    }
  }

  return {
    dateCorrection:
      value?.dateCorrection === -1 || value?.dateCorrection === 1 ? value.dateCorrection : 0,
    notifications: {
      imsakEnabled:
        typeof value?.notifications?.imsakEnabled === "boolean"
          ? value.notifications.imsakEnabled
          : defaults.notifications.imsakEnabled,
      iftarEnabled:
        typeof value?.notifications?.iftarEnabled === "boolean"
          ? value.notifications.iftarEnabled
          : defaults.notifications.iftarEnabled,
      imsakMinutesBefore: sanitizeRamadanReminderMinutes(
        value?.notifications?.imsakMinutesBefore,
        defaults.notifications.imsakMinutesBefore
      ),
      iftarMinutesBefore: sanitizeRamadanReminderMinutes(
        value?.notifications?.iftarMinutesBefore,
        defaults.notifications.iftarMinutesBefore
      ),
      playSound:
        typeof value?.notifications?.playSound === "boolean"
          ? value.notifications.playSound
          : defaults.notifications.playSound,
      vibration:
        typeof value?.notifications?.vibration === "boolean"
          ? value.notifications.vibration
          : defaults.notifications.vibration
    },
    days,
    dailyPlans,
    updatedAt:
      typeof value?.updatedAt === "number" && Number.isFinite(value.updatedAt)
        ? value.updatedAt
        : Date.now()
  };
}

export async function getRamadanState(): Promise<RamadanState> {
  const raw = await AsyncStorage.getItem(RAMADAN_STATE_KEY);
  if (!raw) {
    return createDefaultRamadanState();
  }
  try {
    return sanitizeRamadanState(JSON.parse(raw) as Partial<RamadanState>);
  } catch {
    return createDefaultRamadanState();
  }
}

export async function saveRamadanState(state: RamadanState): Promise<void> {
  const sanitized = sanitizeRamadanState({ ...state, updatedAt: Date.now() });
  await AsyncStorage.setItem(RAMADAN_STATE_KEY, JSON.stringify(sanitized));
}

const THREE_MONTHS_GOAL_KEYS: ThreeMonthsGoalKey[] = [
  "fasting",
  "tahajjud",
  "ishraq",
  "duha",
  "awwabin",
  "quran",
  "salawat",
  "istighfar",
  "book"
];

function createDefaultThreeMonthsEntry(): ThreeMonthsTrackerEntry {
  return {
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
    updatedAt: Date.now()
  };
}

function createDefaultThreeMonthsTrackerState(): ThreeMonthsTrackerState {
  return {
    enabledGoals: THREE_MONTHS_GOAL_KEYS.reduce((result, key) => {
      result[key] = true;
      return result;
    }, {} as Record<ThreeMonthsGoalKey, boolean>),
    entries: {},
    updatedAt: Date.now()
  };
}

function sanitizeTrackerMetric(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return 0;
  }
  return Math.min(99999, Math.max(0, Math.round(value)));
}

function sanitizeThreeMonthsTrackerState(
  value: Partial<ThreeMonthsTrackerState> | null | undefined
): ThreeMonthsTrackerState {
  const defaults = createDefaultThreeMonthsTrackerState();
  const enabledGoals = { ...defaults.enabledGoals };
  const entries: Record<string, ThreeMonthsTrackerEntry> = {};

  for (const key of THREE_MONTHS_GOAL_KEYS) {
    if (typeof value?.enabledGoals?.[key] === "boolean") {
      enabledGoals[key] = value.enabledGoals[key];
    }
  }
  if (!THREE_MONTHS_GOAL_KEYS.some((key) => enabledGoals[key])) {
    enabledGoals.fasting = true;
  }

  if (value?.entries && typeof value.entries === "object") {
    for (const [dateKey, rawEntry] of Object.entries(value.entries)) {
      if (!/^\d{2}-\d{2}-\d{4}$/.test(dateKey) || !rawEntry || typeof rawEntry !== "object") {
        continue;
      }
      const quranPages = sanitizeTrackerMetric(rawEntry.quranPages);
      const salawatCount = sanitizeTrackerMetric(rawEntry.salawatCount);
      const istighfarCount = sanitizeTrackerMetric(rawEntry.istighfarCount);
      const bookPages = sanitizeTrackerMetric(rawEntry.bookPages);
      entries[dateKey] = {
        ...createDefaultThreeMonthsEntry(),
        fasting: rawEntry.fasting === true,
        tahajjud: rawEntry.tahajjud === true,
        ishraq: rawEntry.ishraq === true,
        duha: rawEntry.duha === true,
        awwabin: rawEntry.awwabin === true,
        quran: rawEntry.quran === true || quranPages > 0,
        salawat: rawEntry.salawat === true || salawatCount > 0,
        istighfar: rawEntry.istighfar === true || istighfarCount > 0,
        book: rawEntry.book === true || bookPages > 0,
        quranPages,
        salawatCount,
        istighfarCount,
        bookPages,
        updatedAt:
          typeof rawEntry.updatedAt === "number" && Number.isFinite(rawEntry.updatedAt)
            ? rawEntry.updatedAt
            : Date.now()
      };
    }
  }

  return {
    enabledGoals,
    entries,
    updatedAt:
      typeof value?.updatedAt === "number" && Number.isFinite(value.updatedAt)
        ? value.updatedAt
        : Date.now()
  };
}

export async function getThreeMonthsTrackerState(): Promise<ThreeMonthsTrackerState> {
  const raw = await AsyncStorage.getItem(THREE_MONTHS_TRACKER_KEY);
  if (!raw) {
    return createDefaultThreeMonthsTrackerState();
  }
  try {
    return sanitizeThreeMonthsTrackerState(JSON.parse(raw) as Partial<ThreeMonthsTrackerState>);
  } catch {
    return createDefaultThreeMonthsTrackerState();
  }
}

export async function saveThreeMonthsTrackerState(
  state: ThreeMonthsTrackerState
): Promise<void> {
  const sanitized = sanitizeThreeMonthsTrackerState({ ...state, updatedAt: Date.now() });
  await AsyncStorage.setItem(THREE_MONTHS_TRACKER_KEY, JSON.stringify(sanitized));
}

function createDefaultSettings(): Settings {
  return {
    timingsProvider: "diyanet",
    methodId: 3,
    methodName: "Diyanet Official API",
    hanafiOnly: true,
    locationMode: "gps",
    prayerNotifications: PRAYER_NAMES.reduce((acc, prayer) => {
      acc[prayer] = {
        enabled: prayer !== "Sunrise",
        minutesBefore: 0,
        playSound: true,
        tone: "Beep",
        volume: 75,
        vibration: true
      };
      return acc;
    }, {} as Settings["prayerNotifications"])
  };
}

export async function getSettings(): Promise<Settings> {
  const raw = await AsyncStorage.getItem(SETTINGS_KEY);
  if (!raw) {
    return createDefaultSettings();
  }

  try {
    const parsed = JSON.parse(raw) as Partial<Settings>;
    const defaults = createDefaultSettings();
    const parsedProvider = (parsed as any).timingsProvider ?? (parsed as any).provider;
    const resolvedProvider =
      parsedProvider === "diyanet" || parsedProvider === "aladhan" ? parsedProvider : defaults.timingsProvider;

    return {
      timingsProvider: resolvedProvider,
      methodId:
        typeof (parsed as any).methodId === "number"
          ? (parsed as any).methodId
          : typeof (parsed as any).method === "number"
            ? (parsed as any).method
            : defaults.methodId,
      methodName:
        typeof (parsed as any).methodName === "string"
          ? (parsed as any).methodName
          : resolvedProvider === "diyanet"
            ? "Diyanet Official API"
          : defaults.methodName,
      hanafiOnly:
        typeof (parsed as any).hanafiOnly === "boolean"
          ? (parsed as any).hanafiOnly
          : defaults.hanafiOnly,
      locationMode:
        (parsed as any).locationMode === "manual" || (parsed as any).locationMode === "gps"
          ? (parsed as any).locationMode
          : defaults.locationMode,
      manualLocation:
        typeof (parsed as any).manualLocation?.query === "string" &&
        typeof (parsed as any).manualLocation?.label === "string" &&
        typeof (parsed as any).manualLocation?.lat === "number" &&
        typeof (parsed as any).manualLocation?.lon === "number"
          ? {
              query: (parsed as any).manualLocation.query,
              label: (parsed as any).manualLocation.label,
              lat: (parsed as any).manualLocation.lat,
              lon: (parsed as any).manualLocation.lon
            }
          : undefined,
      prayerNotifications: PRAYER_NAMES.reduce((acc, prayer) => {
        const value = parsed.prayerNotifications?.[prayer];
        acc[prayer] = {
          enabled: typeof value?.enabled === "boolean" ? value.enabled : defaults.prayerNotifications[prayer].enabled,
          minutesBefore:
            value?.minutesBefore === 0 ||
            value?.minutesBefore === 5 ||
            value?.minutesBefore === 10 ||
            value?.minutesBefore === 15 ||
            value?.minutesBefore === 30
              ? value.minutesBefore
              : defaults.prayerNotifications[prayer].minutesBefore,
          playSound:
            typeof value?.playSound === "boolean"
              ? value.playSound
              : defaults.prayerNotifications[prayer].playSound,
          tone:
            value?.tone === "Beep"
              ? "Beep"
              : value?.tone === "Adhan" ||
                  value?.tone === "Adhan - Makkah (Normal)" ||
                  value?.tone === "Adhan - Madinah (Soft)"
                ? "Adhan"
                : defaults.prayerNotifications[prayer].tone,
          volume:
            typeof value?.volume === "number" && value.volume >= 0 && value.volume <= 100
              ? value.volume
              : defaults.prayerNotifications[prayer].volume,
          vibration:
            typeof value?.vibration === "boolean"
              ? value.vibration
              : defaults.prayerNotifications[prayer].vibration
        };
        return acc;
      }, {} as Settings["prayerNotifications"])
    };
  } catch {
    return createDefaultSettings();
  }
}

export async function saveSettings(settings: Settings): Promise<void> {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export function buildTimingsCacheKey(
  dateKey: string,
  lat: number,
  lon: number,
  methodId: number,
  provider: "aladhan" | "diyanet" = "aladhan"
): string {
  const latRounded = Number(lat.toFixed(2));
  const lonRounded = Number(lon.toFixed(2));
  return `timings:${dateKey}:${latRounded}:${lonRounded}:p${provider}:m${methodId}`;
}

export async function getCachedTimings(key: string): Promise<CachedTimings | null> {
  const raw = await AsyncStorage.getItem(key);
  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw);
    return isValidCachedTimings(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function saveCachedTimings(key: string, data: CachedTimings): Promise<void> {
  if (!isValidCachedTimings(data)) {
    return;
  }
  await AsyncStorage.setItem(key, JSON.stringify(data));
  await AsyncStorage.setItem(LATEST_CACHE_KEY, JSON.stringify(data));
}

export async function getLatestCachedTimings(): Promise<CachedTimings | null> {
  const raw = await AsyncStorage.getItem(LATEST_CACHE_KEY);
  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw);
    return isValidCachedTimings(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function getCachedTimingsForDate(
  dateKey: string,
  provider: "aladhan" | "diyanet",
  methodId: number
): Promise<CachedTimings | null> {
  const prefix = `timings:${dateKey}:`;
  const suffix = `:p${provider}:m${methodId}`;

  const keys = (await AsyncStorage.getAllKeys()).filter(
    (key) => key.startsWith(prefix) && key.endsWith(suffix)
  );
  if (keys.length === 0) {
    return null;
  }

  const rows = await AsyncStorage.multiGet(keys);
  let newest: CachedTimings | null = null;
  for (const [, raw] of rows) {
    if (!raw) {
      continue;
    }
    try {
      const parsed = JSON.parse(raw);
      if (!isValidCachedTimings(parsed, { dateKey, provider, methodId })) {
        continue;
      }

      if (!newest) {
        newest = parsed;
        continue;
      }

      const currentTs = new Date(parsed.lastUpdated).getTime();
      const newestTs = new Date(newest.lastUpdated).getTime();
      if (Number.isFinite(currentTs) && (!Number.isFinite(newestTs) || currentTs > newestTs)) {
        newest = parsed;
      }
    } catch {
      // Ignore invalid cache rows.
    }
  }

  return newest;
}

export function buildQiblaCacheKey(lat: number, lon: number): string {
  const latRounded = Number(lat.toFixed(2));
  const lonRounded = Number(lon.toFixed(2));
  return `${QIBLA_CACHE_PREFIX}:${latRounded}:${lonRounded}`;
}

export async function getCachedQibla(key: string): Promise<CachedQibla | null> {
  const raw = await AsyncStorage.getItem(key);
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw) as CachedQibla;
  } catch {
    return null;
  }
}

export async function saveCachedQibla(key: string, value: CachedQibla): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(value));
  await AsyncStorage.setItem(LATEST_QIBLA_CACHE_KEY, JSON.stringify(value));
}

export async function getLatestCachedQibla(): Promise<CachedQibla | null> {
  const raw = await AsyncStorage.getItem(LATEST_QIBLA_CACHE_KEY);
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw) as CachedQibla;
  } catch {
    return null;
  }
}

export async function saveLatestCachedLocation(value: CachedLocation): Promise<void> {
  await AsyncStorage.setItem(LATEST_LOCATION_CACHE_KEY, JSON.stringify(value));
}

export async function getLatestCachedLocation(): Promise<CachedLocation | null> {
  const raw = await AsyncStorage.getItem(LATEST_LOCATION_CACHE_KEY);
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw) as CachedLocation;
  } catch {
    return null;
  }
}

export async function getHomeDateMode(): Promise<HomeDateMode> {
  const value = await AsyncStorage.getItem(HOME_DATE_MODE_KEY);
  if (value === "hijri") {
    return "hijri";
  }
  return "gregorian";
}

export async function saveHomeDateMode(mode: HomeDateMode): Promise<void> {
  await AsyncStorage.setItem(HOME_DATE_MODE_KEY, mode);
}

export async function getOnboardingSeen(): Promise<boolean> {
  const value = await AsyncStorage.getItem(ONBOARDING_SEEN_KEY);
  return value === "1";
}

export async function saveOnboardingSeen(seen: boolean): Promise<void> {
  if (seen) {
    await AsyncStorage.setItem(ONBOARDING_SEEN_KEY, "1");
    return;
  }
  await AsyncStorage.removeItem(ONBOARDING_SEEN_KEY);
}

export async function getFaithInstallationId(): Promise<string> {
  const current = String((await AsyncStorage.getItem(FAITH_INSTALLATION_ID_KEY)) || "").trim();
  if (/^[A-Za-z0-9._:-]{16,128}$/.test(current)) {
    return current;
  }

  const random = Array.from({ length: 4 }, () => Math.random().toString(36).slice(2, 12)).join("");
  const created = `faith-${Date.now().toString(36)}-${random}`.slice(0, 96);
  await AsyncStorage.setItem(FAITH_INSTALLATION_ID_KEY, created);
  return created;
}

export async function getFaithHistory(): Promise<FaithHistoryItem[]> {
  const raw = await AsyncStorage.getItem(FAITH_HISTORY_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(sanitizeFaithHistoryItem)
      .filter((item): item is FaithHistoryItem => item !== null)
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, MAX_FAITH_HISTORY_ITEMS);
  } catch {
    return [];
  }
}

export async function saveFaithHistoryItem(item: FaithHistoryItem): Promise<void> {
  const sanitized = sanitizeFaithHistoryItem(item);
  if (!sanitized) return;
  const current = await getFaithHistory();
  const next = [sanitized, ...current.filter((row) => row.id !== sanitized.id)]
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, MAX_FAITH_HISTORY_ITEMS);
  await AsyncStorage.setItem(FAITH_HISTORY_KEY, JSON.stringify(next));
}

export async function removeFaithHistoryItem(id: string): Promise<void> {
  const normalized = id.trim();
  if (!normalized) return;
  const next = (await getFaithHistory()).filter((item) => item.id !== normalized);
  await AsyncStorage.setItem(FAITH_HISTORY_KEY, JSON.stringify(next));
}

export async function clearFaithHistory(): Promise<void> {
  await AsyncStorage.removeItem(FAITH_HISTORY_KEY);
}

export async function getFaithDailyUsage(now = Date.now()): Promise<FaithDailyUsage> {
  const dateKey = utcDateKey(now);
  const raw = await AsyncStorage.getItem(FAITH_DAILY_USAGE_KEY);
  let storedCount = 0;
  try {
    const parsed = raw ? JSON.parse(raw) as Partial<FaithDailyUsage> : null;
    if (parsed?.dateKey === dateKey && Number.isFinite(parsed.count)) {
      storedCount = Math.max(0, Math.min(100, Math.round(Number(parsed.count))));
    }
  } catch {
    storedCount = 0;
  }

  const historyCount = (await getFaithHistory()).filter((item) => utcDateKey(item.createdAt) === dateKey).length;
  const result = { dateKey, count: Math.max(storedCount, historyCount) };
  if (!raw || result.count !== storedCount) {
    await AsyncStorage.setItem(FAITH_DAILY_USAGE_KEY, JSON.stringify(result));
  }
  return result;
}

export async function recordFaithQuestionUsage(now = Date.now()): Promise<FaithDailyUsage> {
  const current = await getFaithDailyUsage(now);
  const next = { ...current, count: current.count + 1 };
  await AsyncStorage.setItem(FAITH_DAILY_USAGE_KEY, JSON.stringify(next));
  return next;
}

function utcDateKey(now: number): string {
  return new Date(now).toISOString().slice(0, 10);
}

function sanitizeFaithHistoryItem(value: unknown): FaithHistoryItem | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Partial<FaithHistoryItem>;
  const id = typeof row.id === "string" ? row.id.trim().slice(0, 120) : "";
  const question = typeof row.question === "string" ? row.question.trim().slice(0, 800) : "";
  const language = row.language === "en" || row.language === "nl" || row.language === "tr" ? row.language : null;
  const perspective: FaithPerspective | null =
    row.perspective === "general_sunni" || row.perspective === "hanafi" ? row.perspective : null;
  const createdAt = Number(row.createdAt);
  const answer = sanitizeStoredFaithAnswer(row.answer);
  if (!id || !question || !language || !perspective || !Number.isFinite(createdAt) || !answer) return null;
  return { id, question, language, perspective, createdAt, answer };
}

function sanitizeStoredFaithAnswer(value: unknown): FaithAnswer | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as FaithAnswer;
  const outcomes = new Set(["answer", "clarification_needed", "insufficient_sources", "out_of_scope", "qualified_referral"]);
  if (
    !outcomes.has(row.outcome) ||
    (row.perspective !== "general_sunni" && row.perspective !== "hanafi") ||
    typeof row.answer !== "string" ||
    row.answer.trim().length === 0 ||
    !row.rateLimit ||
    !Number.isFinite(row.rateLimit.limit) ||
    !Number.isFinite(row.rateLimit.remaining) ||
    typeof row.rateLimit.resetAt !== "string" ||
    !Number.isFinite(new Date(row.rateLimit.resetAt).getTime())
  ) {
    return null;
  }
  const citations = Array.isArray(row.citations)
    ? row.citations
        .map(sanitizeStoredFaithCitation)
        .filter((item): item is FaithCitation => item !== null)
        .slice(0, 8)
    : [];
  const limit = Math.max(1, Math.min(100, Math.round(row.rateLimit.limit)));
  const answerMode = sanitizeFaithAnswerMode(row.answerMode, row.outcome, citations.length);
  return {
    ...row,
    topicId: typeof row.topicId === "string" ? row.topicId.trim().slice(0, 120) : null,
    answer: row.answer.trim().slice(0, 3000),
    answerMode,
    citations,
    caveat: typeof row.caveat === "string" ? row.caveat.slice(0, 600) : null,
    followUpQuestion: typeof row.followUpQuestion === "string" ? row.followUpQuestion.slice(0, 500) : null,
    rateLimit: {
      limit,
      remaining: Math.max(0, Math.min(limit, Math.round(row.rateLimit.remaining))),
      resetAt: row.rateLimit.resetAt
    }
  };
}

function sanitizeFaithAnswerMode(value: unknown, outcome: FaithAnswer["outcome"], citationCount: number): FaithAnswerMode {
  const modes = new Set<FaithAnswerMode>(["sourced", "general_ai", "app_data", "clarification", "referral", "boundary"]);
  if (typeof value === "string" && modes.has(value as FaithAnswerMode)) return value as FaithAnswerMode;
  if (citationCount > 0) return "sourced";
  if (outcome === "clarification_needed") return "clarification";
  if (outcome === "qualified_referral") return "referral";
  if (outcome === "answer") return "general_ai";
  return "boundary";
}

function sanitizeStoredFaithCitation(value: unknown): FaithCitation | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Partial<FaithCitation>;
  const id = typeof row.id === "string" ? row.id.trim().slice(0, 160) : "";
  const title = typeof row.title === "string" ? row.title.trim().slice(0, 300) : "";
  const url = typeof row.url === "string" ? row.url.trim().slice(0, 1000) : "";
  if (!id || !title || !/^https:\/\//i.test(url)) return null;
  return {
    id,
    sourceId: typeof row.sourceId === "string" ? row.sourceId.trim().slice(0, 160) : "",
    title,
    locator: typeof row.locator === "string" ? row.locator.trim().slice(0, 300) : "",
    url,
    sourceLanguage: typeof row.sourceLanguage === "string" ? row.sourceLanguage.trim().slice(0, 20) : "",
    sourceDate: typeof row.sourceDate === "string" ? row.sourceDate.trim().slice(0, 40) : null
  };
}

export function buildMosquesCacheKey(lat: number, lon: number, radiusKm: number): string {
  const latRounded = Number(lat.toFixed(2));
  const lonRounded = Number(lon.toFixed(2));
  const radiusRounded = Number(radiusKm.toFixed(2));
  return `${MOSQUES_CACHE_PREFIX}:${latRounded}:${lonRounded}:${radiusRounded}`;
}

export async function getCachedJson<T>(key: string): Promise<T | null> {
  const raw = await AsyncStorage.getItem(key);
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function saveCachedJson<T>(key: string, value: T): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

function createDefaultMosquesSettings(): MosquesSettings {
  return {
    radiusKm: 5,
    travelMode: "walk"
  };
}

export async function getMosquesSettings(): Promise<MosquesSettings> {
  const raw = await AsyncStorage.getItem(MOSQUES_SETTINGS_KEY);
  if (!raw) {
    return createDefaultMosquesSettings();
  }

  try {
    const parsed = JSON.parse(raw) as Partial<MosquesSettings>;
    const defaults = createDefaultMosquesSettings();
    let radiusKm: MosquesSettings["radiusKm"] = defaults.radiusKm;
    if (parsed.radiusKm === 2 || parsed.radiusKm === 5 || parsed.radiusKm === 10 || parsed.radiusKm === 20) {
      radiusKm = parsed.radiusKm;
    }

    let travelMode: MosquesSettings["travelMode"] = defaults.travelMode;
    if (parsed.travelMode === "walk" || parsed.travelMode === "drive") {
      travelMode = parsed.travelMode;
    }

    return {
      radiusKm,
      travelMode
    };
  } catch {
    return createDefaultMosquesSettings();
  }
}

export async function saveMosquesSettings(value: MosquesSettings): Promise<void> {
  await AsyncStorage.setItem(MOSQUES_SETTINGS_KEY, JSON.stringify(value));
}

export async function getMosquesFavorites(): Promise<string[]> {
  const raw = await AsyncStorage.getItem(MOSQUES_FAVORITES_KEY);
  if (!raw) {
    return [];
  }

  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter((item): item is string => typeof item === "string");
  } catch {
    return [];
  }
}

export async function setMosquesFavorites(ids: string[]): Promise<void> {
  const unique = Array.from(new Set(ids.filter((id) => typeof id === "string" && id.trim().length > 0)));
  await AsyncStorage.setItem(MOSQUES_FAVORITES_KEY, JSON.stringify(unique));
}

export async function getDefaultMosqueId(): Promise<string | null> {
  const raw = await AsyncStorage.getItem(MOSQUES_DEFAULT_KEY);
  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw);
    return typeof parsed === "string" && parsed.length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export async function setDefaultMosqueId(id: string | null): Promise<void> {
  if (!id) {
    await AsyncStorage.removeItem(MOSQUES_DEFAULT_KEY);
    return;
  }

  await AsyncStorage.setItem(MOSQUES_DEFAULT_KEY, JSON.stringify(id));
}

function sanitizeContentFavorite(value: Partial<ContentFavorite> | undefined): ContentFavorite | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const kind =
    value.kind === "quran_surah" || value.kind === "namaz_dua" || value.kind === "namaz_asir"
      ? value.kind
      : null;
  const id = typeof value.id === "string" ? value.id.trim() : "";
  const route = typeof value.route === "string" ? value.route.trim() : "";
  const title = typeof value.title === "string" ? value.title.trim() : "";
  if (!kind || id.length === 0 || route.length === 0 || title.length === 0) {
    return null;
  }

  return {
    id,
    kind,
    route,
    title,
    titleKey: typeof value.titleKey === "string" && value.titleKey.trim().length > 0 ? value.titleKey.trim() : undefined,
    subtitle: typeof value.subtitle === "string" ? value.subtitle.trim() : undefined,
    scrollY:
      typeof value.scrollY === "number" && Number.isFinite(value.scrollY) && value.scrollY >= 0
        ? value.scrollY
        : undefined,
    ayahNumber:
      typeof value.ayahNumber === "number" && Number.isFinite(value.ayahNumber) && value.ayahNumber > 0
        ? value.ayahNumber
        : undefined,
    updatedAt: typeof value.updatedAt === "number" && Number.isFinite(value.updatedAt) ? value.updatedAt : Date.now()
  };
}

export async function getContentFavorites(): Promise<ContentFavorite[]> {
  const raw = await AsyncStorage.getItem(CONTENT_FAVORITES_KEY);
  if (!raw) {
    return [];
  }

  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed
      .map((item) => sanitizeContentFavorite(item))
      .filter((item): item is ContentFavorite => Boolean(item))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export async function setContentFavorites(items: ContentFavorite[]): Promise<void> {
  const unique = new Map<string, ContentFavorite>();
  items.forEach((item) => {
    const sanitized = sanitizeContentFavorite(item);
    if (sanitized) {
      unique.set(sanitized.id, sanitized);
    }
  });
  const rows = Array.from(unique.values()).sort((a, b) => b.updatedAt - a.updatedAt);
  await AsyncStorage.setItem(CONTENT_FAVORITES_KEY, JSON.stringify(rows));
}

export async function isContentFavorite(id: string): Promise<boolean> {
  const rows = await getContentFavorites();
  return rows.some((item) => item.id === id);
}

export async function toggleContentFavorite(item: Omit<ContentFavorite, "updatedAt">): Promise<boolean> {
  const rows = await getContentFavorites();
  const exists = rows.some((row) => row.id === item.id);
  if (exists) {
    await setContentFavorites(rows.filter((row) => row.id !== item.id));
    return false;
  }
  await setContentFavorites([{ ...item, updatedAt: Date.now() }, ...rows]);
  return true;
}

export async function getRecentContent(): Promise<ContentFavorite | null> {
  const rows = await getRecentContents();
  if (rows.length > 0) {
    return rows[0];
  }

  const raw = await AsyncStorage.getItem(RECENT_CONTENT_KEY);
  if (!raw) {
    return null;
  }
  try {
    return sanitizeContentFavorite(JSON.parse(raw));
  } catch {
    return null;
  }
}

export async function getRecentContents(limit = 10): Promise<ContentFavorite[]> {
  const raw = await AsyncStorage.getItem(RECENT_CONTENT_LIST_KEY);
  if (!raw) {
    return [];
  }
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed
      .map((item) => sanitizeContentFavorite(item))
      .filter((item): item is ContentFavorite => Boolean(item))
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, Math.max(1, limit));
  } catch {
    return [];
  }
}

export async function getRecentContentById(id: string): Promise<ContentFavorite | null> {
  const normalizedId = id.trim();
  if (normalizedId.length === 0) {
    return null;
  }

  const rows = await getRecentContents(10);
  const match = rows.find((row) => row.id === normalizedId);
  if (match) {
    return match;
  }

  const latest = await getRecentContent();
  return latest?.id === normalizedId ? latest : null;
}

export async function saveRecentContent(item: Omit<ContentFavorite, "updatedAt">): Promise<void> {
  const sanitized = sanitizeContentFavorite({ ...item, updatedAt: Date.now() });
  if (!sanitized) {
    return;
  }
  const rows = await getRecentContents(10);
  const existing = rows.find((row) => row.id === sanitized.id);
  const merged = sanitizeContentFavorite({
    ...existing,
    ...sanitized,
    scrollY: sanitized.scrollY ?? existing?.scrollY,
    ayahNumber: sanitized.ayahNumber ?? existing?.ayahNumber,
    updatedAt: sanitized.updatedAt
  });
  if (!merged) {
    return;
  }
  await AsyncStorage.setItem(RECENT_CONTENT_KEY, JSON.stringify(merged));
  const next = [merged, ...rows.filter((row) => row.id !== merged.id)]
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, 10);
  await AsyncStorage.setItem(RECENT_CONTENT_LIST_KEY, JSON.stringify(next));
}

export async function removeRecentContent(id: string): Promise<void> {
  const normalizedId = id.trim();
  if (normalizedId.length === 0) {
    return;
  }
  const next = (await getRecentContents(10)).filter((row) => row.id !== normalizedId);
  await AsyncStorage.setItem(RECENT_CONTENT_LIST_KEY, JSON.stringify(next));
  if (next.length > 0) {
    await AsyncStorage.setItem(RECENT_CONTENT_KEY, JSON.stringify(next[0]));
  } else {
    await AsyncStorage.removeItem(RECENT_CONTENT_KEY);
  }
}

export async function clearRecentContents(): Promise<void> {
  await AsyncStorage.removeItem(RECENT_CONTENT_LIST_KEY);
  await AsyncStorage.removeItem(RECENT_CONTENT_KEY);
}

function buildAudioProgressKey(id: string): string {
  return `${AUDIO_PROGRESS_PREFIX}:${id.trim()}`;
}

function sanitizeAudioProgress(value: any): AudioProgress | null {
  const id = typeof value?.id === "string" ? value.id.trim() : "";
  const positionMillis = Number(value?.positionMillis);
  const durationMillis = Number(value?.durationMillis);
  const trackIndex = Number(value?.trackIndex);
  if (id.length === 0 || !Number.isFinite(positionMillis) || positionMillis < 0) {
    return null;
  }

  return {
    id,
    positionMillis: Math.max(0, Math.floor(positionMillis)),
    durationMillis:
      Number.isFinite(durationMillis) && durationMillis > 0 ? Math.floor(durationMillis) : undefined,
    trackIndex: Number.isFinite(trackIndex) && trackIndex >= 0 ? Math.floor(trackIndex) : undefined,
    updatedAt: typeof value.updatedAt === "number" && Number.isFinite(value.updatedAt) ? value.updatedAt : Date.now()
  };
}

export async function getAudioProgress(id: string): Promise<AudioProgress | null> {
  const normalizedId = id.trim();
  if (normalizedId.length === 0) {
    return null;
  }

  const raw = await AsyncStorage.getItem(buildAudioProgressKey(normalizedId));
  if (!raw) {
    return null;
  }

  try {
    return sanitizeAudioProgress(JSON.parse(raw));
  } catch {
    return null;
  }
}

export async function saveAudioProgress(item: Omit<AudioProgress, "updatedAt">): Promise<void> {
  const sanitized = sanitizeAudioProgress({ ...item, updatedAt: Date.now() });
  if (!sanitized) {
    return;
  }
  await AsyncStorage.setItem(buildAudioProgressKey(sanitized.id), JSON.stringify(sanitized));
}

export async function clearAudioProgress(id: string): Promise<void> {
  const normalizedId = id.trim();
  if (normalizedId.length === 0) {
    return;
  }
  await AsyncStorage.removeItem(buildAudioProgressKey(normalizedId));
}

function createDefaultReadingSettings(): ReadingSettings {
  return {
    textSize: "medium",
    showTranslation: true,
    showTransliteration: true
  };
}

function sanitizeReadingSettings(value: any): ReadingSettings {
  const defaults = createDefaultReadingSettings();
  const textSize =
    value?.textSize === "small" || value?.textSize === "medium" || value?.textSize === "large"
      ? value.textSize
      : defaults.textSize;

  return {
    textSize,
    showTranslation:
      typeof value?.showTranslation === "boolean" ? value.showTranslation : defaults.showTranslation,
    showTransliteration:
      typeof value?.showTransliteration === "boolean"
        ? value.showTransliteration
        : defaults.showTransliteration
  };
}

export async function getReadingSettings(): Promise<ReadingSettings> {
  const raw = await AsyncStorage.getItem(READING_SETTINGS_KEY);
  if (!raw) {
    return createDefaultReadingSettings();
  }

  try {
    return sanitizeReadingSettings(JSON.parse(raw));
  } catch {
    return createDefaultReadingSettings();
  }
}

export async function saveReadingSettings(settings: ReadingSettings): Promise<void> {
  await AsyncStorage.setItem(READING_SETTINGS_KEY, JSON.stringify(sanitizeReadingSettings(settings)));
}

function createDefaultZikrState(): ZikrState {
  const now = Date.now();
  return {
    activeKey: "subhanallah",
    entries: {
      subhanallah: { count: 0, target: 33, updatedAt: now },
      alhamdulillah: { count: 0, target: 33, updatedAt: now },
      allahuakbar: { count: 0, target: 33, updatedAt: now },
      la_ilaha_illallah: { count: 0, target: 100, updatedAt: now },
      custom: { count: 0, target: 100, updatedAt: now, subtitle: "" }
    },
    updatedAt: now
  };
}

export async function getZikrState(): Promise<ZikrState> {
  const defaults = createDefaultZikrState();
  const rawV2 = await AsyncStorage.getItem(ZIKR_STATE_KEY);
  if (rawV2) {
    try {
      const parsed = JSON.parse(rawV2) as Partial<ZikrState>;
      return sanitizeZikrState(parsed, defaults);
    } catch {
      return defaults;
    }
  }

  const rawV1 = await AsyncStorage.getItem(ZIKR_STATE_V1_KEY);
  if (!rawV1) {
    return defaults;
  }

  try {
    const parsedV1 = JSON.parse(rawV1) as Partial<{
      count: number;
      target: number;
      zikrKey: string;
      updatedAt: number;
    }>;
    const migrated = migrateV1ToV2(parsedV1, defaults);
    await saveZikrState(migrated);
    return migrated;
  } catch {
    return defaults;
  }
}

export async function saveZikrState(state: ZikrState): Promise<void> {
  const sanitized = sanitizeZikrState(state, createDefaultZikrState());
  await AsyncStorage.setItem(
    ZIKR_STATE_KEY,
    JSON.stringify(sanitized)
  );
}

function isZikrKey(value: string): value is ZikrKey {
  return (
    value === "subhanallah" ||
    value === "alhamdulillah" ||
    value === "allahuakbar" ||
    value === "la_ilaha_illallah" ||
    value === "custom"
  );
}

function sanitizeZikrEntry(value: Partial<ZikrEntry> | undefined, fallback: ZikrEntry): ZikrEntry {
  return {
    count: typeof value?.count === "number" && value.count >= 0 ? Math.floor(value.count) : fallback.count,
    target: typeof value?.target === "number" && value.target > 0 ? Math.floor(value.target) : fallback.target,
    updatedAt:
      typeof value?.updatedAt === "number" && Number.isFinite(value.updatedAt) ? value.updatedAt : fallback.updatedAt,
    label: typeof value?.label === "string" && value.label.trim().length > 0 ? value.label.trim() : fallback.label,
    subtitle: typeof value?.subtitle === "string" ? value.subtitle.trim() : fallback.subtitle
  };
}

function sanitizeZikrState(value: Partial<ZikrState>, defaults: ZikrState): ZikrState {
  const activeKey =
    typeof value.activeKey === "string" && isZikrKey(value.activeKey) ? value.activeKey : defaults.activeKey;

  const entries: Record<ZikrKey, ZikrEntry> = {
    subhanallah: sanitizeZikrEntry(value.entries?.subhanallah, defaults.entries.subhanallah),
    alhamdulillah: sanitizeZikrEntry(value.entries?.alhamdulillah, defaults.entries.alhamdulillah),
    allahuakbar: sanitizeZikrEntry(value.entries?.allahuakbar, defaults.entries.allahuakbar),
    la_ilaha_illallah: sanitizeZikrEntry(value.entries?.la_ilaha_illallah, defaults.entries.la_ilaha_illallah),
    custom: sanitizeZikrEntry(value.entries?.custom, defaults.entries.custom)
  };

  return {
    activeKey,
    entries,
    updatedAt:
      typeof value.updatedAt === "number" && Number.isFinite(value.updatedAt) ? value.updatedAt : Date.now()
  };
}

function migrateV1ToV2(
  v1: Partial<{ count: number; target: number; zikrKey: string; updatedAt: number }>,
  defaults: ZikrState
): ZikrState {
  const migrated: ZikrState = {
    ...defaults,
    entries: {
      ...defaults.entries
    }
  };

  const activeKey = typeof v1.zikrKey === "string" && isZikrKey(v1.zikrKey) ? v1.zikrKey : defaults.activeKey;
  const fallbackEntry = migrated.entries[activeKey];
  migrated.entries[activeKey] = sanitizeZikrEntry(
    {
      count: v1.count,
      target: v1.target,
      updatedAt: v1.updatedAt
    },
    fallbackEntry
  );
  migrated.activeKey = activeKey;
  migrated.updatedAt = Date.now();
  return migrated;
}

function createDefaultZikrSettings(): ZikrSettings {
  return {
    hapticsEnabled: true
  };
}

export async function getZikrSettings(): Promise<ZikrSettings> {
  const raw = await AsyncStorage.getItem(ZIKR_SETTINGS_KEY);
  const defaults = createDefaultZikrSettings();
  if (!raw) {
    return defaults;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<ZikrSettings>;
    return {
      hapticsEnabled:
        typeof parsed.hapticsEnabled === "boolean" ? parsed.hapticsEnabled : defaults.hapticsEnabled
    };
  } catch {
    return defaults;
  }
}

export async function saveZikrSettings(settings: ZikrSettings): Promise<void> {
  await AsyncStorage.setItem(
    ZIKR_SETTINGS_KEY,
    JSON.stringify({
      hapticsEnabled: Boolean(settings.hapticsEnabled)
    })
  );
}

const QAZA_MAX_EVENTS = 500;

function createDefaultQazaState(): QazaStateV2 {
  return {
    remaining: {
      fajr: 0,
      dhuhr: 0,
      asr: 0,
      maghrib: 0,
      isha: 0,
      witr: 0
    },
    completed: 0,
    goal: 0,
    events: [],
    updatedAt: Date.now()
  };
}

function sanitizeQazaCount(value: unknown, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.max(0, Math.floor(value));
}

function sanitizeQazaDeltaValue(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return undefined;
  }
  const rounded = Math.floor(value);
  if (rounded === 0) {
    return undefined;
  }
  return rounded;
}

function sanitizeQazaSnapshot(raw: Partial<QazaSnapshot> | undefined): QazaSnapshot | undefined {
  if (!raw) {
    return undefined;
  }
  return {
    remaining: {
      fajr: sanitizeQazaCount(raw.remaining?.fajr, 0),
      dhuhr: sanitizeQazaCount(raw.remaining?.dhuhr, 0),
      asr: sanitizeQazaCount(raw.remaining?.asr, 0),
      maghrib: sanitizeQazaCount(raw.remaining?.maghrib, 0),
      isha: sanitizeQazaCount(raw.remaining?.isha, 0),
      witr: sanitizeQazaCount(raw.remaining?.witr, 0)
    },
    completed: sanitizeQazaCount(raw.completed, 0),
    goal: sanitizeQazaCount(raw.goal, 0)
  };
}

function sanitizeQazaEvent(raw: Partial<QazaEvent> | undefined, index: number): QazaEvent | null {
  if (!raw) {
    return null;
  }
  const id =
    typeof raw.id === "string" && raw.id.trim().length > 0
      ? raw.id.trim()
      : `qaza-event-${Date.now()}-${index}`;
  const allowedType: QazaEventType =
    raw.type === "inc" || raw.type === "dec" || raw.type === "quick_add" || raw.type === "reset" || raw.type === "set_goal"
      ? raw.type
      : "inc";
  const at = typeof raw.at === "number" && Number.isFinite(raw.at) ? raw.at : Date.now();
  const prayerKey: QazaKey | undefined =
    raw.prayerKey === "fajr" ||
    raw.prayerKey === "dhuhr" ||
    raw.prayerKey === "asr" ||
    raw.prayerKey === "maghrib" ||
    raw.prayerKey === "isha" ||
    raw.prayerKey === "witr"
      ? raw.prayerKey
      : undefined;
  const delta =
    raw.delta && typeof raw.delta === "object"
      ? {
          fajr: sanitizeQazaDeltaValue(raw.delta.fajr),
          dhuhr: sanitizeQazaDeltaValue(raw.delta.dhuhr),
          asr: sanitizeQazaDeltaValue(raw.delta.asr),
          maghrib: sanitizeQazaDeltaValue(raw.delta.maghrib),
          isha: sanitizeQazaDeltaValue(raw.delta.isha),
          witr: sanitizeQazaDeltaValue(raw.delta.witr)
        }
      : undefined;

  return {
    id,
    type: allowedType,
    at,
    prayerKey,
    delta,
    snapshotBefore: sanitizeQazaSnapshot(raw.snapshotBefore),
    snapshotAfter: sanitizeQazaSnapshot(raw.snapshotAfter)
  };
}

function sanitizeQazaState(raw: Partial<QazaStateV2>): QazaStateV2 {
  const defaults = createDefaultQazaState();
  const sanitizedEvents = Array.isArray(raw.events)
    ? raw.events
        .map((event, index) => sanitizeQazaEvent(event, index))
        .filter((event): event is QazaEvent => Boolean(event))
        .slice(-QAZA_MAX_EVENTS)
    : [];
  return {
    remaining: {
      fajr: sanitizeQazaCount(raw.remaining?.fajr, defaults.remaining.fajr),
      dhuhr: sanitizeQazaCount(raw.remaining?.dhuhr, defaults.remaining.dhuhr),
      asr: sanitizeQazaCount(raw.remaining?.asr, defaults.remaining.asr),
      maghrib: sanitizeQazaCount(raw.remaining?.maghrib, defaults.remaining.maghrib),
      isha: sanitizeQazaCount(raw.remaining?.isha, defaults.remaining.isha),
      witr: sanitizeQazaCount(raw.remaining?.witr, defaults.remaining.witr)
    },
    completed: sanitizeQazaCount(raw.completed, defaults.completed),
    goal: sanitizeQazaCount(raw.goal, defaults.goal),
    events: sanitizedEvents,
    updatedAt: typeof raw.updatedAt === "number" && Number.isFinite(raw.updatedAt) ? raw.updatedAt : Date.now()
  };
}

function migrateQazaV1toV2(v1: Partial<{ remaining: Record<QazaKey, number>; completed: number; goal: number; updatedAt: number }>): QazaStateV2 {
  const base = createDefaultQazaState();
  return {
    ...base,
    remaining: {
      fajr: sanitizeQazaCount(v1.remaining?.fajr, 0),
      dhuhr: sanitizeQazaCount(v1.remaining?.dhuhr, 0),
      asr: sanitizeQazaCount(v1.remaining?.asr, 0),
      maghrib: sanitizeQazaCount(v1.remaining?.maghrib, 0),
      isha: sanitizeQazaCount(v1.remaining?.isha, 0),
      witr: sanitizeQazaCount(v1.remaining?.witr, 0)
    },
    completed: sanitizeQazaCount(v1.completed, 0),
    goal: sanitizeQazaCount(v1.goal, 0),
    events: [],
    updatedAt: typeof v1.updatedAt === "number" && Number.isFinite(v1.updatedAt) ? v1.updatedAt : Date.now()
  };
}

export async function getQazaState(): Promise<QazaStateV2> {
  const rawV2 = await AsyncStorage.getItem(QAZA_STATE_V2_KEY);
  if (rawV2) {
    try {
      const parsed = JSON.parse(rawV2) as Partial<QazaStateV2>;
      return sanitizeQazaState(parsed);
    } catch {
      return createDefaultQazaState();
    }
  }

  const rawV1 = await AsyncStorage.getItem(QAZA_STATE_V1_KEY);
  if (!rawV1) {
    return createDefaultQazaState();
  }

  try {
    const parsedV1 = JSON.parse(rawV1) as Partial<QazaState>;
    const migrated = migrateQazaV1toV2(parsedV1);
    await saveQazaState(migrated);
    return migrated;
  } catch {
    return createDefaultQazaState();
  }
}

export async function saveQazaState(state: QazaStateV2): Promise<void> {
  const sanitized = sanitizeQazaState(state);
  await AsyncStorage.setItem(QAZA_STATE_V2_KEY, JSON.stringify(sanitized));
}

export async function appendQazaEvent(event: QazaEvent): Promise<void> {
  const state = await getQazaState();
  const next: QazaStateV2 = {
    ...state,
    events: [...state.events, event].slice(-QAZA_MAX_EVENTS),
    updatedAt: Date.now()
  };
  await saveQazaState(next);
}
