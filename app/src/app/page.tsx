import type { Metadata } from "next";

import { StorybookLanding } from "@/components/landing/storybook/StorybookLanding";
import "@/components/landing/storybook/storybook.css";

export const metadata: Metadata = {
  title: "Maybee: little guesses, big lessons",
  description:
    "A play-points prediction game for kids where every rule a parent sets is enforced on-chain by a Solana program. Points only, no real money.",
};

export default function Home() {
  return <StorybookLanding />;
}
