"use client";

import { FormEvent, useMemo, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import { ArrowRight, Cloud, Eye, EyeOff, LockKeyhole, Scale, ShieldCheck } from "lucide-react";
import BrandMark from "@/components/brand";

export default function LoginPage() {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  const supabase = useMemo(() => configured ? createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  ) : null, [configured]);
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setMessage("");
    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        window.location.href = "/";
      } else {
        const { data, error } = await supabase.auth.signUp({
          email, password,
          options: { emailRedirectTo: window.location.origin + "/auth/callback" }
        });
        if (error) throw error;
        if (data.session) window.location.href = "/";
        else setMessage("Conta criada. Confira seu e-mail para confirmar o acesso.");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível autenticar.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-shell">
      <div className="login-glow" />
      <section className="login-card">
        <BrandMark />
        <div className="login-heading">
          <span className="eyebrow">ACESSO AO ESCRITÓRIO</span>
          <h1>{mode === "login" ? "Acesse sua conta" : "Crie seu acesso"}</h1>
          <p>Gerencie seus processos com segurança e eficiência.</p>
        </div>
        {!configured ? (
          <div className="setup-notice">
            <LockKeyhole size={19} />
            <div><strong>Banco de dados ainda não conectado</strong><p>Configure as variáveis do Supabase indicadas em .env.example para ativar o login e salvar dados reais.</p></div>
          </div>
        ) : (
          <form className="login-form" onSubmit={submit}>
            <label>E-mail<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="seu@email.com" required /></label>
            <label>Senha
              <div className="password-field">
                <input type={showPassword ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Sua senha" minLength={8} required />
                <button type="button" className="icon-button" onClick={() => setShowPassword(!showPassword)} aria-label="Mostrar senha">{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button>
              </div>
            </label>
            <button className="button button-primary button-full" disabled={busy}>{busy ? "Aguarde..." : mode === "login" ? "Entrar no CLAVIS" : "Criar conta"}<ArrowRight size={17} /></button>
            {message && <p className="form-message">{message}</p>}
            <button type="button" className="text-button" onClick={() => { setMode(mode === "login" ? "signup" : "login"); setMessage(""); }}>
              {mode === "login" ? "Ainda não tem acesso? Criar conta" : "Já possui acesso? Entrar"}
            </button>
          </form>
        )}
        <div className="login-security-note"><LockKeyhole size={14} /><span>Ambiente privado e protegido</span></div>
        <p className="login-footnote">CLAVIS Legal Tech · Gestão jurídica segura</p>
      </section>
      <section className="login-hero">
        <div className="login-hero-mark"><BrandMark compact /></div>
        <span className="eyebrow">CLAVIS · LEGAL TECH</span>
        <h2>Gestão jurídica <span>com confiança.</span></h2>
        <p>Uma plataforma para organizar o trabalho do escritório com cuidado especial à confidencialidade, aos documentos e à rotina jurídica.</p>
        <div className="login-features">
          <div className="login-feature"><ShieldCheck size={22} /><div><strong>Segurança avançada</strong><span>Controle de acesso e dados protegidos.</span></div></div>
          <div className="login-feature"><Scale size={22} /><div><strong>Gestão de atendimentos</strong><span>Fichas, clientes e histórico organizado.</span></div></div>
          <div className="login-feature"><Cloud size={22} /><div><strong>Documentos conectados</strong><span>Arquivos organizados com OneDrive.</span></div></div>
        </div>
      </section>
    </main>
  );
}