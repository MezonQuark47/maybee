import type { Metadata } from "next";
import { DynaPuff, Lexend } from "next/font/google";

import "@solana/wallet-adapter-react-ui/styles.css";
import "./globals.css";

import { ChainSigners, TxToaster } from "@/components/providers/ChainSigners";
import { KidSessionProvider } from "@/components/providers/KidSession";
import { WalletProviders } from "@/components/providers/WalletProviders";

const dynapuff = DynaPuff({ variable: "--font-dynapuff", subsets: ["latin", "latin-ext"] });
const lexend = Lexend({ variable: "--font-lexend", subsets: ["latin", "latin-ext"] });

export const metadata: Metadata = {
  title: "Maybee: little guesses, big lessons",
  description:
    "A play-points prediction game for kids where every rule a parent sets is enforced on-chain by a Solana program. Points only, no real money.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${dynapuff.variable} ${lexend.variable} h-full antialiased`}>
      <body className="min-h-full">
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
