"use client";

/* Behaviour and motion for the School Sports League page, ported from the source's app.js.
   Content works without motion: the menu, anchor links, credits sheet and medal cards always run.
   Everything else is layered on when the visitor allows motion (the `js-motion` class set in <head>). */
import { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import Lenis from "lenis";

const $ = <T extends Element = HTMLElement>(s: string, c: ParentNode = document) => c.querySelector<T>(s);
const $$ = <T extends Element = HTMLElement>(s: string, c: ParentNode = document) => [...c.querySelectorAll<T>(s)];

export function SslMotion() {
  useEffect(() => {
    const root = document.documentElement;
    const motion = root.classList.contains("js-motion");
    const ac = new AbortController();
    const on = { signal: ac.signal };
    const passive = { signal: ac.signal, passive: true };
    const undo: (() => void)[] = [];

    /* ------------------------------------------------------------- smooth scroll */
    let lenis: Lenis | null = null;
    if (motion) {
      gsap.registerPlugin(ScrollTrigger, SplitText);
      lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 0.8 });
      lenis.on("scroll", ScrollTrigger.update);
      const tick = (t: number) => lenis?.raf(t * 1000);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);
      undo.push(() => {
        gsap.ticker.remove(tick);
        lenis?.destroy();
      });
    }
    const scrollToEl = (el: HTMLElement) => {
      if (lenis) lenis.scrollTo(el, { duration: 1.3, easing: (t) => 1 - Math.pow(1 - t, 4) });
      else el.scrollIntoView({ behavior: motion ? "smooth" : "auto" });
    };

    /* --------------------------------------------------------------------- menu */
    const menu = $("#menu");
    const menuBtn = $<HTMLButtonElement>("#menuBtn");
    const setMenu = (open: boolean) => {
      root.classList.toggle("menu-open", open);
      if (menuBtn) {
        menuBtn.setAttribute("aria-expanded", String(open));
        menuBtn.textContent = open ? "close" : "menu";
      }
      if (lenis) {
        if (open) lenis.stop();
        else lenis.start();
      }
    };
    if (menu && menuBtn) {
      menu.removeAttribute("hidden");
      menuBtn.addEventListener("click", () => setMenu(!root.classList.contains("menu-open")), on);
      document.addEventListener(
        "keydown",
        (e) => {
          if (e.key === "Escape" && root.classList.contains("menu-open")) {
            setMenu(false);
            menuBtn.focus();
          }
        },
        on,
      );
      undo.push(() => {
        setMenu(false);
        menu.setAttribute("hidden", "");
      });
    }
    document.addEventListener(
      "click",
      (e) => {
        const a = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
        const href = a?.getAttribute("href");
        if (!a || !href || href.length < 2) return;
        const t = $(href);
        if (!t) return;
        e.preventDefault();
        if (root.classList.contains("menu-open")) setMenu(false);
        scrollToEl(t);
        history.replaceState(null, "", href);
      },
      on,
    );

    /* -------------------------------------------------------------------- sheet */
    const sheet = $<HTMLDialogElement>("#sheet");
    if (sheet) {
      const openSheet = () => {
        if (!sheet.open) sheet.showModal();
        sheet.scrollTop = 0;
        lenis?.stop();
        $("#sheetClose")?.focus();
      };
      $("#sheetClose")?.addEventListener("click", () => sheet.close(), on);
      sheet.addEventListener("close", () => lenis?.start(), on);
      sheet.addEventListener("click", (e) => e.target === sheet && sheet.close(), on);
      /* it also closes on a click outside it, and on a sideways swipe or sideways scroll */
      document.addEventListener("pointerdown", (e) => sheet.open && !sheet.contains(e.target as Node) && sheet.close(), on);
      let sx = 0, sy = 0, st = 0;
      sheet.addEventListener("touchstart", (e) => { const t = e.touches[0]; sx = t.clientX; sy = t.clientY; st = e.timeStamp; }, passive);
      sheet.addEventListener(
        "touchend",
        (e) => {
          const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
          const fast = Math.abs(dx) / Math.max(1, e.timeStamp - st) > 0.35;
          if (Math.abs(dx) > Math.abs(dy) * 1.4 && (Math.abs(dx) > 70 || (fast && Math.abs(dx) > 30))) sheet.close();
        },
        passive,
      );
      let wheelAcc = 0, wheelAt = 0;
      sheet.addEventListener(
        "wheel",
        (e) => {
          if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) { wheelAcc = 0; return; }
          wheelAcc = e.timeStamp - wheelAt > 250 ? e.deltaX : wheelAcc + e.deltaX;
          wheelAt = e.timeStamp;
          if (Math.abs(wheelAcc) > 60) { wheelAcc = 0; sheet.close(); }
        },
        passive,
      );
      document.addEventListener("click", (e) => { if ((e.target as Element).closest('[data-sheet="credits"]')) openSheet(); }, on);
      if (location.hash === "#credits") openSheet();
      undo.push(() => sheet.open && sheet.close());
    }

    /* ---- medal cards: click or tap one and it rises; again and it settles ---- */
    const pc = $$("#podium li");
    const lift = (li: HTMLElement) =>
      pc.forEach((c) => {
        const up = c === li && !c.classList.contains("is-up");
        c.classList.toggle("is-up", up);
        c.setAttribute("aria-pressed", String(up));
      });
    pc.forEach((c) => {
      c.addEventListener("click", () => lift(c), on);
      c.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); lift(c); } }, on);
    });

    if (!motion) return () => { ac.abort(); undo.forEach((f) => f()); };

    /* =================================================================== motion */
    const OUT = "expo.out";
    const mm = gsap.matchMedia();
    const ctx = gsap.context(() => {});
    gsap.defaults({ ease: "power3.out", duration: 0.9 });
    let alive = true;
    const observers: IntersectionObserver[] = [];

    /* lines rise out of a mask; the split is undone afterwards so text can reflow */
    const riseLines = (el: Element) => {
      const split = SplitText.create(el, { type: "lines", mask: "lines" });
      return gsap.fromTo(split.lines, { yPercent: 118 }, { yPercent: 0, duration: 1.15, ease: OUT, stagger: 0.09, onComplete: () => split.revert() });
    };

    const heroIn = (navDone: boolean) => {
      const tl = gsap.timeline();
      $$(".page-hero [data-lines]").forEach((el) => tl.fromTo($$(".ln > span", el), { yPercent: 118 }, { yPercent: 0, duration: 1.15, ease: OUT, stagger: 0.12 }, 0.1));
      tl.from(".page-hero [data-in]", { y: 26, autoAlpha: 0, stagger: 0.07 }, 0.45);
      if (!navDone) tl.from(".nav", { yPercent: -120, duration: 1, ease: OUT, clearProps: "transform" }, 0.4);
      return tl;
    };

    /* The opening: the film plays inside the SSL'27 logo, then the view pushes through its pillar. */
    const startPage = () => {
      const mask = $<SVGSVGElement>("#leadMask");
      if (!mask) { root.classList.remove("cover-on"); heroIn(false); return; }
      const done = () => {
        root.classList.remove("cover-on");
        mask.style.display = "none";
        gsap.set(".nav", { autoAlpha: 1 });
        lenis?.start();
      };
      undo.push(() => { mask.style.display = ""; });
      let seen: string | null = null;
      try { seen = sessionStorage.getItem("ssl-started"); sessionStorage.setItem("ssl-started", "1"); } catch {}
      if (window.scrollY > 40) { done(); heroIn(false); return; }
      lenis?.stop();
      window.scrollTo(0, 0);
      const text = $<SVGImageElement>("#leadText")!, word = $<SVGGElement>("#leadWord")!;
      const vw0 = innerWidth, vh0 = innerHeight;
      const LW = Math.min(vw0 * 0.62, vh0 * 1.05), LH = (LW * 382.24) / 804.4, LX = (vw0 - LW) / 2, LY = (vh0 - LH) / 2;
      text.setAttribute("x", String(LX));
      text.setAttribute("y", String(LY));
      text.setAttribute("width", String(LW));
      text.setAttribute("height", String(LH));
      const cx = LX + LW * 0.11, cy = LY + LH * 0.763; /* inside the pillar's left leg */
      const copy = $$(".lead-copy [data-split], .lead-copy [data-lines], .lead-copy [data-in]");
      const cover = $("#leadMask > rect"), film = $(".lead-photo video");
      const hold = seen ? 0.6 : 1.5, push = seen ? 1.5 : 2, origin = `${cx} ${cy}`;
      gsap.set(copy, { autoAlpha: 0 });
      gsap.set(".nav", { autoAlpha: 0 });
      gsap.set(film, { scale: 1.2 });
      gsap.set(word, { scale: 0.9, svgOrigin: origin });
      gsap
        .timeline()
        .to(word, { scale: 1, svgOrigin: origin, duration: hold, ease: "power2.out" }, 0)
        .fromTo(".nav", { autoAlpha: 0, yPercent: -60 }, { autoAlpha: 1, yPercent: 0, duration: 0.7, ease: OUT, clearProps: "transform" }, hold + push * 0.85)
        .to(word, { scale: 34, svgOrigin: origin, duration: push, ease: "power3.in" }, hold)
        .to(cover, { opacity: 0, duration: push * 0.42, ease: "power1.in" }, hold + push * 0.58)
        .to(film, { scale: 1, duration: 4, ease: "power2.out" }, hold + push * 0.5)
        .add(() => { gsap.set(copy, { autoAlpha: 1 }); root.classList.add("copy-in"); heroIn(true); }, hold + push * 0.82)
        .add(done, hold + push);
    };

    const build = () => {
      /* ---- nav ink follows the surface under it; a solid backing once the page moves ---- */
      $$("[data-ink]").forEach((sec) => {
        if (sec === root) return;
        ScrollTrigger.create({ trigger: sec, start: "top 40px", end: "bottom 40px", onToggle: (s) => { if (s.isActive) root.dataset.ink = sec.dataset.ink; } });
      });
      const nav = $("#nav")!;
      ScrollTrigger.create({ start: 40, end: "max", onToggle: (s) => nav.classList.toggle("is-solid", s.isActive) });

      /* ---- generic reveals ---- */
      gsap.set("[data-reveal]", { autoAlpha: 0, y: 40 });
      ScrollTrigger.batch("[data-reveal]", { start: "top 90%", once: true, batchMax: 6, interval: 0.08, onEnter: (els) => gsap.to(els, { autoAlpha: 1, y: 0, duration: 1, ease: OUT, stagger: 0.08, overwrite: true }) });
      $$("main [data-split]").forEach((el) => {
        if (el.closest(".page-hero")) return;
        gsap.set(el, { autoAlpha: 0 });
        ScrollTrigger.create({ trigger: el, start: "top 88%", once: true, onEnter: () => { gsap.set(el, { autoAlpha: 1 }); riseLines(el); } });
      });

      /* ---- painted lines draw themselves as their section arrives ---- */
      $$<SVGSVGElement>("main .marks").forEach((svg) => {
        gsap.fromTo($$("path,circle", svg), { strokeDashoffset: 1 }, { strokeDashoffset: 0, ease: "none", stagger: 0.25, scrollTrigger: { trigger: svg.parentNode as Element, start: "top 85%", end: "top 5%", scrub: 0.6 } });
      });

      /* ---- the rule: the teacher's red pen ---- */
      const rule = $(".rule-title");
      if (rule) {
        rule.style.setProperty("--ring", "1");
        rule.style.setProperty("--strike", "0");
        gsap
          .timeline({ scrollTrigger: { trigger: ".rule", start: "top 72%", once: true } })
          .from(rule, { autoAlpha: 0, y: 40, duration: 0.9, ease: OUT }, 0)
          .from(".rule-row > *", { autoAlpha: 0, y: 24, duration: 0.8, ease: OUT, stagger: 0.1 }, 0.2)
          .to(rule, { "--ring": 0, duration: 0.8, ease: "power2.inOut" }, 0.45)
          .to(rule, { "--strike": 1, duration: 0.4, ease: "power3.inOut" }, 1.15);
      }

      /* ---- scoreboard: counts up once in view ---- */
      $$("[data-od]").forEach((dd) => {
        const txt = dd.dataset.od ?? "", m = txt.match(/^([\d,]+)(.*)$/);
        if (!m) return;
        const end = parseInt(m[1].replace(/,/g, ""), 10), tail = m[2], o = { v: 0 };
        const show = () => { dd.textContent = Math.round(o.v).toLocaleString("en-IN") + tail; };
        ScrollTrigger.create({ trigger: dd, start: "top 88%", once: true, onEnter: () => { o.v = 0; show(); gsap.to(o, { v: end, duration: 1.4, ease: "power3.out", onUpdate: show, onComplete: () => { dd.textContent = txt; } }); } });
      });

      /* ---- sports: lanes, plus a photo that follows the cursor ---- */
      const laneList = $("#laneList");
      if (laneList) {
        gsap.set(".lane", { autoAlpha: 0, y: 30 });
        ScrollTrigger.batch(".lane", { start: "top 94%", once: true, batchMax: 6, interval: 0.08, onEnter: (els) => gsap.to(els, { autoAlpha: 1, y: 0, duration: 0.8, ease: OUT, stagger: 0.05 }) });
        /* phones: each card wipes open from the bottom and its photo drifts against the scroll */
        mm.add("(max-width: 900px)", () => {
          $$(".lane").forEach((l) => {
            gsap.fromTo(l, { clipPath: "inset(100% 0% 0% 0%)", autoAlpha: 1, y: 0 }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.9, ease: "power3.out", scrollTrigger: { trigger: l, start: "top 92%", once: true } });
            gsap.fromTo($(".lane-thumb", l), { yPercent: -7 }, { yPercent: 7, ease: "none", scrollTrigger: { trigger: l, start: "top bottom", end: "bottom top", scrub: true } });
          });
        });
        mm.add("(hover: hover) and (pointer: fine) and (min-width: 901px)", () => {
          const peek = $("#lanePeek")!, pim = $<HTMLImageElement>("img", peek)!, lanes = $$(".lane");
          lanes.forEach((l) => { new Image().src = l.dataset.img ?? ""; });
          gsap.set(peek, { xPercent: -50, yPercent: -50, autoAlpha: 0, scale: 0.9 });
          const qx = gsap.quickTo(peek, "x", { duration: 0.45, ease: "power3" });
          const qy = gsap.quickTo(peek, "y", { duration: 0.45, ease: "power3" });
          const qr = gsap.quickTo(peek, "rotation", { duration: 0.8, ease: "power3" });
          let mx = -1, my = -1, lx = 0, shown = false, current: Element | null = null, raf = 0;
          /* on the right half the photo sits to the left, clear of the register button */
          const place = (x: number, y: number, jump: boolean) => {
            const px = x > innerWidth * 0.55 ? Math.max(x - 200, 190) : x + 180;
            if (jump) gsap.set(peek, { x: px, y });
            else { qx(px); qy(y); }
          };
          const sync = (jump: boolean) => {
            raf = 0;
            const under = mx < 0 ? null : document.elementFromPoint(mx, my);
            const lane = under?.closest<HTMLElement>(".lane") ?? null;
            lanes.forEach((l) => l.classList.toggle("is-hot", l === lane));
            if (!lane) {
              if (shown) { shown = false; current = null; gsap.to(peek, { autoAlpha: 0, scale: 0.9, duration: 0.25, ease: "power2.in", overwrite: "auto" }); }
              return;
            }
            if (!shown) { shown = true; place(mx, my, true); gsap.to(peek, { autoAlpha: 1, scale: 1, duration: 0.35, ease: OUT, overwrite: "auto" }); }
            else place(mx, my, jump);
            if (current !== lane) { current = lane; pim.src = lane.dataset.img ?? ""; gsap.fromTo(pim, { scale: 1.12 }, { scale: 1, duration: 0.6, ease: OUT, overwrite: true }); }
          };
          const queue = () => { if (!raf) raf = requestAnimationFrame(() => sync(false)); };
          const move = (e: MouseEvent) => { mx = e.clientX; my = e.clientY; qr(gsap.utils.clamp(-6, 6, (mx - lx) * 0.25)); lx = mx; queue(); };
          const out = (e: MouseEvent) => { if (!laneList.contains(e.relatedTarget as Node)) { mx = -1; queue(); } };
          laneList.addEventListener("mousemove", move);
          laneList.addEventListener("mouseleave", out);
          window.addEventListener("scroll", queue, { passive: true }); /* scrolling under a still cursor updates the row */
          return () => {
            cancelAnimationFrame(raf);
            window.removeEventListener("scroll", queue);
            laneList.removeEventListener("mousemove", move);
            laneList.removeEventListener("mouseleave", out);
            lanes.forEach((l) => l.classList.remove("is-hot"));
            gsap.set(peek, { autoAlpha: 0 });
          };
        });
      }

      /* ---- photo cards, venue and pass: the picture drifts a little inside its frame ---- */
      $$(".learn-row img, #groundImg img, #gatewayImg img").forEach((im) =>
        gsap.fromTo(im, { scale: 1.16 }, { scale: 1, ease: "none", scrollTrigger: { trigger: im.parentNode as Element, start: "top bottom", end: "bottom top", scrub: true } }),
      );

      /* ---- phones: the section holds still while the three cards slide past sideways ---- */
      if ($(".learn-row"))
        mm.add("(max-width: 900px)", () => {
          const row = $(".learn-row")!, cards = $$("li", row);
          gsap.set(row, { overflowX: "visible", scrollSnapType: "none" });
          const dist = () => {
            const a = cards[0].getBoundingClientRect(), b = cards[cards.length - 1].getBoundingClientRect();
            return Math.max(0, b.right - a.left + 2 * parseFloat(getComputedStyle(row).paddingLeft) - innerWidth);
          };
          gsap.to(row, { x: () => -dist(), ease: "none", scrollTrigger: { trigger: ".learn", start: "top top", end: () => "+=" + Math.round(dist() * 1.6), pin: true, scrub: 0.4, invalidateOnRefresh: true, anticipatePin: 1 } });
        });

      /* ---- Tokyo medals: the 7 counts up and the winners rise onto a podium, gold first ---- */
      if ($("#podium")) {
        const cards = $$("#podium li"), num = $("#hopeNum")!, o = { v: 0 };
        gsap.set(cards, { autoAlpha: 0, y: 140, rotation: (i: number) => (i - 3) * 2.5 });
        ScrollTrigger.create({
          trigger: "#hope",
          start: "top 70%",
          once: true,
          onEnter: () => {
            gsap.to(o, { v: 7, duration: 1.3, ease: "power2.out", onUpdate: () => { num.textContent = String(Math.round(o.v)); } });
            /* hand the cards back to CSS afterwards so hover and tap can lift them */
            gsap.to(cards, { autoAlpha: 1, y: 0, rotation: 0, duration: 1, ease: "back.out(1.5)", stagger: { each: 0.09, from: "center" }, delay: 0.15, onComplete: () => { gsap.set(cards, { clearProps: "transform,translate,rotate,scale" }); } });
          },
        });
        gsap.to("#podium img", { yPercent: -6, ease: "none", scrollTrigger: { trigger: "#podium", start: "top bottom", end: "bottom top", scrub: true } });
      }

      /* ---- they started young: an endless roll; the closing line moves below the row,
             cards are doubled so the loop has no seam, and hovering pauses it ---- */
      const row = $("#youngTrack");
      if (row) {
        const end = $("li.young-end", row);
        if (end) {
          const p = document.createElement("p");
          p.className = "young-close display";
          p.innerHTML = $("p", end)!.innerHTML.replace(/<br\s*\/?>/i, " ");
          row.after(p);
          end.remove();
          undo.push(() => { p.remove(); row.appendChild(end); });
        }
        const clones = $$("li", row).map((li) => {
          const k = li.cloneNode(true) as HTMLElement;
          k.setAttribute("aria-hidden", "true");
          $$<HTMLImageElement>("img", k).forEach((i) => { i.alt = ""; });
          row.appendChild(k);
          return k;
        });
        row.classList.add("is-rolling");
        undo.push(() => { clones.forEach((k) => k.remove()); row.classList.remove("is-rolling", "is-away"); });

        let tl: gsap.core.Timeline | gsap.core.Tween | null = null;
        const io = new IntersectionObserver((es) =>
          es.forEach((e) => {
            row.classList.toggle("is-away", !e.isIntersecting);
            if (tl) { if (e.isIntersecting) tl.play(); else tl.pause(); }
          }),
        );
        io.observe(row);
        observers.push(io);

        /* phones: one card sits centred, holds, then glides to the next */
        mm.add("(max-width: 900px)", () => {
          const items = $$("li", row), n = items.length / 2;
          const buildRoll = () => {
            tl?.kill();
            gsap.set(row, { x: 0 });
            const a = items[0].getBoundingClientRect(), step = items[1].getBoundingClientRect().left - a.left, x0 = (innerWidth - a.width) / 2;
            const at = (k: number) => x0 - a.left - k * step;
            gsap.set(row, { x: at(1) });
            const t = gsap.timeline({ repeat: -1, paused: row.classList.contains("is-away") });
            for (let k = 2; k <= n + 1; k++) t.to(row, { x: at(k), duration: 0.95, ease: "power2.inOut" }, "+=2.3");
            t.set(row, { x: at(1) }); /* card n+1 is the copy of card 1: no visible jump */
            tl = t;
          };
          buildRoll();
          let rt = 0;
          const onResize = () => { clearTimeout(rt); rt = window.setTimeout(buildRoll, 200); };
          addEventListener("resize", onResize);
          return () => { removeEventListener("resize", onResize); clearTimeout(rt); tl?.kill(); tl = null; gsap.set(row, { clearProps: "transform" }); };
        });
        /* desktop: a steady roll the arrows can move; hovering pauses it */
        mm.add("(min-width: 901px)", () => {
          tl = gsap.fromTo(row, { xPercent: 0 }, { xPercent: -50, duration: 60, ease: "none", repeat: -1, paused: row.classList.contains("is-away") });
          const en = () => tl?.pause();
          const le = () => { if (tl && !row.classList.contains("is-away")) tl.play(); };
          row.addEventListener("mouseenter", en);
          row.addEventListener("mouseleave", le);
          return () => { row.removeEventListener("mouseenter", en); row.removeEventListener("mouseleave", le); tl?.kill(); tl = null; gsap.set(row, { clearProps: "transform" }); };
        });
        /* arrows: one card back or forward, on every screen */
        let nudging: gsap.core.Tween | null = null;
        const nudge = (dir: number) => {
          if (!tl) return;
          nudging?.progress(1);
          const roll = tl, D = roll.duration(), t = roll.time();
          let target: number;
          if (innerWidth > 900) {
            const it = $$("li", row), step = it[1].getBoundingClientRect().left - it[0].getBoundingClientRect().left;
            target = t + ((dir * step) / (row.getBoundingClientRect().width / 2)) * D;
          } else {
            const seg = 3.25, pos = t / seg;
            target = (dir > 0 ? Math.floor(pos + 0.02) + 1 : Math.ceil(pos - 0.02) - 1) * seg;
          }
          /* a stand-in value eases to the target and the roll follows it, wrapping round the loop */
          const o = { v: t };
          roll.pause();
          nudging = gsap.to(o, {
            v: target,
            duration: 0.6,
            ease: "power2.out",
            onUpdate: () => { roll.time(gsap.utils.wrap(0, D, o.v)); },
            onComplete: () => { nudging = null; if (tl === roll && !row.classList.contains("is-away") && !row.matches(":hover")) roll.play(); },
          });
        };
        $("#youngPrev")?.addEventListener("click", () => nudge(-1), on);
        $("#youngNext")?.addEventListener("click", () => nudge(1), on);
      }

      /* ---- the invitation: the pass straightens as it arrives and its number counts to 50 ---- */
      if ($("#pass")) {
        const no = $("#passNo")!, o = { v: 1 };
        gsap
          .timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: ".pass", start: "top 92%", end: "center 52%", scrub: 0.4 } })
          .fromTo("#pass", { rotation: -7, scale: 0.9 }, { rotation: 0, scale: 1 }, 0)
          .to(o, { v: 50, onUpdate: () => { no.textContent = String(Math.round(o.v)).padStart(2, "0"); } }, 0);
      }

      /* ---- the baton: pinned; it straightens, shines, and its parts are labelled in turn ---- */
      if ($(".baton-pin")) {
        const parts = $$("#batonParts li"), fig = $("#batonFig"), START = 0.22, STEP = 0.14;
        const setParts = (p: number) => {
          const idx = p < START ? -1 : Math.min(parts.length - 1, Math.floor((p - START) / STEP));
          const all = p > START + STEP * parts.length + 0.02 && innerWidth > 900;
          parts.forEach((li, i) => { li.classList.toggle("is-on", all || i <= idx); li.classList.toggle("is-past", !all && i < idx); });
        };
        gsap
          .timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: ".baton-pin", start: "top top", end: "bottom bottom", scrub: 0.5, onUpdate: (s) => setParts(s.progress) } })
          .fromTo("#batonWord", { xPercent: 4 }, { xPercent: -62, duration: 1 }, 0)
          .fromTo(fig, { rotation: -26, scale: 0.72, yPercent: 14 }, { rotation: 0, scale: 1, yPercent: 0, duration: 0.18, ease: "power2.out" }, 0)
          .fromTo(fig, { "--shine": "130%" }, { "--shine": "-30%", duration: 0.5 }, 0.04)
          .to("#batonIntro", { autoAlpha: 0, y: -40, duration: 0.06, ease: "power2.in" }, 0.15)
          .to({}, { duration: 0.8 }, 0.2); /* the baton stays straight to the end */
      }

      /* ---- the flying baton: beside the hero headline, it crosses the screen as you scroll
             and lands beside "choose your game" ---- */
      const fb = $<HTMLImageElement>("#flyBaton"), fbFrom = $(".lead-title"), fbTo = $(".sports-head h2");
      if (fb && fbFrom && fbTo) {
        const endOf = (el: Element) => {
          const r = document.createRange();
          r.selectNodeContents(el);
          const q = r.getClientRects();
          return q[q.length - 1] || el.getBoundingClientRect();
        };
        let S: { x: number; y: number } | null = null, E = { x: 0, y: 0 }, sc = 1, endY = 1;
        const measure = () => {
          const vw = innerWidth, vh = innerHeight, sy = window.scrollY, b = endOf(fbTo), hb = fbTo.getBoundingClientRect();
          const small = vw < 901;
          const h0 = Math.min(vh * 0.44, small ? 116 : 380), w0 = (h0 * 401) / 1300;
          fb.style.setProperty("--fb-h", h0 + "px");
          const h1 = small ? 104 : Math.max(Math.min(hb.height * 2, vh * 0.42), 120);
          sc = h1 / h0;
          const w1 = w0 * sc;
          /* desktop: it starts right of the headline; phones: beside the register button */
          const rr = document.createRange();
          rr.selectNodeContents(fbFrom);
          const qs = [...rr.getClientRects()], hr = fbFrom.getBoundingClientRect();
          const maxR = qs.reduce((mx, q) => Math.max(mx, q.right), hr.left);
          const act = $(".lead-copy .hero-actions .btn"), ar = act ? act.getBoundingClientRect() : hr;
          S = small ? { x: Math.min(ar.right + w0 * 1.6, vw - w0 * 0.9), y: ar.top + ar.height / 2 + sy } : { x: Math.min(maxR + w0 * 0.8, vw - w0 * 0.75), y: hr.top + hr.height / 2 + sy };
          E = small ? { x: vw - w1 * 0.9 - 14, y: hb.bottom + sy + h1 * 0.42 } : { x: Math.min(b.right + w1 * 1.1, vw - w1 * 0.8), y: hb.top + hb.height / 2 + sy };
          endY = Math.max(E.y - vh * 0.45, 1);
          S.x -= w0 / 2; S.y -= h0 / 2; E.x -= w0 / 2; E.y -= h0 / 2;
        };
        const place = (p: number) => {
          if (!S) return;
          const e = p * p * (3 - 2 * p), vw = innerWidth;
          const swing = Math.sin(p * Math.PI) * (vw < 901 ? -vw * 0.45 : Math.min(vw * 0.1, 150)); /* out across the screen, then back in */
          gsap.set(fb, { x: S.x + (E.x - S.x) * e + swing, y: S.y + (E.y - S.y) * p, rotation: 16 + e * 360 - 4 * e, scale: 1 + (sc - 1) * e });
        };
        const fbST = ScrollTrigger.create({ start: 0, end: () => endY, onRefresh: (s) => { measure(); place(s.progress); }, onUpdate: (s) => place(s.progress) });
        const ready = () => { if (!alive) return; measure(); place(fbST.progress); fb.classList.add("is-ready"); };
        window.addEventListener("load", ready, on);
        if (document.readyState === "complete") ready();
        document.fonts?.ready.then(ready);
        undo.push(() => fb.classList.remove("is-ready"));
      }

      /* ---- the hero film runs at about half speed and rests while off screen ---- */
      const leadEl = $(".lead"), leadVid = $<HTMLVideoElement>(".lead-photo video");
      if (leadVid) {
        const slow = () => { leadVid.playbackRate = 0.55; };
        slow();
        leadVid.addEventListener("loadedmetadata", slow, on);
        leadVid.addEventListener("play", slow, on);
      }
      if (leadEl) {
        const io = new IntersectionObserver((es) =>
          es.forEach((e) => {
            leadEl.classList.toggle("is-away", !e.isIntersecting);
            if (!leadVid) return;
            if (e.isIntersecting) leadVid.play().catch(() => {});
            else leadVid.pause();
          }),
        );
        io.observe(leadEl);
        observers.push(io);
      }

      /* ---- register bar: shown between the hero and the closing, except over the baton ---- */
      const dock = $("#dock");
      if (dock)
        mm.add("(min-width: 0px)", () => {
          let inRange = false, onBaton = false;
          const show = () => dock.classList.toggle("is-on", inRange && !onBaton);
          ScrollTrigger.create({ trigger: ".lead", start: "bottom 60%", endTrigger: ".closing", end: "top 85%", onToggle: (s) => { inRange = s.isActive; show(); } });
          if ($(".baton-pin")) ScrollTrigger.create({ trigger: ".baton-pin", start: "top 45%", end: "bottom 55%", onToggle: (s) => { onBaton = s.isActive; show(); } });
          return () => { inRange = false; show(); };
        });

      /* ---- closing photo drift ---- */
      $$(".closing > img").forEach((im) => gsap.fromTo(im, { yPercent: -7 }, { yPercent: 7, ease: "none", scrollTrigger: { trigger: im.parentNode as Element, start: "top bottom", end: "bottom top", scrub: true } }));

      ScrollTrigger.sort();
      ScrollTrigger.refresh();
      window.addEventListener("load", () => ScrollTrigger.refresh(), on);
    };

    (document.fonts?.ready ?? Promise.resolve()).then(() => {
      if (!alive) return;
      ctx.add(() => {
        startPage();
        build();
      });
    });

    return () => {
      alive = false;
      ac.abort();
      observers.forEach((o) => o.disconnect());
      mm.revert();
      ctx.revert();
      undo.reverse().forEach((f) => f());
      root.classList.remove("copy-in");
    };
  }, []);

  return null;
}
