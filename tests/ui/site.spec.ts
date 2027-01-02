import { expect, test, type Locator, type Page } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";

async function open(page: Page, route: string) {
  await page.goto(route);
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

function example(page: Page, name: string) {
  return page.locator("article").filter({ has: page.locator("h2").getByText(name, { exact: true }) }).first();
}

async function expectRoundIcon(control: Locator) {
  if (await control.evaluate(() => matchMedia("(hover: hover)").matches)) {
    await control.hover();
    await expect(control).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  }
  const radius = await control.evaluate(el => getComputedStyle(el).getPropertyValue("--radius-round").trim());
  await expect(control).toHaveCSS("border-radius", radius);
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-15T09:00:00Z"));
});

for (const category of ["login", "basics", "forms", "feedback", "layout", "blocks", "navigation", "data", "charts", "foundations"]) {
  test(category + " 的版面與無障礙", async ({ page }) => {
    await open(page, category === "login" ? "/login" : "/ui?category=" + category);
    if (category !== "login") await expect(page.locator("article").first()).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    if (category === "login" || category === "basics") {
      await expect(page).toHaveScreenshot(category + ".png");
    }
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(violations.map(v => [v.id, v.nodes.map(n => n.html)])).toEqual([]);
  });
}

test("註冊入口、驗證與鍵盤操作", async ({page})=>{
  await open(page,"/login");
  await page.getByRole("link",{name:"註冊帳號"}).press("Enter");
  const email = page.getByLabel("電子郵件",{exact:true});
  await email.press("Enter");
  await expect(email).toBeFocused();
  await expect(page.getByText("請輸入電子郵件地址。")).toBeVisible();
  await page.route("**/api/register",route=>route.fulfill({json:{ok:true}}));
  await email.fill("user@example.com");
  await email.press("Enter");
  const code=page.getByLabel("6 位數驗證碼");
  await expect(code).toBeFocused();
  await code.fill("012345");
  await page.getByLabel("設定密碼",{exact:true}).fill("Hearth2026!");
  await page.getByRole("button",{name:"驗證並申請加入"}).press("Enter");
  await expect(page.getByRole("heading",{name:"等待管理員核准"})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
});

test("登入欄位驗證、焦點與密碼切換", async ({ page }) => {
  await open(page, "/login");
  const email = page.getByLabel("用戶名或電子郵件", { exact: true });
  await email.focus();
  await page.keyboard.press("Enter");
  await expect(email).toHaveAccessibleDescription("請輸入用戶名或電子郵件。");
  await expect(email).toBeFocused();
  await email.fill("member@example.com");
  await page.keyboard.press("Enter");
  const password = page.getByLabel("密碼", { exact: true });
  await expect(password).toBeFocused();
  await page.keyboard.press("Tab");
  const reveal = page.getByRole("button", { name: "顯示密碼" });
  await expect(reveal).toBeFocused();
  await expectRoundIcon(reveal);
  await page.keyboard.press("Space");
  await expect(password).toHaveAttribute("type", "text");
  await expectRoundIcon(page.getByRole("button", { name: "隱藏密碼" }));
});

test("複合欄位沿用登入輸入框的外觀", async ({ page }) => {
  await open(page, "/login");
  const email = page.getByLabel("用戶名或電子郵件", { exact: true });
  const surface = await email.evaluate(el => {
    const style = getComputedStyle(el);
    return { background: style.backgroundColor, radius: style.borderRadius };
  });
  const checkSurface = async (control: Locator) => {
    await expect(control).toHaveCSS("background-color", surface.background);
    await expect(control).toHaveCSS("border-radius", surface.radius);
  };
  await checkSurface(page.getByLabel("密碼", { exact: true }).locator(".."));
  await open(page, "/ui?category=forms");
  await checkSurface(example(page, "Select").getByRole("button", { name: /提醒時間/ }));
  for (const [name, label] of [
    ["NumberField", "增加"],
    ["ComboBox", "展開選項"],
    ["DatePicker", "開啟日曆"],
    ["TimePicker", "開啟時間選擇器"],
  ]) {
    await checkSurface(example(page, name).getByRole("button", { name: label }).locator(".."));
  }
});

test("共用圖示按鈕保留數字步進、日期切換與鍵盤操作", async ({ page }) => {
  await open(page, "/ui?category=forms");
  const number = example(page, "NumberField");
  const increase = number.getByRole("button", { name: "增加" });
  await expectRoundIcon(increase);
  await increase.click();
  await expect(number.locator("input:visible")).toHaveValue("2");
  await number.getByRole("button", { name: "減少" }).click();
  await expect(number.locator("input:visible")).toHaveValue("1");

  const date = example(page, "DatePicker").getByRole("button", { name: "開啟日曆" });
  await expectRoundIcon(date);
  await date.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("2026");
  await dialog.getByRole("button", { name: "下個月" }).click();
  await expect(dialog).toContainText("2027");
  await page.keyboard.press("Escape");
  await expect(date).toBeFocused();

  const time = example(page, "TimePicker").getByRole("button", { name: "開啟時間選擇器" });
  await expectRoundIcon(time);
  await time.press("Space");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(time).toBeFocused();
});

test("刪除確認可用鍵盤取消，還原焦點", async ({ page }) => {
  await open(page, "/ui?category=feedback");
  const trigger = page.getByRole("button", { name: "刪除行程", exact: true });
  await trigger.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "刪除行程" });
  await expect(dialog).toBeVisible();
  await expect.poll(() => dialog.evaluate(el => el.contains(document.activeElement))).toBe(true);
  await page.keyboard.press("Tab");
  await expect(dialog.locator(":focus")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await dialog.getByRole("button", { name: "確認刪除" }).click();
  await expect(page.getByText("已刪除示範行程")).toBeVisible();
});

