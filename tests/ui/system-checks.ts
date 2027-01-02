import { expect, test, type Page, type Route } from "@playwright/test";
import type { SystemOverviewProps } from "@/components/ui";

export async function checkSystem(page: Page) {
  const at = Date.parse("2027-01-02T04:00:00+08:00");
  const daily = { kind: "daily", at: at - 3_600_000, bytes: 2048, verified: true };
  const damaged = { kind: "manual", at: at + 60_000, bytes: null, verified: false };
  const manual = { kind: "manual", at: at + 120_000, bytes: 4096, verified: true };
  const snapshot: NonNullable<SystemOverviewProps["status"]> = {
    at, zone: "Asia/Taipei", mode: "boot", atlas: false, webStarted: at - 7_200_000,
    dataBytes: 8192, indexBytes: 1024, freeBytes: 1_048_576,
    next: at + 23 * 3_600_000, due: false, ready: true, path: "D:\\Test-Backups",
    failure: null, records: [], limits: { daily: 14, manual: 10 },
  };
  const requests: string[] = [];
  const readSnapshot = (route: Route) => route.fulfill({ json: snapshot });
  let read = readSnapshot;
  let write = (route: Route) => route.abort();
  // Never forward a backup request, even if the test fails midway.
  await page.route("**/api/system**", (route) => {
    const method = route.request().method();
    requests.push(method);
    if (method === "GET") return read(route);
    if (method === "POST") return write(route);
    return route.abort();
  });

  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const refresh = button("更新系統狀態");
  const backup = button("立即備份");
  const history = page.getByRole("table", { name: "備份紀錄" });
  const detail = page.getByRole("dialog", { name: "備份詳情" });
  const success = page.getByText("新的手動備份已通過驗證。");
  const { hasTouch, isMobile } = test.info().project.use;

  await test.step("區分尚未備份與篩選無結果，詳情可讀取檔案大小", async () => {
    await page.goto("/system");
    await expect(page.getByText("尚未備份", { exact: true })).toBeVisible();
    snapshot.records = [daily];
    await refresh.click();
    await page.getByRole("radio", { name: "手動", exact: true }).press("Space");
    await expect(page.getByText("找不到手動備份")).toBeVisible();
    await button("查看全部備份").press("Enter");
    await expect(page.getByRole("heading", { name: "備份紀錄" })).toBeFocused();
    await expect(history.getByRole("cell", { name: "通過" })).toBeVisible();
    await expect(history.getByText("2 KB")).toBeVisible({ visible: !isMobile });
    await history.getByRole("button", { name: /自動備份詳情/ }).click();
    await expect(detail.getByText("2 KB")).toBeVisible();
    await expect(detail).toContainText("已通過解密與內容檢查");
    await page.keyboard.press("Escape");
    await expect(detail).toBeHidden();
  });

  await test.step("斷線保留紀錄及更新時間，恢復連線後才可備份", async () => {
    read = (route) => route.abort("internetdisconnected");
    await refresh.click();
    await expect(page.getByText(/無法連線至主機/)).toBeVisible();
    await expect(page.getByText(/最後更新.*04:00/)).toBeVisible();
    await expect(history.getByRole("cell", { name: "通過" })).toBeVisible();
    await expect(backup).toBeDisabled();
    read = readSnapshot;
    await refresh.click();
    await expect(backup).toBeEnabled();
  });

  await test.step("備份結果不明時只重查，保留上次可用的備份", async () => {
    requests.length = 0;
    await backup.click();
    const prompt = page.getByRole("dialog", { name: "建立手動備份？" });
    await expect(prompt).toContainText("所有成員");
    await page.keyboard.press("Escape");
    await expect(prompt).toBeHidden();
    expect(requests).toEqual([]);
    await backup.click();
    await button("確認備份").click();
    await expect(page.getByText(/備份結果待確認/)).toBeVisible();
    await expect(backup).toBeDisabled();
    snapshot.at = damaged.at + 1000;
    snapshot.records = [damaged, daily];
    await refresh.click();
    await expect(history.getByRole("cell", { name: "失敗" })).toBeVisible();
    await expect(page.getByText("自動備份已驗證")).toBeVisible();
    await expect(success).toBeHidden();
    await history.getByRole("button", { name: /手動備份詳情/ }).click();
    await expect(detail).toContainText("未通過驗證，請勿用於還原");
    await page.keyboard.press("Escape");
    expect(requests).toEqual(["POST", "GET", "GET"]);
  });

  await test.step("連按只送出一次備份，核對紀錄後才通知成功", async () => {
    requests.length = 0;
    const save = Promise.withResolvers<void>();
    const verify = Promise.withResolvers<void>();
    write = async (route) => {
      await save.promise;
      snapshot.at = manual.at + 1000;
      snapshot.records = [manual, damaged, daily];
      await readSnapshot(route);
    };
    read = async (route) => {
      await verify.promise;
      await readSnapshot(route);
    };
    try {
      if (hasTouch) await backup.tap();
      else await backup.click();
      await button("確認備份").click();
      const pending = button("備份中");
      await expect(pending).toBeDisabled();
      if (hasTouch) await pending.tap({ force: true });
      else await pending.click({ force: true });
      await page.keyboard.press("Enter");
      save.resolve();
      await expect(button("核對中")).toBeDisabled();
      await expect(refresh).toBeDisabled();
      await expect(success).toBeHidden();
    } finally {
      save.resolve();
      verify.resolve();
    }
    await expect(success).toBeVisible();
    await expect(page.getByText("手動備份已驗證")).toBeVisible();
    expect(requests).toEqual(["POST", "GET"]);
  });

  await test.step("撤銷權限後移除備份紀錄與檔案位置", async () => {
    read = (route) => route.fulfill({ status: 403, json: {} });
    await refresh.click();
    await expect(page.getByRole("heading", { name: /403.*沒有存取權限/ })).toBeVisible();
    await expect(history).toBeHidden();
    await expect(page.getByText(/Test-Backups/)).toHaveCount(0);
  });
}
