// Devnet backend: the same operations as the local demo store, sent as real
// transactions to the Maybee program. State is read back from the chain.

import "./polyfills";

import { AnchorProvider, Program, type Idl } from "@anchor-lang/core";
import {
  Connection,
  Keypair,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
  VersionedTransaction,
} from "@solana/web3.js";
import BN from "bn.js";
import { Buffer } from "buffer";

import { choiceQuestion, guessText } from "../choices";
import idlJson from "../idl/maybee.json";
import { MaybeeError, type RefusalCode } from "../errors";
import { feedById } from "../feeds";
import { DEVNET_RPC } from "../oracles";
import { DEFAULT_CHILD_FEE_SOL } from "../policy";
import { settledPayout } from "../rules";
import { emptyState, positionKey, type HistoryItem, type MaybeeState } from "../store";
import type { MarketDraft } from "../templates";
import {
  Category,
  type ActivityEvent,
  type ChildProfile,
  type LimitKind,
  type Market,
  type Policy,
  type Pubkey,
} from "../types";
import {
  childFromChain,
  limitRequestFromChain,
  marketFromChain,
  policyToChain,
  sourceToChain,
  type Raw,
} from "./convert";
import { PROGRAM_ID, childPda, configPda, limitRequestPda, marketPda, parentPda, positionPda } from "./pdas";

/** Account type by discriminator (hex), from the IDL. */
const ACCOUNT_TYPES = new Map<string, string>(
  (idlJson as { accounts: { name: string; discriminator: number[] }[] }).accounts.map((a) => [
    Buffer.from(a.discriminator).toString("hex"),
    a.name,
  ])
);

export interface SignerWallet {
  publicKey: PublicKey;
  signTransaction<T extends Transaction | VersionedTransaction>(tx: T): Promise<T>;
  signAllTransactions<T extends Transaction | VersionedTransaction>(txs: T[]): Promise<T[]>;
}

export const keypairWallet = (kp: Keypair): SignerWallet => ({
  publicKey: kp.publicKey,
  async signTransaction(tx) {
    if (tx instanceof VersionedTransaction) tx.sign([kp]);
    else tx.partialSign(kp);
    return tx;
  },
  async signAllTransactions(txs) {
    for (const tx of txs) {
      if (tx instanceof VersionedTransaction) tx.sign([kp]);
      else tx.partialSign(kp);
    }
    return txs;
  },
});

const readOnlyWallet: SignerWallet = {
  publicKey: Keypair.generate().publicKey,
  signTransaction: async () => {
    throw new Error("Read-only wallet cannot sign");
  },
  signAllTransactions: async () => {
    throw new Error("Read-only wallet cannot sign");
  },
};

const LAMPORTS_PER_SOL = 1_000_000_000;
let decodeWarned = false;
/** Program() camel-cases the IDL, so the coder knows accounts as "childProfile", not "ChildProfile". */
const lowerFirst = (name: string) => name.charAt(0).toLowerCase() + name.slice(1);
const POLL_MS = 12_000;
const HISTORY_KEY = "maybee:history:v1";

/** Known weather locations, so cards can name the place the robot checks. */
const PLACES: { name: string; lat: number; lon: number }[] = [
  { name: "Istanbul", lat: 41.0082, lon: 28.9784 },
  { name: "Ankara", lat: 39.9334, lon: 32.8597 },
  { name: "Izmir", lat: 38.4237, lon: 27.1428 },
  { name: "Erzurum", lat: 39.9055, lon: 41.2658 },
];
const placeName = (latE4: number, lonE4: number) =>
  PLACES.find((p) => Math.abs(p.lat * 1e4 - latE4) < 50 && Math.abs(p.lon * 1e4 - lonE4) < 50)?.name ??
  `${(latE4 / 1e4).toFixed(2)}, ${(lonE4 / 1e4).toFixed(2)}`;

const REFUSALS = new Set<string>([
  "CategoryNotAllowed",
  "StakeTooHigh",
  "WeeklyLossCapReached",
  "TooManyOpenPredictions",
  "CoolingDown",
  "OutsideAllowedHours",
  "ChildPaused",
  "InsufficientPoints",
  "MarketClosed",
  "GoalYesOnly",
  "GoalStakeLocked",
  "NotYourGoal",
  "WrongFamily",
  "SideAlreadyChosen",
  "AmountTooSmall",
  "AllowanceNotReady",
]);

