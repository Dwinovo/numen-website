import { redirect } from "next/navigation";
import { adminSectionsFor } from "@/server/admin";
import { requireViewer } from "@/server/session";

/** /admin 直接进第一个有权限的栏目 */
export default async function AdminHome() {
  const viewer = await requireViewer("/admin");
  const [first] = await adminSectionsFor(viewer.userId);
  redirect(first?.href ?? "/");
}
