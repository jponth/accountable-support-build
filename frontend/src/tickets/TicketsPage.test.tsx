import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router";
import { beforeEach, expect, test, vi } from "vitest";
import type { Ticket, TicketList } from "../api/tickets";
import { TicketsPage } from "./TicketsPage";

const ticket: Ticket = {
  number: 1042,
  subject: "Booking page is down",
  contact: { id: 1, name: "Sam Carter" },
  organization: { id: 1, name: "Harbor & Pine" },
  priority: "Urgent",
  status: "Open",
  assignee: { id: 3, name: "Rosa Lindgren" },
  created_at: "2026-11-03T09:30:00Z",
  first_answered_at: null,
  solved_at: null,
  sla: {
    first_reply: { close_at: "2026-11-03T10:18:00Z", due_at: "2026-11-03T10:30:00Z", stopped_at: null },
    solve: {
      close_at: "2026-11-03T12:42:00Z",
      due_at: "2026-11-03T13:30:00Z",
      stopped_at: "2026-11-03T12:00:00Z",
    },
  },
  rating: null,
};
const added: Ticket = { ...ticket, number: 1043, subject: "Till is frozen", status: "New", assignee: null };

const list: TicketList = {
  tickets: [ticket],
  status_counts: { New: 2, Open: 1, "Waiting on customer": 0, Solved: 7 },
};

const organizations = [
  {
    id: 1,
    name: "Harbor & Pine",
    industry: "Hospitality",
    contacts: [{ id: 1, name: "Sam Carter", job_title: "Owner", email: "sam@example.example" }],
  },
];

let answerTickets: () => Response;
const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  answerTickets = () => Response.json(list);
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (input, options) => {
    const path = String(input);
    if (options?.method === "POST") return Response.json(added, { status: 201 });
    if (path === "/api/team") return Response.json([{ id: 3, name: "Rosa Lindgren" }]);
    if (path === "/api/organizations") return Response.json(organizations);
    return answerTickets();
  });
  vi.stubGlobal("fetch", fetchMock);
});

function Address() {
  return <output data-testid="address">{useLocation().search}</output>;
}

function renderPage(address = "/") {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[address]} useTransitions={false}>
        <TicketsPage />
        <Address />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return userEvent.setup();
}

const address = () => new URLSearchParams(screen.getByTestId("address").textContent ?? "");
const lastListRequest = () =>
  fetchMock.mock.calls.map(([input]) => String(input)).findLast((path) => path.startsWith("/api/tickets?"));

