import { BlurView } from "expo-blur";
import { usePathname } from "expo-router";
import { CommonActions } from "expo-router/react-navigation";
import type { BottomTabBarProps } from "expo-router/js-tabs";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState
} from "react";
import {
  AppState,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View
} from "react-native";
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming
} from "react-native-reanimated";
import { useReducedMotion } from "@/animation/useReducedMotion";
import { useAppTheme } from "@/theme/ThemeProvider";

const EXPANDED_HEIGHT = 74;
const COMPACT_SIZE = 58;
const COLLAPSE_DISTANCE = 30;
const EXPAND_DISTANCE = 14;
const TOP_EXPAND_OFFSET = 6;

function boundedScrollOffset(event: NativeSyntheticEvent<NativeScrollEvent>): number {
  const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
  const maximumOffset = Math.max(0, contentSize.height - layoutMeasurement.height);
  return Math.min(Math.max(0, contentOffset.y), maximumOffset);
}

type TabBarVisibilityContextValue = {
  minimized: boolean;
  collapse: () => void;
  expand: () => void;
  expandFromCompactButton: () => void;
  unlockCollapseForGesture: () => void;
};

const TabBarVisibilityContext = createContext<TabBarVisibilityContextValue>({
  minimized: false,
  collapse: () => undefined,
  expand: () => undefined,
  expandFromCompactButton: () => undefined,
  unlockCollapseForGesture: () => undefined
});

export function CollapsibleTabBarProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [minimized, setMinimized] = useState(false);
  const manualExpansionLockRef = useRef(false);

  const collapse = useCallback(() => {
    if (!manualExpansionLockRef.current) {
      setMinimized(true);
    }
  }, []);
  const expand = useCallback(() => setMinimized(false), []);
  const expandFromCompactButton = useCallback(() => {
    manualExpansionLockRef.current = true;
    setMinimized(false);
  }, []);
  const unlockCollapseForGesture = useCallback(() => {
    manualExpansionLockRef.current = false;
  }, []);

  useEffect(() => {
    manualExpansionLockRef.current = false;
    expand();
  }, [expand, pathname]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        manualExpansionLockRef.current = false;
        expand();
      }
    });

    return () => subscription.remove();
  }, [expand]);

  const value = useMemo(
    () => ({
      minimized,
      collapse,
      expand,
      expandFromCompactButton,
      unlockCollapseForGesture
    }),
    [collapse, expand, expandFromCompactButton, minimized, unlockCollapseForGesture]
  );

  return <TabBarVisibilityContext.Provider value={value}>{children}</TabBarVisibilityContext.Provider>;
}