/** Maps an Anchor error to the app's error codes, keeping a readable message. */
const toMaybeeError = (e: unknown) => {
  if (e instanceof MaybeeError) return e;
  const err = e as { error?: { errorCode?: { code?: string }; errorMessage?: string }; message?: string; logs?: string[] };
  const code = err?.error?.errorCode?.code;
  if (code && REFUSALS.has(code)) return new MaybeeError(code as RefusalCode, {}, err.error?.errorMessage);
  if (code === "Unauthorized" || code === "NotChildSigner") return new MaybeeError("NotAuthorized", {}, err.error?.errorMessage);
  const message = err?.error?.errorMessage ?? err?.message ?? "Transaction failed";
  if (/insufficient (funds|lamports)|0x1\b|debit an account/i.test(message)) {
    return new MaybeeError("InvalidInput", {}, "Not enough devnet SOL for fees. A parent can top up a kid's device in Controls.");
  }
  return new MaybeeError("InvalidInput", {}, message);
};

const SERVER_SNAPSHOT = emptyState();

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyProgram = Program<Idl> & { methods: any; account: any };

/** Transaction lifecycle events, shown as a small toast with an explorer link. */
export type TxEvent =
  | { kind: "pending" }
  | { kind: "confirmed"; signature: string }
  | { kind: "failed"; message: string };

const txListeners = new Set<(e: TxEvent) => void>();
export const onTxEvent = (listener: (e: TxEvent) => void) => {
  txListeners.add(listener);
  return () => {
    txListeners.delete(listener);
  };
};
const emitTx = (e: TxEvent) => txListeners.forEach((l) => l(e));

export const explorerTx = (signature: string) => `https://explorer.solana.com/tx/${signature}?cluster=devnet`;
export const explorerAddress = (address: string) => `https://explorer.solana.com/address/${address}?cluster=devnet`;

export class ChainMaybee {
  readonly network = "devnet" as const;
  private state: MaybeeState = emptyState();
  private listeners = new Set<() => void>();
  private connection = new Connection(DEVNET_RPC, "confirmed");
  private parentWallet: SignerWallet | null = null;
  private kidWallet: SignerWallet | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private refreshing: Promise<void> | null = null;
  private loadedOnce = false;

