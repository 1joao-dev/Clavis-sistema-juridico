"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import { ArrowRight, Cloud, Eye, EyeOff, LockKeyhole, Scale, ShieldCheck } from "lucide-react";
import BrandMark from "@/components/brand";

export default function LoginPage() {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  const supabase = useMemo(() => configured ? createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  ) : null, [configured]);
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("mode") === "signup") setMode("signup");
  }, []);

  function switchMode() {
    const nextMode = mode === "login" ? "signup" : "login";
    setMode(nextMode);
    setFullName("");
    setPassword("");
    setConfirmPassword("");
    setMessage("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    if (mode === "signup" && fullName.trim().length < 3) {
      setMessage("Informe seu nome completo para criar a conta.");
      return;
    }
    if (mode === "signup" && password !== confirmPassword) {
      setMessage("As senhas não coincidem. Confira os dois campos.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        window.location.href = "/";
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim().toLowerCase(),
          password,
          options: {
            data: { full_name: fullName.trim() },
            emailRedirectTo: window.location.origin + "/auth/callback"
          }
        });
        if (error) throw error;
        if (data.session) {
          window.location.href = "/";
        } else {
          setMessage("Cadastro iniciado. Confira sua caixa de entrada e confirme o e-mail para ativar seu acesso ao CLAVIS.");
        }
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível autenticar.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className={"login-shell " + (mode === "signup" ? "login-shell-signup" : "")}>
      <div className="login-glow" aria-hidden="true" />
      <section className="login-card">
        <BrandMark />
        <div className="login-heading">
          <span className="eyebrow">{mode === "login" ? "ACESSO AO ESCRITÓRIO" : "CADASTRO INDIVIDUAL"}</span>
          <h1>{mode === "login" ? "Acesse sua conta" : "Crie sua conta no CLAVIS"}</h1>
          <p>{mode === "login"
            ? "Gerencie seus processos com segurança e eficiência."
            : "Crie seu acesso individual. Seus clientes, atendimentos e OneDrive ficam vinculados ao seu login."}</p>
        </div>
        {!configured ? (
          <div className="setup-notice">
            <LockKeyhole size={19} />
            <div><strong>Banco de dados ainda não conectado</strong><p>Configure as variáveis do Supabase indicadas em .env.example para ativar o login e salvar dados reais.</p></div>
          </div>
        ) : (
          <form className="login-form" onSubmit={submit}>
            {mode === "signup" && <label>Nome completo
              <input type="text" value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Seu nome completo" autoComplete="name" minLength={3} required />
            </label>}
            <label>E-mail
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="seu@email.com"
                autoComplete="email"
                required
              />
            </label>
            <label>Senha
              <div className="password-field">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder={mode === "signup" ? "Crie uma senha forte" : "Sua senha"}
                  minLength={mode === "signup" ? 12 : undefined}
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  required
                />
                <button type="button" className="icon-button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}>
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
              {mode === "signup" && <span className="password-hint">Use pelo menos 12 caracteres e uma senha exclusiva para o CLAVIS.</span>}
            </label>
            {mode === "signup" && (
              <label>Confirmar senha
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  placeholder="Digite a senha novamente"
                  minLength={12}
                  autoComplete="new-password"
                  required
                />
              </label>
            )}
            <button className="button button-primary button-full login-submit" disabled={busy}>
              <span>{busy ? "Aguarde..." : mode === "login" ? "Entrar no CLAVIS" : "Criar minha conta"}</span>
              <ArrowRight size={17} />
            </button>
            {message && <p className="form-message" role="status">{message}</p>}
            <button type="button" className="text-button" onClick={switchMode}>
              {mode === "login" ? "Ainda não tem conta? Criar conta" : "Já possui acesso? Entrar"}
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
