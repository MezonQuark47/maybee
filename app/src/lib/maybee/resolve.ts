// "Check result": settles automatic markets once their time has come.
// Pyth markets are permissionless; weather markets are settled by the robot key.

import { readPythPrice, weatherOutcome } from "./oracles";
import { backend } from "./backend";
import { missedPriceWindow, priceWindowProblem } from "./rules";
import { WEATHER_ROBOT } from "./store";
import type { Market } from "./types";

export const isAutomatic = (m: Market) => m.source.kind === "pyth" || m.source.kind === "resolver";

export const canCheckResult = (m: Market, now: number) =>
  m.status === "open" && isAutomatic(m) && now >= m.resolveAfterTs && !missedPriceWindow(m, now);

export { missedPriceWindow };

export const checkResult = async (m: Market) => {
  if (m.source.kind === "pyth") {
    const price = await readPythPrice(m.source.feedId);
    const problem = priceWindowProblem(m, price.publishTime);
    if (problem === "early") throw new Error("The next price isn't out yet. Try again in a moment!");
    if (problem === "missed") {
      throw new Error("Nobody checked the price in time, so this question will be cancelled and points come back.");
    }
    await backend.resolveByPyth(m.id, {
      value: price.value,
      expo: price.expo,
      publishTime: price.publishTime,
      account: price.account,
    });
    return;
  }
  if (m.source.kind === "resolver") {
    const result = await weatherOutcome(m.source);
    await backend.resolveByResolver(WEATHER_ROBOT, m.id, result.outcome, result.evidence);
    return;
  }
  throw new Error("A grown-up decides this one.");
};

/** Anyone may cancel a price question whose settlement window passed; every stake comes back. */
export const returnPoints = (m: Market) => backend.cancelMissedMarket(m.id);
