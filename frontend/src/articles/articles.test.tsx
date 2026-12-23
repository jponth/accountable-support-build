import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { beforeEach, expect, test, vi } from "vitest";
import type { Article, ArticleWithTickets } from "../api/articles";
import { App } from "../App";

const wifi: Article = {
  id: 1,
  title: "Fix a slow Wi-Fi connection",
  category: "Networks",
  body: "Restart the router.\n\nThen wait two minutes.",
  created_at: "2026-05-03T09:30:00Z",
  updated_at: "2026-06-03T09:30:00Z",
  ticket_count: 1,
};
const password: Article = {
  ...wifi,
  id: 2,
  title: "Reset a password",
  category: "Accounts and access",
  ticket_count: 0,
};
const wifiWithTickets: ArticleWithTickets = {
  ...wifi,
  tickets: [
    {
      number: 1042,
      subject: "Wi-Fi drops in the bar",
      contact: { id: 1, name: "Sam Carter" },
      organization: { id: 1, name: "Harbor & Pine" },
      priority: "High",
      status: "Solved",
      assignee: null,
      created_at: "2026-11-03T09:30:00Z",
      first_answered_at: null,
      solved_at: null,
      rating: null,
      sla: {
        first_reply: { close_at: "2026-11-04T09:00:00Z", due_at: "2026-11-04T10:00:00Z", stopped_at: null },
        solve: { close_at: "2026-11-04T09:00:00Z", due_at: "2026-11-04T10:00:00Z", stopped_at: null },
      },
    },
  ],
};

let answerSave: () => Response;
const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  answerSave = () => Response.json(wifiWithTickets);
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (input, options) => {
    const url = new URL(String(input), "http://localhost");
    if (options?.method) return answerSave();
    if (url.pathname === "/api/articles") {
      return Response.json(
        [wifi, password].filter(({ title }) =>
          title.toLowerCase().includes(url.searchParams.get("search") ?? ""),
        ),
      );
    }
    if (url.pathname === "/api/articles/1") return Response.json(wifiWithTickets);
    return new Response("", { status: 404 });
  });
  vi.stubGlobal("fetch", fetchMock);
});

function open(address: string) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[address]} useTransitions={false}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return userEvent.setup();
}

const saved = () => {
  const [path, options] = fetchMock.mock.calls.find(([, options]) => options?.method)!;
  return { path, method: options?.method, body: JSON.parse(String(options?.body)) as unknown };
};

test("groups the articles by category, A to Z", async () => {
  open("/articles");
  const networks = await screen.findByRole("region", { name: "Networks" });
  expect(within(networks).getByRole("link", { name: wifi.title })).toHaveAttribute("href", "/articles/1");
  expect(within(networks).getByText("1 ticket")).toBeInTheDocument();
  expect(screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent)).toEqual([
    "Accounts and access",
    "Networks",
  ]);
});

test("searches, filters by category and clears both", async () => {
  const user = open("/articles");
  await user.type(await screen.findByRole("searchbox"), "wi-fi");
  await waitFor(() => expect(screen.queryByText(password.title)).not.toBeInTheDocument());
  expect(screen.getByText(wifi.title)).toBeInTheDocument();

  // Every category can still be chosen, not only the ones the search found.
  await user.selectOptions(screen.getByLabelText("Category"), "Accounts and access");
  expect(screen.getByText("No articles match your search and category.")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Clear" }));
  expect(await screen.findByText(password.title)).toBeInTheDocument();
});

test("shows an article with its linked tickets", async () => {
  open("/articles/1");
  expect(await screen.findByRole("heading", { name: wifi.title })).toBeInTheDocument();
  expect(screen.getByText(/Restart the router/).textContent).toBe(wifi.body);
  const tickets = screen.getByRole("region", { name: /Linked tickets/ });
  expect(within(tickets).getByRole("link", { name: "Wi-Fi drops in the bar" })).toHaveAttribute(
    "href",
    "/tickets/1042",
  );
  for (const text of ["#1042", "Wi-Fi drops in the bar", "Harbor & Pine", "Solved"]) {
    expect(within(tickets).getByText(text)).toBeInTheDocument();
  }
});

test("says when there's no such article", async () => {
  open("/articles/99");
  expect(await screen.findByText("There's no article at this address.")).toBeInTheDocument();
});

test("adds an article and opens it", async () => {
  const user = open("/articles/new");
  await user.type(screen.getByLabelText("Title"), " Fix a slow Wi-Fi connection ");
  await user.type(screen.getByLabelText("Category"), "Networks");
  await user.type(screen.getByLabelText("Article"), "Restart the router.");
  await user.click(screen.getByRole("button", { name: "Add article" }));
  expect(await screen.findByRole("region", { name: /Linked tickets/ })).toBeInTheDocument();
  expect(saved()).toEqual({
    path: "/api/articles",
    method: "POST",
    body: { title: wifi.title, category: "Networks", body: "Restart the router." },
  });
});

test("edits an article, and keeps what was typed when it can't be saved", async () => {
  const user = open("/articles/1/edit");
  const title = await screen.findByLabelText("Title");
  expect(title).toHaveValue(wifi.title);
  await user.clear(title);
  await user.type(title, "Fix the Wi-Fi");
  answerSave = () => new Response("", { status: 500 });
  await user.click(screen.getByRole("button", { name: "Save changes" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("The article wasn't saved");
  expect(title).toHaveValue("Fix the Wi-Fi");
  expect(saved()).toEqual({
    path: "/api/articles/1",
    method: "PUT",
    body: { title: "Fix the Wi-Fi", category: "Networks", body: wifi.body },
  });
});
