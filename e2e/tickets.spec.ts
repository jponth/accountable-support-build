import { expect, test } from "@playwright/test";

test("opens on the ticket list with sample data", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Tickets | Accountable Support");
  await expect(page.getByRole("heading", { name: "Tickets" })).toBeVisible();
  // Counting doesn't wait for the tickets to load, so wait for the first one.
  await expect(page.locator("tbody tr").first()).toBeVisible();
  expect(await page.locator("tbody tr").count()).toBeGreaterThan(100);
});

test("finds tickets by searching, filtering and sorting, and keeps the view after a refresh", async ({
  page,
}) => {
  await page.goto("/");
  const rows = page.locator("tbody tr");
  await page.getByRole("searchbox").pressSequentially("tomas reyes");
  await expect(page.getByRole("searchbox")).toHaveValue("tomas reyes");
  await expect(rows.filter({ hasNotText: "Tomás Reyes" })).toHaveCount(0);
  await expect(rows.first()).toContainText("Tallgrass Foods");

  await page.getByRole("button", { name: "Clear" }).click();
  await page.getByRole("button", { name: /Solved/ }).click();
  await page.getByLabel("Organization").selectOption("Kestrel Freight");
  await page.getByRole("button", { name: "Subject" }).click();
  await expect(rows.filter({ hasNotText: "Kestrel Freight" })).toHaveCount(0);
  await expect(rows.filter({ hasNotText: "Solved" })).toHaveCount(0);
  await expect(page.getByRole("columnheader", { name: "Subject" })).toHaveAttribute("aria-sort", "ascending");

  const before = await rows.allTextContents();
  expect(before.length).toBeGreaterThan(0);
  await page.reload();
  await expect(rows).toHaveText(before);
  await expect(page.getByLabel("Organization")).toHaveValue(/\d+/);
});

test("adds a ticket that's still there after a refresh", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New ticket" }).click();
  const dialog = page.getByRole("dialog", { name: "New ticket" });

  // Nothing is added until the form is filled in.
  await dialog.getByRole("button", { name: "Add ticket" }).click();
  await expect(dialog).toBeVisible();

  await dialog.getByRole("combobox", { name: "Customer" }).selectOption({ label: "Ines Moreau, Bluebird Bakery" });
  await dialog.getByLabel("Subject").fill("Oven timer app won't open");
  await dialog.getByLabel("What the customer said").fill("It closes as soon as I tap it.");
  await dialog.getByLabel("Priority").selectOption("High");
  await dialog.getByLabel("Assignee").selectOption("Theo Banerjee");
  await dialog.getByRole("button", { name: "Add ticket" }).click();

  await expect(dialog).toBeHidden();
  await expect(page.getByText(/added for Ines Moreau/)).toBeVisible();
  await page.reload();
  const row = page.locator("tbody tr").first();
  for (const text of ["Oven timer app won't open", "Bluebird Bakery", "High", "New", "Theo Banerjee", "Today"]) {
    await expect(row).toContainText(text);
  }
});