  // --- React glue -----------------------------------------------------------

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    if (!this.timer && typeof window !== "undefined") {
      void this.refresh();
      this.timer = setInterval(() => void this.refresh(), POLL_MS);
    }
    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size === 0 && this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
    };
  };

  getSnapshot = () => this.state;
  getServerSnapshot = () => SERVER_SNAPSHOT;
  get ready() {
    return this.loadedOnce;
  }

  setParentSigner(wallet: SignerWallet | null) {
    this.parentWallet = wallet;
  }

  setKidSigner(wallet: SignerWallet | null) {
    this.kidWallet = wallet;
  }

  private program(wallet: SignerWallet = readOnlyWallet): AnyProgram {
    const provider = new AnchorProvider(this.connection, wallet, { commitment: "confirmed" });
    return new Program(idlJson as Idl, provider) as AnyProgram;
  }

  private parentSigner(parent: Pubkey) {
    if (!this.parentWallet || this.parentWallet.publicKey.toBase58() !== parent) {
      throw new MaybeeError("NotAuthorized", {}, "Connect the parent wallet first");
    }
    return this.parentWallet;
  }

  private kidSigner(signer: Pubkey) {
    if (!this.kidWallet || this.kidWallet.publicKey.toBase58() !== signer) {
      throw new MaybeeError("NotAuthorized", {}, "Unlock the kid account first");
    }
    return this.kidWallet;
  }

  /** Any available signer pays for permissionless actions (claim, Pyth check). */
  private anySigner() {
    const w = this.kidWallet ?? this.parentWallet;
    if (!w) throw new MaybeeError("NotAuthorized", {}, "Connect a wallet or unlock a kid account");
    return w;
  }

  private async send(run: () => Promise<string>) {
    emitTx({ kind: "pending" });
    let signature: string;
    try {
      signature = await run();
    } catch (e) {
      const error = toMaybeeError(e);
      emitTx({ kind: "failed", message: error.message });
      throw error;
    }
    emitTx({ kind: "confirmed", signature });
    void this.refresh(true);
    return signature;
  }

  // --- Reads ------------------------------------------------------------------

  async refresh(force = false) {
    if (this.refreshing && !force) return this.refreshing;
    const run = async () => {
      // One getProgramAccounts call (public devnet RPC rate-limits heavily),
      // then each account is decoded by its 8-byte discriminator.
      const program = this.program();
      const raw = await this.connection.getProgramAccounts(PROGRAM_ID, { commitment: "confirmed" });
      const byType: Record<string, { publicKey: PublicKey; account: Raw }[]> = {};
      for (const { pubkey, account } of raw) {
        const type = ACCOUNT_TYPES.get(Buffer.from(account.data.subarray(0, 8)).toString("hex"));
        if (!type) continue;
        try {
          (byType[type] ??= []).push({ publicKey: pubkey, account: program.coder.accounts.decode(lowerFirst(type), account.data) });
        } catch (e) {
          // Accounts from older layouts are skipped; log once so problems are visible.
          if (!decodeWarned) {
            decodeWarned = true;
            console.error("[maybee] could not decode", type, pubkey.toBase58(), e);
          }
        }
      }
      const config = byType.Config?.find((c) => c.publicKey.equals(configPda()))?.account ?? null;
      const parents = byType.ParentProfile ?? [];
      const children = byType.ChildProfile ?? [];
      const markets = byType.Market ?? [];
      const positions = byType.Position ?? [];
      const requests = byType.LimitRequest ?? [];
      const next = emptyState();
      next.config = {
        curator: config?.curator?.toBase58() ?? null,
        resolver: config?.resolver?.toBase58() ?? "",
        marketCount: config ? (config.marketCount as BN).toNumber() : 0,
        seededAt: 1,
      };
      for (const p of parents) {
        next.parents[p.account.parent.toBase58()] = {
          parent: p.account.parent.toBase58(),
          childCount: p.account.childCount,
          createdAt: (p.account.createdAt as BN).toNumber(),
        };
      }
      for (const c of children) {
        const child = childFromChain(c.publicKey, c.account);
        next.children[child.id] = child;
      }
      const idByAddress = new Map<string, number>();
      for (const m of markets) {
        const market = marketFromChain(m.account);
        if (market.source.kind === "resolver") market.source.place = placeName(market.source.latE4, market.source.lonE4);
        if (market.source.kind === "pyth") market.source.feedLabel = feedById(market.source.feedId)?.label ?? "Pyth";
        next.markets[market.id] = market;
        idByAddress.set(m.publicKey.toBase58(), market.id);
      }
      for (const p of positions) {
        const marketId = idByAddress.get(p.account.market.toBase58());
        if (marketId === undefined) continue;
        const child = p.account.child.toBase58();
        next.positions[positionKey(marketId, child)] = {
          market: marketId,
          child,
          side: p.account.side,
          amount: (p.account.amount as BN).toNumber(),
          claimed: false,
          placedAt: (p.account.placedAt as BN).toNumber(),
        };
      }
      for (const r of requests) {
        const request = limitRequestFromChain(r.publicKey, r.account);
        next.limitRequests[request.id] = request;
      }
      next.activity = deriveActivity(next);
      next.history = readHistory();
      this.state = next;
      this.loadedOnce = true;
      this.listeners.forEach((l) => l());
    };
    this.refreshing = run().finally(() => {
      this.refreshing = null;
    });
    return this.refreshing;
  }

  private async freshChild(childId: string) {
    const raw = await this.program().account.childProfile.fetch(new PublicKey(childId));
    return childFromChain(new PublicKey(childId), raw);
  }

  private async nextMarketId() {
    const raw = await this.program().account.config.fetch(configPda());
    return (raw.marketCount as BN).toNumber();
  }

  // --- Setup ------------------------------------------------------------------

  async becomeCurator() {
    throw new MaybeeError("NotAuthorized", {}, "On devnet the curator is set in the program config");
  }

  reset() {
    try {
      localStorage.removeItem(HISTORY_KEY);
    } catch {
      /* ignore */
    }
  }

  async registerParent(parent: Pubkey) {
    const wallet = this.parentSigner(parent);
    const key = new PublicKey(parent);
    await this.send(() =>
      this.program(wallet)
        .methods.registerParent()
        .accountsPartial({ parent: key, parentProfile: parentPda(key), systemProgram: SystemProgram.programId })
        .rpc()
    );
  }

  // --- Child management (parent signs) ------------------------------------------

  async createChild(
    parent: Pubkey,
    input: { nickname: string; avatarId: number; childSigner: Pubkey; policy: Policy; startingPoints: number }
  ): Promise<ChildProfile> {
    const wallet = this.parentSigner(parent);
    const parentKey = new PublicKey(parent);
    const profile = await this.program().account.parentProfile.fetch(parentPda(parentKey));
    const child = childPda(parentKey, profile.childCount);
    await this.send(() =>
      this.program(wallet)
        .methods.createChild(
          input.nickname.trim(),
          input.avatarId,
          policyToChain(input.policy),
          new BN(input.startingPoints),
          new BN(Math.round(DEFAULT_CHILD_FEE_SOL * LAMPORTS_PER_SOL))
        )
        .accountsPartial({
          parent: parentKey,
          parentProfile: parentPda(parentKey),
          childProfile: child,
          childSigner: new PublicKey(input.childSigner),
          systemProgram: SystemProgram.programId,
        })
        .rpc()
    );
    return this.state.children[child.toBase58()] ?? (await this.freshChild(child.toBase58()));
  }

  private manageChild(parent: Pubkey, childId: string) {
    return { parent: new PublicKey(parent), childProfile: new PublicKey(childId) };
  }

  async updatePolicy(parent: Pubkey, childId: string, policy: Policy) {
    const wallet = this.parentSigner(parent);
    await this.send(() =>
      this.program(wallet).methods.updatePolicy(policyToChain(policy)).accountsPartial(this.manageChild(parent, childId)).rpc()
    );
  }

  async setChildActive(parent: Pubkey, childId: string, active: boolean) {
    const wallet = this.parentSigner(parent);
    await this.send(() =>
      this.program(wallet).methods.setChildActive(active).accountsPartial(this.manageChild(parent, childId)).rpc()
    );
  }

  async grantPoints(parent: Pubkey, childId: string, amount: number) {
    const wallet = this.parentSigner(parent);
    await this.send(() =>
      this.program(wallet).methods.grantPoints(new BN(amount)).accountsPartial(this.manageChild(parent, childId)).rpc()
    );
  }

  async topUpChildFees(parent: Pubkey, childId: string) {
    const wallet = this.parentSigner(parent);
    const child = await this.freshChild(childId);
    await this.send(() =>
      this.program(wallet)
        .methods.topUpChildFees(new BN(Math.round(DEFAULT_CHILD_FEE_SOL * LAMPORTS_PER_SOL)))
        .accountsPartial({
          ...this.manageChild(parent, childId),
          childSigner: new PublicKey(child.childSigner),
          systemProgram: SystemProgram.programId,
        })
        .rpc()
    );
  }

  async rotateChildSigner(parent: Pubkey, childId: string, newSigner: Pubkey) {
    const wallet = this.parentSigner(parent);
    await this.send(() =>
      this.program(wallet)
        .methods.rotateChildSigner(new BN(Math.round(DEFAULT_CHILD_FEE_SOL * LAMPORTS_PER_SOL)))
        .accountsPartial({
          ...this.manageChild(parent, childId),
          newSigner: new PublicKey(newSigner),
          systemProgram: SystemProgram.programId,
        })
        .rpc()
    );
  }

  async respondLimitRequest(parent: Pubkey, requestId: string, approve: boolean) {
    const wallet = this.parentSigner(parent);
    const request = this.state.limitRequests[requestId];
    if (!request) throw new MaybeeError("NotFound");
    await this.send(() =>
      this.program(wallet)
        .methods.respondLimitRequest(approve)
        .accountsPartial({
          parent: new PublicKey(parent),
          childProfile: new PublicKey(request.child),
          limitRequest: new PublicKey(requestId),
        })
        .rpc()
    );
  }

  // --- Markets ------------------------------------------------------------------

  async createMarket(creator: Pubkey, scope: "global" | "family", draft: MarketDraft) {
    const wallet = this.parentWallet?.publicKey.toBase58() === creator ? this.parentWallet : this.parentSigner(creator);
    const creatorKey = new PublicKey(creator);
    const id = await this.nextMarketId();
    await this.send(() =>
      this.program(wallet)
        .methods.createMarket({
          category: draft.category,
          question: draft.question.trim(),
          closeTs: new BN(draft.closeTs),
          resolveAfterTs: new BN(draft.resolveAfterTs),
          source: sourceToChain(draft.source),
          family: scope === "family",
        })
        .accountsPartial({
          creator: creatorKey,
          config: configPda(),
          parentProfile: scope === "family" ? parentPda(creatorKey) : null,
          market: marketPda(id),
          systemProgram: SystemProgram.programId,
        })
        .rpc()
    );
    return this.state.markets[id];
  }

  async cancelMarket(authority: Pubkey, marketId: number) {
    const wallet = this.parentSigner(authority);
    await this.send(() =>
      this.program(wallet)
        .methods.cancelMarket()
        .accountsPartial({ authority: new PublicKey(authority), config: configPda(), market: marketPda(marketId) })
        .rpc()
    );
  }

  /** Sends instructions in order, packing as many into each transaction as the size limit allows. */
  private async sendPacked(wallet: SignerWallet, ixs: TransactionInstruction[]) {
    const provider = new AnchorProvider(this.connection, wallet, { commitment: "confirmed" });
    const { blockhash } = await this.connection.getLatestBlockhash();
    const fits = (list: TransactionInstruction[]) =>
      new Transaction({ feePayer: wallet.publicKey, recentBlockhash: blockhash }).add(...list).serializeMessage().length + 65 <= 1232;
    const chunks: TransactionInstruction[][] = [];
    for (const ix of ixs) {
      const last = chunks.at(-1);
      if (last && fits([...last, ix])) last.push(ix);
      else chunks.push([ix]);
    }
    for (const chunk of chunks) await this.send(() => provider.sendAndConfirm(new Transaction().add(...chunk)));
  }

  async createFamilyChoice(
    parent: Pubkey,
    input: { stem: string; options: string[]; closeTs: number; resolveAfterTs: number }
  ) {
    const wallet = this.parentSigner(parent);
    const parentKey = new PublicKey(parent);
    const program = this.program(wallet);
    const first = await this.nextMarketId();
    const ixs: TransactionInstruction[] = await Promise.all(
      input.options.map((option, i) =>
        program.methods
          .createMarket({
            category: Category.Family,
            question: choiceQuestion(input.stem, option),
            closeTs: new BN(input.closeTs),
            resolveAfterTs: new BN(input.resolveAfterTs),
            source: sourceToChain({ kind: "manual" }),
            family: true,
          })
          .accountsPartial({
            creator: parentKey,
            config: configPda(),
            parentProfile: parentPda(parentKey),
            market: marketPda(first + i),
            systemProgram: SystemProgram.programId,
          })
          .instruction()
      )
    );
    await this.sendPacked(wallet, ixs);
  }

  async resolveFamilyChoice(parent: Pubkey, marketIds: number[], winnerId: number, evidence: string | null) {
    const wallet = this.parentSigner(parent);
    const program = this.program(wallet);
    // Only options still open, so a retry after a partial failure finishes the job.
    const ids = marketIds.filter((id) => this.state.markets[id]?.status === "open");
    const ixs: TransactionInstruction[] = await Promise.all(
      ids.map((id) =>
        program.methods
          .resolveManual(id === winnerId, evidence ?? "")
          .accountsPartial({ resolver: new PublicKey(parent), config: configPda(), market: marketPda(id) })
          .instruction()
      )
    );
    await this.sendPacked(wallet, ixs);
  }

  async cancelFamilyChoice(parent: Pubkey, marketIds: number[]) {
    const wallet = this.parentSigner(parent);
    const program = this.program(wallet);
    const ids = marketIds.filter((id) => this.state.markets[id]?.status === "open");
    const ixs: TransactionInstruction[] = await Promise.all(
      ids.map((id) =>
        program.methods
          .cancelMarket()
          .accountsPartial({ authority: new PublicKey(parent), config: configPda(), market: marketPda(id) })
          .instruction()
      )
    );
    await this.sendPacked(wallet, ixs);
  }

  /** Permissionless once a price question's settlement window has passed: every stake is refunded. */
  async cancelMissedMarket(marketId: number) {
    const wallet = this.anySigner();
    await this.send(() =>
      this.program(wallet)
        .methods.cancelMarket()
        .accountsPartial({ authority: wallet.publicKey, config: configPda(), market: marketPda(marketId) })
        .rpc()
    );
  }

  async resolveManual(resolver: Pubkey, marketId: number, outcome: boolean, evidence: string | null) {
    const wallet = this.parentSigner(resolver);
    await this.send(() =>
      this.program(wallet)
        .methods.resolveManual(outcome, evidence ?? "")
        .accountsPartial({ resolver: new PublicKey(resolver), config: configPda(), market: marketPda(marketId) })
        .rpc()
    );
  }

  /** The weather robot's key lives on the server; this asks it to settle a due market. */
  async resolveByResolver(_resolver: Pubkey, marketId: number) {
    const res = await fetch("/api/resolve-weather", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ marketId }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new MaybeeError("InvalidInput", {}, body.error ?? "The weather robot could not settle it yet");
    await this.refresh(true);
  }

  /** Permissionless: anyone can settle a price question from the on-chain Pyth account. */
  async resolveByPyth(marketId: number, price: { account: string }) {
    const wallet = this.anySigner();
    await this.send(() =>
      this.program(wallet)
        .methods.resolveByPyth()
        .accountsPartial({ market: marketPda(marketId), priceUpdate: new PublicKey(price.account) })
        .rpc()
    );
  }

  // --- Child actions (child signer signs) ---------------------------------------

  async placePrediction(signer: Pubkey, childId: string, marketId: number, side: boolean, amount: number) {
    const wallet = this.kidSigner(signer);
    const market = marketPda(marketId);
    const child = new PublicKey(childId);
    await this.send(() =>
      this.program(wallet)
        .methods.placePrediction(side, new BN(amount))
        .accountsPartial({
          childSigner: new PublicKey(signer),
          childProfile: child,
          market,
          position: positionPda(market, child),
          config: configPda(),
          systemProgram: SystemProgram.programId,
        })
        .rpc()
    );
  }

  /** Anyone can call; the points always go to the position's child. */
  async claim(marketId: number, childId: string) {
    const wallet = this.anySigner();
    const position = this.state.positions[positionKey(marketId, childId)];
    const market = this.state.markets[marketId];
    const child = this.state.children[childId];
    if (!position || !market || !child) throw new MaybeeError("NotFound", {}, "Nothing to claim");
    const payout = settledPayout(market, position, child.policy.refundOnFailBps);
    const marketKey = marketPda(marketId);
    const childKey = new PublicKey(childId);
    await this.send(() =>
      this.program(wallet)
        .methods.claim()
        .accountsPartial({
          market: marketKey,
          childProfile: childKey,
          position: positionPda(marketKey, childKey),
          childSigner: new PublicKey(child.childSigner),
        })
        .rpc()
    );
    appendHistory(childId, market, position, payout);
    await this.refresh(true);
    return payout;
  }

  async claimAllowance(signer: Pubkey, childId: string) {
    const wallet = this.kidSigner(signer);
    await this.send(() =>
      this.program(wallet)
        .methods.claimAllowance()
        .accountsPartial({ childSigner: new PublicKey(signer), childProfile: new PublicKey(childId) })
        .rpc()
    );
  }

  async requestLimitChange(signer: Pubkey, childId: string, kind: LimitKind, requestedValue: number, reasonCode: number) {
    const wallet = this.kidSigner(signer);
    const childKey = new PublicKey(childId);
    const raw = await this.program().account.childProfile.fetch(childKey);
    const request = limitRequestPda(childKey, raw.limitNonce);
    await this.send(() =>
      this.program(wallet)
        .methods.requestLimitChange(kind, new BN(requestedValue), reasonCode)
        .accountsPartial({
          childSigner: new PublicKey(signer),
          childProfile: childKey,
          limitRequest: request,
          systemProgram: SystemProgram.programId,
        })
        .rpc()
    );
    return this.state.limitRequests[request.toBase58()];
  }

  // --- Personal Goals -------------------------------------------------------------

  async proposeGoal(signer: Pubkey, childId: string, title: string, deadline: number, stake: number) {
    const wallet = this.kidSigner(signer);
    const childKey = new PublicKey(childId);
    const id = await this.nextMarketId();
    const market = marketPda(id);
    await this.send(() =>
      this.program(wallet)
        .methods.proposeGoal(title.trim(), new BN(deadline), new BN(stake))
        .accountsPartial({
          childSigner: new PublicKey(signer),
          childProfile: childKey,
          config: configPda(),
          market,
          position: positionPda(market, childKey),
          systemProgram: SystemProgram.programId,
        })
        .rpc()
    );
    return this.state.markets[id];
  }

  async approveGoal(parent: Pubkey, marketId: number, matchBps: number) {
    const wallet = this.parentSigner(parent);
    await this.send(() =>
      this.program(wallet)
        .methods.approveGoal(matchBps)
        .accountsPartial({ parent: new PublicKey(parent), market: marketPda(marketId) })
        .rpc()
    );
  }

  async rejectGoal(parent: Pubkey, marketId: number) {
    const wallet = this.parentSigner(parent);
    const market = this.state.markets[marketId];
    if (!market || market.scope.kind !== "goal") throw new MaybeeError("NotFound");
    const child = this.state.children[market.scope.child];
    const marketKey = marketPda(marketId);
    const childKey = new PublicKey(market.scope.child);
    await this.send(() =>
      this.program(wallet)
        .methods.rejectGoal()
        .accountsPartial({
          parent: new PublicKey(parent),
          market: marketKey,
          childProfile: childKey,
          position: positionPda(marketKey, childKey),
          childSigner: new PublicKey(child.childSigner),
        })
        .rpc()
    );
  }

  async resolveGoal(parent: Pubkey, marketId: number, achieved: boolean, note: string | null) {
    const wallet = this.parentSigner(parent);
    await this.send(() =>
      this.program(wallet)
        .methods.resolveGoal(achieved, note ?? "")
        .accountsPartial({ parent: new PublicKey(parent), market: marketPda(marketId) })
        .rpc()
    );
  }
}

