import { expect, test } from "@playwright/test";

test("shows a new ticket's time left for its priority", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New ticket" }).click();
  const dialog = page.getByRole("dialog", { name: "New ticket" });
  await dialog.getByRole("combobox", { name: "Customer" }).selectOption({ label: "Sam Carter, Harbor & Pine" });
  await dialog.getByLabel("Subject").fill("Card machine is offline");
  await dialog.getByLabel("What the customer said").fill("Nobody can pay.");
  await dialog.getByLabel("Priority").selectOption("Urgent");
  await dialog.getByRole("button", { name: "Add ticket" }).click();

  const row = page.locator("tbody tr").filter({ hasText: "Card machine is offline" });
  await expect(row).toContainText(/(1h|59m) left/);
  await expect(row).toContainText(/(4h|3h 59m) left/);

  // The ticket's own page shows them too, and follows what happens to the ticket.
  await row.getByRole("link", { name: "Card machine is offline" }).click();
  const targets = page.getByRole("region", { name: "Targets" }).getByRole("definition");
  await expect(targets).toHaveText([/^(1h|59m) left$/, /^(4h|3h 59m) left$/]);
  await page.getByLabel("Priority").selectOption("Low");
  await expect(targets).toHaveText([/^(1d|23h 59m) left$/, /^(7d|6d 23h) left$/]);
  await page.getByLabel("Assignee").selectOption("Rosa Lindgren");
  await page.getByRole("textbox", { name: "Reply" }).fill("We're looking into it.");
  await page.getByRole("button", { name: "Add reply" }).click();
  await expect(targets).toHaveText(["Met", /^(7d|6d 23h) left$/]);
});

test("filters to breached tickets, and keeps the filter after a refresh", async ({ page }) => {
  await page.goto("/");
  const rows = page.locator("tbody tr");
  const breached = page.getByRole("button", { name: "Breached" });
  await expect(rows.first()).toBeVisible();
  const all = await rows.count();
  await breached.click();
  await expect(rows.filter({ hasNotText: "Breached" })).toHaveCount(0);
  const found = await rows.count();
  expect(found).toBeGreaterThan(0);
  expect(found).toBeLessThan(all);

  await page.reload();
  await expect(breached).toHaveAttribute("aria-pressed", "true");
  await expect(rows).toHaveCount(found);
});
