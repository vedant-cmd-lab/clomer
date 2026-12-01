/* eslint-disable @next/next/no-img-element -- plain <img> keeps the source's object-fit crops and lets the motion layer transform them directly */
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import {
  asset,
  BATON_PARTS,
  BOARD,
  ENTRY_URL,
  FAQ_URL,
  LEARN,
  MAKERS,
  MEDALS,
  MENU_LINKS,
  PASS_FACTS,
  SPORTS,
  VENUE_SPECS,
  YOUNG,
} from "./data";
import { SslMotion } from "./SslMotion";

type Vars = CSSProperties & Record<`--${string}`, string>;

/* Shared icon sprite: every arrow and plus on the page points at these symbols. */
function Symbols() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
      <symbol id="arr" viewBox="0 0 24 24">
        <path d="M3 12h17M13 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="square" />
      </symbol>
      <symbol id="plus" viewBox="0 0 24 24">
        <path d="M12 3v18M3 12h18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="square" />
      </symbol>
    </svg>
  );
}

const Arrow = () => (
  <svg>
    <use href="#arr" />
  </svg>
);

const Logo = () => <span className="lg-img" role="img" aria-label="School Sports League" />;

const MuLogo = ({ className, lazy }: { className?: string; lazy?: boolean }) => (
  <img className={className} src={asset("muu-logo.webp")} alt="Masters’ Union University" width={200} height={40} loading={lazy ? "lazy" : undefined} />
);

function RegisterButton({ className = "btn", children = "register now" }: { className?: string; children?: ReactNode }) {
  return (
    <a className={className} href={ENTRY_URL}>
      {children} <Arrow />
    </a>
  );
}

function Header() {
  return (
    <>
      <header className="nav" id="nav">
        <div className="nav-left">
          <a href="#home" className="wordmark" aria-label="School Sports League home">
            <Logo />
          </a>
          <span className="nav-mu">
            <MuLogo />
          </span>
        </div>
        <div className="nav-right">
          <button className="nav-link" id="menuBtn" aria-expanded="false" aria-controls="menu">
            menu
          </button>
          <Link className="nav-link nav-portal" href="/portal">
            portal
          </Link>
          <a className="nav-link nav-entry" href={ENTRY_URL}>
            register now
          </a>
        </div>
      </header>

      <nav className="menu" id="menu" aria-label="Site" hidden>
        <svg className="marks" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <path d="M720 0V900" />
          <circle cx="720" cy="450" r="210" />
        </svg>
        <div className="menu-inner">
          <ul className="menu-list">
            {MENU_LINKS.map((l) => (
              <li key={l.label}>
                <a href={l.href}>
                  <span>{l.label}</span>
                </a>
              </li>
            ))}
          </ul>
          <div className="menu-foot">
            <RegisterButton />
            <p className="label">9 to 12 January 2027 / Bengaluru</p>
          </div>
        </div>
      </nav>
    </>
  );
}

/* 1. The opening: the film plays inside the wordmark, then the view pushes through it. */
function Lead() {
  const band = (
    <div>
      {SPORTS.map((s) => (
        <span key={s.name}>{s.name}</span>
      ))}
    </div>
  );
  return (
    <section className="lead page-hero s-clay" id="home" data-ink="light">
      <div className="lead-sticky">
        <div className="lead-photo">
          <video muted loop playsInline preload="auto" poster={asset("night-cricket-poster.jpg")} aria-label="Aerial film of a floodlit cricket ground at night">
            <source src={asset("night-cricket.mp4")} type="video/mp4" />
          </video>
        </div>
        <div className="lead-shade" />
        <div className="lead-copy">
          <h1 className="lead-title display" data-lines="">
            <span className="ln">
              <span>This January,</span>
            </span>
            <span className="ln y">
              <span>India’s top schools meet on the field</span>
            </span>
          </h1>
          <p className="label lead-when" data-in="">
            Top 50 schools / 10 sports / 1 Baton of Pride
            <br />9 to 12 January 2027, Bengaluru
          </p>
          <div className="hero-actions" data-in="">
            <RegisterButton className="btn btn-primary" />
          </div>
        </div>
        <div className="lead-band" data-in="" aria-label={`The 10 sports: ${SPORTS.map((s) => s.name).join(", ")}`}>
          <div className="lead-track" aria-hidden="true">
            {band}
            {band}
          </div>
        </div>
        <svg className="lead-mask" id="leadMask" aria-hidden="true" width="100%" height="100%">
          <defs>
            <mask id="leadCut" maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
              <rect width="100%" height="100%" fill="#fff" />
              <g id="leadWord">
                <image id="leadText" href={asset("ssl-logo.png")} preserveAspectRatio="xMidYMid meet" />
              </g>
            </mask>
          </defs>
          <rect width="100%" height="100%" fill="#2A3ED7" mask="url(#leadCut)" />
        </svg>
        <div className="op-shutters" aria-hidden="true">
          {Array.from({ length: 6 }, (_, i) => (
            <i key={i} />
          ))}
        </div>
      </div>
    </section>
  );
}

