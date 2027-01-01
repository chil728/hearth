import { api } from "@/server/http";
import { login, logout } from "@/server/auth/session";

export const POST = api(login);
export const DELETE = api(logout);
