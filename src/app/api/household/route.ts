import { api } from "@/server/auth";
import { readHousehold, updateHousehold } from "@/server/household";

export const GET = api(readHousehold);
export const PATCH = api(updateHousehold);