/* 2. Four days: the pitch, with court lines that draw themselves. */
function Days() {
  const lines = [
    "M720 0V900",
    "M720 240a210 210 0 1 0 0 420a210 210 0 1 0 0-420",
    "M0 190H250V710H0",
    "M1440 190H1190V710H1440",
    "M250 360A150 150 0 0 1 250 540",
    "M1190 360A150 150 0 0 0 1190 540",
  ];
  return (
    <section className="days s-turf" id="days" data-ink="light">
      <figure className="days-bg" aria-hidden="true">
        <img src={asset("pool-lanes.jpg")} alt="" loading="lazy" />
      </figure>
      <svg className="marks" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
        {lines.map((d) => (
          <path key={d} pathLength={1} d={d} />
        ))}
      </svg>
      <div className="days-head">
        <p className="label" data-reveal="">
          50 schools / 1 ground / 4 days
        </p>
        <h2 className="display" data-split="">
          train, travel and compete like professional athletes
        </h2>
        <p className="lede" data-reveal="">
          Ages 13 to 17. Classes 9 to 12.
        </p>
      </div>
      <dl className="board" id="board">
        {BOARD.map((b) => (
          <div key={b.label}>
            <dt>{b.label}</dt>
            <dd data-od={b.value}>{b.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/* 3. Ten sports: ten lanes; on desktop a photo follows the cursor. */
function Sports() {
  return (
    <section className="sports s-chalk" id="sports" data-ink="dark">
      <div className="sports-head">
        <h2 className="display" data-split="">
          choose your game
        </h2>
        <p className="lede" data-reveal="">
          Open to boys and girls.
          <br />
          Limited slots per sport.
        </p>
      </div>
      <ol className="lane-list" id="laneList" aria-label="All 10 sports">
        {SPORTS.map((s) => (
          <li key={s.name}>
            <div className="lane" style={{ "--surf": s.surf, "--on": s.on } as Vars} data-img={asset(s.img)}>
              <span className="lane-name display">{s.name}</span>
              <span className="lane-tag label">Boys and girls</span>
              <a className="lane-go" href={ENTRY_URL} aria-label={`Register for ${s.name}`}>
                register now <Arrow />
              </a>
              <span className="lane-thumb">
                <img src={asset(s.img)} alt="" loading="lazy" />
              </span>
            </div>
          </li>
        ))}
      </ol>
      <div className="lane-peek" id="lanePeek" aria-hidden="true">
        <img alt="" />
      </div>
      <div className="sports-foot" data-reveal="">
        <p>Every result earns points for your school.</p>
        <RegisterButton />
      </div>
    </section>
  );
}

/* 4. The rule we inherited: the teacher's red pen. */
function Rule() {
  return (
    <section className="rule s-ebony" id="idea" data-ink="light">
      <p className="label rule-label">The rule we inherited</p>
      <h2 className="display rule-title">
        we grew up being told that{" "}
        <span className="pen pen-ring">
          marks
          <svg viewBox="0 0 200 80" preserveAspectRatio="none" aria-hidden="true">
            <path pathLength={1} d="M18 44C14 20 60 6 108 7c50 1 84 14 80 38-4 22-48 30-96 29C50 73 10 64 14 40c2-12 16-22 40-28" />
          </svg>
        </span>{" "}
        matter and <span className="pen pen-strike">games</span> don’t
      </h2>
      <div className="rule-row">
        <p className="rule-body">Class 9 arrives. The kit goes into a cupboard.</p>
        <p className="rule-aside">
          Nobody decides this.
          <br />
          It just happens.
        </p>
      </div>
    </section>
  );
}

/* 5. Sports = education: three photo cards. */
function Learn() {
  return (
    <section className="learn s-chalk" id="vision" data-ink="dark">
      <div className="learn-head">
        <h2 className="display" data-split="">
          sports <span className="eq">=</span> education
        </h2>
        <p className="lede" data-reveal="">
          Most stop playing in class 9.
          <br />
          That’s when they need it most.
        </p>
      </div>
      <ol className="learn-row">
        {LEARN.map((c) => (
          <li key={c.title} data-reveal="">
            <figure>
              <img src={asset(c.img)} alt={c.alt} loading="lazy" />
            </figure>
            <h3 className="display">{c.title}</h3>
            <p>{c.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

/* 6. The home ground. */
function Venue() {
  return (
    <section className="venue s-ebony" id="ground" data-ink="light">
      <div className="venue-head">
        <p className="label" data-reveal="">
          The home ground / Bengaluru
        </p>
        <h2 className="display" data-split="">
          built for sporting ambition
        </h2>
        <p className="lede" data-reveal="">
          For 4 days, the Centre for Sports Excellence is yours.
        </p>
      </div>
      <div className="venue-card" data-reveal="">
        <figure className="venue-img" id="groundImg">
          <img src={asset("hero.jpg")} alt="Aerial view of the Centre for Sports Excellence in Bengaluru" loading="lazy" />
        </figure>
        <ul className="venue-specs">
          {VENUE_SPECS.map((s) => (
            <li key={s.label}>
              <span className="label">{s.label}</span>
              <strong>{s.value}</strong>
            </li>
          ))}
        </ul>
      </div>
      <a className="link venue-link" href="https://www.centreforsports.in/about" target="_blank" rel="noopener" data-reveal="">
        visit the venue <Arrow />
      </a>
    </section>
  );
}

/* 7. The gateway: the invitation pass. */
function Gate() {
  return (
    <section className="gate s-clay" id="gateway" data-ink="light">
      <h2 className="display gate-title" data-split="">
        being invited is the honour
      </h2>
      <div className="pass" data-reveal="">
        <div className="pass-in" id="pass">
          <figure className="pass-photo">
            <div className="gate-img" id="gatewayImg">
              <img src={asset("cse-pool.jpg")} alt="The outdoor competition pool at the Centre for Sports Excellence, lit up at night" loading="lazy" />
            </div>
          </figure>
          <div className="pass-body">
            <p className="label">School Sports League 2027 / Invitation</p>
            <p className="pass-big display">opening night</p>
            <dl className="pass-facts">
              {PASS_FACTS.map((f) => (
                <div key={f.label}>
                  <dt className="label">{f.label}</dt>
                  <dd>{f.value}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="pass-stub" aria-label="School 50 of 50">
            <span className="label">School</span>
            <b className="display" id="passNo">
              50
            </b>
            <span className="label">of 50</span>
          </div>
        </div>
      </div>
      <p className="lede gate-line" data-reveal="">
        50 schools walk in together.
      </p>
    </section>
  );
}

/* 8. The Baton of Pride: pinned while its five parts are labelled. */
function Baton() {
  return (
    <section className="baton s-ebony" id="baton" data-ink="light">
      <div className="baton-pin">
        <div className="baton-sticky">
          <div className="baton-word display" aria-hidden="true" id="batonWord">
            pass it on. pass it on. pass it on.
          </div>
          <div className="baton-stage">
            <figure className="baton-fig" id="batonFig">
              <img src={asset("baton-cutout.webp")} alt="The Baton of Pride: silver twin elephants on an ebony shaft" width={401} height={1300} loading="lazy" />
              <span className="baton-shine" aria-hidden="true" />
            </figure>
            <div className="baton-intro" id="batonIntro">
              <p className="label">The Baton of Pride</p>
              <h2 className="display">
                a title for a year
                <br />a story for generations
              </h2>
              <p>It stands for glory, earned together.</p>
              <p className="baton-by label">Designed by Saaha</p>
            </div>
            <ol className="baton-parts" id="batonParts">
              {BATON_PARTS.map((p) => (
                <li key={p.title} style={{ "--at": p.at } as Vars}>
                  <h3>{p.title}</h3>
                  <p>{p.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}

/* 9. They started young: an endless roll of athletes. */
function Legacy() {
  return (
    <section className="legacy s-chalk" id="legacy" data-ink="dark">
      <div className="legacy-head">
        <p className="label">Every great started at school age</p>
        <h2 className="display">they started young</h2>
        <p className="lede">None of them waited to grow up.</p>
        <div className="young-nav">
          <button type="button" id="youngPrev" aria-label="Previous athlete">
            <Arrow />
          </button>
          <button type="button" id="youngNext" aria-label="Next athlete">
            <Arrow />
          </button>
        </div>
      </div>
      <ol className="young-track" id="youngTrack">
        {YOUNG.map((p) => (
          <li key={p.name}>
            <figure>
              <img src={asset(p.img)} alt={p.name} loading="lazy" />
            </figure>
            <p className="young-age">
              <b className="display">{p.age}</b>
              <span className="label">years old</span>
            </p>
            <h3>{p.name}</h3>
            <p>{p.text}</p>
          </li>
        ))}
        <li className="young-end">
          <p className="display">
            we want more Sachins, more LeBrons
            <br />
            <span>the next ones are in school right now</span>
          </p>
        </li>
      </ol>
    </section>
  );
}

/* 10. One hopeful number: Tokyo 2020's seven medals on a podium. */
function Hope() {
  return (
    <section className="hope s-turf" id="hope" data-ink="light">
      <div className="hope-head">
        <b className="hope-num display" id="hopeNum">
          7
        </b>
        <div className="hope-copy">
          <h2 className="display" data-reveal="">
            medals at Tokyo 2020
            <br />
            India’s best Olympics yet
          </h2>
          <p className="lede" data-reveal="">
            We want that number higher.
            <br />
            It starts at school.
          </p>
        </div>
      </div>
      <ol className="podium" id="podium" aria-label="India’s medal winners at Tokyo 2020">
        {MEDALS.map((m) => (
          <li key={m.name} tabIndex={0} role="button" aria-pressed="false" className={`is-${m.medal}`}>
            <figure>
              <img src={asset(m.img)} alt={m.name} loading="lazy" />
            </figure>
            <span className="medal">{m.medal}</span>
            <h3>{m.name}</h3>
            <p>{m.sport}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

/* 11. Masters' Union, the host. */
function Host() {
  return (
    <section className="host s-ebony" id="host" data-ink="light">
      <div className="host-copy">
        <p className="label" data-reveal="">
          Initiated and hosted by
        </p>
        <img className="host-logo" src={asset("muu-logo.webp")} alt="Masters’ Union University" width={200} height={40} loading="lazy" data-reveal="" />
        <h2 className="display" data-split="">
          create legacy
        </h2>
        <p className="lede" data-reveal="">
          Masters’ Union started the League to give school sport a tradition of its own. It returns every January.
        </p>
      </div>
      <div className="host-tour" data-reveal="">
        <p className="label">The baton tour / December 2026</p>
        <p className="host-cities display">
          school to school
          <br />
          city to city
        </p>
        <p>Tour cities announced soon.</p>
      </div>
    </section>
  );
}

/* 12. Closing. */
function Closing() {
  return (
    <section className="closing s-ebony" id="entry" data-ink="light">
      <img src={asset("centre-field.jpg")} alt="The football turf and training building at the Centre for Sports Excellence" loading="lazy" />
      <div className="closing-shade" />
      <div className="closing-copy">
        <p className="label">The founding edition / 9 to 12 January 2027</p>
        <h2 className="display" data-split="">
          see you
          <br />
          on the field
        </h2>
        <div className="closing-actions">
          <RegisterButton className="btn btn-big">Register now</RegisterButton>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="foot s-ebony" data-ink="light">
      <div className="foot-row">
        <a className="wordmark" href="#home" aria-label="Back to the top">
          <Logo />
        </a>
        <nav className="foot-links" aria-label="Pages">
          <a href={ENTRY_URL}>register now</a>
          <a href={FAQ_URL}>questions</a>
        </nav>
      </div>
      <div className="foot-small">
        <span className="mu-sign label">
          Initiated and hosted by
          <MuLogo />
        </span>
        <button className="label" data-sheet="credits">
          sources &amp; film credits
        </button>
        <span className="label">Sports = Education. School Sports League © 2027</span>
      </div>
      <p className="foot-credit">
        Made with love by{" "}
        {MAKERS.map((m, i) => (
          <span key={m.name}>
            {i > 0 && (i === MAKERS.length - 1 ? " and " : ", ")}
            <a href={m.href} target="_blank" rel="noopener">
              {m.name}
            </a>
          </span>
        ))}
      </p>
    </footer>
  );
}

const Ext = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noopener">
    {children}
  </a>
);

/* The side sheet with sources and credits, opened from the footer. */
function CreditsSheet() {
  return (
    <dialog className="sheet" id="sheet" aria-labelledby="sheetTitle">
      <div className="sheet-head">
        <span className="wordmark">
          <Logo />
        </span>
        <button id="sheetClose" className="sheet-close" aria-label="Close">
          close{" "}
          <svg>
            <use href="#plus" />
          </svg>
        </button>
      </div>
      <div className="sheet-body" id="sheetBody">
        <span className="label">Sources &amp; credits</span>
        <h2 className="display" id="sheetTitle">
          behind the story
        </h2>
        <p>
          Sachin Tendulkar quote: World Children’s Day, 20 November 2018,{" "}
          <Ext href="https://indianexpress.com/article/sports/cricket/sachin-tendulkar-sports-in-school-curriculum-5456099/">PTI / The Indian Express</Ext>. The quotation does not imply endorsement of SSL.
        </p>
        <p>
          Venue facts and photographs: <Ext href="https://www.centreforsports.in/">Centre for Sports Excellence</Ext>. Founding advisory board:{" "}
          <Ext href="https://timesofindia.indiatimes.com/city/bengaluru/bengaluru-gets-15-acre-campus-to-chase-sporting-glory/articleshow/62102057.cms">Times of India, 2017</Ext>.
        </p>
        <p>
          Other photographs and film: <Ext href="https://unsplash.com">Unsplash</Ext> and <Ext href="https://www.pexels.com">Pexels</Ext>. They illustrate sport and do not depict SSL, its students or its venue unless stated.
        </p>
        <p>
          Athlete photographs: Pelé, Stockholm, 1958, public domain, via <Ext href="https://commons.wikimedia.org/">Wikimedia Commons</Ext>. Neeraj Chopra, DD News (CC BY 4.0). Ravi Kumar Dahiya: photograph supplied to the League. Other athlete photographs are press photographs (Getty Images, Reuters, Sports Illustrated and others) as published by news outlets; they show each athlete at the age or moment described and are credited to their owners. Photographs are cropped.
        </p>
        <p>Baton of Pride design and render: Saaha India.</p>
      </div>
    </dialog>
  );
}

export function SslPage() {
  return (
    <>
      <Symbols />
      <a className="skip" href="#days">
        Skip to the league
      </a>
      <Header />
      <main>
        <Lead />
        <Days />
        <Sports />
        <Rule />
        <Learn />
        <Venue />
        <Gate />
        <Baton />
        <Legacy />
        <Hope />
        <Host />
        <Closing />
      </main>
      <div className="lane-peek who-peek" id="whoPeek" aria-hidden="true">
        <img alt="" />
        <p />
      </div>
      <img className="fly-baton" id="flyBaton" src={asset("baton-cutout.webp")} alt="" width={401} height={1300} aria-hidden="true" />
      <a className="dock" id="dock" href={ENTRY_URL} aria-label="Register now">
        register now <Arrow />
      </a>
      <Footer />
      <CreditsSheet />
      <SslMotion />
    </>
  );
}
