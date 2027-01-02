import { expect, test } from "@playwright/test";

const exact = (name: string) => ({ name, exact: true });

test("半透明分隔線色碼在切換主題後保持原本的 RGB 與透明度", async ({ page }) => {
  await page.goto("/ui?category=foundations&example=Palette");
  const divider = page.getByRole("button", { name: /^複製分隔線色碼/ });
  for (const colorScheme of ["light", "dark", "light"] as const) {
    await page.emulateMedia({ colorScheme });
    await expect(divider.locator("code")).toHaveText(colorScheme === "light" ? "#18181B17" : "#FFFFFF14");
  }
});

test("骨架只通報一次，篩選無結果可直接恢復清單", async ({ page }) => {
  await page.goto("/ui?category=feedback&example=Skeleton");
  const sample = page.locator("article").first();
  await sample.getByRole("button", { name: /骨架版面/ }).click();
  await page.getByRole("option", exact("行事曆")).click();
  await expect(sample.getByRole("status")).toHaveText("正在載入行事曆");
  await expect(sample.locator('[data-layout="calendar"][aria-hidden="true"] > span')).toHaveCount(35);
  await expect(sample.getByRole("status").locator("button, input, [tabindex]")).toHaveCount(0);
  await page.goto("/ui?category=feedback&example=EmptyState");
  await expect(sample.getByRole("status")).toHaveText("找不到符合的行程");
  await sample.getByRole("button", exact("清除篩選")).click();
  await expect(sample.getByRole("searchbox", exact("搜尋行程標題"))).toBeFocused();
  await expect(sample.getByText("圖書館還書")).toBeVisible();
  await expect(sample.getByText("找不到符合的行程")).toBeHidden();
});

test("分段、開關及搜尋在四種寬度、兩個主題與三種文字尺寸共用規格", async ({ page, isMobile, baseURL }) => {
  const widths = isMobile ? [320, 375] : [768, 1366];
  for (const scale of ["sm", "md", "lg"]) {
    await page.context().addCookies([{ name: "hearth-scale", value: scale, url: new URL("/", baseURL).href }]);
    await page.goto("/ui?category=forms");
    const segments = page.getByRole("radiogroup", exact("顯示範圍"));
    const toggle = page.getByRole("switch", exact("行前提醒"));
    const search = page.getByRole("searchbox", exact("搜尋行程"));
    for (const width of widths) {
      await page.setViewportSize({ width, height: 812 });
      await page.emulateMedia({ colorScheme: width === 320 || width === 1366 ? "light" : "dark" });
      await expect(page.locator("html")).toHaveCSS("font-size", scale === "lg" ? "18px" : scale === "sm" ? "15px" : "16px");
      await expect(segments).toHaveCSS("padding", "2px");
      await expect(segments).toHaveCSS("box-shadow", "none");
      await expect(segments.locator("> span")).toHaveCSS("box-shadow", "none");
      const widths = await segments.locator("label").evaluateAll((labels) => labels.map((el) => el.getBoundingClientRect().width));
      expect(Math.max(...widths) - Math.min(...widths)).toBeLessThan(1);
      await expect(toggle.locator("..")).toHaveCSS("width", "40px");
      await expect(toggle.locator("..")).toHaveCSS("height", "22px");
      await expect(toggle.locator("+ span")).toHaveCSS("width", "16px");
      await expect(search.locator("..")).toHaveCSS("border-radius", "8px");
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    }
    await segments.getByRole("radio", exact("週")).press("ArrowRight");
    await expect(segments.getByRole("radio", exact("月"))).toBeChecked();
    await toggle.press("Space");
    await expect(toggle).not.toBeChecked();
    await expect(toggle.locator("..")).toHaveCSS("outline-style", "solid");
  }
});

test("文字放大至 200% 後輸入區與日期保留完整內容", async ({ page, isMobile }) => {
  await page.setViewportSize({ width: isMobile ? 320 : 1080, height: 812 });
  const enlarge = () => page.addStyleTag({ content: "html { font-size: 200% !important }" });
  await page.goto("/login");
  await enlarge();
  const username = page.getByRole("textbox", exact("用戶名或電子郵件"));
  await username.fill("高雄 Yang");
  for (const input of [username, page.getByLabel("密碼", { exact: true })]) {
    const available = await input.evaluate((el) => {
      const css = getComputedStyle(el);
      return el.clientHeight - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom) - parseFloat(css.lineHeight);
    });
    expect(available).toBeGreaterThanOrEqual(-1);
  }
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/ui?category=blocks&example=HouseholdDashboard");
  await enlarge();
  await page.evaluate(() => document.fonts.ready);
  const dates = page.getByRole("button", { name: /^查看 .* 的行程$/ });
  await expect(dates).toHaveCount(7);
  await expect.poll(() => dates.evaluateAll((days) =>
    days.every((day) => day.clientWidth > 0 && day.scrollWidth <= day.clientWidth + 1),
  )).toBe(true);
});

