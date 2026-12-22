import { test, expect, chromium, type BrowserContext, type Page } from "@playwright/test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const shellCache = "likhio-web-shell-v2";
const origin = "http://127.0.0.1:43127";
const requiredOfflineAssets = [
  "/models/hand_landmarker.task",
  "/mediapipe/wasm/vision_wasm_internal.js",
  "/mediapipe/wasm/vision_wasm_internal.wasm",
  "/mediapipe/wasm/vision_wasm_module_internal.js",
  "/mediapipe/wasm/vision_wasm_module_internal.wasm",
];

async function waitForServiceWorker(page: Page) {
  await expect.poll(async () => page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    return registration.active?.state ?? "missing";
  }), { timeout: 60_000 }).toBe("activated");
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller?.scriptURL ?? ""), { timeout: 15_000 }).toContain("/sw.js");
}

async function launchProfile(userDataDir: string): Promise<BrowserContext> {
  return chromium.launchPersistentContext(userDataDir, {
    channel: "msedge",
    headless: true,
    args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
    viewport: { width: 1280, height: 800 },
  });
}

test("installs the production service worker, caches local vision assets, and removes the previous cache", async () => {
  const userDataDir = await mkdtemp(join(tmpdir(), "likhio-sw-install-"));
  let context: BrowserContext | undefined;
  try {
    context = await launchProfile(userDataDir);
    const page = context.pages()[0] ?? await context.newPage();
    await page.goto(`${origin}/icon.svg`);
    await page.evaluate(async () => {
      const previous = await caches.open("likhio-web-shell-v1");
      await previous.put(new Request(new URL("/legacy-cache-entry", location.origin)), new Response("old shell"));
    });

    await page.goto(`${origin}/workspace`);
    await expect(page.getByRole("heading", { name: "Your workspace" })).toBeVisible();
    await waitForServiceWorker(page);

    await expect.poll(() => page.evaluate(async () => caches.keys()), { timeout: 15_000 }).toContain(shellCache);
    await expect.poll(() => page.evaluate(async () => caches.keys()), { timeout: 15_000 }).not.toContain("likhio-web-shell-v1");
    const cachedPaths = await page.evaluate(async (cacheName) => {
      const cache = await caches.open(cacheName);
      return (await cache.keys()).map((request) => new URL(request.url).pathname);
    }, shellCache);
    for (const path of ["/workspace", "/offline", ...requiredOfflineAssets]) {
      expect(cachedPaths, `expected ${path} to be present in the installed shell`).toContain(path);
    }
    expect(cachedPaths.some((path) => path.startsWith("/_next/static/") && path.endsWith(".js"))).toBe(true);
  } finally {
    await context?.close();
    await rm(userDataDir, { recursive: true, force: true });
  }
});

test("reopens and edits a saved guest board after an offline browser restart", async () => {
  const userDataDir = await mkdtemp(join(tmpdir(), "likhio-offline-reopen-"));
  let context: BrowserContext | undefined;
  try {
    context = await launchProfile(userDataDir);
    const page = context.pages()[0] ?? await context.newPage();
    await page.goto(`${origin}/workspace`);
    await waitForServiceWorker(page);
    await page.reload();
    await page.getByRole("button", { name: "New board", exact: true }).click();
    await expect(page).toHaveURL(/\/board\/[a-f0-9-]+$/i);
    await page.getByRole("textbox", { name: "Board title" }).fill("Offline QA Board");

    const canvas = page.locator("canvas").first();
    const bounds = await canvas.boundingBox();
    expect(bounds).not.toBeNull();
    if (!bounds) throw new Error("The whiteboard canvas did not render.");
    const startX = bounds.x + bounds.width * 0.45;
    const startY = bounds.y + bounds.height * 0.45;
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX + 100, startY + 60, { steps: 5 });
    await page.mouse.up();
    await expect(page.getByText("Offline Whiteboard Mode · saved on this device", { exact: true }).first()).toBeVisible();

    await context.grantPermissions(["camera"]);
    await page.getByRole("button", { name: "Start Air Writing and request camera access" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Air Writing is on. Camera frames stay on this device." })).toBeVisible({ timeout: 45_000 });
    await page.getByRole("button", { name: "Stop Air Writing" }).click();

    await context.close();
    context = await launchProfile(userDataDir);
    await context.setOffline(true);
    const offlinePage = context.pages()[0] ?? await context.newPage();
    await offlinePage.goto(`${origin}/workspace`, { waitUntil: "domcontentloaded" });
    await expect(offlinePage.getByRole("heading", { name: "Your workspace" })).toBeVisible();
    const savedBoard = offlinePage.getByRole("link", { name: "Open board Offline QA Board" });
    await expect(savedBoard).toBeVisible();
    await savedBoard.click();
    await expect(offlinePage.getByRole("textbox", { name: "Board title" })).toHaveValue("Offline QA Board");

    await offlinePage.getByRole("textbox", { name: "Board title" }).fill("Offline edit survived");
    await expect(offlinePage.getByText("Offline Whiteboard Mode · saved on this device", { exact: true }).first()).toBeVisible();
    const savedDocument = await offlinePage.evaluate(async () => {
      const database = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open("likhio-local-workspace", 1);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const records = await new Promise<Array<{ title: string; document: { items: unknown[] } }>>((resolve, reject) => {
        const request = database.transaction("boards", "readonly").objectStore("boards").getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      database.close();
      return records.find((record) => record.title === "Offline edit survived")?.document ?? null;
    });
    expect(savedDocument).not.toBeNull();
    expect(savedDocument?.items.length).toBeGreaterThan(0);

    await context.grantPermissions(["camera"], { origin });
    await offlinePage.getByRole("button", { name: "Start Air Writing and request camera access" }).click();
    await expect(offlinePage.getByRole("status").filter({ hasText: "Air Writing is on. Camera frames stay on this device." })).toBeVisible({ timeout: 45_000 });
    await offlinePage.getByRole("button", { name: "Stop Air Writing" }).click();

    await offlinePage.locator("summary[aria-label='Board file actions']").click();
    const downloadPromise = offlinePage.waitForEvent("download");
    await offlinePage.getByRole("button", { name: "Download .likhio" }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/Offline edit survived.*\.likhio$/);

    await context.setOffline(false);
  } finally {
    await context?.close();
    await rm(userDataDir, { recursive: true, force: true });
  }
});
