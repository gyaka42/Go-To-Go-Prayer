import * as Notifications from "expo-notifications";
import { StatusBar } from "expo-status-bar";
import { Redirect, Stack, usePathname } from "expo-router";
import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import { playFullAdhan } from "@/services/adhanPlayer";
import { refreshPrayerNotificationSchedule } from "@/services/notificationRefresh";
import { registerPrayerNotificationRefreshTask } from "@/services/notificationRefreshTask";
import { ThemeProvider } from "@/theme/ThemeProvider";
import { useAppTheme } from "@/theme/ThemeProvider";
import { I18nProvider } from "@/i18n/I18nProvider";
import { OnboardingProvider, useOnboarding } from "@/onboarding/OnboardingProvider";
import { RamadanPreviewProvider } from "@/ramadan/RamadanPreviewProvider";

function RootNavigation() {
  const { resolvedTheme } = useAppTheme();
  const pathname = usePathname();
  const { onboardingSeen } = useOnboarding();
  const appStateRef = useRef(AppState.currentState);

  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = (response.notification.request.content.data ?? {}) as {
        playSound?: boolean;
        tone?: string;
      };

      if (data.playSound === false || data.tone !== "Adhan") {
        return;
      }

      void playFullAdhan();
    });

    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!onboardingSeen) {
      return;
    }

    const refresh = () => {
      void registerPrayerNotificationRefreshTask().catch((error) => {
        if (__DEV__) {
          console.warn("[notifications] background task registration failed", error);
        }
      });
      void refreshPrayerNotificationSchedule({
        reason: "app_active",
        allowLocationRequest: true
      }).catch((error) => {
        if (__DEV__) {
          console.warn("[notifications] foreground refresh failed", error);
        }
      });
    };

    refresh();
    const subscription = AppState.addEventListener("change", (nextState) => {
      const wasActive = appStateRef.current === "active";
      appStateRef.current = nextState;
      if (nextState === "active" && !wasActive) {
        refresh();
      }
    });

    return () => subscription.remove();
  }, [onboardingSeen]);

  if (onboardingSeen === null) {
    return null;
  }

  if (!onboardingSeen && pathname !== "/onboarding") {
    return <Redirect href={"/onboarding" as any} />;
  }

  if (onboardingSeen && pathname === "/onboarding") {
    return <Redirect href="/(tabs)" />;
  }

  return (
    <>
      <StatusBar style={resolvedTheme === "dark" ? "light" : "dark"} />
      <Stack>
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="notifications" options={{ headerShown: false }} />
        <Stack.Screen name="mosques" options={{ headerShown: false }} />
        <Stack.Screen name="favorites" options={{ headerShown: false }} />
        <Stack.Screen name="zikr" options={{ headerShown: false }} />
        <Stack.Screen name="qaza" options={{ headerShown: false }} />
        <Stack.Screen name="qaza-history" options={{ headerShown: false }} />
        <Stack.Screen name="namaz/index" options={{ headerShown: false }} />
        <Stack.Screen name="namaz/asir/[asirId]" options={{ headerShown: false }} />
        <Stack.Screen name="namaz/dua/[duaId]" options={{ headerShown: false }} />
        <Stack.Screen name="quran/index" options={{ headerShown: false }} />
        <Stack.Screen name="quran/[surahId]" options={{ headerShown: false }} />
        <Stack.Screen name="monthly" options={{ headerShown: false }} />
        <Stack.Screen name="ramadan" options={{ headerShown: false }} />
        <Stack.Screen name="ramadan-calendar" options={{ headerShown: false }} />
        <Stack.Screen name="ramadan-three-months" options={{ headerShown: false }} />
        <Stack.Screen name="ramadan-reminders" options={{ headerShown: false }} />
        <Stack.Screen name="ramadan-settings" options={{ headerShown: false }} />
        <Stack.Screen name="source-check" options={{ headerShown: false }} />
        <Stack.Screen name="faith-assistant" options={{ headerShown: false }} />
        <Stack.Screen name="alert/[prayer]" options={{ headerShown: false }} />
        <Stack.Screen name="methods" options={{ headerShown: false }} />
        <Stack.Screen name="tones" options={{ headerShown: false }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <I18nProvider>
        <RamadanPreviewProvider>
          <OnboardingProvider>
            <RootNavigation />
          </OnboardingProvider>
        </RamadanPreviewProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}