export function useCollapsibleTabBarScrollHandlers() {
  const { collapse, expand, unlockCollapseForGesture } = useContext(TabBarVisibilityContext);
  const userScrollingRef = useRef(false);
  const lastOffsetRef = useRef(0);
  const downDistanceRef = useRef(0);
  const upDistanceRef = useRef(0);
  const stopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearStopTimer = useCallback(() => {
    if (stopTimerRef.current) {
      clearTimeout(stopTimerRef.current);
      stopTimerRef.current = null;
    }
  }, []);

  const stopTrackingSoon = useCallback(() => {
    clearStopTimer();
    stopTimerRef.current = setTimeout(() => {
      userScrollingRef.current = false;
      downDistanceRef.current = 0;
      upDistanceRef.current = 0;
    }, 120);
  }, [clearStopTimer]);

  useEffect(() => clearStopTimer, [clearStopTimer]);

  const onScrollBeginDrag = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      clearStopTimer();
      unlockCollapseForGesture();
      userScrollingRef.current = true;
      lastOffsetRef.current = boundedScrollOffset(event);
      downDistanceRef.current = 0;
      upDistanceRef.current = 0;
    },
    [clearStopTimer, unlockCollapseForGesture]
  );

  const onMomentumScrollBegin = useCallback(() => {
    clearStopTimer();
    userScrollingRef.current = true;
  }, [clearStopTimer]);

  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (!userScrollingRef.current) {
        return;
      }

      // Clamp overscroll at both edges. Without this, the elastic rebound at
      // the bottom looks like an intentional upward gesture and immediately
      // expands the bar again.
      const offset = boundedScrollOffset(event);
      const delta = offset - lastOffsetRef.current;
      lastOffsetRef.current = offset;

      if (offset <= TOP_EXPAND_OFFSET) {
        downDistanceRef.current = 0;
        upDistanceRef.current = 0;
        expand();
        return;
      }

      if (delta > 1) {
        downDistanceRef.current += Math.min(delta, 20);
        upDistanceRef.current = 0;
        if (downDistanceRef.current >= COLLAPSE_DISTANCE) {
          collapse();
          downDistanceRef.current = 0;
        }
      } else if (delta < -1) {
        upDistanceRef.current += Math.min(-delta, 20);
        downDistanceRef.current = 0;
        if (upDistanceRef.current >= EXPAND_DISTANCE) {
          expand();
          upDistanceRef.current = 0;
        }
      }
    },
    [collapse, expand]
  );

  const onScrollEndDrag = useCallback(() => {
    stopTrackingSoon();
  }, [stopTrackingSoon]);

  const onMomentumScrollEnd = useCallback(() => {
    clearStopTimer();
    userScrollingRef.current = false;
    downDistanceRef.current = 0;
    upDistanceRef.current = 0;
  }, [clearStopTimer]);

  return useMemo(
    () => ({
      onScroll,
      onScrollBeginDrag,
      onScrollEndDrag,
      onMomentumScrollBegin,
      onMomentumScrollEnd,
      scrollEventThrottle: 16 as const
    }),
    [onMomentumScrollBegin, onMomentumScrollEnd, onScroll, onScrollBeginDrag, onScrollEndDrag]
  );
}

type CollapsibleTabBarProps = BottomTabBarProps & {
  hiddenRouteNames?: readonly string[];
};

