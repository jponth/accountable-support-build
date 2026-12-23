import { expect, test } from "@playwright/test";

test("a customer rates a solved ticket, and the rating shows in the ticket list", async ({ page }) => {
  await page.goto("/?status=Solved");
  const link = page.getByRole("link", { name: "Rating page" }).first();
  const number = (await page.locator("tbody tr", { has: link }).first().locator("td").first().textContent())!;

  const opened = page.waitForEvent("popup");
  await link.click();
  const customer = await opened;
  await expect(customer.getByRole("heading", { name: "How did we do?" })).toBeVisible();
  await expect(customer.getByText(number)).toBeVisible();
  await customer.getByText("Good", { exact: true }).click();
  await customer.getByLabel("Comment (optional)").fill("Sorted before lunch, thank you");
  await customer.getByRole("button", { name: "Send rating" }).click();
  await expect(customer.getByRole("heading", { name: "Thank you for your rating" })).toBeVisible();
  await customer.reload();
  await expect(customer.getByRole("img", { name: "Rated 4 out of 5" })).toBeVisible();

  await page.reload();
  const row = page.locator("tbody tr").filter({ has: page.getByText(number, { exact: true }) });
  await expect(row.getByRole("img", { name: "Rated 4 out of 5" })).toBeVisible();
  await expect(row).toContainText("Sorted before lunch, thank you");
});
