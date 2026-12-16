import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import CommandCenter from "@/components/CommandCenter";

export default async function DashboardPage() {
  const user = await getSessionUser();

  if (!user) {
    redirect("/login");
  }

  return <CommandCenter userEmail={user.email} />;
}
