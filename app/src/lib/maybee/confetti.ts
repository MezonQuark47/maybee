"use client";

/** A happy burst for wins: honey, mint, grape and sky. No coins, no casino vibes. */
export const celebrate = async () => {
  const confetti = (await import("canvas-confetti")).default;
  confetti({
    particleCount: 140,
    spread: 80,
    startVelocity: 38,
    origin: { y: 0.65 },
    colors: ["#ffc53d", "#2fbf84", "#7c6bf2", "#4bb3f5", "#ff8f7a"],
    scalar: 1.1,
  });
};
