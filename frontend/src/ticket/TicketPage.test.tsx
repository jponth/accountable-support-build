import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { beforeEach, expect, test, vi } from "vitest";
import { App } from "../App";
import type { TicketDetail } from "../api/tickets";

const at = "2026-11-03T09:30:00Z";
const noChange = { field: null, old_value: null, new_value: null };
const change = { kind: "change", author: null, body: null, created_at: at };

const ticket = {
  number: 1042,
  subject: "Booking page is down",
  contact: { id: 1, name: "Sam Carter" },
  organization: { id: 1, name: "Harbor & Pine" },
  priority: "Urgent",
  status: "Open",
  assignee: { id: 3, name: "Rosa Lindgren" },
  created_at: at,
  first_answered_at: null,
  solved_at: null,
  sla: {
    first_reply: { close_at: "2026-11-03T10:18:00Z", due_at: "2026-11-03T10:30:00Z", stopped_at: null },
    solve: { close_at: "2026-11-03T12:42:00Z", due_at: "2026-11-03T13:30:00Z", stopped_at: null },
  },
  rating: null,
  contact_job_title: "Owner",
  contact_email: "sam.carter@harborandpine.example",
  entries: [
    { id: 1, kind: "customer", author: "Sam Carter", body: "Nobody can book.", created_at: at, ...noChange },
    { id: 2, ...change, field: "assignee", old_value: null, new_value: "Rosa Lindgren" },
    { id: 3, ...change, field: "assignee", old_value: "Theo Banerjee", new_value: "Rosa Lindgren" },
    { id: 4, ...change, field: "assignee", old_value: "Rosa Lindgren", new_value: null },
    { id: 5, ...change, field: "status", old_value: "New", new_value: "Open" },
    { id: 6, kind: "note", author: "Rosa Lindgren", body: "Looks like DNS.", created_at: at, ...noChange },
  ],
} as TicketDetail;

const fetchMock = vi.fn<typeof fetch>();
let answerTicket: () => Response;
let answerSave: () => Response | Promise<Response>;

beforeEach(() => {
  answerTicket = () => Response.json(ticket);
  answerSave = () => Response.json(ticket);
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (input, options) => {
    const path = String(input);
    if (options?.method) return answerSave();
    if (path === "/api/team") {
      return Response.json([
        { id: 3, name: "Rosa Lindgren" },
        { id: 4, name: "Theo Banerjee" },
      ]);
    }
    if (path === "/api/organizations") return Response.json([]);
    if (path.endsWith("/articles")) return Response.json([]);
    if (path.startsWith("/api/tickets?")) {
      return Response.json({
        tickets: [ticket],
        status_counts: { New: 0, Open: 1, "Waiting on customer": 0, Solved: 0 },
      });
    }
    return answerTicket();
  });
  vi.stubGlobal("fetch", fetchMock);
});

function renderApp(address = "/tickets/1042") {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[address]} useTransitions={false}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return userEvent.setup();
}

const saves = () =>
  fetchMock.mock.calls
    .filter(([, options]) => options?.method)
    .map(([path, options]) => [options?.method, String(path), JSON.parse(String(options?.body))]);

test("shows the conversation in order, and who it's about", async () => {
  renderApp();
  await screen.findByRole("heading", { name: "Booking page is down" });
  const entries = within(screen.getByRole("region", { name: "Conversation" })).getAllByRole("listitem");
  const expected = [
    "Nobody can book.",
    "Assigned to Rosa Lindgren",
    "Reassigned from Theo Banerjee to Rosa Lindgren",
    "Unassigned from Rosa Lindgren",
    "Status changed from New to Open",
    "Looks like DNS.",
  ];
  expect(entries).toHaveLength(expected.length);
  expected.forEach((text, index) => expect(entries[index]).toHaveTextContent(text));
  expect(entries[5]).toHaveTextContent("Internal note");
  expect(screen.getByText("Owner, Harbor & Pine")).toBeInTheDocument();
  expect(document.title).toBe("#1042 Booking page is down | Accountable Support");
});

test("shows how the ticket stands against its targets", async () => {
  const stopped_at = "2026-11-03T10:20:00Z";
  const due_at = new Date(Date.now() + 90 * 60_000).toISOString();
  const first_reply = { ...ticket.sla.first_reply, stopped_at };
  answerTicket = () => Response.json({ ...ticket, sla: { first_reply, solve: { ...ticket.sla.solve, due_at } } });
  renderApp();
  const targets = within(await screen.findByRole("region", { name: "Targets" }));
  expect(targets.getAllByRole("definition").map((target) => target.textContent)).toEqual(["Met", "1h 30m left"]);
});

test("opens from anywhere on a row", async () => {
  const user = renderApp("/");
  await user.click(await screen.findByText("Harbor & Pine", { selector: "td" }));
  expect(await screen.findByRole("region", { name: "Conversation" })).toBeInTheDocument();
});

test("opens from the list and goes back to the same view", async () => {
  const user = renderApp("/?search=pine&status=Open");
  await user.click(await screen.findByRole("link", { name: "Booking page is down" }));
  await screen.findByRole("region", { name: "Conversation" });
  await user.click(screen.getByRole("link", { name: "All tickets" }));
  expect(await screen.findByRole("searchbox")).toHaveValue("pine");
  expect(screen.getByRole("button", { name: "1 Open" })).toHaveAttribute("aria-pressed", "true");
});