test("帳本驗證金額和取消刪除時保留草稿", async ({ page }) => {
  await open(page, "/ui?category=blocks&example=HouseholdDashboard");
  const board = example(page, "HouseholdDashboard");
  await expectRoundIcon(board.getByRole("link", { name: "記帳偏好" }));
  await board.getByRole("button", { name: "記一筆" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "儲存", exact: true }).click();
  await expect(dialog.getByLabel(/^金額/)).toBeFocused();
  await dialog.getByRole("button", { name: "取消" }).click();
  await board.getByRole("button", { name: /^編輯午餐/ }).first().click();
  const draft = page.getByLabel("項目（選填）");
  await draft.fill("午餐草稿");
  const remove = dialog.getByRole("button", { name: "刪除", exact: true });
  await remove.click();
  await expect(page.getByRole("dialog", { name: "刪除紀錄" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(draft).toHaveValue("午餐草稿");
  await expect(remove).toBeFocused();
});

test("行事曆新增和取消", async ({ page, isMobile }) => {
  await open(page, "/ui?category=blocks&example=CalendarWorkspace");
  const calendar = example(page, "CalendarWorkspace");
  await calendar.getByRole("button", { name: "新增行程", exact: true }).click();
  // The narrow layout renders the sheet in a portal under document.body.
  const create = page.getByRole("button", { name: "建立行程", exact: true });
  await expect(create).toBeVisible();
  await expect(page.getByRole("form", { name: "新增行程" })).toContainText("一般");
  const details = page.getByRole("button", { name: "地點、提醒與備註" });
  const place = page.getByRole("textbox", { name: "地點" });
  await expect(details).toHaveAttribute("aria-expanded", "false");
  await expect(place).toBeHidden();
  if (isMobile) {
    await expect(details).toBeInViewport({ ratio: 1 });
    await page.setViewportSize({ width: 320, height: 640 });
  }
  await details.press("Enter");
  await expect(place).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Tab");
  await expect(place).toBeFocused();
  await expect(page.getByRole("switch", { name: "提醒標記" })).toHaveAccessibleDescription("不會發通知");
  await details.press("Space");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "取消", exact: true })).toBeFocused();
  await create.click();
  const name = page.getByRole("form", { name: "新增行程", exact: true }).getByLabel("行程名稱");
  await expect(name).toBeFocused();
  await expect(name).toHaveAccessibleDescription("請輸入行程名稱。");
  await name.fill("保留行程");
  await page.keyboard.press("Escape");
  const prompt = page.getByRole("dialog", { name: "離開行程編輯？" });
  await prompt.getByRole("button", { name: "儲存草稿" }).click();
  await expect(create).toBeHidden();
  await calendar.getByRole("button", { name: "新增行程", exact: true }).click();
  await expect(name).toHaveValue("保留行程");
  await name.fill("");
  await page.keyboard.press("Escape");
  await expect(create).toBeHidden();
});

