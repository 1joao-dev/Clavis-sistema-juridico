import { redirect } from "next/navigation";
import Dashboard from "@/components/dashboard";
import { createClient } from "@/lib/supabase/server";

export default async function HomePage() {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  if (!configured) return <Dashboard demoMode />;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const userRole = user.app_metadata?.clavis_role === "owner" ? "owner" : "member";
  const displayName = userRole === "owner" ? "João" : String(user.user_metadata?.full_name ?? "Advogado");

  return <Dashboard userEmail={user.email ?? ""} userRole={userRole} displayName={displayName} />;
}