export function CollapsibleTabBar(props: CollapsibleTabBarProps) {
  const { minimized, expandFromCompactButton } = useContext(TabBarVisibilityContext);
  const { colors, resolvedTheme } = useAppTheme();
  const { width } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(minimized ? 1 : 0);
  const isLight = resolvedTheme === "light";
  const expandedWidth = Math.max(width - 40, 240);
  const bottom = Math.max(props.insets.bottom - 14, 0);
  const glassBorder = isLight ? "rgba(177, 201, 228, 0.8)" : "rgba(185, 213, 255, 0.24)";
  const fallbackGlass = isLight ? "rgba(245, 250, 255, 0.72)" : "rgba(8, 26, 46, 0.54)";
  const visibleRoutes = useMemo(() => {
    const hiddenRouteNames = new Set(props.hiddenRouteNames ?? []);
    return props.state.routes
      .map((route, index) => ({ route, index }))
      .filter(({ route }) => !hiddenRouteNames.has(route.name));
  }, [props.hiddenRouteNames, props.state.routes]);

  useEffect(() => {
    progress.value = withTiming(minimized ? 1 : 0, {
      duration: reduceMotion ? 0 : 220
    });
  }, [minimized, progress, reduceMotion]);

  const shellStyle = useAnimatedStyle(() => ({
    width: interpolate(progress.value, [0, 1], [expandedWidth, COMPACT_SIZE]),
    height: interpolate(progress.value, [0, 1], [EXPANDED_HEIGHT, COMPACT_SIZE]),
    borderRadius: interpolate(progress.value, [0, 1], [26, COMPACT_SIZE / 2])
  }));

  const expandedContentStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.55, 1], [1, 0, 0]),
    transform: [{ translateX: interpolate(progress.value, [0, 1], [0, -10]) }]
  }));

  const compactContentStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.55, 1], [0, 0, 1]),
    transform: [{ scale: interpolate(progress.value, [0, 1], [0.82, 1]) }]
  }));

  const surfaceStyle = useAnimatedStyle(() => ({
    borderRadius: interpolate(progress.value, [0, 1], [26, COMPACT_SIZE / 2])
  }));

  const pressRoute = useCallback(
    (routeIndex: number) => {
      const route = props.state.routes[routeIndex];
      const focused = props.state.index === routeIndex;
      const event = props.navigation.emit({
        type: "tabPress",
        target: route.key,
        canPreventDefault: true
      });

      if (!focused && !event.defaultPrevented) {
        props.navigation.dispatch({
          ...CommonActions.navigate(route),
          target: props.state.key
        });
      }
    },
    [props.navigation, props.state]
  );

  const activeRoute = props.state.routes[props.state.index];
  const activeOptions = props.descriptors[activeRoute.key].options;
  const activeLabel = typeof activeOptions.tabBarLabel === "string"
    ? activeOptions.tabBarLabel
    : activeOptions.title ?? activeRoute.name;

  return (
    <Animated.View
      style={[
        styles.shell,
        {
          bottom,
          backgroundColor: fallbackGlass,
          shadowColor: "#000000"
        },
        shellStyle
      ]}
    >
      <Animated.View style={[styles.surface, { borderColor: glassBorder }, surfaceStyle]}>
        <View style={styles.glassClip} pointerEvents="none">
          <BlurView
            style={StyleSheet.absoluteFill}
            intensity={55}
            tint={isLight ? "light" : "dark"}
          />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: fallbackGlass }]} />
        </View>

        <Animated.View
          pointerEvents={minimized ? "none" : "auto"}
          style={[styles.expandedContent, expandedContentStyle]}
        >
          {visibleRoutes.map(({ route, index }) => {
            const focused = props.state.index === index;
            const options = props.descriptors[route.key].options;
            const color = focused
              ? options.tabBarActiveTintColor ?? colors.accent
              : options.tabBarInactiveTintColor ?? colors.textSecondary;
            const label = typeof options.tabBarLabel === "string"
              ? options.tabBarLabel
              : options.title ?? route.name;

            return (
              <Pressable
                key={route.key}
                accessibilityRole="tab"
                accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
                accessibilityState={{ selected: focused }}
                testID={options.tabBarButtonTestID}
                onPress={() => pressRoute(index)}
                onLongPress={() => {
                  props.navigation.emit({ type: "tabLongPress", target: route.key });
                }}
                style={styles.tabButton}
              >
                {options.tabBarIcon?.({ focused, color, size: 25 })}
                <Text
                  numberOfLines={1}
                  style={[
                    styles.tabLabel,
                    {
                      color,
                      fontSize: visibleRoutes.length >= 5 ? 10 : 11
                    }
                  ]}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </Animated.View>

        <Animated.View
          pointerEvents={minimized ? "auto" : "none"}
          style={[styles.compactContent, compactContentStyle]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={activeLabel}
            onPress={expandFromCompactButton}
            style={styles.compactButton}
          >
            {activeOptions.tabBarIcon?.({ focused: true, color: colors.accent, size: 27 })}
          </Pressable>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  shell: {
    position: "absolute",
    left: 20,
    zIndex: 100,
    elevation: 12,
    shadowOpacity: 0.28,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 }
  },
  surface: {
    flex: 1,
    overflow: "hidden",
    borderWidth: 1
  },
  glassClip: {
    ...StyleSheet.absoluteFill
  },
  expandedContent: {
    ...StyleSheet.absoluteFill,
    flexDirection: "row",
    alignItems: "stretch",
    paddingTop: 9,
    paddingBottom: 7
  },
  tabButton: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    justifyContent: "center",
    gap: 3
  },
  tabLabel: {
    maxWidth: "100%",
    paddingHorizontal: 2,
    fontWeight: "600"
  },
  compactContent: {
    ...StyleSheet.absoluteFill
  },
  compactButton: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center"
  }
});
