import { identity } from "@/server/auth/session";
import { cookies } from "next/headers";
import { readTheme } from "@/features/workspace/appearance";
import { Welcome } from "./welcome/welcome";
import type { Metadata } from "next";
import { Overview } from "@/features/overview/overview";
import { cache } from "react";

const currentUser = cache(identity);

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await currentUser()) ? "總覽 | Hearth" : "Hearth | 一家人的日常" };
}

export default async function HomePage({ searchParams }: PageProps<"/">) {
  if (!(await currentUser())) {
    return <Welcome initialTheme={readTheme((await cookies()).get("hearth-theme")?.value)} />;
  }
  const { demo } = await searchParams;
  return <Overview demo={demo === "1"} />;
}
