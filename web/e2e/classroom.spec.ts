import { test, expect, type WebSocketRoute } from "@playwright/test";

test.skip(!process.env.LIVEKIT_URL, "Set local LIVEKIT_* development variables to run the LiveKit integration test.");

test("host and guest join a local LiveKit room, sync vector edits and chat, then end the room", async ({ browser, baseURL }) => {
  if (!baseURL) throw new Error("Playwright baseURL is required.");
  const hostContext = await browser.newContext({ permissions: ["clipboard-read", "clipboard-write"] });
  const guestContext = await browser.newContext();
  const host = await hostContext.newPage();
  const guest = await guestContext.newPage();
  let guestSignal: WebSocketRoute | undefined;
  try {
    const installSyntheticDisplayCapture = async (page: typeof host) => page.addInitScript(() => {
      const mediaDevices = navigator.mediaDevices;
      Object.defineProperty(mediaDevices, "getDisplayMedia", {
        configurable: true,
        value: async () => {
          const canvas = document.createElement("canvas");
          canvas.width = 1280;
          canvas.height = 720;
          const context = canvas.getContext("2d");
          if (context) {
            const gradient = context.createLinearGradient(0, 0, 1280, 720);
            gradient.addColorStop(0, "#173c45");
            gradient.addColorStop(1, "#269c93");
            context.fillStyle = gradient;
            context.fillRect(0, 0, 1280, 720);
          }
          const stream = canvas.captureStream(15);
          const paint = () => {
            if (!context) return;
            context.fillStyle = "white";
            context.font = "bold 48px sans-serif";
            context.fillText("Simulated shared screen", 64, 120);
            context.fillStyle = "#f5b74d";
            context.fillRect(64 + Math.floor(Date.now() / 80) % 900, 180, 36, 36);
            const track = stream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack | undefined;
            track?.requestFrame?.();
          };
          paint();
          window.setInterval(paint, 100);
          (window as Window & { __likhioSyntheticScreen?: MediaStream }).__likhioSyntheticScreen = stream;
          return stream;
        },
      });
    });
    await installSyntheticDisplayCapture(host);
    await installSyntheticDisplayCapture(guest);
    await hostContext.grantPermissions(["clipboard-read", "clipboard-write", "camera", "microphone"], { origin: baseURL });
    await host.goto(`${baseURL}/classroom/new`);
    await host.getByRole("textbox", { name: "Display name" }).fill("Teacher QA");
    const createdRoom = host.waitForResponse((response) => response.url().endsWith("/api/classrooms") && response.request().method() === "POST");
    await host.getByRole("button", { name: "Start classroom" }).click();
    const hostResponse = await createdRoom;
    expect(hostResponse.ok()).toBe(true);
    const roomData = await hostResponse.json() as { room: string };
    await expect(host.getByRole("button", { name: "End for everyone" })).toBeVisible();
    await expect(host.getByAltText("QR code for joining this live classroom")).toBeVisible();
    await host.getByRole("button", { name: "Copy invite" }).click();
    await expect(host.getByText("Meeting link copied")).toBeVisible();
    const inviteLink = new URL(`/classroom/${roomData.room}`, baseURL).toString();

    await guest.goto(inviteLink);
    await guest.routeWebSocket(/127\.0\.0\.1:7880/, (socket) => {
      if (!guestSignal) guestSignal = socket;
      socket.connectToServer();
    });
    await guest.getByRole("textbox", { name: "Display name" }).fill("Student QA");
    const joinedRoom = guest.waitForResponse((response) => response.url().includes(`/api/classrooms/${roomData.room}/join`) && response.request().method() === "POST");
    await guest.getByRole("button", { name: "Join classroom" }).click();
    expect((await joinedRoom).ok()).toBe(true);
    await expect(guest.getByText("Connecting to the presenter’s board…")).toHaveCount(0);
    await expect(host.getByText("Student QA · you")).toHaveCount(0);
    await expect(host.getByText("Student QA").first()).toBeVisible();
    await expect(guest.getByRole("button", { name: "pen tool" })).toBeEnabled();

    await host.getByRole("button", { name: "Drawing on" }).click();
    await expect(guest.getByRole("button", { name: "pen tool" })).toBeDisabled();
    await host.getByRole("button", { name: "Drawing off" }).click();
    await expect(guest.getByRole("button", { name: "pen tool" })).toBeEnabled();

    await host.getByRole("button", { name: "Turn on microphone" }).click();
    await expect(host.getByRole("button", { name: "Mute microphone" })).toBeVisible();
    await host.getByRole("button", { name: "Turn on camera" }).click();
    await expect(host.getByRole("button", { name: "Turn off camera" })).toBeVisible();
    await expect.poll(() => guest.getByRole("complementary").locator("video").evaluate((element) => (element as HTMLVideoElement).readyState), { timeout: 15_000 }).toBeGreaterThan(1);
    await expect.poll(() => guest.getByRole("complementary").locator("audio").evaluateAll((elements) => elements.some((element) => Boolean((element as HTMLAudioElement).srcObject))), { timeout: 15_000 }).toBe(true);

    // Synthetic display stream exercises LiveKit publication, remote playback,
    // presenter switching, and the browser-ended track recovery path.
    await host.getByRole("button", { name: "Share screen" }).click();
    await expect(host.getByRole("button", { name: "Stop sharing screen" })).toBeVisible();
    await expect(guest.locator('[aria-label="Screen shared by Teacher QA"]')).toBeVisible();
    await expect.poll(() => guest.locator('[aria-label="Screen shared by Teacher QA"] video').evaluate((video) => (video as HTMLVideoElement).readyState), { timeout: 15_000 }).toBeGreaterThan(1);
    await guest.getByRole("button", { name: "Share screen" }).click();
    await expect(host.getByLabel("Choose screen presenter")).toBeVisible();
    await host.getByLabel("Choose screen presenter").selectOption({ label: "Student QA" });
    await expect(host.locator('[aria-label="Screen shared by Student QA"]')).toBeVisible();
    await expect.poll(() => host.locator('[aria-label="Screen shared by Student QA"] video').evaluate((video) => (video as HTMLVideoElement).readyState), { timeout: 15_000 }).toBeGreaterThan(1);
    await host.screenshot({ path: "test-results/e2e/classroom-screen-share-desktop.png" });
    await guest.setViewportSize({ width: 390, height: 844 });
    await guest.screenshot({ path: "test-results/e2e/classroom-screen-share-mobile-viewport.png" });
    await guest.setViewportSize({ width: 1280, height: 720 });
    await guest.evaluate(() => {
      const track = (window as Window & { __likhioSyntheticScreen?: MediaStream }).__likhioSyntheticScreen?.getVideoTracks()[0];
      track?.stop();
      track?.dispatchEvent(new Event("ended")); // Playwright fakes getDisplayMedia; emulate browser picker ending capture.
    });
    await expect(guest.getByRole("button", { name: "Share screen" })).toBeVisible();
    await expect(host.locator('[aria-label="Screen shared by Student QA"]')).toHaveCount(0);
    await expect(host.locator('[aria-label="Screen shared by Teacher QA"]')).toBeVisible();
    await host.getByRole("button", { name: "Stop sharing screen" }).click();
    await expect(guest.locator('[aria-label="Screen shared by Teacher QA"]')).toHaveCount(0);

    const canvas = host.locator("canvas").first();
    const bounds = await canvas.boundingBox();
    expect(bounds).not.toBeNull();
    if (!bounds) throw new Error("The classroom canvas did not render.");
    const centerX = bounds.x + bounds.width * 0.58;
    const centerY = bounds.y + bounds.height * 0.54;
    await host.mouse.move(centerX, centerY);
    await host.mouse.down();
    await host.mouse.move(centerX + 110, centerY + 58, { steps: 6 });
    await host.mouse.up();
    const guestBoard = guest.getByRole("link", { name: "Saved board" });
    const savedBoardPath = await guestBoard.getAttribute("href");
    expect(savedBoardPath).toMatch(/^\/board\//);
    const boardId = savedBoardPath!.split("/").pop();
    await expect.poll(() => guest.evaluate(async (id) => {
      const request = indexedDB.open("likhio-local-workspace", 1);
      const database = await new Promise<IDBDatabase>((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
      const transaction = database.transaction("boards", "readonly");
      const get = transaction.objectStore("boards").get(id as string);
      const record = await new Promise<{ document?: { items?: unknown[] } }>((resolve, reject) => { get.onsuccess = () => resolve(get.result); get.onerror = () => reject(get.error); });
      return record?.document?.items?.length ?? 0;
    }, boardId), { timeout: 15_000 }).toBeGreaterThan(0);

    const guestCanvas = guest.locator("canvas").first();
    const guestBounds = await guestCanvas.boundingBox();
    expect(guestBounds).not.toBeNull();
    if (!guestBounds) throw new Error("The guest classroom canvas did not render.");
    const guestX = guestBounds.x + guestBounds.width * 0.64;
    const guestY = guestBounds.y + guestBounds.height * 0.62;
    await guest.mouse.move(guestX, guestY);
    await guest.mouse.down();
    await guest.mouse.move(guestX + 86, guestY + 46, { steps: 5 });
    await guest.mouse.up();
    const hostBoardPath = await host.getByRole("link", { name: "Saved board" }).getAttribute("href");
    const hostBoardId = hostBoardPath!.split("/").pop();
    await expect.poll(() => host.evaluate(async (id) => {
      const request = indexedDB.open("likhio-local-workspace", 1);
      const database = await new Promise<IDBDatabase>((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
      const get = database.transaction("boards", "readonly").objectStore("boards").get(id as string);
      const record = await new Promise<{ document?: { items?: unknown[] } }>((resolve, reject) => { get.onsuccess = () => resolve(get.result); get.onerror = () => reject(get.error); });
      return record?.document?.items?.length ?? 0;
    }, hostBoardId), { timeout: 15_000 }).toBeGreaterThan(1);

    await host.getByRole("textbox", { name: "Message to the class" }).fill("Vector update received?");
    await host.getByRole("button", { name: "Send message" }).click();
    await expect(guest.getByText("Vector update received?")).toBeVisible();
    await guest.getByRole("button", { name: "Raise hand" }).click();
    await expect(host.getByText("✋")).toBeVisible();

    if (!guestSignal) throw new Error("The guest LiveKit signaling connection was not intercepted for the reconnect test.");
    await guestSignal.close({ code: 1011, reason: "simulated short network interruption" });
    await host.mouse.move(centerX + 16, centerY + 112);
    await host.mouse.down();
    await host.mouse.move(centerX + 106, centerY + 158, { steps: 5 });
    await host.mouse.up();
    await expect(guest.getByText("Connected · recovered")).toBeVisible({ timeout: 30_000 });
    await expect.poll(() => guest.evaluate(async (id) => {
      const request = indexedDB.open("likhio-local-workspace", 1);
      const database = await new Promise<IDBDatabase>((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
      const get = database.transaction("boards", "readonly").objectStore("boards").get(id as string);
      const record = await new Promise<{ document?: { items?: unknown[] } }>((resolve, reject) => { get.onsuccess = () => resolve(get.result); get.onerror = () => reject(get.error); });
      return record?.document?.items?.length ?? 0;
    }, boardId), { timeout: 15_000 }).toBeGreaterThan(2);

    await host.getByRole("button", { name: "Remove Student QA" }).click();
    await expect(guest.getByText("Disconnected")).toBeVisible();

    await host.getByRole("button", { name: "End for everyone" }).click();
    await expect(host.getByRole("button", { name: "Start classroom" })).toBeVisible();
  } finally {
    await guestContext.close();
    await hostContext.close();
  }
});
