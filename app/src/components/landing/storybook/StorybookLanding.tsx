"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import { Bee } from "@/components/Bee";
import { LINKS, ORACLES, PITCH, QUESTION, RULES, SAFETY, WHY_SOLANA } from "@/components/landing/copy";
import { useReveal, useScrollProgress, vars } from "@/components/landing/scroll";
import { CLOUD_PATH } from "@/components/sky/Cloud";

import { CoverBee, Pencil, RainArt, RainbowArt } from "./art";

/** The time of day behind the book, as the chapters turn (s..e is fully shown, f is the fade). */
const TIMES = [
  { label: "☀️ Tuesday morning", s: -1, e: 0.24, f: 0.07 },
  { label: "🌧️ a rainy afternoon", s: 0.36, e: 0.54, f: 0.05 },
  { label: "🌇 golden hour", s: 0.6, e: 0.76, f: 0.05 },
  { label: "🌆 Saturday evening", s: 0.84, e: 2, f: 0.05 },
];
const WASHES = ["morning", "rain", "golden", "evening"];
const NIGHT_STARS = Array.from({ length: 22 }, (_, i) => ({
  left: `${(i * 41 + 9) % 100}%`,
  top: `${(i * 29 + 6) % 90}%`,
  size: i % 4 === 0 ? 16 : 11,
}));

