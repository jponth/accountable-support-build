import { expect, test } from "@playwright/test";

test("answers and solves a ticket, and it's all still there after a refresh", async ({ page }) => {
  await page.goto("/?status=New&assignee=unassigned&sort=number&direction=asc");
  const row = page.locator("tbody tr").first();
  const subject = await row.getByRole("link").innerText();
  // Anywhere on the row opens the ticket.
  const status = (await row.getByText("New", { exact: true }).boundingBox())!;
  await page.mouse.click(status.x + 5, status.y + 5);
  await expect(page.getByRole("heading", { name: subject })).toBeVisible();

  const conversation = page.getByRole("region", { name: "Conversation" });
  const entries = conversation.getByRole("listitem");
  await expect(entries).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Add reply" })).toBeDisabled();

  await page.getByLabel("Assignee").selectOption("Rosa Lindgren");
  await expect(entries.last()).toContainText("Assigned to Rosa Lindgren");
  await expect(page.getByText("Not yet")).toHaveCount(2);

  const steps = [
    { kind: "Internal note", button: "Add note", text: "Same as last week's outage.", notYet: 2 },
    { kind: "Reply", button: "Add reply", text: "Hi,\n\nPlease try again now.", notYet: 1 },
    { kind: "Customer's answer", button: "Add answer", text: "That works, thank you.", notYet: 1 },
  ];
  for (const { kind, button, text, notYet } of steps) {
    await page.getByRole("button", { name: kind }).click();
    await page.getByRole("textbox", { name: kind }).fill(text);
    await page.getByRole("button", { name: button }).click();
    await expect(entries.last()).toContainText(text);
    await expect(page.getByText("Not yet")).toHaveCount(notYet);
  }

  await page.getByLabel("Priority").selectOption("Urgent");
  await expect(entries.last()).toContainText("to Urgent");
  await page.getByLabel("Status").selectOption("Solved");
  await expect(entries.last()).toContainText("Status changed from New to Solved");
  await expect(page.getByText("Not yet")).toHaveCount(0);

  const before = await entries.allTextContents();
  await page.reload();
  await expect(entries).toHaveText(before);
  await expect(page.getByLabel("Status")).toHaveValue("Solved");
  await expect(page.getByLabel("Priority")).toHaveValue("Urgent");

  // Back to the same view of the list, which the ticket has now left.
  await page.getByRole("link", { name: "All tickets" }).click();
  await expect(page.getByLabel("Assignee")).toHaveValue("unassigned");
  await expect(page.getByRole("link", { name: subject, exact: true })).toHaveCount(0);
});
