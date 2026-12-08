import type { Metadata } from "next";

import { StorybookLanding } from "@/components/landing/storybook/StorybookLanding";
import "@/components/landing/storybook/storybook.css";

export const metadata: Metadata = {
  title: "Maybee: little guesses, big lessons",
  description:
    "A prediction game for kids, played with points instead of money. Every rule a parent sets is checked by a Solana program.",
};

export default function Home() {
  return <StorybookLanding />;
}
