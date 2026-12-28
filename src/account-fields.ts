import { z } from "zod";

export const accountEmail = z.email().max(254).toLowerCase();

export function emailError(value: string) {
  const address = value.trim();
  if (!address) return "請輸入電子郵件地址。";
  return accountEmail.safeParse(address).success ? undefined : "請輸入有效的電子郵件地址。";
}
