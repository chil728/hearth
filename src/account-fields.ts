import { z } from "zod";

export const accountEmail = z.email().max(254).toLowerCase();

export const username = z.string().trim().normalize("NFKC").toLowerCase()
  .regex(/^[\p{L}\p{N}_-]{3,24}$/u);
export const genders = ["女性", "男性", "其他", "不透露"] as const;
export const details = z.strictObject({ username, gender: z.enum(genders), age: z.int().min(1).max(120) });

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 256;
export const PASSWORD_ALLOWED = /^[\x21-\x7E]+$/;
export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN, `密碼至少需要 ${PASSWORD_MIN} 個字元。`)
  .max(PASSWORD_MAX, `密碼不可超過 ${PASSWORD_MAX} 個字元。`)
  .regex(PASSWORD_ALLOWED, "密碼只能使用英文字母、數字與英文半形符號。")
  .regex(/[A-Z]/, "密碼需包含至少 1 個大寫英文字母。")
  .regex(/[0-9]/, "密碼需包含至少 1 個數字。");

export type PasswordRule = {
  id: "length" | "uppercase" | "number" | "chars";
  label: string;
  met: boolean;
};

export type PasswordEvaluation = {
  rules: readonly PasswordRule[];
  valid: boolean;
  score: 0 | 1 | 2 | 3 | 4;
  label: "" | "弱" | "普通" | "強" | "非常強";
  tone: "none" | "danger" | "warning" | "info" | "success";
};

export function evaluatePassword(value: string): PasswordEvaluation {
  const hasLength = value.length >= PASSWORD_MIN && value.length <= PASSWORD_MAX;
  const hasUpper = /[A-Z]/.test(value);
  const hasLower = /[a-z]/.test(value);
  const hasNumber = /[0-9]/.test(value);
  const hasSymbol = /[^A-Za-z0-9]/.test(value) && PASSWORD_ALLOWED.test(value);
  const hasAllowedChars = value.length > 0 && PASSWORD_ALLOWED.test(value);
  const rules: readonly PasswordRule[] = [
    { id: "length", label: `至少 ${PASSWORD_MIN} 個字元`, met: hasLength },
    { id: "uppercase", label: "至少 1 個大寫英文字母", met: hasUpper },
    { id: "number", label: "至少 1 個數字", met: hasNumber },
    { id: "chars", label: "僅限英文字母、數字與英文半形符號", met: hasAllowedChars },
  ];
  const valid = hasLength && hasUpper && hasNumber && hasAllowedChars;
  if (!value) {
    return { rules, valid: false, score: 0, label: "", tone: "none" };
  }
  if (!hasAllowedChars) {
    return { rules, valid: false, score: 1, label: "弱", tone: "danger" };
  }
  const variety = [hasUpper, hasLower, hasNumber, hasSymbol].filter(Boolean).length;
  const lengthPts = value.length >= 16 ? 3 : value.length >= 12 ? 2 : value.length >= PASSWORD_MIN ? 1 : 0;
  const points = lengthPts + variety;
  let score: 1 | 2 | 3 | 4;
  if (!valid) {
    score = points >= 4 ? 2 : 1;
  } else if (points >= 6 || (value.length >= 12 && variety >= 3)) {
    score = 4;
  } else if (points >= 4) {
    score = 3;
  } else {
    score = 2;
  }
  const meta = {
    1: { label: "弱" as const, tone: "danger" as const },
    2: { label: "普通" as const, tone: "warning" as const },
    3: { label: "強" as const, tone: "info" as const },
    4: { label: "非常強" as const, tone: "success" as const },
  }[score];
  return { rules, valid, score, ...meta };
}

export function passwordError(value: string) {
  if (!value) return "請輸入密碼。";
  const result = passwordSchema.safeParse(value);
  return result.success ? undefined : result.error.issues[0]?.message;
}

export function emailError(value: string) {
  const address = value.trim();
  if (!address) return "請輸入電子郵件地址。";
  return accountEmail.safeParse(address).success ? undefined : "請輸入有效的電子郵件地址。";
}
