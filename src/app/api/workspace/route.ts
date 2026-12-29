import { api } from "@/server/auth";
import { readWorkspace, updateWorkspace } from "@/server/workspace";

export const GET = api(readWorkspace);
export const PATCH = api(updateWorkspace);
