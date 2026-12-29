import { expect, test, type Page } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

// Explicitly opt in on a local, isolated server. Never use credentials or data from the live site.
if (process.env.HEARTH_UI_AUDIT === "1") {
  const base = new URL(process.env.UI_BASE_URL ?? "about:blank");
  if (base.protocol !== "http:" || base.hostname !== "127.0.0.1" || !base.port ||
      Number(base.port) < 3180 || Number(base.port) > 3199 || process.env.HEARTH_MONGO_PORT !== "27029") {
    throw new Error("需要隔離的本機測試站及測試資料庫。");
  }
  const dir = process.env.HEARTH_DATA_DIR;
  if (!dir || !/[\\/]ui-audit-[a-z0-9-]+$/i.test(dir)) throw new Error("請指定 ui-audit- 開頭的測試目錄。");
  const filename = readdirSync(dir).find((file) => file.startsWith("first-login-"));
  if (!filename) throw new Error("缺少測試管理員的初始密碼。");
  const password = readFileSync(join(dir, filename), "utf8").trim();

  test.use({ trace: "off", video: "off", screenshot: "off" });
  const exact = (name: string) => ({ name, exact: true });
  const blockWrites = async (page:Page,blocked:boolean)=>{
    if(!blocked)return page.unroute("**/api/workspace");
    await page.route("**/api/workspace",route=>route.request().method()==="PATCH"?route.fulfill({status:503,json:{error:"測試中斷"}}):route.continue());
  };

  test("登入後寫入失敗保留草稿，修正時間後可重試及跨頁查看週期行程", async ({ page }) => {
    const button = (name: string) => page.getByRole("button", exact(name));
    const field = (name: string) => page.getByRole("textbox", exact(name));
    await page.goto("/settings");
    await expect(page).toHaveURL(base.origin + "/login");
    await field("用戶名或電子郵件").fill("audit-admin@example.com");
    await field("密碼").fill(password);
    await button("登入").click();
    await page.waitForURL(url=>url.pathname==="/"||url.pathname==="/setup");
    if(new URL(page.url()).pathname==="/setup"){
      if(await page.getByRole("heading",{name:"設定新密碼"}).isVisible()){
        await page.getByLabel("新密碼",{exact:true}).fill("AuditPass2026!");
        await page.getByLabel("確認新密碼",{exact:true}).fill("AuditPass2026!");
        await button("設定密碼並繼續").click();
      }
      await field("用戶名").fill("audit-admin");
      await button("繼續").click();
      await button("繼續").click();
      await page.getByRole("radio",exact("不透露")).click();
      await button("繼續").click();
      await button("略過此步驟").click();
      await button("略過此步驟").click();
      await button("略過此步驟").click();
      await button("完成並進入總覽").click();
    }
    await button("記一筆").click();
    await page.getByLabel(/^金額/).fill("125");
    await field("項目（選填）").fill("車資");
    await blockWrites(page, true);
    await button("儲存").click();
    await expect(page.getByText(/變更未儲存/)).toBeVisible();
    await expect(field("項目（選填）")).toHaveValue("車資");
    await blockWrites(page, false);
    await button("儲存").click();
    await expect(button("編輯車資")).toBeVisible();
    await page.reload();
    await expect(button("編輯車資")).toBeVisible();

    await page.goto("/calendar?date=2026-12-28&new=1");
    await field("行程名稱").fill("早餐會");
    const end = page.getByRole("spinbutton", exact("小時, 結束"));
    await end.press("ArrowDown");
    await button("建立行程").click();
    await expect(page.getByText("結束時間須晚於開始時間。")).toBeVisible();
    await end.press("ArrowUp");
    await page.getByRole("radio", exact("每週")).check();
    await blockWrites(page, true);
    await button("建立行程").click();
    await expect(page.getByText(/行程未儲存/)).toBeVisible();
    await expect(field("行程名稱")).toHaveValue("早餐會");
    await blockWrites(page, false);
    await button("建立行程").click();
    await expect(page.getByText("早餐會", { exact: true })).toBeVisible();
    await page.goto("/calendar?date=2027-01-04");
    await expect(page.getByText("早餐會", { exact: true })).toBeVisible();
    await page.goto("/");
    await expect(page.getByRole("link", { name: /早餐會/ })).toBeVisible();
  });
}