function BookSky() {
  return (
    <div className="sb-sky" aria-hidden>
      {TIMES.map((t, i) => (
        <div key={t.label} className={`sb-wash sb-wash-${WASHES[i]}`} style={vars({ s: t.s, e: t.e, f: t.f })} />
      ))}
      <div className="sb-stars">
        {NIGHT_STARS.map((s, i) => (
          <span key={i} style={{ left: s.left, top: s.top, fontSize: s.size }}>
            ✦
          </span>
        ))}
      </div>
      <div className="sb-sun" />
      <div className="sb-moon" />
      <div className="sb-rain" />
      {[1, 2, 3].map((n) => (
        <svg key={n} className={`sb-sky-cloud sb-sky-cloud-${n}`} viewBox="0 0 160 80">
          <path d={CLOUD_PATH} fill="#fffaf0" stroke="#33261d" strokeWidth="3.5" strokeLinejoin="round" filter="url(#ink-wobble)" />
        </svg>
      ))}
      <svg className="sb-sky-hills" viewBox="0 0 1440 120" preserveAspectRatio="none">
        <path d="M0 60 C220 18 420 34 640 58 S1080 20 1440 50 V120 H0Z" fill="#c7dcb2" stroke="#33261d" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
        <path d="M0 92 C260 60 520 74 780 94 S1240 70 1440 84 V120 H0Z" fill="#a9c99a" stroke="#33261d" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
}

/** Scroll ranges (0..1 of the pinned scene) in which each leaf turns: the cover, then three pages. */
const TURNS = [
  [0.04, 0.16],
  [0.3, 0.4],
  [0.54, 0.64],
  [0.78, 0.88],
];

function Chapter({ n, title, children, folio }: { n: string; title: string; children: ReactNode; folio: number }) {
  return (
    <div className="sb-page-in">
      <p className="sb-chapter">Chapter {n}</p>
      <h2 className="sb-page-title">{title}</h2>
      {children}
      <span className="sb-folio">{folio}</span>
    </div>
  );
}

export function StorybookLanding() {
  const bookRef = useScrollProgress<HTMLElement>("pin");
  const notesRef = useReveal<HTMLDivElement>(0.12);
  const finaleRef = useScrollProgress<HTMLDivElement>("view");

  const leaf = (i: number, front: ReactNode, back: ReactNode, frontClass = "") => (
    <div className="sb-leaf" style={vars({ i, a: TURNS[i][0], b: TURNS[i][1] })}>
      <div className={`sb-face sb-front ${frontClass}`}>{front}</div>
      <div className="sb-face sb-back">{back}</div>
    </div>
  );

  return (
    <div className="sb">
      <section className="sb-scene" ref={bookRef}>
        <div className="sb-sticky">
          <BookSky />
          {TIMES.map((t) => (
            <span key={t.label} className="sb-time sb-hand" style={vars({ s: t.s, e: t.e, f: t.f })} aria-hidden>
              {t.label}
            </span>
          ))}
          <header className="sb-nav">
            <Link href="/" className="sb-logo">
              <Bee size={40} />
              Maybee
            </Link>
            <nav>
              <a href="#notes">For grown-ups</a>
              <a href="#start">Get started</a>
            </nav>
            <Link href={LINKS.parent} className="sb-btn sb-btn-small">
              Open the app
            </Link>
          </header>

          <div className="sb-intro sb-intro-left">
            <h2>
              Little guesses,
              <br />
              big lessons.
            </h2>
            <p>A play-points prediction game where kids learn probability, patience and goals, inside rules a parent sets.</p>
          </div>
          <div className="sb-intro sb-intro-right">
            <p className="sb-hand" style={{ fontSize: 24, marginTop: 0 }}>
              A story in four chapters ↓
            </p>
            <Link href={LINKS.parent} className="sb-btn">
              I&apos;m a parent →
            </Link>
            <Link href={LINKS.invite} className="sb-btn sb-btn-ghost">
              I have an invite 🐝
            </Link>
          </div>

          <div className="sb-book">
            <div className="sb-base sb-base-left">
              <div className="sb-page-in sb-endpaper" />
            </div>

            <div className="sb-base sb-base-right">
              <Chapter n="four" title="The answer arrives" folio={8}>
                <p className="sb-text">
                  On Saturday evening the <strong>weather robot</strong> read the rain gauge from Open-Meteo and wrote the
                  answer on Solana, with the link as proof. It rained! Captain Honey collected the points, and a
                  lesson: <strong>maybe is a number.</strong>
                </p>
                <div className="sb-stamp">
                  <span>
                    +{QUESTION.payout}
                    <small>points 🍯</small>
                  </span>
                </div>
                <p className="sb-end">The end… or your family&apos;s beginning?</p>
                <div className="sb-page-ctas">
                  <Link href={LINKS.parent} className="sb-btn">
                    Start your story →
                  </Link>
                  <Link href={LINKS.invite} className="sb-btn sb-btn-ghost">
                    I have an invite
                  </Link>
                </div>
              </Chapter>
            </div>

            {leaf(
              3,
              <Chapter n="three" title="The rules of the garden" folio={6}>
                <p className="sb-text">
                  Before the first guess, a grown-up wrote the garden rules. They live inside{" "}
                  <strong>a Solana program</strong>, so every guess is checked against them, and not even the Maybee app
                  can skip one.
                </p>
                <p className="sb-hand sb-aside">set by grown-ups, kept by code</p>
                <ul className="sb-checklist">
                  {RULES.slice(0, 5).map((r) => (
                    <li key={r.title}>
                      <span>
                        <b>{r.title}:</b> {r.value}
                      </span>
                    </li>
                  ))}
                </ul>
                <span className="sb-onchain">⛓ Checked on-chain, on every guess</span>
              </Chapter>,
              <div className="sb-page-in">
                <div className="sb-art">
                  <RainbowArt />
                </div>
                <p className="sb-hand sb-caption">It rained! And then, a rainbow.</p>
                <span className="sb-folio">7</span>
              </div>
            )}

            {leaf(
              2,
              <Chapter n="two" title="A careful guess" folio={4}>
                <p className="sb-text">
                  Captain Honey picks <strong>YES</strong> and backs it with {QUESTION.stake} play points. Only{" "}
                  {QUESTION.yes}% of guesses say YES, so a right answer pays about {QUESTION.payout}. That&apos;s
                  probability at work: the less likely the guess, the bigger the honey.
                </p>
                <p className="sb-hand sb-aside">less likely = more honey 🍯</p>
                <div className="sb-qcard" style={{ transform: "rotate(1deg)" }}>
                  <div className="sb-qmeta">
                    <span style={{ color: "#3f8f62" }}>YES {QUESTION.yes}%</span>
                    <span style={{ color: "#c4527a" }}>NO {100 - QUESTION.yes}%</span>
                  </div>
                  <div className="sb-odds">
                    <span />
                  </div>
                  <div className="sb-yn">
                    <span>YES ✓</span>
                    <span>NO</span>
                  </div>
                  <p className="sb-small">
                    {QUESTION.stake} points in · about {QUESTION.payout} back if right 🍯
                  </p>
                </div>
              </Chapter>,
              <div className="sb-page-in" style={{ alignItems: "center", justifyContent: "center" }}>
                <div className="sb-note sb-hand">
                  <b>Home rules ✏️</b>
                  Weather, space, animals: yes!
                  <br />
                  Sports: not yet
                  <br />
                  20 points max a question
                  <br />
                  Play from 7 am to 9 pm
                  <br />A break after 3 misses
                </div>
                <div className="sb-pencil">
                  <Pencil />
                </div>
                <span className="sb-folio">5</span>
              </div>
            )}

            {leaf(
              1,
              <Chapter n="one" title="Captain Honey wonders" folio={2}>
                <p className="sb-text">
                  On Tuesday morning, Captain Honey looked up at the clouds over Izmir. Will it rain on Saturday? Maybe
                  yes. Maybe no. <strong>Maybee</strong> asks questions like this every day, about the weather, space,
                  animals and more.
                </p>
                <p className="sb-hand sb-aside">“Maybe yes… maybe no!”</p>
                <div className="sb-qcard">
                  <div className="sb-qmeta">
                    <span>
                      {QUESTION.emoji} {QUESTION.topic}
                    </span>
                    <span>⏱ {QUESTION.closes}</span>
                  </div>
                  <p className="sb-qtext">{QUESTION.text}</p>
                </div>
              </Chapter>,
              <div className="sb-page-in">
                <div className="sb-art">
                  <RainArt />
                </div>
                <p className="sb-hand sb-caption">Clouds over Izmir… maybe?</p>
                <span className="sb-folio">3</span>
              </div>
            )}

            {leaf(
              0,
              <>
                <div className="sb-cover-frame" />
                <p className="sb-cover-kicker">A Maybee book</p>
                <h1>Maybee</h1>
                <div className="sb-cover-oval">
                  <CoverBee />
                </div>
                <p className="sb-cover-sub">Little guesses, big lessons</p>
                <p className="sb-cover-foot">A play-points game for families · Solana devnet</p>
              </>,
              <div className="sb-page-in sb-endpaper">
                <div className="sb-art">
                  <CoverBee />
                </div>
                <div className="sb-owner">
                  <small>This book belongs to</small>
                  <span className="sb-hand">Captain Honey 🦊</span>
                </div>
                <span className="sb-folio">1</span>
              </div>,
              "sb-cover"
            )}
          </div>

          <p className="sb-hand sb-hint">Scroll to open the book ↓</p>
        </div>
      </section>

      <section id="notes" className="sb-notes">
        <div className="sb-notebook sb-reveal" ref={notesRef}>
          <div>
            <p className="sb-hand sb-notes-title">Notes for grown-ups ✏️</p>
            <p className="sb-notes-lead">{PITCH}</p>
          </div>
          <div className="sb-notes-grid">
            <div>
              <h3>How the rules hold</h3>
              <ul>
                {RULES.map((r) => (
                  <li key={r.title}>
                    <b>
                      {r.emoji} {r.title}.
                    </b>{" "}
                    {r.body}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3>Where answers come from</h3>
              <ul>
                {ORACLES.map((o) => (
                  <li key={o.title}>
                    <b>
                      {o.emoji} {o.title}.
                    </b>{" "}
                    {o.body}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3>Why Solana</h3>
              <ul>
                {WHY_SOLANA.map((w) => (
                  <li key={w.title}>
                    <b>
                      {w.emoji} {w.title}.
                    </b>{" "}
                    {w.body}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="sb-safety">
            <h3>Safe by design</h3>
            <ul className="sb-hand">
              {SAFETY.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* The story steps out of the book into the sky, where the app lives. */}
      <section id="start" className="sb-finale">
        <div className="sb-finale-sky" ref={finaleRef}>
          <div className="sb-finale-sun" aria-hidden />
          {[1, 2, 3].map((n) => (
            <svg key={n} className={`sb-finale-cloud sb-c${n}`} viewBox="0 0 160 80" aria-hidden>
              <path d={CLOUD_PATH} fill="#fffaf0" stroke="#33261d" strokeWidth="3.5" strokeLinejoin="round" filter="url(#ink-wobble)" />
            </svg>
          ))}
          <div className="sb-finale-bee" aria-hidden>
            <Bee size={120} floating />
          </div>
          <p className="sb-hand sb-finale-kicker">…and the story continues outside.</p>
          <h2>Turn the last page into your family&apos;s first day.</h2>
          <p className="sb-finale-text">
            Create your kids&apos; accounts in a minute, choose the rules, and let the guessing begin. Points only, on
            Solana devnet.
          </p>
          <div className="sb-finale-ctas">
            <Link href={LINKS.parent} className="btn btn-honey">
              I&apos;m a parent →
            </Link>
            <Link href={LINKS.invite} className="btn btn-ghost">
              I have an invite 🐝
            </Link>
          </div>
          <svg className="sb-finale-hills" viewBox="0 0 1440 160" preserveAspectRatio="none" aria-hidden>
            <path d="M0 80 C240 24 480 40 720 72 S1200 30 1440 64 V160 H0Z" fill="#c7dcb2" stroke="#33261d" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
            <path d="M0 118 C300 74 560 90 820 118 S1260 96 1440 110 V160 H0Z" fill="#a9c99a" stroke="#33261d" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
          </svg>
        </div>
        <p className="sb-footer">Maybee runs on Solana devnet. Points are for play only and have no value.</p>
      </section>
    </div>
  );
}
