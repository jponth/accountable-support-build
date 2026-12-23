import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import type { Dashboard, Week } from "../api/dashboard";
import { DashboardPage } from "./DashboardPage";

const quiet: Week = {
  start: "2026-11-02",
  raised: 3,
  solved: 1,
  breached: 0,
  late_first_replies: 0,
  late_solutions: 0,
  ratings: 0,
  satisfaction: null,
};
const dashboard: Dashboard = {
  raised: 12,
  breached: 3,
  late_first_replies: 2,
  late_solutions: 2,
  ratings: 4,
  satisfaction: 4.25,
  unsolved: 5,
  weeks: [
    quiet,
    { ...quiet, start: "2026-11-09", raised: 9, solved: 6, breached: 3, ratings: 4, satisfaction: 4.25 },
  ],
  priorities: [
    {
      priority: "Urgent",
      first_reply: { tickets: 4, median_hours: 0.5, target_hours: 1 },
      solve: { tickets: 0, median_hours: null, target_hours: 4 },
    },
  ],
};

let answer: () => Response;

beforeEach(() => {
  answer = () => Response.json(dashboard);
  vi.stubGlobal("fetch", vi.fn(async () => answer()));
});

function renderPage() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <DashboardPage />
    </QueryClientProvider>,
  );
  return userEvent.setup();
}

const figure = (label: string) => screen.getByText(label, { selector: "dt" }).parentElement!;

test("shows the main figures", async () => {
  renderPage();
  await screen.findByText("Tickets raised");
  expect(figure("Tickets raised")).toHaveTextContent("129 so far this week");
  expect(figure("Not solved yet")).toHaveTextContent("5");
  expect(figure("Past a target")).toHaveTextContent("25%3 of 12 tickets");
  expect(figure("Satisfaction")).toHaveTextContent("Out of 5, from 4 ratings");
});

test.each([
  ["Tickets by week", ["9 Nov 9 6", "2 Nov 3 1"]],
  ["Time to first reply", ["Urgent 30 min 1 hour 4"]],
  ["Time to solve", ["Urgent None yet 4 hours 0"]],
  ["SLA breaches", ["9 Nov 3 0 0", "2 Nov 0 0 0"]],
  ["Satisfaction score", ["9 Nov 4.3 4", "2 Nov None yet 0"]],
])("shows %s as a table, and back as a chart", async (title, expected) => {
  const user = renderPage();
  const panel = within(await screen.findByRole("region", { name: title }));
  await user.click(panel.getByRole("button", { name: "Show table" }));
  for (const name of expected) expect(panel.getByRole("row", { name })).toBeInTheDocument();
  await user.click(panel.getByRole("button", { name: "Show chart" }));
  expect(panel.queryByRole("table")).not.toBeInTheDocument();
});

test("says so when there are no tickets or ratings", async () => {
  answer = () => Response.json({ ...dashboard, raised: 0, breached: 0, ratings: 0, satisfaction: null });
  renderPage();
  expect(await screen.findByText("No ratings yet")).toBeInTheDocument();
  expect(figure("Past a target")).toHaveTextContent("None0 of 0 tickets");
});

test("offers another try when it doesn't load", async () => {
  answer = () => new Response("", { status: 500 });
  const user = renderPage();
  await screen.findByText(/The dashboard didn't load/);
  answer = () => Response.json(dashboard);
  await user.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("Tickets raised")).toBeInTheDocument();
});