test("adds a reply, and keeps a draft for each kind of message", async () => {
  const user = renderApp();
  await user.type(await screen.findByRole("textbox", { name: "Reply" }), " On it. ");
  await user.click(screen.getByRole("button", { name: "Internal note" }));
  expect(screen.getByRole("textbox", { name: "Internal note" })).toHaveValue("");
  expect(screen.getByRole("button", { name: "Add note" })).toBeDisabled();
  await user.click(screen.getByRole("button", { name: "Reply" }));

  const reply = { id: 7, kind: "reply", author: "Rosa Lindgren", body: "On it.", created_at: at };
  answerSave = () => Response.json({ ...ticket, entries: [...ticket.entries, reply] }, { status: 201 });
  await user.click(screen.getByRole("button", { name: "Add reply" }));
  expect(await screen.findByText("On it.")).toBeInTheDocument();
  expect(saves()).toEqual([["POST", "/api/tickets/1042/entries", { kind: "reply", body: "On it." }]]);
  await waitFor(() => expect(screen.getByRole("textbox", { name: "Reply" })).toHaveValue(""));
});

test("keeps the draft when a message can't be added", async () => {
  const user = renderApp();
  await user.type(await screen.findByRole("textbox", { name: "Reply" }), "On it.");
  answerSave = () => new Response("", { status: 500 });
  await user.click(screen.getByRole("button", { name: "Add reply" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("That wasn't added");
  expect(screen.getByRole("textbox", { name: "Reply" })).toHaveValue("On it.");
});

test("an unassigned ticket only takes the customer's answer", async () => {
  answerTicket = () => Response.json({ ...ticket, assignee: null });
  const user = renderApp();
  await user.type(await screen.findByRole("textbox", { name: "Reply" }), "On it.");
  expect(screen.getByRole("button", { name: "Add reply" })).toBeDisabled();
  expect(screen.getByText(/Choose an assignee first/)).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Customer's answer" }));
  await user.type(screen.getByRole("textbox", { name: "Customer's answer" }), "Fixed, thanks.");
  expect(screen.getByRole("button", { name: "Add answer" })).toBeEnabled();
});

test("changes the status, priority and assignee", async () => {
  const user = renderApp();
  await screen.findByRole("option", { name: "Theo Banerjee" });
  await user.selectOptions(screen.getByLabelText("Status"), "Solved");
  await user.selectOptions(screen.getByLabelText("Priority"), "Low");
  await user.selectOptions(screen.getByLabelText("Assignee"), "Theo Banerjee");
  await user.selectOptions(screen.getByLabelText("Assignee"), "Unassigned");
  await waitFor(() =>
    expect(saves()).toEqual(
      [{ status: "Solved" }, { priority: "Low" }, { assignee_id: 4 }, { assignee_id: null }].map(
        (changes) => ["PATCH", "/api/tickets/1042", changes],
      ),
    ),
  );
});

test("shows the new choice while it's saved, and goes back if that fails", async () => {
  let fail = () => {};
  answerSave = () =>
    new Promise((resolve) => {
      fail = () => resolve(new Response("", { status: 500 }));
    });
  const user = renderApp();
  await user.selectOptions(await screen.findByLabelText("Status"), "Solved");
  expect(screen.getByLabelText("Status")).toHaveValue("Solved");
  fail();
  expect(await screen.findByRole("alert")).toHaveTextContent("The status wasn't changed");
  expect(screen.getByLabelText("Status")).toHaveValue("Open");
});

test("a solved ticket links to the customer's rating page", async () => {
  answerTicket = () => Response.json({ ...ticket, status: "Solved", solved_at: at });
  renderApp();
  const panel = within(await screen.findByRole("region", { name: "Customer rating" }));
  expect(panel.getByText("Not rated yet")).toBeInTheDocument();
  expect(panel.getByRole("link")).toHaveAttribute("href", "/satisfaction/1042");
});

test("shows the rating and comment, which a reopened ticket keeps without the link", async () => {
  const rating = { score: 4, comment: "Quick answer" };
  answerTicket = () => Response.json({ ...ticket, rating });
  renderApp();
  const panel = within(await screen.findByRole("region", { name: "Customer rating" }));
  expect(panel.getByRole("img", { name: "Rated 4 out of 5" })).toBeInTheDocument();
  expect(panel.getByText("“Quick answer”")).toBeInTheDocument();
  expect(panel.queryByRole("link")).not.toBeInTheDocument();
});

test("has no rating panel before the ticket is solved", async () => {
  renderApp();
  await screen.findByRole("region", { name: "Conversation" });
  expect(screen.queryByRole("region", { name: "Customer rating" })).not.toBeInTheDocument();
});

test("says when there's no such ticket", async () => {
  answerTicket = () => new Response("", { status: 404 });
  renderApp();
  expect(await screen.findByRole("heading", { name: "Ticket not found" })).toBeInTheDocument();
});

test("says when the ticket doesn't load, and tries again", async () => {
  answerTicket = () => new Response("", { status: 500 });
  const user = renderApp();
  await screen.findByText(/The ticket didn't load/, undefined, { timeout: 3000 });
  answerTicket = () => Response.json(ticket);
  await user.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByRole("heading", { name: "Booking page is down" })).toBeInTheDocument();
});
