import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CLAVIS | Legal Tech",
  description: "Gestão jurídica completa, segura e inteligente. Processos, clientes, atendimentos e documentos em um só lugar.",
  applicationName: "CLAVIS Legal Tech",
  icons: { icon: "/clavis-mark.svg" }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pt-BR"><body>{children}</body></html>;
}