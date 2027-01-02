import { expect, type Locator, type Page } from "@playwright/test";

export async function surface(item: Locator) {
  return item.evaluate((node) => {
    const css = getComputedStyle(node);
    return {
      height: css.height, padding: css.padding, radius: css.borderRadius,
      background: css.backgroundColor, color: css.color, font: css.fontSize,
      border: css.border, shadow: css.boxShadow,
    };
  });
}

export async function compareControls(page: Page) {
  const sample = await page.context().newPage();
  const exact = (name: string) => ({ name, exact: true });
  try {
    await sample.goto("/ui?category=forms");
    const group = sample.getByRole("radiogroup", exact("預覽尺寸"));
    await group.getByRole("radio", exact("中")).check();
    await page.goto("/calendar?new=1");
    const title = page.getByRole("textbox", exact("行程名稱"));
    await expect(title).toBeVisible();
    await title.blur();
    await expect.poll(() => surface(title)).toEqual(await surface(sample.getByRole("textbox", exact("行程名稱"))));
    const toggle = page.getByRole("switch", exact("全天行程"));
    const control = sample.getByRole("switch", exact("行前提醒"));
    await control.uncheck();
    await expect.poll(() => surface(toggle.locator(".."))).toEqual(await surface(control.locator("..")));
    await toggle.press("Space");
    await expect(toggle).toBeChecked();
    await control.check();
    await expect.poll(() => surface(toggle.locator(".."))).toEqual(await surface(control.locator("..")));
    await toggle.press("Space");
    await group.getByRole("radio", exact("小")).check();
    await page.goto("/");
    const ledger = page.getByRole("radiogroup", exact("帳本"));
    const range = sample.getByRole("radiogroup", exact("顯示範圍"));
    await expect.poll(() => surface(ledger)).toEqual(await surface(range));
    await expect.poll(() => surface(ledger.locator("> span"))).toEqual(await surface(range.locator("> span")));
    await page.goto("/settings");
    const search = page.getByRole("searchbox", exact("搜尋設定"));
    await expect.poll(() => surface(search.locator(".."))).toEqual(
      await surface(sample.getByRole("searchbox", exact("搜尋行程")).locator("..")),
    );
    await page.getByRole("button", exact("編輯個人資料")).click();
    await page.getByRole("textbox", exact("顯示名稱")).blur();
    await group.getByRole("radio", exact("中")).check();
    const name = page.getByRole("textbox", exact("顯示名稱"));
    await expect.poll(() => surface(name)).toEqual(await surface(sample.getByRole("textbox", exact("行程名稱"))));
    const age = page.locator("[data-stepper]").first();
    const gender = page.getByRole("button", { name: /性別/ });
    await expect(age).toBeVisible();
    await expect(gender).toBeVisible();
    const a = await age.boundingBox(), g = await gender.boundingBox();
    if (!a || !g) throw new Error("缺少年齡或性別欄位");
    expect(a.height).toEqual(g.height);
    expect(Math.abs(a.width - g.width)).toBeLessThan(1);
    expect(Math.min(Math.abs(a.x - g.x), Math.abs(a.y - g.y))).toBeLessThan(1);
  } finally {
    await sample.close();
  }
}
