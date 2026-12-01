import type { Metadata } from "next";
import ModernNavbar from "@/components/portal/PortalNavbar";
import CuentaClient from "./CuentaClient";

export const metadata: Metadata = {
  title: "Mi NEXUS FAN ID",
  description: "Tu identidad deportiva en NEXUS: crea tu FAN ID, administra tu perfil y controla tus datos personales.",
  alternates: { canonical: "/cuenta" },
  robots: { index: false, follow: true },
};

export default function CuentaPage() {
  return (
    <>
      <ModernNavbar />
      <main className="min-h-screen bg-white pt-20">
        <CuentaClient />
      </main>
    </>
  );
}
