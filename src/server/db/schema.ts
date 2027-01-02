import { accountEmail as email, genders, passwordSchema, username, type details } from "@/domain/account-fields";
import { z } from "zod";
import { accountingSchema, calendarSchema, preferences } from "@/domain/preferences";

const name = z.string().trim().min(1).max(100);
export const password = passwordSchema;
const version = z.int().nonnegative();
export const loginSchema = z.strictObject({
  email: z.union([email, username]),
  password: z.string().min(1).max(256),
});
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
const entry = z.strictObject({
  id: name,
  date: z.iso.date(),
  title: z.string(),
  category: name,
  kind: z.enum(["income", "expense"]),
  amount: z.number().positive(),
});
const day = z.int().min(1).max(31);
const event = z.strictObject({
  id: name,
  title: z.string().min(1),
  date: z.iso.date(),
  startTime: z.string(),
  endTime: z.string(),
  allDay: z.boolean().optional(),
  repeat: z.enum(["none", "daily", "weekly", "monthly", "custom"]).optional(),
  customRepeat: z
    .discriminatedUnion("kind", [
      z.strictObject({ kind: z.literal("interval"), interval: z.int().min(1).max(3650) }),
      z.strictObject({ kind: z.literal("monthday"), days: z.array(day).readonly() }),
      z.strictObject({
        kind: z.literal("weekdays"),
        weekdays: z.array(z.int().min(0).max(6)).readonly(),
      }),
    ])
    .optional(),
  categoryId: name,
  place: z.string().optional(),
  notes: z.string().optional(),
  participantIds: z.array(name).readonly(),
  reminder: z.boolean().optional(),
  focusLevel: z.enum(["quick", "detail"]).optional(),
});
export const records = z.strictObject({
  events: z.array(event),
  ledger: z.partialRecord(z.enum(["TWD", "USD", "JPY", "HKD"]), z.array(entry)),
});
export const mutation = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("records"), version, records }),
  z.strictObject({
    type: z.literal("user"),
    version,
    profile: profile.optional(),
    details: z.strictObject({ age: z.int().min(1).max(120), gender: z.enum(genders) }).optional(),
    preferences: preferences.optional(),
  }),
  z.strictObject({
    type: z.literal("preferences"),
    preferences,
    expected: z.strictObject({
      calendar: calendarSchema.nullable().optional(),
      accounting: accountingSchema.nullable().optional(),
    }).optional(),
  }),
  z.strictObject({ type: z.literal("home"), version, home }),
  z.strictObject({ type: z.literal("review"), id: z.uuid(), approve: z.boolean() }),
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
  records?: z.infer<typeof records>;
  recordVersion?: number;
  personalHome?: Home;
  details?: z.infer<typeof details>;
  mustChangePassword?: boolean;
  pending?: boolean;
  googleId?: string;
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
