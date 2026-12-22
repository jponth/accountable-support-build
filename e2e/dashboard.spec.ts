import { expect, type Page, test } from "@playwright/test";

const raised = (page: Page) =>
  page.locator("dt", { hasText: "Tickets raised" }).locator("xpath=following-sibling::dd[1]");

test("draws every chart from the sample data", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(page).toHaveTitle("Dashboard | Accountable Support");

  const bars = (title: string) => page.getByRole("region", { name: title }).locator(".recharts-bar-rectangle path");
  await expect.poll(() => bars("Tickets by week").count()).toBeGreaterThan(20);
  // A median and a target for each of the four priorities.
  await expect(bars("Time to first reply")).toHaveCount(8);
  await expect(bars("Time to solve")).toHaveCount(8);
  await expect.poll(() => bars("SLA breaches").count()).toBeGreaterThan(3);
  await expect(page.getByRole("region", { name: "Satisfaction score" }).locator(".recharts-area-curve")).toBeVisible();

  await page.getByRole("region", { name: "Tickets by week" }).locator(".recharts-surface").hover();
  await expect(page.getByText(/^Week of/)).toBeVisible();
});

test("counts a new ticket", async ({ page }) => {
  await page.goto("/dashboard");
  const before = Number(await raised(page).textContent());
  expect(before).toBeGreaterThan(100);

  await page.getByRole("link", { name: "Tickets" }).click();
  await page.getByRole("button", { name: "New ticket" }).click();
  const dialog = page.getByRole("dialog", { name: "New ticket" });
  await dialog.getByRole("combobox", { name: "Customer" }).selectOption({ label: "Ines Moreau, Bluebird Bakery" });
  await dialog.getByLabel("Subject").fill("Order printer is offline");
  await dialog.getByLabel("What the customer said").fill("Nothing has printed since noon.");
  await dialog.getByRole("button", { name: "Add ticket" }).click();
  await expect(dialog).toBeHidden();

  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(raised(page)).toHaveText(String(before + 1));
});
