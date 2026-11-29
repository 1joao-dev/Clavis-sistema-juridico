import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CLAVIS | Legal Tech",
  description: "Gestão jurídica, fichas de atendimento e documentos em um só lugar.",
  applicationName: "CLAVIS Legal Tech",
  icons: { icon: "/clavis-mark.svg" }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pt-BR"><body>{children}</body></html>;
}