import type { ReactElement } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { PriorityTimes, TimeToTarget, Week } from "../api/dashboard";
import { formatDay, formatHours } from "../lib/dates";
import styles from "./charts.module.css";

export const colors = {
  raised: "var(--sea-green)",
  solved: "var(--marigold)",
  median: "var(--cerulean)",
  target: "#d5dfe2",
  breached: "var(--raspberry)",
  satisfaction: "var(--cerulean)",
};

const numbers = { fontFamily: "var(--font-mono)", fontSize: 12 };
const softTick = { ...numbers, fill: "var(--ink-soft)" };
const lightTick = { ...numbers, fill: "var(--sea-mist)" };
const margin = { top: 20, right: 8, bottom: 0, left: 0 };

interface Line {
  label: string;
  value: string | number;
  color?: string;
}

function TooltipCard({ title, lines }: { title: string; lines: Line[] }) {
  return (
    <div className={styles.tooltip}>
      <div className={styles.tooltipTitle}>{title}</div>
      {lines.map(({ label, value, color }) => (
        <div key={label} className={styles.tooltipLine}>
          <span className={styles.key} style={{ background: color }} />
          {label}
          <strong>{value}</strong>
        </div>
      ))}
    </div>
  );
}

/** A tooltip for whatever the pointer or the arrow keys are on. */
function tooltip<Row>(
  title: (row: Row) => string,
  lines: (row: Row) => Line[],
  cursor: false | { fill?: string; stroke?: string; strokeWidth?: number } = { fill: "rgb(120 150 160 / 14%)" },
): ReactElement {
  return (
    <Tooltip
      cursor={cursor}
      isAnimationActive={false}
      content={({ active, payload }) => {
        const row = payload?.[0]?.payload as Row | undefined;
        return active && row ? <TooltipCard title={title(row)} lines={lines(row)} /> : null;
      }}
    />
  );
}

const weekTitle = (week: Week) => `Week of ${formatDay(week.start)}`;

export function VolumeChart({ weeks }: { weeks: Week[] }) {
  return (
    <BarChart responsive className={styles.tall} data={weeks} margin={margin} barGap={2} maxBarSize={22}>
      <CartesianGrid vertical={false} stroke="rgb(255 255 255 / 12%)" />
      <XAxis dataKey="start" tickFormatter={formatDay} tick={lightTick} tickLine={false} axisLine={false} />
      <YAxis allowDecimals={false} width={32} tick={lightTick} tickLine={false} axisLine={false} />
      {tooltip<Week>(weekTitle, (week) => [
        { label: "Raised", value: week.raised, color: colors.raised },
        { label: "Solved", value: week.solved, color: colors.solved },
      ])}
      <Bar dataKey="raised" name="Raised" fill={colors.raised} radius={[4, 4, 0, 0]} />
      <Bar dataKey="solved" name="Solved" fill={colors.solved} radius={[4, 4, 0, 0]} />
    </BarChart>
  );
}

interface TimeChartProps {
  priorities: PriorityTimes[];
  measure: "first_reply" | "solve";
  /** Hours between the marks on the axis. */
  step: number;
}