test("記帳提示跟隨欄位，變更結算日會更新本期日期", async ({ page, isMobile }) => {
  await open(page, "/ui?category=blocks&example=SettingsWorkspace");
  const settings = example(page, "SettingsWorkspace");
  if (isMobile) await settings.getByRole("button", { name: "個人資料", exact: true }).click();
  const nav = isMobile ? page.getByRole("dialog", { name: "設定分類" }) : settings;
  await nav.getByRole("button", { name: "記帳偏好" }).click();
  await settings.getByRole("button", { name: "編輯記帳偏好" }).click();
  const form = page.getByRole("dialog", { name: "編輯記帳偏好" });
  const currency = form.getByRole("button", { name: /主要幣別/ });
  await expect(currency).toHaveAccessibleDescription("切換幣別不會換算原有紀錄。");
  const budget = form.getByRole("textbox", { name: "每月個人預算" });
  await expect(budget).toHaveAccessibleDescription("設為 0 表示不限額。");
  const day = form.getByRole("textbox", { name: "每月結算日" });
  await expect(day).toHaveAccessibleDescription("本期至今 12/1 – 12/15");
  await day.fill("18");
  await day.press("Tab");
  await expect(day).toHaveAccessibleDescription("本期至今 11/18 – 12/15");
});

test("設定修改與捨棄", async ({ page }) => {
  await open(page, "/ui?category=blocks&example=SettingsWorkspace");
  const settings = example(page, "SettingsWorkspace");
  await settings.getByRole("button", { name: "編輯個人資料" }).click();
  const edit = page.getByRole("dialog", { name: "編輯個人資料" });
  const field = edit.getByLabel("顯示名稱", { exact: true });
  const value = await field.inputValue();
  await field.fill("");
  await edit.getByRole("button", { name: "儲存變更" }).click();
  await expect(field).toBeFocused();
  await expect(field).toHaveAccessibleDescription("請輸入顯示名稱。");
  await field.fill("測試名稱");
  await edit.getByRole("button", { name: "取消" }).click();
  const exit = page.getByRole("dialog", { name: "離開設定編輯？" });
  await exit.getByRole("button", { name: "繼續編輯" }).click();
  await expect(field).toHaveValue("測試名稱");
  await expect(edit.getByRole("button", { name: "取消" })).toBeFocused();
  await page.keyboard.press("Escape");
  await exit.getByRole("button", { name: "儲存草稿" }).click();
  await expect(edit).toBeHidden();
  await expect(settings.getByText("測試名稱")).toHaveCount(0);
  await settings.getByRole("button", { name: "繼續編輯草稿" }).click();
  await expect(field).toHaveValue("測試名稱");
  await edit.getByRole("button", { name: "取消" }).click();
  await exit.getByRole("button", { name: "捨棄並離開" }).click();
  await settings.getByRole("button", { name: "編輯個人資料" }).click();
  await expect(field).toHaveValue(value);
});

test("抽屜在退出後可接續草稿", async ({ page }) => {
  await open(page, "/ui?category=feedback&example=Drawer");
  const drawer = example(page, "Drawer");
  await drawer.getByRole("button", { name: "右側" }).click();
  const toggle = page.getByRole("switch", { name: "行前提醒" });
  const enabled = await toggle.isChecked();
  await toggle.press("Space");
  await page.getByRole("button", { name: "取消", exact: true }).click();
  await page.getByRole("button", { name: "儲存草稿" }).click();
  await drawer.getByRole("button", { name: "右側" }).click();
  await expect(toggle).toBeChecked({ checked: !enabled });
});

