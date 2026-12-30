import { PageStatus } from "@/components/ui";

export const metadata = { title: "404 找不到這個頁面 | Hearth" };

export default function NotFound() {
  return <PageStatus code={404} />;
}
