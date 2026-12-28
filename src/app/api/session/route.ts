import { api, login, logout } from "@/server/auth";

export const POST = api(login);
export const DELETE = api(logout);
