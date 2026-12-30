import { forbidden } from "next/navigation";

export const metadata = { title: "403 沒有存取權限 | Hearth" };

export default function ForbiddenPage() {
  forbidden();
}
