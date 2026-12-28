import { api } from "@/server/auth";
import { manualBackup, readSystem } from "@/server/system";

export const GET = api(readSystem);
export const POST = api(manualBackup);
