import { expect, test, type Locator } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { compareControls } from "./control-checks";
import { checkSystem } from "./system-checks";

// Explicitly opt in on a local, isolated server. Never use credentials or data from the live site.
if (process.env.HEARTH_UI_AUDIT === "1") {
  test.use({ trace: "off", video: "off", screenshot: "off" });
  const exact = (name: string) => ({ name, exact: true });
  const workspace = "**/api/workspace";
  const unavailable = { status: 503, json: { error: "測試中斷" } };

  test("登入後保留草稿、核對收支和行程寫入，設定只重試未完成的部分", async ({ page, baseURL, hasTouch }) => {
    const base = new URL(baseURL ?? "about:blank");
    if (base.protocol !== "http:" || base.hostname !== "127.0.0.1" || !base.port ||
        Number(base.port) < 3180 || Number(base.port) > 3199 || process.env.HEARTH_MONGO_PORT !== "27029") {
      throw new Error("需要隔離的本機測試站及測試資料庫。");
    }
    const dir = process.env.HEARTH_DATA_DIR;
    if (!dir || !/[\\/]ui-audit-[a-z0-9-]+$/i.test(dir)) throw new Error("請指定 ui-audit- 開頭的測試目錄。");
    const filename = readdirSync(dir).find((file) => file.startsWith("first-login-"));
    if (!filename) throw new Error("缺少測試管理員的初始密碼。");
    const password = readFileSync(join(dir, filename), "utf8").trim();

    const button = (name: string) => page.getByRole("button", exact(name));
    const field = (name: string) => page.getByRole("textbox", exact(name));
    await page.goto("/settings");
    await expect(page).toHaveURL(base.origin + "/login");
    await field("用戶名或電子郵件").fill("audit-admin@example.com");
    await page.getByLabel("密碼", { exact: true }).fill(password);
    await button("登入").click();
    await page.waitForURL((url) => url.pathname === "/" || url.pathname === "/setup");
    if (new URL(page.url()).pathname === "/setup") {
      const nextPassword = `Test1-${password}`;
      await page.getByLabel("新密碼", { exact: true }).fill(nextPassword);
      await page.getByLabel("確認新密碼", { exact: true }).fill(nextPassword);
      await button("繼續").click();
      await field("用戶名").fill("audit-admin");
      await button("繼續").click();
      await button("繼續").click();
      await page.getByRole("radio", exact("不透露")).press("Space");
      await button("繼續").click();
      if (await button("略過").isVisible()) await button("略過").click();
      await button("繼續").click();
      await button("完成").click();
    }

    await test.step("首次讀取不能把等待或失敗顯示為空帳本", async () => {
      const release = Promise.withResolvers<void>();
      await expect(button("記一筆")).toBeVisible();
      await page.route(workspace, async (route) => {
        await release.promise;
        await route.fulfill(unavailable);
      });
      const empty = page.getByText("還沒有收支紀錄");
      try {
        await page.reload();
        const loading = page.getByRole("status").filter({ hasText: "正在載入總覽" });
        await expect(loading).toHaveCSS("opacity", "1");
        await expect(empty).toHaveCount(0);
        await expect(button("記一筆")).toHaveCount(0);
      } finally {
        release.resolve();
      }
      await expect(page.getByRole("heading", exact("無法載入總覽"))).toBeVisible();
      await expect(empty).toHaveCount(0);
      await page.unroute(workspace);
      await button("重新載入").click();
      await expect(empty).toBeVisible();
      await expect(button("記一筆")).toHaveCount(1);
    });

    async function saveRecord(submit: Locator, title: Locator, error: string, result: Locator) {
      const draft = await title.inputValue();
      const requests: string[] = [];
      const release = Promise.withResolvers<void>();
      await page.route(workspace, async (route) => {
        const request = route.request();
        if (request.method() === "GET") {
          requests.push("GET");
          return route.continue();
        }
        if (request.method() !== "PATCH" || request.postDataJSON().type !== "records") return route.continue();
        requests.push("PATCH");
        if (requests.length === 1) return route.fulfill(unavailable);

        // The retry commits, but the browser loses the reply. It must read back before trying again.
        const response = await route.fetch();
        await expect(response).toBeOK();
        await Promise.all([delay(1250), release.promise]);
        await route.abort("failed");
      });
      await submit.click();
      await expect(page.getByRole("alert").filter({ hasText: error })).toBeVisible();
      await expect(title).toHaveValue(draft);
      expect(requests).toEqual(["PATCH", "GET"]);

      try {
        if (hasTouch) await submit.tap();
        else await submit.click();
        const pending = button("儲存中…");
        await expect(pending).toBeDisabled();
        await expect(pending).toHaveAttribute("aria-busy", "true");
        // Bypass Playwright's enabled check so the second press happens during the write.
        if (hasTouch) await pending.tap({ force: true });
        else await pending.click({ force: true });
        await page.keyboard.press("Enter");
        await expect(result).toBeHidden();
      } finally {
        release.resolve();
      }
      await expect(result).toBeVisible();
      expect(requests).toEqual(["PATCH", "GET", "PATCH", "GET"]);
      await page.unroute(workspace);
    }

    await test.step("記帳失敗保留輸入，重試後只出現一筆", async () => {
      await button("記一筆").click();
      await page.getByLabel(/^金額/).fill("125");
      const item = field("項目（選填）");
      await item.fill("車資");
      await button("取消").click();
      await button("儲存草稿").click();
      await expect(button("編輯車資")).toHaveCount(0);
      await page.reload();
      await button("記一筆").click();
      await expect(item).toHaveValue("車資");
      await expect(page.getByLabel(/^金額/)).toHaveValue("125");
      await saveRecord(button("儲存"), item, "變更未儲存", button("編輯車資"));
      await page.reload();
      await expect(button("編輯車資")).toBeVisible();
      await button("記一筆").click();
      await expect(item).toHaveValue("");
      await button("取消").click();
      const filter = page.getByRole("radiogroup", exact("明細類型"));
      await filter.getByRole("radio", exact("收入")).press("Space");
      await expect(page.getByText("沒有符合的收支紀錄。")).toBeVisible();
      await button("清除篩選").click();
      await expect(button("編輯車資")).toBeVisible();
    });

    await test.step("重開、切換篩選、取消離頁後保留行程草稿，修正時間再儲存", async () => {
      await page.goto("/calendar?date=2026-12-28&new=1");
      const title = field("行程名稱");
      const end = page.getByRole("spinbutton", exact("小時, 結束"));
      await title.fill("早餐會");
      await end.press("ArrowDown");
      const create = page.getByRole("dialog", exact("新增行程"));
      await page.keyboard.press("Escape");
      const exit = page.getByRole("dialog", exact("離開行程編輯？"));
      await exit.getByRole("button", exact("繼續編輯")).click();
      await expect(title).toHaveValue("早餐會");
      await create.getByRole("button", exact("取消")).click();
      await exit.getByRole("button", exact("儲存草稿")).click();
      await expect(create).toBeHidden();
      await page.reload();
      if (!hasTouch) {
        const panel = page.getByRole("button", { name: /月曆與篩選面板$/ });
        const drawer = await panel.getAttribute("aria-haspopup") === "dialog";
        await panel.click();
        if (drawer) {
          await expect(page.getByRole("dialog", exact("月曆與篩選"))).toBeVisible();
          await page.keyboard.press("Escape");
        }
      }
      await button("新增行程").click();
      await expect(title).toHaveValue("早餐會");
      await expect(title).toBeFocused();
      await page.keyboard.press("Shift+Tab");
      await expect(create.locator(":focus")).toHaveCount(1);
      await button("建立行程").click();
      await expect(page.getByText("結束時間須晚於開始時間。")).toBeVisible();
      await end.press("ArrowUp");
      await page.getByRole("radio", exact("每週")).check();
      const details = button("地點、提醒與備註");
      await details.press("Enter");
      await field("地點").fill("一樓餐廳");
      await details.press("Space");
      await expect(field("地點")).toBeHidden();
      const event = page.getByText("早餐會", { exact: true });
      await saveRecord(button("建立行程"), title, "行程未儲存", event);
      await page.goto("/calendar?date=2027-01-04");
      await expect(event).toBeVisible();
      await event.click();
      if (hasTouch) await button("編輯行程").click();
      await expect(details).toHaveAttribute("aria-expanded", "true");
      await expect(field("地點")).toHaveValue("一樓餐廳");
      await page.goto("/");
      await expect(page.getByRole("link", { name: /早餐會/ })).toBeVisible();
    });

    await test.step("同時段放不下三筆行程時可以展開逐筆查看", async () => {
      const titles = ["早餐會", "採購", "看診"];
      await page.route(workspace, async (route) => {
        if (route.request().method() !== "GET") return route.continue();
        const response = await route.fetch();
        const json = await response.json();
        const original = json.records.events[0];
        json.records.events = titles.map((title, i) => ({
          ...original, title, id: `overlap-${i}`, startTime: "10:00", endTime: "11:00",
        }));
        await route.fulfill({ response, json });
      });
      try {
        await page.goto("/calendar?date=2026-12-28");
        const group = button("3 筆行程");
        await group.click();
        const list = page.getByRole("dialog", { name: /3 筆行程/ });
        for (const title of titles) {
          await expect(list.getByRole("button", { name: new RegExp(title) })).toContainText("10:00 – 11:00");
        }
        await page.keyboard.press("Escape");
        await expect(group).toBeFocused();
      } finally {
        await page.unroute(workspace);
      }
    });

    const search = page.getByRole("searchbox", exact("搜尋設定"));
    async function findSetting(name: string) {
      await expect(search).toBeVisible();
      if (hasTouch) await search.tap();
      else await page.keyboard.press("Control+k");
      await expect(search).toBeFocused();
      await search.fill(name);
      const result = page.getByRole("button", { name: new RegExp(`^${name}`) });
      await expect(result).toBeVisible();
      if (hasTouch) await result.tap();
      else await search.press("Enter");
      await expect(search).toHaveValue("");
    }

    await test.step("行事曆快選的草稿可在設定頁接續，捨棄後保留原值", async () => {
      await page.goto("/calendar");
      await button("行事曆偏好設定").click();
      const weekends = page.getByRole("switch", exact("顯示週末"));
      const original = await weekends.isChecked();
      await weekends.press("Space");
      await button("取消").click();
      await button("儲存草稿").click();
      await page.goto("/settings?section=calendar");
      await button("繼續編輯草稿").click();
      await expect(weekends).toBeChecked({ checked: !original });
      await button("取消").click();
      await button("捨棄並離開").click();
      await button("編輯行事曆偏好").click();
      await expect(weekends).toBeChecked({ checked: original });
      await button("取消").click();
    });

    await test.step("搜尋設定直達成員管理與登入裝置", async () => {
      await page.goto("/settings");
      for (const name of ["成員管理", "登入裝置"]) {
        await findSetting(name);
        await expect(page.getByRole("tab", { ...exact(name), selected: true })).toBeFocused();
        await expect(page.getByRole("tabpanel", exact(name))).toBeVisible();
      }
    });

    await test.step("成員草稿只恢復名稱和信箱，密碼退出前確認", async () => {
      await findSetting("成員管理");
      await button("新增成員").click();
      const member = page.getByRole("dialog", exact("新增成員"));
      await field("成員名稱").fill("小楓");
      await field("電子郵件").fill("member@example.com");
      await member.getByLabel("初始密碼", { exact: true }).fill("not-a-saved-password");
      await button("取消").click();
      await expect(page.getByText(/初始密碼需重新輸入/)).toBeVisible();
      await button("儲存草稿").click();
      expect(await page.evaluate(() => JSON.stringify(sessionStorage).includes("not-a-saved-password"))).toBe(false);
      await button("新增成員").click();
      await expect(field("成員名稱")).toHaveValue("小楓");
      await expect(member.getByLabel("初始密碼", { exact: true })).toHaveValue("");
      await button("取消").click();
      await button("捨棄並離開").click();
      await findSetting("登入方式");
      await button("變更密碼").click();
      await page.getByLabel("目前密碼", { exact: true }).fill("do-not-store");
      await button("取消").click();
      await expect(page.getByText(/密碼不會存入草稿/)).toBeVisible();
      await expect(button("儲存草稿")).toHaveCount(0);
      await button("捨棄並離開").click();
    });

    await test.step("空間成功、個人資料失敗時，只重試個人資料", async () => {
      await findSetting("空間名稱");
      const home = field("空間名稱");
      await home.fill("湖畔小屋");
      await button("其他設定").click();
      await page.getByRole("menuitem", exact("個人資料")).click();
      const name = field("顯示名稱");
      await name.fill("柏安");
      const profile = page.getByRole("dialog", exact("編輯個人資料"));
      await expect(profile.locator('[data-setting="username"]')).toHaveCount(0);
      await expect(profile.locator('[data-setting="email"]')).toHaveCount(0);
      await expect(profile).toContainText("將一併儲存空間、個人資料");
      await button("取消").click();
      await button("儲存草稿").click();
      await page.reload();
      await findSetting("電子郵件");
      await expect(page.locator('[data-setting="email"]')).toBeFocused();
      await expect(name).toBeHidden();
      await findSetting("顯示名稱");
      await expect(name).toBeFocused();
      await expect(name).toHaveValue("柏安");
      await button("其他設定").click();
      await page.getByRole("menuitem", exact("空間設定")).click();
      await expect(home).toHaveValue("湖畔小屋");
      await button("其他設定").click();
      await page.getByRole("menuitem", exact("個人資料")).click();
      const patches: string[] = [];
      await page.route(workspace, (route) => {
        if (route.request().method() !== "PATCH") return route.continue();
        const type = route.request().postDataJSON().type;
        const fail = type === "user" && !patches.includes("user");
        patches.push(type);
        return fail ? route.fulfill(unavailable) : route.continue();
      });
      const actions = page.getByRole("region", exact("未儲存變更操作列"));
      const save = actions.getByRole("button", exact("儲存變更"));
      await save.click();
      await expect(actions.getByRole("alert")).toContainText("空間已儲存，個人資料未儲存");
      await expect(name).toHaveValue("柏安");
      expect(patches).toEqual(["home", "user"]);
      await save.click();
      await expect(actions).toBeHidden();
      expect(patches).toEqual(["home", "user", "user"]);
      await page.unroute(workspace);
      await page.reload();
      await findSetting("顯示名稱");
      await expect(name).toHaveValue("柏安");
      await button("取消").click();
      await findSetting("空間名稱");
      await expect(home).toHaveValue("湖畔小屋");
    });
    await test.step("比對展示頁與工作區的欄位、搜尋、分段和開關", () => compareControls(page));
    await test.step("系統管理保留上次資料，避免重複備份，失去權限即清除", () => checkSystem(page));
    if (!hasTouch) await test.step("瀏覽器上一頁也保護未儲存的草稿，確認後才移動", async () => {
      await page.goto("/");
      await page.getByRole("link", exact("設定")).click();
      await button("編輯個人資料").click();
      await field("顯示名稱").fill("保留草稿");
      const leave = page.getByRole("dialog", exact("離開此頁？"));
      await page.goBack({ waitUntil: "commit", timeout: 2000 }).catch(() => null);
      await expect(leave).toBeVisible();
      await leave.getByRole("button", exact("繼續編輯")).click();
      await expect(field("顯示名稱")).toHaveValue("保留草稿");
      await expect(page).toHaveURL(base.origin + "/settings");
      await page.evaluate(() => history.back());
      await leave.getByRole("button", exact("捨棄並離開")).click();
      await expect(page).toHaveURL(base.origin + "/");
      await expect(button("記一筆")).toBeVisible();
      await page.getByRole("link", exact("設定")).click();
      await button("編輯個人資料").click();
      await expect(field("顯示名稱")).toHaveValue("柏安");
      await field("顯示名稱").fill("離頁草稿");
      await page.evaluate(() => history.back());
      await leave.getByRole("button", exact("儲存草稿")).click();
      await expect(page).toHaveURL(base.origin + "/");
      await page.getByRole("link", exact("設定")).click();
      await button("繼續編輯草稿").click();
      await expect(field("顯示名稱")).toHaveValue("離頁草稿");
      await button("取消").click();
      await button("捨棄並離開").click();
    });
    await test.step("同時更新偏好時讀回目前值，保留另一視窗和本頁的修改", async () => {
      await page.goto("/settings?section=accounting");
      await button("編輯記帳偏好").click();
      const budget = page.locator('[data-setting="monthlyBudget"] input:visible');
      const day = page.locator('[data-setting="settlementDay"] input:visible');
      const save = button("儲存變更");
      async function editBudget(amount: string) {
        await budget.fill(amount);
        await budget.press("Tab");
        await expect(save).toBeVisible();
      }
      async function otherWindow(changes: { monthlyBudget?: number; settlementDay?: number }) {
        const { profile, preferences } = await (await page.request.get("/api/workspace")).json();
        const response = await page.request.patch("/api/workspace", {
          headers: { Origin: base.origin, "X-Hearth-User": profile.id },
          data: {
            type: "preferences",
            expected: { accounting: preferences.accounting },
            preferences: { accounting: { ...preferences.accounting, ...changes } },
          },
        });
        await expect(response).toBeOK();
      }
      await editBudget("14000");
      await otherWindow({ settlementDay: 18 });
      await save.click();
      await expect(day).toHaveValue("18");
      await expect(budget).toHaveValue("14,000");
      await save.click();
      await expect(save).toBeHidden();
      await button("編輯記帳偏好").click();
      await editBudget("15000");
      await otherWindow({ monthlyBudget: 16000 });
      await save.click();
      await button("核對變更").click();
      const review = page.getByRole("dialog", exact("核對變更"));
      await expect(review).toContainText("每月個人預算");
      await review.getByRole("button", exact("採用最新值")).click();
      await expect(budget).toHaveValue("16,000");
      await expect(save).toBeDisabled();
      await page.reload();
      await button("編輯記帳偏好").click();
      await expect(day).toHaveValue("18");
      await expect(budget).toHaveValue("16,000");
    });
    await test.step("切換到未完成設定的帳號後，停止顯示舊帳本", async () => {
      await page.goto("/");
      await expect(button("記一筆")).toBeVisible();
      await page.route(workspace, (route) => route.fulfill({ status: 403, json: { error: "請先完成基本資料。" } }));
      await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow")));
      await expect(page).toHaveURL(base.origin + "/setup");
      await expect(button("記一筆")).toHaveCount(0);
      await page.unroute(workspace);
    });
    await test.step("登入失效時清除工作區，離頁確認不會阻擋重新登入", async () => {
      await page.goto("/settings");
      await findSetting("顯示名稱");
      await field("顯示名稱").fill("尚未儲存的名字");
      await expect(page.getByRole("region", exact("未儲存變更操作列"))).toBeVisible();
      const dialogs: string[] = [];
      page.on("dialog", async (dialog) => {
        dialogs.push(dialog.type());
        await dialog.accept();
      });
      await page.context().clearCookies();
      await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow")));
      await expect(page).toHaveURL(base.origin + "/login");
      await expect(field("用戶名或電子郵件")).toBeVisible();
      expect(dialogs).toEqual([]);
      expect(await page.evaluate(() => Object.keys(sessionStorage).filter((key) => key.startsWith("hearth:draft:")))).toEqual([]);
    });
  });
}
