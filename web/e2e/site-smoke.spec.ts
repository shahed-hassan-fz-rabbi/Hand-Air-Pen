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
  "/auth/reset-password",
  "/workspace",
  "/account",
  "/account/workspaces",
  "/invite/accept",
  "/offline",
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
  const menuButton = page.getByLabel("Open site navigation");
  const menuButtonBounds = await menuButton.boundingBox();
  expect(menuButtonBounds?.width).toBeGreaterThanOrEqual(44);
  expect(menuButtonBounds?.height).toBeGreaterThanOrEqual(44);
  await menuButton.click();
  const openedNav = page.getByRole("navigation", { name: "Mobile navigation" });
  const templateLinkBounds = await openedNav.getByRole("link", { name: "Templates" }).boundingBox();
  expect(templateLinkBounds?.height).toBeGreaterThanOrEqual(44);
  await openedNav.getByRole("link", { name: "Templates" }).click();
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

test("workspace, board, and classroom start controls fit phone through desktop widths", async ({ page }, testInfo) => {
  const viewports = [
    { width: 320, height: 780 },
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 844, height: 390 },
    { width: 1024, height: 768 },
    { width: 1440, height: 900 },
  ];
  for (const { width, height } of viewports) {
    await page.setViewportSize({ width, height });

    await page.goto("/workspace");
    await expect(page.getByRole("heading", { name: "Your workspace" })).toBeVisible();
    await expect(page.getByRole("button", { name: /^(New|New board)$/ })).toBeVisible();
    if ([320, 768, 1440].includes(width)) await page.screenshot({ path: testInfo.outputPath(`workspace-${width}.png`) });

    await page.goto("/board/new");
    await expect(page).toHaveURL(/\/board\/[a-f0-9-]+$/i);
    const tools = page.getByRole("toolbar", { name: "Whiteboard tools" });
    await expect(tools).toBeVisible();
    await expect(tools.getByRole("button", { name: "Pen, P" })).toBeVisible();
    const boardLayout = await page.evaluate(() => {
      const selectors = [".board-shell > header", ".board-header-actions", ".board-tools"];
      return selectors.map((selector) => {
        const element = document.querySelector<HTMLElement>(selector);
        if (!element) return { selector, left: 0, right: 0, clientWidth: 0, scrollWidth: 0, missing: true };
        const rect = element.getBoundingClientRect();
        return { selector, left: rect.left, right: rect.right, clientWidth: element.clientWidth, scrollWidth: element.scrollWidth, overflowX: getComputedStyle(element).overflowX, missing: false };
      });
    });
    for (const layout of boardLayout) {
      expect(layout.missing, `${layout.selector} should exist at ${width}px`).toBe(false);
      expect(layout.left, `${layout.selector} should start in the viewport at ${width}px`).toBeGreaterThanOrEqual(-1);
      expect(layout.right, `${layout.selector} should end in the viewport at ${width}px`).toBeLessThanOrEqual(width + 1);
    }
    const headerActions = boardLayout.find((layout) => layout.selector === ".board-header-actions");
    if (headerActions && headerActions.scrollWidth > headerActions.clientWidth + 1) {
      expect(["auto", "scroll"], `board actions should be reachable by scrolling at ${width}px`).toContain(headerActions.overflowX);
    }
    if ([320, 768, 1440].includes(width)) await page.screenshot({ path: testInfo.outputPath(`board-${width}.png`) });

    await page.goto("/classroom/new");
    await expect(page.getByRole("heading", { name: "Start a live class" })).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Display name" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Start classroom" })).toBeVisible();
    const documentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(documentWidth, `classroom start should not overflow at ${width}px`).toBeLessThanOrEqual(width + 1);
    if (width === 320) await page.screenshot({ path: testInfo.outputPath("classroom-start-320.png") });
  }
});
