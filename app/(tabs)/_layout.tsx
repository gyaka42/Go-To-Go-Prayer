import { FontAwesome5, Ionicons } from "@expo/vector-icons";
import { Tabs, usePathname } from "expo-router";
import { useEffect, useState } from "react";
import { AppState, Image, StyleSheet } from "react-native";
import { useAppTheme } from "@/theme/ThemeProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { isThreeMonthsSeasonDate } from "@/ramadan/calendar";
import { useRamadanPreview } from "@/ramadan/RamadanPreviewProvider";
import { getRamadanState } from "@/services/storage";
import {
  CollapsibleTabBar,
  CollapsibleTabBarProvider
} from "@/navigation/CollapsibleTabBar";

export default function TabsLayout() {
  return (
    <CollapsibleTabBarProvider>
      <TabsNavigator />
    </CollapsibleTabBarProvider>
  );
}

function TabsNavigator() {
  const { colors } = useAppTheme();
  const { t } = useI18n();
  const { previewMode } = useRamadanPreview();
  const pathname = usePathname();
  const [ramadanSeasonActive, setRamadanSeasonActive] = useState(false);
  const showRamadanTab = ramadanSeasonActive || previewMode !== null;

  useEffect(() => {
    let active = true;
    const refreshRamadanVisibility = async () => {
      const state = await getRamadanState();
      if (active) {
        setRamadanSeasonActive(isThreeMonthsSeasonDate(new Date(), state.dateCorrection));
      }
    };

    void refreshRamadanVisibility();
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        void refreshRamadanVisibility();
      }
    });

    return () => {
      active = false;
      subscription.remove();
    };
  }, [pathname]);

  return (
    <Tabs
      tabBar={(props) => (
        <CollapsibleTabBar
          {...props}
          hiddenRouteNames={showRamadanTab ? undefined : ["ramadan"]}
        />
      )}
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: {
          height: 74
        },
        tabBarLabelStyle: {
          fontSize: showRamadanTab ? 10 : 11,
          fontWeight: "600"
        },
        sceneStyle: {
          backgroundColor: "transparent"
        },
        tabBarIcon: ({ color, size, focused }) => {
          let iconName: keyof typeof Ionicons.glyphMap = "home-outline";
          if (route.name === "qibla") {
            return (
              <FontAwesome5
                name="kaaba"
                size={Math.max(size - 1, 14)}
                color={color}
                solid={focused}
              />
            );
          } else if (route.name === "ramadan") {
            iconName = focused ? "moon" : "moon-outline";
          } else if (route.name === "menu") {
            return (
              <Image
                source={require("../../assets/images/MenuMore.png")}
                style={[
                  styles.menuIcon,
                  {
                    width: Math.max(size + 1, 22),
                    height: Math.max(size + 1, 22),
                    opacity: focused ? 1 : 0.82,
                    tintColor: color
                  }
                ]}
                resizeMode="contain"
              />
            );
          } else if (route.name === "settings") {
            iconName = focused ? "settings" : "settings-outline";
          } else {
            iconName = focused ? "home" : "home-outline";
          }
          return <Ionicons name={iconName} size={size} color={color} />;
        }
      })}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t("tabs.home")
        }}
      />
      <Tabs.Screen
        name="qibla"
        options={{
          title: t("tabs.qibla")
        }}
      />
      <Tabs.Screen
        name="ramadan"
        options={{
          title: t("tabs.ramadan"),
          href: showRamadanTab ? undefined : null
        }}
      />
      <Tabs.Screen
        name="menu"
        options={{
          title: t("tabs.menu")
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: t("tabs.settings")
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  menuIcon: {
    tintColor: "#8EA4BF"
  }
});
