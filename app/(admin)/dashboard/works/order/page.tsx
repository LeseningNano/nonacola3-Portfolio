import { redirect } from "next/navigation";

export default function LegacyWorkOrderPage() {
  redirect("/dashboard/works?reorder=1");
}
