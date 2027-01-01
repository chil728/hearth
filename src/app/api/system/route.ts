import { api } from "@/server/http";
import { manualBackup, readSystem } from "@/server/services/system";

export const GET = api(readSystem);
export const POST = api(manualBackup);
