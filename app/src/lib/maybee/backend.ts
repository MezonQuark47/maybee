// Picks the data backend: the Maybee program on devnet (default) or the
// local demo store (NEXT_PUBLIC_MAYBEE_NETWORK=local), behind one interface.

import { ChainMaybee, type SignerWallet } from "./chain/client";
import { maybee as localMaybee, type MaybeeState } from "./store";
import type { MarketDraft } from "./templates";
import type { ChildProfile, LimitKind, LimitRequest, Market, Policy, Pubkey } from "./types";

export const NETWORK: "devnet" | "local" = process.env.NEXT_PUBLIC_MAYBEE_NETWORK === "local" ? "local" : "devnet";

export interface MaybeeBackend {
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => MaybeeState;
  getServerSnapshot: () => MaybeeState;
  setParentSigner(wallet: SignerWallet | null): void;
  setKidSigner(wallet: SignerWallet | null): void;
  reset(): void;
  becomeCurator(wallet: Pubkey): Promise<void>;
  registerParent(parent: Pubkey): Promise<void>;
  createChild(
    parent: Pubkey,
    input: { nickname: string; avatarId: number; childSigner: Pubkey; policy: Policy; startingPoints: number }
  ): Promise<ChildProfile>;
  updatePolicy(parent: Pubkey, childId: string, policy: Policy): Promise<void>;
  setChildActive(parent: Pubkey, childId: string, active: boolean): Promise<void>;
  rotateChildSigner(parent: Pubkey, childId: string, newSigner: Pubkey): Promise<void>;
  grantPoints(parent: Pubkey, childId: string, amount: number): Promise<void>;
  /** Sends the kid's device key devnet SOL for fees and rent (no-op in local mode). */
  topUpChildFees(parent: Pubkey, childId: string): Promise<void>;
  respondLimitRequest(parent: Pubkey, requestId: string, approve: boolean): Promise<void>;
  createMarket(creator: Pubkey, scope: "global" | "family", draft: MarketDraft): Promise<Market | undefined>;
  cancelMarket(authority: Pubkey, marketId: number): Promise<void>;
  /** A "pick one" family question: one YES/NO question per option, created together. */
  createFamilyChoice(
    parent: Pubkey,
    input: { stem: string; options: string[]; closeTs: number; resolveAfterTs: number }
  ): Promise<void>;
  /** Names the winner: that option settles YES and every other option NO. */
  resolveFamilyChoice(parent: Pubkey, marketIds: number[], winnerId: number, evidence: string | null): Promise<void>;
  cancelFamilyChoice(parent: Pubkey, marketIds: number[]): Promise<void>;
  /** Permissionless once a price question's settlement window has passed. */
  cancelMissedMarket(marketId: number): Promise<void>;
  resolveManual(resolver: Pubkey, marketId: number, outcome: boolean, evidence: string | null): Promise<void>;
  resolveByResolver(resolver: Pubkey, marketId: number, outcome: boolean, evidence: string): Promise<void>;
  resolveByPyth(
    marketId: number,
    price: { value: number; expo: number; publishTime: number; account: string }
  ): Promise<void>;
  placePrediction(signer: Pubkey, childId: string, marketId: number, side: boolean, amount: number): Promise<void>;
  claim(marketId: number, childId: string): Promise<number>;
  claimAllowance(signer: Pubkey, childId: string): Promise<void>;
  requestLimitChange(
    signer: Pubkey,
    childId: string,
    kind: LimitKind,
    requestedValue: number,
    reasonCode: number
  ): Promise<LimitRequest | undefined>;
  proposeGoal(signer: Pubkey, childId: string, title: string, deadline: number, stake: number): Promise<Market | undefined>;
  approveGoal(parent: Pubkey, marketId: number, matchBps: number): Promise<void>;
  rejectGoal(parent: Pubkey, marketId: number): Promise<void>;
  resolveGoal(parent: Pubkey, marketId: number, achieved: boolean, note: string | null): Promise<void>;
}

export const backend: MaybeeBackend = NETWORK === "local" ? localMaybee : new ChainMaybee();
