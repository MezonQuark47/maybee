import type { Metadata } from "next";
import { Fraunces, Gochi_Hand, Literata } from "next/font/google";

import "@solana/wallet-adapter-react-ui/styles.css";
import "./globals.css";

import { InkFilters } from "@/components/InkFilters";
import { ChainSigners, TxToaster } from "@/components/providers/ChainSigners";
import { KidSessionProvider } from "@/components/providers/KidSession";
import { WalletProviders } from "@/components/providers/WalletProviders";

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin", "latin-ext"],
  axes: ["SOFT", "WONK", "opsz"],
  style: ["normal", "italic"],
});
const literata = Literata({ variable: "--font-literata", subsets: ["latin", "latin-ext"] });
const gochi = Gochi_Hand({ variable: "--font-gochi", subsets: ["latin"], weight: "400" });

export const metadata: Metadata = {
  title: "Maybee: little guesses, big lessons",
  description:
    "A prediction game for kids, played with points instead of money. Every rule a parent sets is checked by a Solana program.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${fraunces.variable} ${literata.variable} ${gochi.variable} h-full antialiased`}>
      <body className="min-h-full">
        <InkFilters />
        <WalletProviders>
          <KidSessionProvider>
            <ChainSigners />
            <TxToaster />
            {children}
          </KidSessionProvider>
        </WalletProviders>
      </body>
    </html>
  );
}
