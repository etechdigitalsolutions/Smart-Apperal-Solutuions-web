import { Suspense } from "react";
import Header from "@/components/layout/header";
import Footer from "@/components/layout/footer";
import WhatsAppButton from "@/components/layout/whatsapp-button";

export default function StorefrontLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="site-shell">
      <Suspense fallback={null}>
        <Header />
      </Suspense>

      <main className="main-content">{children}</main>
      <Footer />
      <WhatsAppButton />
    </div>
  );
}