/** Each priority's median time, over a paler bar as long as its target. */
export function TimeChart({ priorities, measure, step }: TimeChartProps) {
  const rows = priorities.map((row) => ({ priority: row.priority, ...row[measure] }));
  const longest = Math.max(...rows.map((row) => Math.max(row.target_hours, row.median_hours ?? 0)));
  const ticks = Array.from({ length: Math.ceil(longest / step) + 1 }, (_, index) => index * step);
  return (
    <BarChart
      responsive
      layout="vertical"
      className={styles.short}
      data={rows}
      margin={{ ...margin, top: 4, right: 92 }}
    >
      <CartesianGrid horizontal={false} stroke="var(--line)" />
      <XAxis
        type="number"
        domain={[0, ticks.at(-1)!]}
        ticks={ticks}
        interval={0}
        tickFormatter={(hours: number) => (step >= 24 ? `${hours / 24}d` : `${hours}h`)}
        tick={softTick}
        tickLine={false}
        axisLine={false}
      />
      {/* Two axes with the same priorities put the two bars in the same place. */}
      <YAxis yAxisId="target" type="category" dataKey="priority" hide />
      <YAxis
        yAxisId="median"
        type="category"
        dataKey="priority"
        width={68}
        tick={{ fontSize: 14, fontWeight: 550, fill: "var(--midnight)" }}
        tickLine={false}
        axisLine={false}
      />
      {tooltip<TimeToTarget & { priority: string }>(
        (row) => `${row.priority} priority`,
        (row) => [
          {
            label: "Median",
            value: row.median_hours === null ? "None yet" : formatHours(row.median_hours),
            color: colors.median,
          },
          { label: "Target", value: formatHours(row.target_hours), color: colors.target },
          { label: "Tickets", value: row.tickets },
        ],
        // With two axes for the priorities, the highlight lands below the bars.
        false,
      )}
      <Bar yAxisId="target" dataKey="target_hours" fill={colors.target} barSize={22} radius={[0, 4, 4, 0]}>
        <LabelList
          dataKey={(row: TimeToTarget) =>
            // Non-breaking spaces keep it on one line.
            (row.median_hours === null ? "None yet" : formatHours(row.median_hours)).replaceAll(" ", "\u00a0")
          }
          position="right"
          offset={8}
          style={{ ...numbers, fontSize: 13, fontWeight: 600, fill: "var(--midnight)" }}
        />
      </Bar>
      <Bar yAxisId="median" dataKey="median_hours" fill={colors.median} barSize={12} radius={[0, 4, 4, 0]} />
    </BarChart>
  );
}

export function BreachChart({ weeks }: { weeks: Week[] }) {
  return (
    <BarChart responsive className={styles.short} data={weeks} margin={margin} maxBarSize={22}>
      <CartesianGrid vertical={false} stroke="var(--line)" />
      <XAxis dataKey="start" tickFormatter={formatDay} tick={softTick} tickLine={false} axisLine={false} />
      <YAxis allowDecimals={false} width={32} tick={softTick} tickLine={false} axisLine={false} />
      {tooltip<Week>(weekTitle, (week) => [
        { label: "Past a target", value: `${week.breached} of ${week.raised}`, color: colors.breached },
        { label: "Late first reply", value: week.late_first_replies },
        { label: "Late to solve", value: week.late_solutions },
      ])}
      <Bar dataKey="breached" fill={colors.breached} radius={[4, 4, 0, 0]} />
    </BarChart>
  );
}

export function SatisfactionChart({ weeks }: { weeks: Week[] }) {
  const latest = weeks.findLastIndex((week) => week.satisfaction !== null);
  return (
    <AreaChart responsive className={styles.short} data={weeks} margin={{ ...margin, right: 24 }}>
      <CartesianGrid vertical={false} stroke="var(--line)" />
      <XAxis
        dataKey="start"
        tickFormatter={formatDay}
        padding={{ left: 14 }}
        tick={softTick}
        tickLine={false}
        axisLine={false}
      />
      <YAxis
        domain={[1, 5]}
        ticks={[1, 2, 3, 4, 5]}
        width={32}
        tick={softTick}
        tickLine={false}
        axisLine={false}
      />
      {tooltip<Week>(
        weekTitle,
        (week) => [
          {
            label: "Average score",
            value: week.satisfaction?.toFixed(1) ?? "None yet",
            color: colors.satisfaction,
          },
          { label: "Ratings", value: week.ratings },
        ],
        { stroke: "#9db0b7", strokeWidth: 1 },
      )}
      <Area
        dataKey="satisfaction"
        baseValue={1}
        stroke={colors.satisfaction}
        strokeWidth={2}
        fill={colors.satisfaction}
        fillOpacity={0.1}
        dot={{ r: 4, fill: colors.satisfaction, fillOpacity: 1, stroke: "white", strokeWidth: 2 }}
        activeDot={{ r: 6, stroke: "white", strokeWidth: 2 }}
      >
        <LabelList
          dataKey={(week: Week) => (week === weeks[latest] ? week.satisfaction?.toFixed(1) : undefined)}
          position="top"
          offset={10}
          style={{ ...numbers, fontSize: 14, fontWeight: 650, fill: "var(--midnight)" }}
        />
      </Area>
    </AreaChart>
  );
}
