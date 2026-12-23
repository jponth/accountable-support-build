import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { beforeEach, expect, test, vi } from "vitest";
import type { Article } from "../api/articles";
import { LinkedArticles } from "./LinkedArticles";

const article = (id: number, title: string): Article => ({
  id,
  title,
  category: "Networks",
  body: "Restart it.",
  created_at: "2026-05-03T09:30:00Z",
  updated_at: "2026-06-03T09:30:00Z",
  ticket_count: 0,
});
const wifi = article(1, "Fix the Wi-Fi");
const printer = article(2, "Fix a printer");

let linked: Article[];
let found: Article[];
let isBroken: boolean;
const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  linked = [wifi];
  found = [wifi, printer];
  isBroken = false;
  fetchMock.mockReset();
  // Stands in for the backend: PUT and DELETE change what's linked.
  fetchMock.mockImplementation(async (input, options) => {
    const path = String(input);
    if (path.startsWith("/api/articles?")) return Response.json(found);
    if (options?.method && isBroken) return new Response("", { status: 500 });
    const id = Number(path.split("/").at(-1));
    if (options?.method === "PUT") linked = [...linked, found.find((each) => each.id === id)!];
    if (options?.method === "DELETE") linked = linked.filter((each) => each.id !== id);
    return Response.json(linked);
  });
  vi.stubGlobal("fetch", fetchMock);
});

function renderPanel() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <LinkedArticles number={1042} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return userEvent.setup();
}

const searchBox = () => screen.getByRole("searchbox", { name: "Search articles to link" });
const saves = () =>
  fetchMock.mock.calls
    .filter(([, options]) => options?.method)
    .map(([path, options]) => `${options?.method} ${String(path)}`);

test("shows the linked articles", async () => {
  renderPanel();
  expect(await screen.findByRole("link", { name: "Fix the Wi-Fi" })).toHaveAttribute("href", "/articles/1");
});

test("searches for an article and links it", async () => {
  const user = renderPanel();
  await screen.findByRole("link", { name: "Fix the Wi-Fi" });
  await user.type(searchBox(), "fix");
  // The one that's already linked isn't offered again.
  const results = await screen.findByRole("list", { name: "Articles found" });
  expect(within(results).getAllByRole("button")).toHaveLength(1);
  await user.click(within(results).getByRole("button", { name: "Link Fix a printer" }));

  expect(await screen.findByRole("link", { name: "Fix a printer" })).toBeInTheDocument();
  expect(searchBox()).toHaveValue("");
  expect(screen.queryByRole("list", { name: "Articles found" })).not.toBeInTheDocument();
  expect(saves()).toEqual(["PUT /api/tickets/1042/articles/2"]);
});

test("unlinks an article", async () => {
  const user = renderPanel();
  await user.click(await screen.findByRole("button", { name: "Unlink Fix the Wi-Fi" }));
  expect(await screen.findByText("No articles linked yet.")).toBeInTheDocument();
  expect(saves()).toEqual(["DELETE /api/tickets/1042/articles/1"]);
});

test("shows five results and says how many more there are", async () => {
  found = Array.from({ length: 8 }, (_, index) => article(index + 10, `Guide ${index}`));
  const user = renderPanel();
  await user.type(searchBox(), "guide");
  expect(await screen.findByText(/^3 more/)).toBeInTheDocument();
  expect(screen.getAllByRole("button", { name: /^Link Guide/ })).toHaveLength(5);
});

test("says when nothing matches, or every match is linked", async () => {
  found = [];
  const user = renderPanel();
  await user.type(searchBox(), "z");
  expect(await screen.findByText("No articles match.")).toBeInTheDocument();
  found = [wifi];
  await user.type(searchBox(), "w");
  expect(await screen.findByText("Every match is already linked.")).toBeInTheDocument();
});

test("says when an article can't be linked, and keeps the search", async () => {
  isBroken = true;
  const user = renderPanel();
  await user.type(searchBox(), "fix");
  await user.click(await screen.findByRole("button", { name: "Link Fix a printer" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("The article wasn't linked");
  expect(searchBox()).toHaveValue("fix");
});
