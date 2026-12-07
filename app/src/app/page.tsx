import type { Metadata } from "next";
import { Fraunces, Gochi_Hand, Literata } from "next/font/google";

import { StorybookLanding } from "@/components/landing/storybook/StorybookLanding";
import "@/components/landing/storybook/storybook.css";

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
    "A play-points prediction game for kids where every rule a parent sets is enforced on-chain by a Solana program. Points only, no real money.",
};

export default function Home() {
  return (
    <div className={`${fraunces.variable} ${literata.variable} ${gochi.variable}`}>
      <StorybookLanding />
    </div>
  );
}