test("按鈕依用途著色，實心文字移入前後的對比至少 4.5", async ({ page }) => {
  await page.goto("/ui?category=basics&example=Button-2");
  const actions = page.locator('article button[data-variant="primary"]');
  await expect(actions).toHaveCount(5);
  for (const colorScheme of ["dark", "light"] as const) {
    await page.emulateMedia({ colorScheme });
    const colors = new Set<string>();
    for (const button of await actions.all()) {
      for (const hover of [false, true]) {
        if (hover) await button.hover();
        const [fill, ratio] = await button.evaluate((el) => {
          const style = getComputedStyle(el);
          const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
          function light(color: string) {
            ctx.fillStyle = color;
            ctx.fillRect(0, 0, 1, 1);
            const [r, g, b] = Array.from(ctx.getImageData(0, 0, 1, 1).data, (x) => {
              const n = x / 255;
              return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
            });
            return r * 0.2126 + g * 0.7152 + b * 0.0722;
          }
          const a = light(style.color), b = light(style.backgroundColor);
          return [style.backgroundColor, (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)] as const;
        });
        if (!hover) colors.add(fill);
        expect(ratio).toBeGreaterThanOrEqual(4.5);
      }
    }
    expect(colors.size).toBe(5);
  }
});

test("預覽主題不改動全站，強制色彩與鍵盤保留焦點", async ({ page }) => {
  await page.goto("/ui?category=layout&example=ThemeSwitch");
  const sample = page.locator("article");
  await sample.getByRole("radio", exact("深色")).check();
  await expect(page.locator("html")).not.toHaveAttribute("data-theme");
  await expect(sample.locator('[data-theme-preview="dark"]')).toHaveCSS("color-scheme", "dark");
  await page.emulateMedia({ forcedColors: "active", reducedMotion: "reduce" });
  await sample.getByRole("radio", exact("深色")).press("ArrowLeft");
  await expect(sample.getByRole("radio", exact("跟隨系統"))).toBeChecked();
  await expect(sample.locator("label[data-active]")).toHaveCSS("outline-style", "solid");
});

test("小螢幕可用鍵盤跨欄排序、復原、取消後焦點回到編輯入口", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/ui?category=layout&example=ModuleBoard");
  const board = page.locator("article");
  const edit = board.getByRole("button", exact("編輯版面"));
  await edit.click();
  await expect(board.getByText(/拉動邊緣/)).toHaveCount(0);
  await expect(board.getByRole("separator")).toHaveCount(0);
  const order = () => board.locator("[data-grip]").allTextContents();
  const original = await order();
  expect(original.length).toBeGreaterThan(1);
  await board.locator("[data-grip]").last().press("ArrowUp");
  await expect.poll(order).toEqual([...original.slice(0, -2), ...original.slice(-2).reverse()]);
  await board.getByRole("button", exact("復原")).click();
  await expect.poll(order).toEqual(original);
  await board.getByRole("button", exact("取消")).click();
  await expect(edit).toBeFocused();
  await edit.click();
  await board.locator("[data-grip]").last().press("ArrowUp");
  const moved = await order();
  await board.getByRole("button", exact("取消")).click();
  await page.getByRole("button", exact("儲存草稿")).click();
  await edit.click();
  await expect.poll(order).toEqual(moved);
  await board.getByRole("button", exact("取消")).click();
  await page.getByRole("button", exact("捨棄並離開")).click();
  await edit.click();
  await expect.poll(order).toEqual(original);
});

test("短螢幕更正信箱、驗證碼過期與重寄時保留焦點", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.clock.install();
  await page.route("**/api/register", (route) => route.fulfill({ json: { ok: true } }));
  await page.goto("/register");
  const email = page.getByLabel("電子郵件", { exact: true });
  await email.fill("test@example.com");
  await email.press("Enter");
  const code = page.getByLabel("6 位數驗證碼");
  await expect(code).toBeFocused();
  await expect(page.getByRole("button", exact("驗證並申請加入"))).toBeInViewport({ ratio: 1 });
  await page.getByRole("button", exact("更正信箱")).click();
  await expect(email).toBeFocused();
  await expect(email).toHaveValue("test@example.com");
  await email.fill("correct@example.com");
  await email.press("Enter");
  await expect(code).toBeFocused();
  await page.clock.fastForward(601000);
  await expect(page.getByText("驗證碼已過期，請重寄。")).toBeVisible();
  await page.getByRole("button", exact("重寄驗證碼")).click();
  await expect(code).toBeFocused();
  await expect(page.getByText("驗證碼已過期，請重寄。")).toBeHidden();
});
