import { expect, test } from "@playwright/test";

test("keeps the wheel and seven beat targets inside narrow mobile viewports", async ({ page }) => {
  for (const width of [320, 375]) {
    await page.setViewportSize({ width, height: 640 });
    await page.goto("./");
    await page.getByRole("button", { name: /^Time signature/ }).click();
    await page.getByRole("menuitemradio", { name: "7/8", exact: true }).click();

    const bounds = await page.locator(".wheel-container, .beat-orb-btn").evaluateAll((elements) =>
      elements.map((element) => {
        const { left, right } = element.getBoundingClientRect();
        return { left, right };
      }),
    );

    expect(bounds).toHaveLength(8);
    expect(bounds.every(({ left, right }) => left >= 0 && right <= width)).toBe(true);
  }
});

test("fits four timbre options in the tone popover on a 320px screen in Russian", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("./");
  await page.getByRole("button", { name: "Language: EN" }).click();
  await page.getByRole("button", { name: "Тембр, Дерево" }).click();

  const options = page.locator("#tone-popover .tone-option");
  await expect(options).toHaveCount(4);
  const layout = await options.evaluateAll((elements) =>
    elements.map((element) => {
      const rect = element.getBoundingClientRect();
      const popover = element.closest("#tone-popover")!.getBoundingClientRect();
      return {
        clipped: element.scrollWidth > element.clientWidth,
        inside:
          rect.left >= popover.left &&
          rect.right <= popover.right &&
          rect.left >= 0 &&
          rect.right <= window.innerWidth,
      };
    }),
  );
  expect(layout.every((option) => !option.clipped && option.inside)).toBe(true);
});

test("fits four setting cells on a 320px screen in Russian", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("./");
  await page.getByRole("button", { name: "Language: EN" }).click();

  const layout = await page.locator(".setting-cell").evaluateAll((elements) =>
    elements.map((element) => {
      const rect = element.getBoundingClientRect();
      const parts = [...element.querySelectorAll(".setting-label, .setting-value")];
      return {
        clipped: parts.some((part) => part.scrollWidth > part.clientWidth + 1),
        overflowed: parts.some((part) => {
          const partRect = part.getBoundingClientRect();
          return partRect.left < rect.left - 1 || partRect.right > rect.right + 1;
        }),
        inside: rect.left >= 0 && rect.right <= window.innerWidth,
      };
    }),
  );
  expect(layout).toHaveLength(4);
  expect(
    layout.every((cell) => !cell.clipped && !cell.overflowed && cell.inside),
  ).toBe(true);
});

test("fits all meter options on a 320px screen and reaches additive presets", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("./");
  await page.getByRole("button", { name: /^Time signature/ }).click();

  const menu = page.locator("#signature-menu");
  await expect(menu.getByRole("menuitemradio")).toHaveCount(12);
  const fits = await menu.evaluate((element) => {
    const menuRect = element.getBoundingClientRect();
    if (menuRect.left < 0 || menuRect.right > window.innerWidth) return false;
    return [...element.querySelectorAll('[role="menuitemradio"]')].every((option) => {
      const rect = option.getBoundingClientRect();
      return rect.left >= 0 && rect.right <= window.innerWidth;
    });
  });
  expect(fits).toBe(true);

  await menu.getByRole("menuitemradio", { name: "7/8 3+2+2", exact: true }).click();
  await expect(page.locator(".beat-orb")).toHaveCount(7);
  await expect(page.getByRole("button", { name: "Beat 6: strong" })).toBeVisible();
});

test("changes BPM once when the focused wheel receives an arrow key", async ({ page }) => {
  await page.goto("./");
  const wheel = page.getByRole("slider", { name: "Tempo BPM" });

  await wheel.focus();
  await page.keyboard.press("ArrowRight");

  await expect(page.locator(".bpm-number")).toHaveText("121");
});

test("Space toggles playback while the wheel has focus", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("slider", { name: "Tempo BPM" }).focus();
  await page.keyboard.press("Space");

  await expect(page.getByRole("button", { name: "Stop metronome" })).toBeVisible();
});

test("keeps the controls inside a short mobile viewport", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 480 });
  await page.goto("./");

  const positions = await page.evaluate(() => {
    const bounds = (selector: string) => {
      const { top, bottom } = document.querySelector(selector)!.getBoundingClientRect();
      return { top, bottom };
    };
    return {
      wheel: bounds(".wheel-container"),
      controls: bounds(".step-controls"),
      settings: bounds(".settings-panel"),
      transport: bounds(".thumb-zone"),
    };
  });

  expect(positions.controls.top).toBeGreaterThanOrEqual(positions.wheel.top);
  expect(positions.controls.bottom).toBeLessThanOrEqual(positions.wheel.bottom);
  expect(positions.wheel.bottom).toBeLessThanOrEqual(positions.settings.top);
  expect(positions.settings.bottom).toBeLessThanOrEqual(positions.transport.top);
  expect(positions.transport.bottom).toBeLessThanOrEqual(480);
});

