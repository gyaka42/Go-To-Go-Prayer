import * as Notifications from "expo-notifications";
import { resolveLocationForSettings } from "@/services/location";
import { isNotificationPermissionGranted, replanAll } from "@/services/notifications";
import {
  getLatestCachedLocation,
  getOnboardingSeen,
  getSettings,
  saveLatestCachedLocation
} from "@/services/storage";

type NotificationRefreshReason = "app_active" | "background";

const FOREGROUND_REFRESH_THROTTLE_MS = 15 * 60 * 1000;
let lastForegroundRefreshAt = 0;
let refreshPromise: Promise<boolean> | null = null;

async function refreshOnce(params: {
  reason: NotificationRefreshReason;
  allowLocationRequest: boolean;
}): Promise<boolean> {
  if (!(await getOnboardingSeen())) {
    return false;
  }

  const permission = await Notifications.getPermissionsAsync();
  if (!isNotificationPermissionGranted(permission)) {
    return false;
  }

  const settings = await getSettings();
  let location:
    | {
        lat: number;
        lon: number;
        label: string;
      }
    | null = null;

  if (settings.locationMode === "manual" && settings.manualLocation) {
    location = {
      lat: settings.manualLocation.lat,
      lon: settings.manualLocation.lon,
      label: settings.manualLocation.label
    };
  } else {
    const cached = await getLatestCachedLocation();
    if (cached && cached.mode === settings.locationMode) {
      location = {
        lat: cached.lat,
        lon: cached.lon,
        label: cached.label
      };
    }
  }

  if (!location && params.allowLocationRequest) {
    location = await resolveLocationForSettings(settings);
    await saveLatestCachedLocation({
      lat: location.lat,
      lon: location.lon,
      label: location.label,
      mode: settings.locationMode,
      updatedAt: new Date().toISOString()
    });
  }

  if (!location) {
    return false;
  }

  await replanAll({
    lat: location.lat,
    lon: location.lon,
    methodId: settings.methodId,
    settings
  });

  if (__DEV__) {
    console.log(`[notifications] refresh completed reason=${params.reason}`);
  }
  return true;
}

export function refreshPrayerNotificationSchedule(params: {
  reason: NotificationRefreshReason;
  allowLocationRequest?: boolean;
}): Promise<boolean> {
  const now = Date.now();
  if (
    params.reason === "app_active" &&
    lastForegroundRefreshAt > 0 &&
    now - lastForegroundRefreshAt < FOREGROUND_REFRESH_THROTTLE_MS
  ) {
    return Promise.resolve(false);
  }

  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = refreshOnce({
    reason: params.reason,
    allowLocationRequest: params.allowLocationRequest === true
  })
    .then((refreshed) => {
      if (refreshed && params.reason === "app_active") {
        lastForegroundRefreshAt = Date.now();
      }
      return refreshed;
    })
    .finally(() => {
      refreshPromise = null;
    });
  return refreshPromise;
}
