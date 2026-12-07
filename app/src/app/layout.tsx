import type { Metadata } from "next";
import { Baloo_2, Nunito } from "next/font/google";

import "@solana/wallet-adapter-react-ui/styles.css";
import "./globals.css";

import { SiteHeader } from "@/components/SiteHeader";
import { ChainSigners, TxToaster } from "@/components/providers/ChainSigners";
import { KidSessionProvider } from "@/components/providers/KidSession";
import { WalletProviders } from "@/components/providers/WalletProviders";

const baloo = Baloo_2({
  variable: "--font-baloo",
  subsets: ["latin", "latin-ext"],
  weight: ["500", "600", "700", "800"],
});

const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin", "latin-ext"],
  weight: ["500", "600", "700", "800", "900"],
});

export const metadata: Metadata = {
  title: "Maybee: little guesses, big lessons",
  description:
    "A play-points prediction game for kids where every rule a parent sets is enforced on-chain by a Solana program. Points only, no real money.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${baloo.variable} ${nunito.variable} h-full antialiased`}>
      <body className="min-h-full">
        <WalletProviders>
          <KidSessionProvider>
            <ChainSigners />
            <TxToaster />
            <div className="flex min-h-screen flex-col">
              <SiteHeader />
              <main className="mx-auto w-full max-w-6xl flex-1 px-6 pb-20">{children}</main>
              <footer className="mx-auto w-full max-w-6xl px-6 pb-10 text-sm text-muted">
                Maybee runs on Solana devnet. Points are for play only and have no value.
              </footer>
            </div>
          </KidSessionProvider>
        </WalletProviders>
      </body>
    </html>
  );
}
