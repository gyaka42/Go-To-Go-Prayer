import * as BackgroundTask from "expo-background-task";
import * as TaskManager from "expo-task-manager";
import { refreshPrayerNotificationSchedule } from "@/services/notificationRefresh";

const NOTIFICATION_REFRESH_TASK = "prayer-notification-refresh-v1";
const BACKGROUND_REFRESH_INTERVAL_MINUTES = 12 * 60;

if (!TaskManager.isTaskDefined(NOTIFICATION_REFRESH_TASK)) {
  TaskManager.defineTask(NOTIFICATION_REFRESH_TASK, async () => {
    try {
      await refreshPrayerNotificationSchedule({
        reason: "background",
        allowLocationRequest: false
      });
      return BackgroundTask.BackgroundTaskResult.Success;
    } catch (error) {
      if (__DEV__) {
        console.warn("[notifications] background refresh failed", error);
      }
      return BackgroundTask.BackgroundTaskResult.Failed;
    }
  });
}

export async function registerPrayerNotificationRefreshTask(): Promise<void> {
  const status = await BackgroundTask.getStatusAsync();
  if (status !== BackgroundTask.BackgroundTaskStatus.Available) {
    return;
  }

  await BackgroundTask.registerTaskAsync(NOTIFICATION_REFRESH_TASK, {
    minimumInterval: BACKGROUND_REFRESH_INTERVAL_MINUTES
  });
}
