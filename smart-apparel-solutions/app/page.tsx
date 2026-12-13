import { Suspense } from "react";
import Header from "@/components/layout/header";
import Footer from "@/components/layout/footer";
import StorefrontHomePage from "@/app/(storefront)/page";

export default function Home() {
  return (
    <div className="site-shell">
      <Suspense fallback={null}>
        <Header />
      </Suspense>

      <main className="main-content">
        <StorefrontHomePage />
      </main>
      <Footer />
    </div>
  );
}