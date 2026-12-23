import { type Dashboard, useDashboard, type Week } from "../api/dashboard";
import { Button } from "../components/Button";
import { formatDay, formatHours } from "../lib/dates";
import { usePageTitle } from "../lib/usePageTitle";
import { BreachChart, colors, SatisfactionChart, TimeChart, VolumeChart } from "./charts";
import styles from "./DashboardPage.module.css";
import { Panel } from "./Panel";

export function DashboardPage() {
  usePageTitle("Dashboard");
  const { data, isError, refetch } = useDashboard();
  return (
    <>
      <header className={styles.header}>
        <h1>Dashboard</h1>
        {data && (
          <p className={styles.period}>
            The past {data.weeks.length} weeks, since {formatDay(data.weeks[0]!.start)}
          </p>
        )}
      </header>
      {data ? (
        <Charts dashboard={data} />
      ) : isError ? (
        <div className={styles.message}>
          <p>The dashboard didn't load. Check that Support is still running, then try again.</p>
          <Button onClick={() => void refetch()}>Try again</Button>
        </div>
      ) : (
        <p className={styles.message}>Loading the dashboard</p>
      )}
    </>
  );
}

function Charts({ dashboard }: { dashboard: Dashboard }) {
  const { weeks, priorities, raised, breached, satisfaction } = dashboard;
  const byWeek = (columns: (week: Week) => (string | number)[]) =>
    weeks.map((week) => [formatDay(week.start), ...columns(week)]).reverse();
  const byPriority = (measure: "first_reply" | "solve") => ({
    columns: ["Priority", "Median", "Target", "Tickets"],
    rows: priorities.map(({ priority, [measure]: time }) => [
      priority,
      time.median_hours === null ? "None yet" : formatHours(time.median_hours),
      formatHours(time.target_hours),
      time.tickets,
    ]),
  });
  const timeLegend = [
    { label: "Median", color: colors.median },
    { label: "Target", color: colors.target },
  ];

  return (
    <>
      <dl className={styles.figures}>
        <Figure label="Tickets raised" value={raised} detail={`${weeks.at(-1)!.raised} so far this week`} />
        <Figure label="Not solved yet" value={dashboard.unsolved} detail="Right now" />
        <Figure
          label="Past a target"
          value={raised ? `${Math.round((breached / raised) * 100)}%` : "None"}
          detail={`${breached} of ${raised} tickets`}
        />
        <Figure
          label="Satisfaction"
          value={satisfaction?.toFixed(1) ?? "None"}
          detail={satisfaction === null ? "No ratings yet" : `Out of 5, from ${dashboard.ratings} ratings`}
        />
      </dl>

      <div className={styles.panels}>
        <Panel
          title="Tickets by week"
          description="How many were raised and solved each week. The last week is still going."
          look="dark"
          wide
          legend={[
            { label: "Raised", color: colors.raised },
            { label: "Solved", color: colors.solved },
          ]}
          table={{
            columns: ["Week of", "Raised", "Solved"],
            rows: byWeek((week) => [week.raised, week.solved]),
          }}
        >
          <VolumeChart weeks={weeks} />
        </Panel>

        <Panel
          title="Time to first reply"
          description="Each number is the median. The paler bar is the target."
          legend={timeLegend}
          table={byPriority("first_reply")}
        >
          <TimeChart priorities={priorities} measure="first_reply" step={4} />
        </Panel>
        <Panel
          title="Time to solve"
          description="Each number is the median. The paler bar is the target."
          legend={timeLegend}
          table={byPriority("solve")}
        >
          <TimeChart priorities={priorities} measure="solve" step={24} />
        </Panel>

        <Panel
          title="SLA breaches"
          description="Tickets past a target, by the week they were raised."
          table={{
            columns: ["Week of", "Past a target", "Late first reply", "Late to solve"],
            rows: byWeek((week) => [week.breached, week.late_first_replies, week.late_solutions]),
          }}
        >
          <BreachChart weeks={weeks} />
        </Panel>
        <Panel
          title="Satisfaction score"
          description="The average rating customers gave each week, from 1 to 5."
          table={{
            columns: ["Week of", "Average score", "Ratings"],
            rows: byWeek((week) => [week.satisfaction?.toFixed(1) ?? "None yet", week.ratings]),
          }}
        >
          <SatisfactionChart weeks={weeks} />
        </Panel>
      </div>
    </>
  );
}

function Figure({ label, value, detail }: { label: string; value: string | number; detail: string }) {
  return (
    <div className={styles.figure}>
      <dt>{label}</dt>
      <dd className={styles.value}>{value}</dd>
      <dd className={styles.detail}>{detail}</dd>
    </div>
  );
}
