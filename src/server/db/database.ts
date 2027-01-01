import type { MongoClient } from "mongodb";
import { client } from "./mongo.mjs";
import type { User, Session, Home } from "./schema";

const cache = globalThis as typeof globalThis & { hearth?: MongoClient };
export function connection() {
  cache.hearth ??= client();
  return cache.hearth.db();
}
export function database() {
  const db = connection();
  return {
    users: db.collection<User>("users"),
    sessions: db.collection<Session>("sessions"),
    codes: db.collection<{ _id: string; proof: string; remaining: number; expiresAt: Date }>("codes"),
    attempts: db.collection<{ _id: string; count: number; expiresAt: Date }>("attempts"),
    homes: db.collection<Home>("households"),
  };
}
