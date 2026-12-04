import { createContext, ReactNode, useContext, useMemo, useState } from "react";
import { ThreeMonthsSeasonRange } from "@/ramadan/calendar";
import {
  RamadanDailyPlanEntry,
  RamadanDailyPlanKey,
  RamadanDayEntry,
  RamadanFastStatus
} from "@/services/storage";

export type RamadanPreviewMode =
  | "rajab_1"
  | "shaban_1"
  | "ramadan_1"
  | "ramadan_15"
  | "ramadan_29"
  | null;

type RamadanPreviewContextValue = {
  previewMode: RamadanPreviewMode;
  setPreviewMode: (mode: RamadanPreviewMode) => void;
  previewFastEntries: Record<string, RamadanDayEntry>;
  setPreviewFastStatus: (dateKey: string, status: RamadanFastStatus | null) => void;
  previewDailyPlans: Record<string, RamadanDailyPlanEntry>;
  togglePreviewDailyPlanItem: (dateKey: string, key: RamadanDailyPlanKey) => void;
};

const RamadanPreviewContext = createContext<RamadanPreviewContextValue | null>(null);

export function getRamadanPreviewDate(
  range: ThreeMonthsSeasonRange,
  mode: RamadanPreviewMode
): Date | null {
  if (!mode) return null;
  if (mode === "rajab_1") return range.months[0].start;
  if (mode === "shaban_1") return range.months[1].start;
  const day = mode === "ramadan_15" ? 15 : mode === "ramadan_29" ? 29 : 1;
  return range.ramadan.days[Math.min(day - 1, range.ramadan.days.length - 1)];
}

export function RamadanPreviewProvider({ children }: { children: ReactNode }) {
  const [previewMode, setPreviewModeState] = useState<RamadanPreviewMode>(null);
  const [previewFastEntries, setPreviewFastEntries] = useState<Record<string, RamadanDayEntry>>({});
  const [previewDailyPlans, setPreviewDailyPlans] = useState<Record<string, RamadanDailyPlanEntry>>({});

  const value = useMemo<RamadanPreviewContextValue>(
    () => ({
      previewMode,
      setPreviewMode: (mode) => {
        setPreviewModeState(mode);
        if (mode === null) {
          setPreviewFastEntries({});
          setPreviewDailyPlans({});
        }
      },
      previewFastEntries,
      setPreviewFastStatus: (dateKey, status) => {
        setPreviewFastEntries((current) => {
          const next = { ...current };
          if (status) {
            next[dateKey] = { status, updatedAt: Date.now() };
          } else {
            delete next[dateKey];
          }
          return next;
        });
      },
      previewDailyPlans,
      togglePreviewDailyPlanItem: (dateKey, key) => {
        setPreviewDailyPlans((current) => {
          const previous = current[dateKey] ?? {
            quran: false,
            zikr: false,
            dua: false,
            charity: false,
            updatedAt: Date.now()
          };
          return {
            ...current,
            [dateKey]: {
              ...previous,
              [key]: !previous[key],
              updatedAt: Date.now()
            }
          };
        });
      }
    }),
    [previewDailyPlans, previewFastEntries, previewMode]
  );

  return <RamadanPreviewContext.Provider value={value}>{children}</RamadanPreviewContext.Provider>;
}

export function useRamadanPreview(): RamadanPreviewContextValue {
  const value = useContext(RamadanPreviewContext);
  if (!value) {
    throw new Error("useRamadanPreview must be used within RamadanPreviewProvider");
  }
  return value;
}