test("shows each ticket and the counts by status", async () => {
  renderPage();
  const row = (await screen.findByText("Booking page is down")).closest("tr")!;
  for (const text of ["#1042", "Harbor & Pine", "Sam Carter", "Urgent", "Open", "Breached", "Met", "Rosa Lindgren"]) {
    expect(within(row).getByText(text)).toBeInTheDocument();
  }
  expect(screen.getByRole("button", { name: "10 All tickets" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("button", { name: "7 Solved" })).toBeInTheDocument();
});

test("shows a solved ticket's rating and comment, or the link to the rating page", async () => {
  const solved: Ticket = { ...ticket, status: "Solved", solved_at: "2026-11-03T11:00:00Z" };
  const rated: Ticket = { ...solved, number: 1050, rating: { score: 4, comment: "Quick answer" } };
  answerTickets = () => Response.json({ ...list, tickets: [ticket, solved, rated] });
  renderPage();
  const [, open, unrated, withRating] = await waitFor(() => {
    const rows = screen.getAllByRole("row");
    expect(rows).toHaveLength(4);
    return rows;
  });
  expect(within(open!).queryByRole("link", { name: "Rating page" })).not.toBeInTheDocument();
  expect(within(unrated!).getByRole("link", { name: "Rating page" })).toHaveAttribute(
    "href",
    "/satisfaction/1042",
  );
  expect(within(withRating!).getByRole("img", { name: "Rated 4 out of 5" })).toBeInTheDocument();
  expect(within(withRating!).getByText("“Quick answer”")).toBeInTheDocument();
  expect(within(withRating!).queryByRole("link", { name: "Rating page" })).not.toBeInTheDocument();
});

test("keeps the search and filters in the address and sends them to the API", async () => {
  const user = renderPage();
  await screen.findByRole("option", { name: "Rosa Lindgren" });
  await user.type(screen.getByRole("searchbox"), "pine booking");
  await user.selectOptions(screen.getByLabelText("Assignee"), "Rosa Lindgren");
  await user.click(screen.getByRole("button", { name: /Open/ }));
  expect(Object.fromEntries(address())).toEqual({ search: "pine booking", assignee: "3", status: "Open" });
  await waitFor(() => expect(lastListRequest()).toBe(`/api/tickets?${address()}`));
});

test("filters to breached tickets, and back", async () => {
  const user = renderPage();
  const toggle = screen.getByRole("button", { name: "Breached" });
  await user.click(toggle);
  expect(toggle).toHaveAttribute("aria-pressed", "true");
  await waitFor(() => expect(lastListRequest()).toBe("/api/tickets?breached=true"));
  await user.click(toggle);
  expect(toggle).toHaveAttribute("aria-pressed", "false");
  expect(address().size).toBe(0);
});

test("starts from the filters in the address, and clears them", async () => {
  const user = renderPage("/?search=pine&priority=Urgent&sort=subject&direction=asc");
  expect(screen.getByRole("searchbox")).toHaveValue("pine");
  expect(screen.getByLabelText("Priority")).toHaveValue("Urgent");
  await user.click(screen.getByRole("button", { name: "Clear" }));
  expect(screen.getByRole("searchbox")).toHaveValue("");
  expect(Object.fromEntries(address())).toEqual({ sort: "subject", direction: "asc" });
});

test("sorts by a column, then turns it round", async () => {
  const user = renderPage();
  await user.click(await screen.findByRole("button", { name: "Priority" }));
  expect(Object.fromEntries(address())).toEqual({ sort: "priority", direction: "desc" });
  await user.click(screen.getByRole("button", { name: "Priority" }));
  expect(Object.fromEntries(address())).toEqual({ sort: "priority", direction: "asc" });
  expect(screen.getByRole("columnheader", { name: "Priority" })).toHaveAttribute("aria-sort", "ascending");
});

test("says when nothing matches", async () => {
  answerTickets = () => Response.json({ ...list, tickets: [] });
  renderPage("/?search=zebra");
  expect(await screen.findByText("No tickets match your search and filters.")).toBeInTheDocument();
});

test("says when the tickets don't load, and tries again", async () => {
  answerTickets = () => new Response("", { status: 500 });
  const user = renderPage();
  await screen.findByText(/The tickets didn't load/);
  answerTickets = () => Response.json(list);
  await user.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("Booking page is down")).toBeInTheDocument();
});

async function fillInTicket(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "New ticket" }));
  const customer = await screen.findByRole("option", { name: "Sam Carter, Harbor & Pine" });
  await user.selectOptions(screen.getByLabelText("Customer"), customer);
  await user.type(screen.getByLabelText("Subject"), "Till is frozen");
  await user.type(screen.getByLabelText("What the customer said"), "It won't take cash.");
  await user.click(screen.getByRole("button", { name: "Add ticket" }));
}

test("adds a ticket, and says when the filters hide it", async () => {
  const user = renderPage("/?status=Open");
  await fillInTicket(user);
  expect(await screen.findByText(/Your filters are hiding it/)).toBeInTheDocument();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  const [, request] = fetchMock.mock.calls.find(([, options]) => options?.method === "POST")!;
  expect(JSON.parse(String(request?.body))).toEqual({
    contact_id: 1,
    subject: "Till is frozen",
    message: "It won't take cash.",
    priority: "Normal",
    assignee_id: null,
  });
});

test("keeps what was typed when a ticket can't be added", async () => {
  const user = renderPage();
  const answer = fetchMock.getMockImplementation()!;
  fetchMock.mockImplementation(async (input, options) =>
    options?.method === "POST" ? new Response("", { status: 500 }) : answer(input, options),
  );
  await fillInTicket(user);
  expect(await screen.findByRole("alert")).toHaveTextContent("The ticket wasn't added");
  expect(screen.getByLabelText("Subject")).toHaveValue("Till is frozen");
});
