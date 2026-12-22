import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { beforeEach, expect, test, vi } from "vitest";
import type { Satisfaction } from "../api/satisfaction";
import { App } from "../App";

const unrated: Satisfaction = {
  number: 1042,
  subject: "Booking page is down",
  contact_name: "Sam Carter",
  is_solved: true,
  rating: null,
};

let ticket: Satisfaction;
let answerRating: () => Response;
const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  ticket = unrated;
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (_input, options) => {
    if (options?.method !== "PUT") return Response.json(ticket);
    return answerRating();
  });
  answerRating = () => {
    const [, options] = fetchMock.mock.lastCall!;
    ticket = { ...ticket, rating: JSON.parse(String(options?.body)) };
    return Response.json(ticket);
  };
  vi.stubGlobal("fetch", fetchMock);
});

function renderPage() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={["/satisfaction/1042"]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return userEvent.setup();
}

test("takes a rating and a comment, and thanks the customer", async () => {
  const user = renderPage();
  await user.click(await screen.findByRole("radio", { name: "4, Good" }));
  await user.type(screen.getByLabelText("Comment (optional)"), "Quick answer");
  await user.click(screen.getByRole("button", { name: "Send rating" }));

  expect(await screen.findByText("Thank you for your rating")).toBeInTheDocument();
  expect(screen.getByRole("img", { name: "Rated 4 out of 5" })).toBeInTheDocument();
  expect(screen.getByText("“Quick answer”")).toBeInTheDocument();
  const [path, options] = fetchMock.mock.calls.find(([, options]) => options?.method === "PUT")!;
  expect(path).toBe("/api/satisfaction/1042");
  expect(JSON.parse(String(options?.body))).toEqual({ score: 4, comment: "Quick answer" });
});

test("is a page for the customer, without the team's navigation", async () => {
  renderPage();
  await screen.findByText("How did we do?");
  expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
});

test("sends nothing until a score is chosen", async () => {
  const user = renderPage();
  await user.click(await screen.findByRole("button", { name: "Send rating" }));
  expect(fetchMock.mock.calls.some(([, options]) => options?.method === "PUT")).toBe(false);
});

test("starts from the earlier rating when changing it", async () => {
  ticket = { ...unrated, rating: { score: 2, comment: "Slow" } };
  const user = renderPage();
  await user.click(await screen.findByRole("button", { name: "Change your rating" }));
  expect(screen.getByRole("radio", { name: "2, Poor" })).toBeChecked();
  expect(screen.getByLabelText("Comment (optional)")).toHaveValue("Slow");
  await user.click(screen.getByRole("radio", { name: "5, Very good" }));
  await user.click(screen.getByRole("button", { name: "Send rating" }));
  expect(await screen.findByRole("img", { name: "Rated 5 out of 5" })).toBeInTheDocument();
});

test("keeps what was typed when the rating isn't saved", async () => {
  answerRating = () => new Response("", { status: 500 });
  const user = renderPage();
  await user.click(await screen.findByRole("radio", { name: "3, Fair" }));
  await user.type(screen.getByLabelText("Comment (optional)"), "Fine");
  await user.click(screen.getByRole("button", { name: "Send rating" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Your rating wasn't saved");
  expect(screen.getByRole("radio", { name: "3, Fair" })).toBeChecked();
  expect(screen.getByLabelText("Comment (optional)")).toHaveValue("Fine");
});

test("says when the ticket isn't solved, even if it's reopened while the page is open", async () => {
  answerRating = () => {
    ticket = { ...unrated, is_solved: false };
    return new Response("", { status: 409 });
  };
  const user = renderPage();
  await user.click(await screen.findByRole("radio", { name: "3, Fair" }));
  await user.click(screen.getByRole("button", { name: "Send rating" }));
  expect(await screen.findByText("We're still working on this ticket")).toBeInTheDocument();
  expect(screen.queryByRole("radio")).not.toBeInTheDocument();
});

test("says when there's no such ticket", async () => {
  fetchMock.mockImplementation(async () => new Response("", { status: 404 }));
  renderPage();
  expect(await screen.findByText("We can't find that ticket")).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledTimes(1);
});
