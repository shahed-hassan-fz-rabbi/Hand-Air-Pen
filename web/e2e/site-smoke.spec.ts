import { test, expect } from "@playwright/test";

const siteRoutes = [
  "/",
  "/features",
  "/solutions",
  "/education",
  "/templates",
  "/pricing",
  "/download",
  "/about",
  "/contact",
  "/help",
  "/auth/sign-in",
  "/auth/sign-up",
  "/auth/forgot-password",
  "/workspace",
  "/classroom/new",
];

test("main website routes render without horizontal overflow across screen sizes", async ({ page }, testInfo) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: width < 600 ? 780 : 900 });
    for (const route of siteRoutes) {
      const response = await page.goto(route);
      expect(response?.status(), `${route} should load at ${width}px`).toBeLessThan(400);
      await expect(page.getByRole("heading", { level: 1 }).first(), `${route} should expose its page heading`).toBeVisible();
      const dimensions = await page.evaluate(() => ({ width: window.innerWidth, content: document.documentElement.scrollWidth }));
      expect(dimensions.content, `${route} should not overflow at ${width}px`).toBeLessThanOrEqual(dimensions.width + 1);
    }
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByLabel("Open site navigation").click();
  await page.getByRole("navigation", { name: "Mobile navigation" }).getByRole("link", { name: "Templates" }).click();
  await expect(page).toHaveURL(/\/templates$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByLabel("Open site navigation").click();
  const mobileNav = page.getByRole("navigation", { name: "Mobile navigation" });
  await expect(mobileNav.getByRole("link", { name: "Sign in" })).toBeVisible();
  await mobileNav.getByRole("link", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/auth\/sign-up$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.screenshot({ path: testInfo.outputPath("homepage-desktop.png"), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: testInfo.outputPath("homepage-mobile.png"), fullPage: true });
  expect(pageErrors).toEqual([]);
});

test("guest board star, trash, restore and permanent-delete confirmation work", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "New board", exact: true }).click();
  await expect(page).toHaveURL(/\/board\/[a-f0-9-]+$/i);

  const title = "Website QA board";
  await page.getByRole("textbox", { name: "Board title" }).fill(title);
  await expect(page.getByText(/Offline Whiteboard Mode.*saved on this device/).first()).toBeVisible();
  await page.goto("/workspace");
  const boardLink = page.getByRole("link", { name: `Open board ${title}` });
  await expect(boardLink).toBeVisible();

  await page.getByRole("button", { name: `Star ${title}` }).click();
  await page.getByRole("navigation", { name: "Board views" }).getByRole("button", { name: "Starred", exact: true }).click();
  await expect(boardLink).toBeVisible();
  await page.getByRole("button", { name: `Move ${title} to trash` }).click();
  await page.getByRole("navigation", { name: "Board views" }).getByRole("button", { name: "Trash", exact: true }).click();

  await page.getByRole("button", { name: `Delete ${title} permanently` }).click();
  const confirmation = page.getByRole("dialog", { name: "Delete this board permanently?" });
  await expect(confirmation).toBeVisible();
  await confirmation.getByRole("button", { name: "Keep board" }).click();
  await expect(confirmation).toBeHidden();
  await expect(page.getByRole("link", { name: `Open board ${title}` })).toBeVisible();

  await page.getByRole("button", { name: `Delete ${title} permanently` }).click();
  await page.getByRole("dialog", { name: "Delete this board permanently?" }).getByRole("button", { name: "Delete permanently" }).click();
  await expect(page.getByRole("heading", { name: "Nothing in the trash" })).toBeVisible();
});
