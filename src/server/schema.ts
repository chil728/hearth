import { accountEmail as email } from "@/account-fields";
import { z } from "zod";
import { preferences } from "@/preferences";


const name = z.string().trim().min(1).max(100);
const password = z.string().min(12).max(256);
const version = z.int().nonnegative();
export const loginSchema = z.strictObject({ email, password: z.string().min(1).max(256) });
const profile = z.strictObject({
  name,
  email,
  phone: z.string().max(50),
  note: z.string().max(2000),
  src: z
    .string()
    .refine((value) => ["/ui/aidan.svg", "/ui/luis.svg"].includes(value))
    .optional(),
});
const home = z.strictObject({
  name,
  timezone: z
    .string()
    .refine((value) =>
      [
        "Asia/Taipei",
        "Asia/Tokyo",
        "Asia/Singapore",
        "Europe/London",
        "America/Los_Angeles",
      ].includes(value),
    ),
});
export const mutation = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("user"),
    version,
    profile: profile.optional(),
    preferences: preferences.optional(),
  }),
  z.strictObject({ type: z.literal("preferences"), preferences }),
  z.strictObject({ type: z.literal("home"), version, home }),
  z.strictObject({ type: z.literal("addMember"), email, name, password }),
  z.strictObject({ type: z.literal("removeMember"), id: z.uuid() }),
  z.strictObject({ type: z.literal("password"), current: z.string().min(1).max(256), password }),
  z.strictObject({ type: z.literal("revoke"), id: z.union([z.uuid(), z.literal("others")]) }),
]);
export type Mutation = z.infer<typeof mutation>;
export type User = {
  _id: string;
  role: "管理員" | "成員";
  profile: z.infer<typeof profile>;
  passwordHash: string;
  active: boolean;
  preferences: z.infer<typeof preferences>;
  version: number;
  authVersion: number;
};
export type Session = {
  _id: string;
  tokenHash: string;
  userId: string;
  authVersion: number;
  device: string;
  createdAt: Date;
  expiresAt: Date;
};
export type Home = z.infer<typeof home> & { _id: string; version: number };