test("reflows the three zones into a short landscape viewport", async ({ page }) => {
  for (const viewport of [
    { width: 568, height: 320 },
    { width: 568, height: 480 },
    { width: 568, height: 540 },
    { width: 480, height: 320 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto("./");

    const positions = await page.evaluate(() =>
      [".top-bar", ".wheel-container", ".step-controls", ".settings-panel", ".thumb-zone"].map(
        (selector) => {
          const { left, right, top, bottom } = document
            .querySelector(selector)!
            .getBoundingClientRect();
          return { left, right, top, bottom };
        },
      ),
    );

    expect(positions[0]!.right).toBeLessThanOrEqual(positions[1]!.left);
    expect(positions[2]!.left).toBeGreaterThanOrEqual(positions[1]!.left);
    expect(positions[2]!.right).toBeLessThanOrEqual(positions[1]!.right);
    expect(positions[2]!.top).toBeGreaterThanOrEqual(positions[1]!.top);
    expect(positions[2]!.bottom).toBeLessThanOrEqual(positions[1]!.bottom);
    expect(positions[1]!.bottom).toBeLessThanOrEqual(positions[3]!.top);
    expect(positions[3]!.bottom).toBeLessThanOrEqual(viewport.height);
    expect(positions[1]!.right).toBeLessThanOrEqual(positions[4]!.left);
    expect(
      positions.every(({ left, right, top, bottom }) =>
        left >= 0 &&
        right <= viewport.width &&
        top >= 0 &&
        bottom <= viewport.height,
      ),
    ).toBe(true);
  }
});

test("keeps seven-beat settings inside a narrow, short portrait viewport", async ({ page }) => {
  for (const height of [480, 560]) {
    await page.setViewportSize({ width: 360, height });
    await page.goto("./");
    await page.getByRole("button", { name: /^Time signature/ }).click();
    await page.getByRole("menuitemradio", { name: "7/8", exact: true }).click();

    const positions = await page.evaluate(() =>
      [
        ".beat-orbs-row",
        ".wheel-container",
        ".step-controls",
        ".settings-panel",
        ".thumb-zone",
      ].map((selector) => {
        const { top, bottom } = document.querySelector(selector)!.getBoundingClientRect();
        return { top, bottom };
      }),
    );

    expect(
      positions.every(({ top, bottom }) => top >= 0 && bottom <= height),
    ).toBe(true);
    expect(positions[2]!.top).toBeGreaterThanOrEqual(positions[1]!.top);
    expect(positions[2]!.bottom).toBeLessThanOrEqual(positions[1]!.bottom);
    expect(positions[0]!.bottom).toBeLessThanOrEqual(positions[1]!.top);
    expect(positions[1]!.bottom).toBeLessThanOrEqual(positions[3]!.top);
    expect(positions[3]!.bottom).toBeLessThanOrEqual(positions[4]!.top);
  }
});

test("keeps inactive beat and tick outlines visible against the dark background", async ({ page }) => {
  await page.goto("./");

  await expect(page.locator(".beat-orb--preset-strong")).toHaveCSS(
    "border-top-color",
    "rgba(255, 85, 0, 0.4)",
  );
  await page.getByRole("button", { name: "Beat 1: strong" }).click();
  await page.getByRole("button", { name: "Beat 1: normal" }).click();

  await expect(page.locator(".beat-orb--preset-mute")).toHaveCSS(
    "border-top-color",
    "rgb(74, 74, 84)",
  );
  await expect(page.locator(".wheel-track")).toHaveCSS("stroke", "rgb(92, 92, 102)");
  await expect(page.locator(".wheel-tick--major:not(.wheel-tick--passed)").first()).toHaveCSS(
    "stroke",
    "rgb(110, 110, 122)",
  );
  await expect(
    page.locator(".wheel-tick:not(.wheel-tick--major):not(.wheel-tick--passed)").first(),
  ).toHaveCSS(
    "stroke",
    "rgb(63, 63, 72)",
  );
});

test("shows the wheel focus ring only for keyboard focus", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  const wheel = page.locator(".wheel-svg");

  await wheel.focus();
  await page.keyboard.press("ArrowRight");
  await expect(wheel).toHaveCSS("outline-color", "rgb(255, 85, 0)");
  await wheel.blur();

  const box = (await wheel.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + 10);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 12, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();

  await expect(wheel).toHaveCSS("outline-style", "none");
});

test("hides tap animation when reduced motion is requested", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  await page.getByRole("button", { name: "Tap tempo" }).click();

  await expect(page.locator(".tap-ripple")).toHaveCSS("display", "none");
});
