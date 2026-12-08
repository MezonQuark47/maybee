import { parseInviteFragment, type InvitePayload } from "./crypto";

export const JUDGE_MODE = process.env.NEXT_PUBLIC_MAYBEE_JUDGE_MODE !== "off";

const DEMO_KIDS: { pin: string; invite: string }[] = [
  {
    pin: "1234",
    invite:
      "m1.4pc3MuuaSSM5hZ1bkor7N96rPk6bqNxJ6tftRiTENxPs.250000.zo9rWcs0ehs8S7_XLw6vEw.baHLVvkTUyvOCLgc.23fAL79tT4ouJ01MXFY-DNI81ch_P8Gf30IBazdqwHziKmRaRFrtgwoCHO9qr0KwZ_-AoHu0Ivlx0Ixqe8ZxhFA4qDtvkGcFYBHxZCMnCDs.1.Captain%20Honey",
  },
  {
    pin: "5678",
    invite:
      "m1.4TkjGyRvzN3t5aFHtGMoixL4XKEu7AWCEJmqjboAndEw.250000.a4j7Oy4H8jvHg4XcRaWIYw.wZjjjHjMwLKujs77.rn4WJHApjGHrt1IGi8kVIm6b612xN4tCJUSf30yJP9pgUkaqUvrZTnO3ICrZcJG1QGtiedquSZ3cEX_ND4M2DoYIS9pwnVPE9wOW6FiO39g.4.Little%20Owl",
  },
];

export interface DemoKid {
  pin: string;
  invite: string;
  payload: InvitePayload;
}

export const demoKids = (): DemoKid[] =>
  JUDGE_MODE
    ? DEMO_KIDS.flatMap((k) => {
        const payload = parseInviteFragment(k.invite);
        return payload ? [{ ...k, payload }] : [];
      })
    : [];

const PINS_KEY = "maybee:judgePins";

const readPins = (): Record<string, string> => {
  try {
    return JSON.parse(localStorage.getItem(PINS_KEY) ?? "{}") as Record<string, string>;
  } catch {
    return {};
  }
};

export const rememberJudgePin = (childId: string, pin: string) => {
  if (!JUDGE_MODE) return;
  try {
    localStorage.setItem(PINS_KEY, JSON.stringify({ ...readPins(), [childId]: pin }));
  } catch {
    /* ignore */
  }
};

export const judgePinFor = (childId: string): string | null => {
  if (!JUDGE_MODE) return null;
  return demoKids().find((k) => k.payload.child === childId)?.pin ?? readPins()[childId] ?? null;
};
