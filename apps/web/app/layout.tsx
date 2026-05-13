import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DocuStruct AI",
  description: "Inteligencia documental con validacion humana y auditoria."
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
