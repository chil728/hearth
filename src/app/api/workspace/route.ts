import { api } from "@/server/http";
import { readWorkspace, updateWorkspace } from "@/server/services/workspace";

export const GET = api(readWorkspace);
export const PATCH = api(updateWorkspace);
