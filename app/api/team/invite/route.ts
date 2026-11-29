import { NextResponse } from "next/server";
import { createClient, getUserOrThrow } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const user = await getUserOrThrow();
    if (user.app_metadata?.clavis_role !== "owner") {
      return NextResponse.json({ error: "Somente o proprietário pode liberar novos acessos." }, { status: 403 });
    }

    const body = await request.json() as { email?: unknown };
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email) || email.length > 254) {
      return NextResponse.json({ error: "Informe um e-mail válido." }, { status: 400 });
    }
    if (email === user.email?.toLowerCase()) {
      return NextResponse.json({ error: "Este e-mail já é o proprietário do CLAVIS." }, { status: 400 });
    }

    const supabase = await createClient();
    const { error } = await supabase.rpc("clavis_create_invite", { p_email: email });
    if (error) {
      return NextResponse.json({ error: error.message || "Não foi possível liberar este acesso." }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      email,
      signupUrl: new URL("/login?mode=signup", request.url).toString()
    });
  } catch (error) {
    return NextResponse.json({
      error: error instanceof Error ? error.message : "Não foi possível criar o convite."
    }, { status: 401 });
  }
}
