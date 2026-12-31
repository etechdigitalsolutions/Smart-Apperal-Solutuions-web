import type { Metadata } from "next";
import localFont from "next/font/local";
import { Montserrat } from "next/font/google";
import { CartProvider } from "@/hooks/useCart";
import "@/styles/tokens.css";
import "@/styles/globals.css";
import "@/styles/auth-account.css";
import "@/styles/admin.css";
import "@/styles/tamil.css"; // new, must be the last CSS import

import "@/styles/sinhala.css";
import { WishlistProvider } from "@/context/WishlistContext";
import { AuthProvider } from "@/hooks/useAuth";
import { LanguageProvider } from "@/context/LanguageContext";
import MobileBottomNav from "@/components/layout/MobileBottomNav";
import { ToastProvider } from "@/context/ToastContext";
import FormValidationMessages from "@/components/ui/FormValidationMessages"; // new

const montserrat = Montserrat({
  subsets: ["latin", "latin-ext"],
  variable: "--font-sans", // same name Inter used
  display: "swap",
});

const notoSansSinhala = localFont({
  src: "./fonts/noto-sans-sinhala.woff2",
  weight: "100 900",
  variable: "--font-sinhala",
  display: "swap",
});

const notoSansTamil = localFont({
  src: "./fonts/noto-sans-tamil.woff2",
  weight: "100 900",
  variable: "--font-tamil",
  display: "swap",
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  title: "Smart Apparel Solutions",
  description: "Industrial sewing, cutting & finishing machines, spare parts and accessories in Sri Lanka",
  metadataBase: new URL("https://www.smartapparelsolutions.lk"),
  icons: {
    icon: "/images/logo/smart-apperal-logo.png",
    shortcut: "/images/logo/smart-apperal-logo.png",
    apple: "/images/logo/smart-apperal-logo.png",
  },
  openGraph: {
    title: "Smart Apparel Solutions",
    description: "Industrial sewing, cutting & finishing machines, spare parts and accessories in Sri Lanka",
    type: "website",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${montserrat.variable} ${notoSansSinhala.variable} ${notoSansTamil.variable}`}>
        <FormValidationMessages /> {/* new */}
        <LanguageProvider>
          <AuthProvider>
            <ToastProvider>
              <CartProvider>
                <WishlistProvider>
                  {children}
                  <MobileBottomNav />
                </WishlistProvider>
              </CartProvider>
            </ToastProvider>
          </AuthProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}