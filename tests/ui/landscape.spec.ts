import { test, expect } from "@playwright/test";

test("湖畔小屋跟隨主題並尊重減少動態效果偏好", async ({ page }) => {
  await page.goto("/login");
  const scene = page.locator("main svg").filter({ has: page.locator("ellipse") });
  const moon = scene.locator('path[fill="var(--moon)"]');
  const theme = page.getByRole("radiogroup", { name: "外觀主題" });
  await expect(scene).toBeVisible();
  await theme.getByRole("radio", { name: "淺色" }).check();
  await expect(moon).toHaveCSS("opacity", "0");
  await theme.getByRole("radio", { name: "深色" }).check();
  await expect(moon).toHaveCSS("opacity", "1");
  await scene.click();
  await expect(scene).not.toHaveAttribute("data-cabin", "");
  expect(await scene.evaluate((svg) => svg.getAnimations({ subtree: true }).length)).toBe(0);
  await theme.getByRole("radio", { name: "跟隨系統" }).check();
  await page.emulateMedia({ colorScheme: "light" });
  await expect(moon).toHaveCSS("opacity", "0");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(moon).toHaveCSS("opacity", "1");
});

test("小屋分層互動、離開復位及觸控漣漪", async ({ page, isMobile }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/login");
  const scene = page.locator("main svg").filter({ has: page.locator("ellipse") });
  await expect(scene).toBeVisible();
  const box = await scene.boundingBox();
  if (!box) throw new Error("找不到小屋插畫");
  const position = { x: box.width / 2, y: box.height * 0.81 };
  if (isMobile) {
    await scene.tap({ position });
  } else {
    await scene.hover({ position: { x: box.width * 0.38, y: box.height / 2 } });
    await expect(scene).toHaveAttribute("data-cabin", "");
    await expect(scene).toHaveCSS("--x", /^-/);
    await scene.hover({ position });
  }
  await expect.poll(() => scene.locator("ellipse").first().evaluate(
    (node) => node.getAnimations().length,
  )).toBeGreaterThan(0);
  await page.mouse.move(0, 0);
  await expect(scene).not.toHaveAttribute("data-cabin", "");
  await expect(scene).toHaveCSS("--x", "0");
  await expect(page.getByLabel("用戶名或電子郵件", { exact: true })).toBeEditable();
});