// --- Activity and history ---------------------------------------------------------

/** On-chain state carries timestamps, so the feed is rebuilt from accounts. */
const deriveActivity = (s: MaybeeState): ActivityEvent[] => {
  const events: ActivityEvent[] = [];
  for (const c of Object.values(s.children)) {
    events.push({ id: `child-${c.id}`, ts: c.createdAt, kind: "ChildCreated", parent: c.parent, child: c.id, text: `${c.nickname} joined the family` });
  }
  for (const p of Object.values(s.positions)) {
    const m = s.markets[p.market];
    const c = s.children[p.child];
    if (!m || !c || m.scope.kind === "goal") continue;
    events.push({
      id: `pos-${p.market}-${p.child}`,
      ts: p.placedAt,
      kind: "PredictionPlaced",
      parent: c.parent,
      child: c.id,
      market: m.id,
      text: guessText(c.nickname, p.side, p.amount, m.question),
    });
  }
  for (const m of Object.values(s.markets)) {
    if (m.scope.kind !== "goal") continue;
    const c = s.children[m.scope.child];
    if (!c) continue;
    events.push({
      id: `goal-${m.id}`,
      ts: m.createdAt,
      kind: "GoalProposed",
      parent: c.parent,
      child: c.id,
      market: m.id,
      text: `${c.nickname} set a goal: "${m.question}" (${m.goalStake} points)`,
    });
  }
  for (const r of Object.values(s.limitRequests)) {
    const c = s.children[r.child];
    if (!c) continue;
    events.push({
      id: `req-${r.id}`,
      ts: r.createdAt,
      kind: r.status === "pending" ? "LimitRequested" : "LimitResponded",
      parent: c.parent,
      child: c.id,
      text: `${c.nickname} asked for a change (${r.status})`,
    });
  }
  return events.sort((a, b) => b.ts - a.ts).slice(0, 200);
};

const readHistory = (): Record<string, HistoryItem[]> => {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY) ?? "{}");
  } catch {
    return {};
  }
};

const appendHistory = (childId: string, m: Market, p: { side: boolean; amount: number }, payout: number) => {
  const all = readHistory();
  const isGoal = m.scope.kind === "goal";
  (all[childId] ??= []).unshift({
    market: m.id,
    question: m.question,
    category: m.category as Category,
    side: p.side,
    amount: p.amount,
    payout,
    won: m.status === "resolved" && (isGoal ? m.outcome === true : p.side === m.outcome),
    goal: isGoal,
    cancelled: m.status === "cancelled",
    ts: Math.floor(Date.now() / 1000),
  });
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(all));
  } catch {
    /* ignore */
  }
};
