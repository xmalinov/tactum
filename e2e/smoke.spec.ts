import { expect, test, type Page } from "@playwright/test";

async function expectPersisted(page: Page, fragment: string) {
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("tactum.settings") ?? ""))
    .toContain(fragment);
}

test("starts and stops with the button and Space", async ({ page }) => {
  await page.goto("./");
  const start = page.getByRole("button", { name: "Start metronome" });
  await expect(start).toBeVisible();

  await start.click();
  await expect(page.getByRole("button", { name: "Stop metronome" })).toBeVisible();
  await page.getByRole("button", { name: "Stop metronome" }).click();
  await expect(start).toBeVisible();

  await page.getByRole("slider", { name: "Tempo BPM" }).focus();
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: "Stop metronome" })).toBeVisible();
  await page.keyboard.press("Space");
  await expect(start).toBeVisible();
});

test("changes BPM and meter and restores them after reload", async ({ page }) => {
  await page.goto("./");
  const wheel = page.getByRole("slider", { name: "Tempo BPM" });
  await wheel.focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".bpm-number")).toHaveText("121");

  await page.getByRole("button", { name: /^Time signature/ }).click();
  await page.getByRole("menuitemradio", { name: "3/4", exact: true }).click();
  await expect(page.locator(".beat-orb")).toHaveCount(3);
  await expect(page.getByRole("button", { name: "Time signature, 3/4" })).toBeVisible();
  await expectPersisted(page, '"bpm":121');

  await page.reload();
  await expect(page.locator(".bpm-number")).toHaveText("121");
  await expect(page.locator(".beat-orb")).toHaveCount(3);
  await expect(page.getByRole("button", { name: "Time signature, 3/4" })).toBeVisible();
});

test("selects a grouped meter and arms the practice timer", async ({ page }) => {
  await page.goto("./");

  await page.getByRole("button", { name: /^Time signature/ }).click();
  await page.getByRole("menuitemradio", { name: "5/4 2+3", exact: true }).click();
  await expect(page.locator(".beat-orb")).toHaveCount(5);
  await expect(page.getByRole("button", { name: "Beat 3: strong" })).toBeVisible();

  await page.getByRole("button", { name: "Practice timer, Off" }).click();
  const dialog = page.getByRole("dialog", { name: "Practice timer" });
  await dialog.locator('input[type="range"]').fill("30");
  await expect(page.getByRole("button", { name: "Practice timer, 30 min" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("switches language and adjusts timbre, volume and mute", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Language: EN" }).click();

  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  await expect(page.getByRole("button", { name: "Запустить метроном" })).toBeVisible();

  await page.getByRole("button", { name: "Тембр, Дерево" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();

  await dialog.getByRole("button", { name: "Импульс" }).click();
  await dialog.locator('input[type="range"]').fill("40");
  await dialog.getByRole("button", { name: "Без звука" }).click();
  await expect(dialog.getByRole("button", { name: "Выключен" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("selects the sample timbre, loads both click files and restores it after reload", async ({
  page,
}) => {
  const wavResponses: string[] = [];
  page.on("response", (response) => {
    if (response.url().endsWith(".wav")) wavResponses.push(`${response.status()} ${response.url()}`);
  });

  await page.goto("./");
  await page.getByRole("button", { name: "Sound timbre, Wood" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Sample", exact: true }).click();
  await expect(page.getByRole("button", { name: "Sound timbre, Sample" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expectPersisted(page, '"soundType":"sample"');

  await page.reload();
  await expect(page.getByRole("button", { name: "Sound timbre, Sample" })).toBeVisible();

  await page.getByRole("button", { name: "Start metronome" }).click();
  await expect(page.getByRole("button", { name: "Stop metronome" })).toBeVisible();
  await expect.poll(() => wavResponses.length).toBe(2);
  expect(wavResponses.every((entry) => entry.startsWith("200 "))).toBe(true);
  expect(wavResponses.some((entry) => entry.endsWith("/tactum/audio/PrimaryClick.wav"))).toBe(true);
  expect(wavResponses.some((entry) => entry.endsWith("/tactum/audio/SecondaryClick.wav"))).toBe(true);
  await page.getByRole("button", { name: "Stop metronome" }).click();
});

test("registers a service worker and loads offline after the first visit", async ({
  page,
  context,
}) => {
  await page.goto("./");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);

  await context.setOffline(true);
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByRole("button", { name: "Start metronome" })).toBeVisible();
  await context.setOffline(false);
});