test("成員表單引導修正，取消移除後保留成員", async ({ page, isMobile }) => {
  await open(page, "/ui?category=blocks&example=SettingsWorkspace");
  const settings = example(page, "SettingsWorkspace");
  if (isMobile) await settings.getByRole("button", { name: "個人資料", exact: true }).click();
  const nav = isMobile ? page.getByRole("dialog", { name: "設定分類" }) : settings;
  await nav.getByRole("button", { name: /^空間與成員/ }).click();
  await settings.getByRole("tab", { name: "成員管理" }).click();
  await settings.getByRole("button", { name: "新增成員" }).click();
  const form = page.getByRole("dialog", { name: "新增成員" });
  await form.getByRole("button", { name: "新增成員" }).click();
  await expect(form.getByLabel("成員名稱")).toBeFocused();
  await form.getByRole("button", { name: "取消" }).click();
  await settings.getByRole("button", { name: "新增成員" }).click();
  await form.getByLabel("成員名稱").fill("成員草稿");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "儲存草稿" }).click();
  await settings.getByRole("button", { name: "新增成員" }).click();
  await expect(form.getByLabel("成員名稱")).toHaveValue("成員草稿");
  await form.getByRole("button", { name: "取消" }).click();
  await page.getByRole("button", { name: "捨棄並離開" }).click();
  const remove = settings.getByRole("button", { name: /^移除 / }).first();
  await remove.click();
  await page.getByRole("dialog", { name: "移除成員" }).getByRole("button", { name: "取消" }).click();
  await expect(remove).toBeFocused();
});

test("主要工作區畫面", async ({ page }) => {
  for (const name of ["CalendarWorkspace", "SettingsWorkspace", "HouseholdDashboard", "SystemOverview"]) {
    await open(page, `/ui?category=blocks&example=${name}`);
    const workspace = example(page, name);
    await workspace.scrollIntoViewIfNeeded();
    await page.evaluate(() => document.fonts.ready);
    await expect(workspace).toHaveScreenshot(name + ".png");
  }
});

test("平板寬度的側欄切換與鍵盤操作", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await open(page, "/ui?category=layout");
  const shell = example(page, "WorkspaceShell");
  const trigger = shell.getByRole("button", { name: "展開側邊欄" });
  await trigger.focus();
  await page.keyboard.press("Enter");
  const drawer = page.getByRole("dialog", { name: "Hearth" });
  await expect(drawer).toBeVisible();
  await expect(drawer).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("行程刪除前確認，刪除後可復原", async ({ page }) => {
  await open(page, "/ui?category=blocks&example=CalendarWorkspace");
  const calendar = example(page, "CalendarWorkspace");
  const event = calendar.getByRole("button", { name: /河濱野餐/ }).first();
  await event.click();
  const detail = page.getByRole("dialog", { name: /行程摘要|河濱野餐/ });
  const remove = detail.getByRole("button", { name: /^刪除/ });
  await remove.click();
  const confirm = page.getByRole("dialog", { name: "刪除行程" });
  await expect(confirm).toContainText("河濱野餐");
  await page.keyboard.press("Escape");
  await expect(remove).toBeFocused();
  await remove.click();
  await confirm.getByRole("button", { name: "確認刪除" }).click();
  await expect(event).toBeHidden();
  await page.getByRole("button", { name: "復原", exact: true }).click();
  await expect(event).toBeVisible();
});

test("鍵盤搜尋與主題切換", async ({ page }) => {
  await open(page, "/ui");
  await page.keyboard.press("Control+k");
  const field = page.getByRole("searchbox", { name: "搜尋元件" });
  await expect(field).toBeFocused();
  await field.fill("ConfirmDialog");
  await expect(example(page, "ConfirmDialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(field).toHaveValue("");
  for (const [name, scheme] of [["深色", "dark"], ["淺色", "light"]]) {
    await page.getByRole("radio", { name, exact: true }).check();
    await expect(page.locator("html")).toHaveCSS("color-scheme", scheme);
  }
});
