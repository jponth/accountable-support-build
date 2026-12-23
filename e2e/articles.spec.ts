import { expect, test } from "@playwright/test";

test("finds an article and shows its linked tickets", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Knowledge base" }).click();
  await expect(page).toHaveTitle("Knowledge base | Accountable Support");
  const cards = page.getByRole("main").getByRole("listitem");
  expect(await cards.count()).toBeGreaterThanOrEqual(15);

  await page.getByRole("searchbox").pressSequentially("wi-fi");
  const wifi = cards.filter({ hasText: "Fix a slow or dropping Wi-Fi connection" });
  await expect(cards.filter({ hasText: "Reset a password" })).toHaveCount(0);
  const count = Number.parseInt((await wifi.getByText(/^\d+ tickets?$/).textContent())!);
  expect(count).toBeGreaterThan(0);
  await page.reload();
  await expect(page.getByRole("searchbox")).toHaveValue("wi-fi");

  await wifi.getByRole("link").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Wi-Fi/);
  await expect(page.getByRole("region", { name: /Linked tickets/ }).getByRole("listitem")).toHaveCount(count);
});

test("writes an article and edits it, and the changes are still there after a refresh", async ({
  page,
}) => {
  await page.goto("/articles");
  await page.getByRole("button", { name: "New article" }).click();
  await page.getByLabel("Title").fill("Clean the till screen");
  // Nothing is added until the form is filled in.
  await page.getByRole("button", { name: "Add article" }).click();
  await expect(page.getByRole("heading", { name: "New article" })).toBeVisible();

  await page.getByLabel("Category").fill("Tills");
  await page.getByLabel("Article").fill("1. Turn it off.\n2. Wipe it.");
  await page.getByRole("button", { name: "Add article" }).click();
  await expect(page.getByRole("heading", { name: "Clean the till screen" })).toBeVisible();
  await expect(page.getByText("No tickets are linked to this article yet.")).toBeVisible();

  await page.getByRole("button", { name: "Edit" }).click();
  await page.getByLabel("Article").fill("Use a dry cloth.");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Use a dry cloth.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Use a dry cloth.")).toBeVisible();

  await page.getByRole("link", { name: "Knowledge base" }).first().click();
  await expect(page.getByRole("region", { name: "Tills" })).toContainText("Clean the till screen");
});
