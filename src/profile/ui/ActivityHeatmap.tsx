"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, CalendarDays } from "lucide-react";
import type { ActivityDay } from "@/profile/types";
import { cn } from "@/lib/cn";

export interface ActivityHeatmapProps {
  heatmap: ActivityDay[];
}

const LEVEL_CLASSES: Record<ActivityDay["level"], string> = {
  0: "bg-white/[0.04] ring-white/[0.06]",
  1: "bg-emerald-500/20 ring-emerald-400/20",
  2: "bg-emerald-500/40 ring-emerald-400/30",
  3: "bg-emerald-400/65 ring-emerald-300/40",
  4: "bg-emerald-400/90 ring-emerald-200/55",
};

function formatDisplayDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function ActivityHeatmap({ heatmap }: ActivityHeatmapProps) {
  const [selectedRole, setSelectedRole] = useState<string>("All");
  const [activeDay, setActiveDay] = useState<ActivityDay | null>(null);

  const roles = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const day of heatmap) {
      if (day.roleTitle && !seen.has(day.roleTitle)) {
        seen.add(day.roleTitle);
        list.push(day.roleTitle);
      }
    }
    return list;
  }, [heatmap]);

  const weeks = useMemo(() => {
    const columns: ActivityDay[][] = [];
    for (let i = 0; i < heatmap.length; i += 7) {
      columns.push(heatmap.slice(i, i + 7));
    }
    return columns;
  }, [heatmap]);

  const filteredTotal = useMemo(() => {
    return heatmap.reduce((sum, day) => {
      if (selectedRole !== "All" && day.roleTitle !== selectedRole) {
        return sum;
      }
      return sum + day.count;
    }, 0);
  }, [heatmap, selectedRole]);

  const latestActiveDay = useMemo(() => {
    for (let i = heatmap.length - 1; i >= 0; i -= 1) {
      const day = heatmap[i];
      if (
        day.count > 0 &&
        (selectedRole === "All" || day.roleTitle === selectedRole)
      ) {
        return day;
      }
    }
    return null;
  }, [heatmap, selectedRole]);

  const inspectedDay = activeDay ?? latestActiveDay;

  return (
    <div className="space-y-4">
      {/* Header & Role Filter Chips */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-foreground">
            Verified Activity
          </span>
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            {filteredTotal} verified{" "}
            {filteredTotal === 1 ? "action" : "actions"}
          </span>
        </div>

        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Filter activity by role"
        >
          {["All", ...roles].map((role) => {
            const isSelected = selectedRole === role;
            return (
              <button
                key={role}
                type="button"
                aria-pressed={isSelected}
                onClick={() => {
                  setSelectedRole(role);
                  setActiveDay(null);
                }}
                className={cn(
                  "min-h-8 rounded-md px-2.5 py-1 text-xs font-medium transition-colors duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                  isSelected
                    ? "bg-[#ecece6] text-[#111315] shadow-xs"
                    : "bg-white/[0.05] text-muted-foreground hover:bg-white/[0.1] hover:text-foreground",
                )}
              >
                {role}
              </button>
            );
          })}
        </div>
      </div>

      {/* Heatmap Grid */}
      <div className="overflow-x-auto pb-1">
        <div
          className="inline-flex gap-1.5"
          role="group"
          aria-label="Contribution activity heatmap"
          onMouseLeave={() => setActiveDay(null)}
        >
          {weeks.map((week, weekIdx) => (
            <div key={weekIdx} className="flex flex-col gap-1.5">
              {week.map((day) => {
                const matchesRole =
                  selectedRole === "All" || day.roleTitle === selectedRole;
                const effectiveLevel: ActivityDay["level"] = matchesRole
                  ? day.level
                  : 0;
                const isInspected = activeDay?.date === day.date;

                return (
                  <button
                    key={day.date}
                    type="button"
                    onMouseEnter={() => setActiveDay(day)}
                    onFocus={() => setActiveDay(day)}
                    onBlur={() => setActiveDay(null)}
                    aria-label={`${formatDisplayDate(day.date)}: ${day.count} verified contributions${day.roleTitle ? ` as ${day.roleTitle}` : ""}`}
                    className={cn(
                      "size-3.5 rounded-[3px] ring-1 ring-inset transition-transform duration-100 focus-visible:z-10 focus-visible:scale-125 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand",
                      LEVEL_CLASSES[effectiveLevel],
                      isInspected && "scale-125 ring-white/70",
                    )}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Stable Solid Glass Inspection Bar (zero layout shift on hover/focus) */}
      <div className="bg-popover flex min-h-14 flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-2.5 text-xs sm:flex-nowrap sm:overflow-hidden">
        {inspectedDay && inspectedDay.count > 0 ? (
          <>
            <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 sm:flex-nowrap">
              <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-muted-foreground tabular-nums">
                <CalendarDays className="size-3.5 shrink-0" aria-hidden="true" />
                {formatDisplayDate(inspectedDay.date)}
              </span>
              {inspectedDay.roleTitle ? (
                <span className="shrink-0 rounded bg-white/[0.08] px-2 py-0.5 font-medium text-foreground">
                  {inspectedDay.roleTitle}
                </span>
              ) : null}
              <span className="min-w-0 truncate text-foreground/95">
                {inspectedDay.prSummary ??
                  `${inspectedDay.count} verified contribution${inspectedDay.count === 1 ? "" : "s"}`}
              </span>
            </div>
            {inspectedDay.checksSummary ? (
              <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-success tabular-nums">
                <CheckCircle2 className="size-3.5" aria-hidden="true" />
                {inspectedDay.checksSummary}
              </span>
            ) : null}
          </>
        ) : (
          <div className="flex w-full items-center justify-between text-muted-foreground">
            <span>
              {activeDay
                ? `${formatDisplayDate(activeDay.date)} — No verified activity recorded.`
                : "Hover or focus any square to inspect verified PRs and check receipts."}
            </span>
            <div className="hidden items-center gap-1.5 sm:flex" aria-hidden="true">
              <span className="text-[11px]">Less</span>
              {([0, 1, 2, 3, 4] as const).map((lvl) => (
                <span
                  key={lvl}
                  className={cn(
                    "size-2.5 rounded-[2px] ring-1 ring-inset",
                    LEVEL_CLASSES[lvl],
                  )}
                />
              ))}
              <span className="text-[11px]">More</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
