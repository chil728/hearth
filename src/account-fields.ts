import { z } from "zod";

export const accountEmail = z.email().max(254).toLowerCase();

export const username = z.string().trim().normalize("NFKC").toLowerCase()
  .regex(/^[\p{L}\p{N}_-]{3,24}$/u);
export const genders = ["女性", "男性", "其他", "不透露"] as const;
export const details = z.strictObject({ username, gender: z.enum(genders), age: z.int().min(1).max(120) });

export function emailError(value: string) {
  const address = value.trim();
  if (!address) return "請輸入電子郵件地址。";
  return accountEmail.safeParse(address).success ? undefined : "請輸入有效的電子郵件地址。";
}
