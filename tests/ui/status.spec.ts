import { expect, test } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";

for (const [route, code, title] of [
  ["/missing/page", 404, "找不到這個頁面"],
  ["/403", 403, "沒有存取權限"],
] as const) {
  test(`${code} 狀態碼、標題及鍵盤返回首頁`, async ({ page }) => {
    const response = await page.goto(route);
    expect(response?.status()).toBe(code);
    await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName(`${code} ${title}`);
    await expect(page.getByRole("main")).toBeInViewport();
    const home = page.getByRole("link", { name: "回到首頁" });
    await page.keyboard.press("Tab");
    await expect(home).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      await page.evaluate(() => innerWidth),
    );
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(violations.map((v) => v.id)).toEqual([]);
    await home.press("Enter");
    await expect(page).toHaveURL("/");
  });
}

test("錯誤頁插畫支援觸控、指標及減少動態效果", async ({ page, isMobile }) => {
  await page.goto("/404");
  const scene = page.getByRole("main").locator("svg").filter({ has: page.locator("ellipse") });
  await scene.click();
  const animations = () => scene.evaluate((svg) => svg.getAnimations({ subtree: true }).length);
  expect(await animations()).toBe(0);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const size = await scene.boundingBox();
  if (!size) throw new Error("找不到插畫");
  const position = { x: size.width / 2, y: size.height * 0.84 };
  if (isMobile) await scene.tap({ position });
  else await scene.hover({ position });
  await expect.poll(() => scene.locator("ellipse").first().evaluate(
    (node) => node.getAnimations().length,
  )).toBeGreaterThan(0);
});

test("元件庫找不到結果時能用鍵盤清除並繼續搜尋", async ({ page }) => {
  await page.goto("/ui?category=feedback");
  const search = page.getByRole("searchbox", { name: "搜尋元件" });
  await search.fill("no-such-component");
  const main = page.getByRole("main");
  await expect(main.getByRole("status")).toContainText("找不到符合的元件");
  await main.getByRole("button", { name: "清除搜尋" }).press("Enter");
  await expect(search).toBeFocused();
  await expect(search).toHaveValue("");
  await expect(main.getByText("正在載入總覽", { exact: true })).toBeVisible();
});
