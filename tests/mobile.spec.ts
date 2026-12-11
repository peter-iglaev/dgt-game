import { expect, test, type Page } from "@playwright/test";

async function noHorizontalScroll(page: Page) {
  const { sw, iw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  expect(sw).toBeLessThanOrEqual(iw);
}

test("home fits the phone screen", async ({ page }, info) => {
  await page.goto("/#/");
  await expect(page.getByText("Exam readiness")).toBeVisible();
  await noHorizontalScroll(page);
  // The Drive button must be visible without scrolling.
  const btn = page.getByRole("button", { name: /Drive/ });
  await expect(btn).toBeInViewport();
  await page.screenshot({ path: `test-results/home-${info.project.name}.png` });
});

test("game canvas fills the screen and runs", async ({ page }, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto("/#/run");
  await page.getByRole("button", { name: "Let's go" }).click();
  const canvas = page.locator("canvas");
  await expect(canvas).toBeVisible();
  const box = (await canvas.boundingBox())!;
  const vp = page.viewportSize()!;
  expect(Math.round(box.width)).toBe(Math.min(vp.width, 480));
  expect(box.height).toBeGreaterThan(vp.height * 0.9);
  await page.waitForTimeout(4000);
  await page.screenshot({ path: `test-results/game-${info.project.name}.png` });
  // swipe right
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 80, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `test-results/game2-${info.project.name}.png` });
  await noHorizontalScroll(page);
  expect(errors).toEqual([]);
});

test("results screen after quitting", async ({ page }) => {
  await page.goto("/#/run");
  await page.getByRole("button", { name: "Let's go" }).click();
  await page.waitForTimeout(800);
  await page.getByRole("button", { name: "Pause" }).click();
  await page.getByRole("button", { name: "End run" }).click();
  await expect(page.getByText("Run result")).toBeVisible();
  await noHorizontalScroll(page);
});
