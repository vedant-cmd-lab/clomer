#!/usr/bin/env node
/* Generates supabase/seed.sql: invented demo data for the SSL'27 portal.
   Every school, student and result is fictional. Output is deterministic (fixed random seed),
   so running this again gives the same file.

   The event runs 9 to 12 January 2027. The demo is frozen at day 4, 14:45 IST: days 1 to 3 are
   final, most finals are decided, three finals are live and three are still to come.
   Activity on live matches and announcements is timestamped relative to when the seed runs,
   so the portal shows them as "minutes ago" during a demo.

   Usage: node scripts/portal/generate-seed.mjs  */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "../../supabase/seed.sql");

/* ------------------------------------------------------------ deterministic helpers */
let state = 20270109;
const rand = () => {
  state |= 0; state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const int = (a, b) => a + Math.floor(rand() * (b - a + 1));
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const shuffle = (arr) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const uuid = () => { const h = () => Math.floor(rand() * 16).toString(16); const s = Array.from({ length: 32 }, h); s[12] = "4"; s[16] = "89ab"[Math.floor(rand() * 4)]; const j = s.join(""); return `${j.slice(0, 8)}-${j.slice(8, 12)}-${j.slice(12, 16)}-${j.slice(16, 20)}-${j.slice(20)}`; };
const q = (v) => (v === null || v === undefined ? "null" : typeof v === "number" || typeof v === "boolean" ? String(v) : `'${String(v).replace(/'/g, "''")}'`);
const j = (v) => `'${JSON.stringify(v).replace(/'/g, "''")}'::jsonb`;
const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/* Event days in IST. NOW is the frozen demo moment: day 4, 14:45. */
const DAYS = { 1: "2027-01-09", 2: "2027-01-10", 3: "2027-01-11", 4: "2027-01-12" };
const at = (day, hhmm) => new Date(`${DAYS[day]}T${hhmm}:00+05:30`);
const NOW = at(4, "14:45");
const ts = (d) => q(d.toISOString());
const addMin = (d, m) => new Date(d.getTime() + m * 60000);

/* ------------------------------------------------------------ reference data */
const SPORTS = [
  { id: 1, slug: "cricket", name: "Cricket", format: "runs_wickets", team: true, surface: "#2D69FF", on: "#FFFFFF", rules: { overs: 10, label: "T10, one innings each" } },
  { id: 2, slug: "football", name: "Football", format: "goals", team: true, surface: "#00804C", on: "#FFFFFF", rules: { halves: 2, minutes: 20, label: "Two halves of 20 minutes, penalties if level" } },
  { id: 3, slug: "basketball", name: "Basketball", format: "points", team: true, surface: "#DAF561", on: "#121212", rules: { quarters: 4, minutes: 8, label: "Four quarters of 8 minutes" } },
  { id: 4, slug: "volleyball", name: "Volleyball", format: "sets", team: true, surface: "#2A3ED7", on: "#FFFFFF", rules: { best_of: 3, to: 25, decider_to: 15, period_name: "set", label: "Best of 3 sets to 25, decider to 15" } },
  { id: 5, slug: "badminton", name: "Badminton", format: "sets", team: false, surface: "#74C365", on: "#121212", rules: { best_of: 3, to: 21, period_name: "game", label: "Singles, best of 3 games to 21" } },
  { id: 6, slug: "tennis", name: "Tennis", format: "sets", team: false, surface: "#2D69FF", on: "#FFFFFF", rules: { best_of: 3, to: 6, unit: "games", period_name: "set", label: "Singles, best of 3 sets" } },
  { id: 7, slug: "table-tennis", name: "Table tennis", format: "sets", team: false, surface: "#00804C", on: "#FFFFFF", rules: { best_of: 5, to: 11, period_name: "game", label: "Singles, best of 5 games to 11" } },
  { id: 8, slug: "squash", name: "Squash", format: "sets", team: false, surface: "#DAF561", on: "#121212", rules: { best_of: 5, to: 11, period_name: "game", label: "Singles, best of 5 games to 11" } },
  { id: 9, slug: "athletics", name: "Athletics", format: "time", team: false, surface: "#2A3ED7", on: "#FFFFFF", rules: { label: "100m sprint and long jump" } },
  { id: 10, slug: "swimming", name: "Swimming", format: "time", team: false, surface: "#74C365", on: "#121212", rules: { label: "50m freestyle" } },
];
const sportBy = Object.fromEntries(SPORTS.map((s) => [s.slug, s]));

const COURTS = [
  ["cricket-ground-1", "Cricket ground 1", "Cricket oval", "cricket"], ["cricket-ground-2", "Cricket ground 2", "Cricket oval", "cricket"],
  ["football-turf-a", "Football turf A", "Football turf", "football"], ["football-turf-b", "Football turf B", "Football turf", "football"],
  ["basketball-court-1", "Basketball court 1", "Indoor arena", "basketball"], ["basketball-court-2", "Basketball court 2", "Indoor arena", "basketball"],
  ["volleyball-court-1", "Volleyball court 1", "Indoor arena", "volleyball"], ["volleyball-court-2", "Volleyball court 2", "Indoor arena", "volleyball"],
  ["badminton-court-1", "Badminton court 1", "Badminton hall", "badminton"], ["badminton-court-2", "Badminton court 2", "Badminton hall", "badminton"],
  ["badminton-court-3", "Badminton court 3", "Badminton hall", "badminton"], ["badminton-court-4", "Badminton court 4", "Badminton hall", "badminton"],
  ["tennis-court-1", "Tennis court 1", "Tennis centre", "tennis"], ["tennis-court-2", "Tennis court 2", "Tennis centre", "tennis"],
  ["table-1", "Table tennis table 1", "Table tennis hall", "table-tennis"], ["table-2", "Table tennis table 2", "Table tennis hall", "table-tennis"],
  ["table-3", "Table tennis table 3", "Table tennis hall", "table-tennis"], ["table-4", "Table tennis table 4", "Table tennis hall", "table-tennis"],
  ["squash-court-1", "Squash court 1", "Squash centre", "squash"], ["squash-court-2", "Squash court 2", "Squash centre", "squash"],
  ["running-track", "Running track", "Athletics stadium", "athletics"], ["long-jump-pit", "Long jump pit", "Athletics stadium", "athletics"],
  ["competition-pool", "Competition pool", "Aquatic centre", "swimming"],
].map(([slug, name, area, sport], i) => ({ id: i + 1, slug, name, area, sport: sportBy[sport].id }));
const courtsFor = (sport) => COURTS.filter((c) => c.sport === sportBy[sport].id);
const court = (slug) => COURTS.find((c) => c.slug === slug);

/* 50 invented schools. The names are deliberately whimsical so they read as fictional. */
const SCHOOLS = [
  ["Amaltas Valley School", "Pune"], ["Banyan Crest Academy", "Mysuru"], ["Chandrakiran Public School", "Jaipur"], ["Deodar Ridge School", "Dehradun"],
  ["Ekamra Lake School", "Bhubaneswar"], ["Gulmohar Fields Academy", "Hyderabad"], ["Himgiri Pinewood School", "Shimla"], ["Indradhanush Vidya Niketan", "Lucknow"],
  ["Jamun Grove School", "Bhopal"], ["Kadamba Shore Academy", "Mangaluru"], ["Lotus Tank School", "Chennai"], ["Malabar Monsoon School", "Kochi"],
  ["Neem Courtyard School", "Ahmedabad"], ["Olive Terrace Academy", "Chandigarh"], ["Palash Hill School", "Ranchi"], ["Kalpavriksha Garden School", "Nagpur"],
  ["Rangoli Heights School", "Indore"], ["Sahyadri Crest Academy", "Nashik"], ["Tamarind Square School", "Madurai"], ["Udaygiri Sunrise School", "Visakhapatnam"],
  ["Vetiver Meadows School", "Coimbatore"], ["Western Ghats Trail School", "Belagavi"], ["Yamuna Reed School", "Agra"], ["Zanskar Peaks School", "Leh"],
  ["Ashoka Blossom Academy", "Patna"], ["Brahmaputra Bend School", "Guwahati"], ["Champak Lane School", "Kolkata"], ["Lakeside Lantern School", "Bengaluru"],
  ["Elephanta Tide School", "Mumbai"], ["Firefly Orchard School", "Shillong"], ["Godavari Delta Academy", "Rajahmundry"], ["Hornbill Ridge School", "Kohima"],
  ["Ivory Gate Vidyalaya", "Thiruvananthapuram"], ["Jacaranda Avenue School", "Bengaluru"], ["Kingfisher Creek School", "Panaji"], ["Lantern Hill Academy", "Udaipur"],
  ["Mango Monsoon School", "Ratnagiri"], ["Nilgiri Mist School", "Ooty"], ["Oriole Plains School", "Surat"], ["Peacock Meadow School", "Jodhpur"],
  ["Rainbird Valley School", "Gangtok"], ["Saffron Dunes Academy", "Bikaner"], ["Teakwood Hollow School", "Jabalpur"], ["Umbrella Tree School", "Mysuru"],
  ["Vermilion Bridge School", "Varanasi"], ["Wildflower Plateau School", "Mahabaleshwar"], ["Coral Cove School", "Puducherry"], ["Starfruit Grove Academy", "Thrissur"],
  ["Kite Festival School", "Vadodara"], ["Monarch Hills School", "Dharwad"],
];
const COLOURS = ["#2A3ED7", "#00804C", "#E3263F", "#DB9347", "#0E74B5", "#74C365", "#7A3DB8", "#121212", "#C2185B", "#2D69FF"];
/* Crest initials: always two letters, the first letters of the name's first two words
   ("Indradhanush Vidya Niketan" → IV). Two schools may share initials; their colours tell them apart. */
const initials = (name) => { const w = name.split(" "); return (w.length > 1 ? w[0][0] + w[1][0] : w[0].slice(0, 2)).toUpperCase(); };
const schools = SCHOOLS.map(([name, city], i) => ({ id: uuid(), name, city, slug: slugify(name), short: initials(name), colour: COLOURS[i % COLOURS.length] }));

const FIRST = {
  boys: ["Aarav", "Vihaan", "Ishaan", "Kabir", "Arjun", "Reyansh", "Aditya", "Dhruv", "Krish", "Rohan", "Siddharth", "Yash", "Atharv", "Neel", "Pranav", "Rudra", "Tanmay", "Veer", "Advik", "Harsh", "Kiaan", "Manav", "Om", "Parth", "Samar", "Shaurya", "Tejas", "Vivaan", "Zubin", "Farhan", "Jasraj", "Lakshya", "Nikhil", "Ritvik", "Sahil", "Varun", "Ayaan", "Devansh", "Imran", "Karthik"],
  girls: ["Aadhya", "Ananya", "Diya", "Ishita", "Kavya", "Myra", "Navya", "Saanvi", "Tara", "Zara", "Aarohi", "Anika", "Bhavya", "Charvi", "Gauri", "Hiya", "Jiya", "Kiara", "Mahika", "Nitya", "Pari", "Riya", "Sara", "Trisha", "Vanya", "Avni", "Eshana", "Ira", "Khushi", "Meher", "Nysa", "Prisha", "Rhea", "Shreya", "Tanvi", "Aisha", "Fatima", "Harleen", "Lavanya", "Sneha"],
};
const LAST = ["Sharma", "Iyer", "Reddy", "Nair", "Kulkarni", "Banerjee", "Singh", "Patel", "Menon", "Rao", "Joshi", "Chatterjee", "Pillai", "Deshpande", "Gill", "Bose", "Hegde", "Mishra", "Naidu", "Kapoor", "Das", "Shetty", "Verma", "Ghosh", "Kaur", "Pandey", "Sen", "Thakur", "Fernandes", "Qureshi", "Bhat", "Gupta", "Mathew", "Khan", "Rathore", "Saxena", "Dutta", "Agarwal", "Lal", "Sethi"];
const usedNames = new Set();
const personName = (gender) => { for (;;) { const n = `${pick(FIRST[gender])} ${pick(LAST)}`; if (!usedNames.has(n)) { usedNames.add(n); return n; } } };

/* ------------------------------------------------------------ rows */
const categories = [];
const athletes = [];
const matches = [];
const events = []; // {match, kind, snapshot, note, at (Date) | rel (minutes before seed time)}
const results = [];

let catId = 0;
const addCategory = (sport, gender, event) => {
  const s = sportBy[sport];
  const base = event ? `${s.name}, ${event}` : s.name;
  const fmt = event === "long jump" ? "distance" : s.format;
  const c = { id: ++catId, sport: s.id, sportSlug: sport, gender, event: event || null, name: `${base}, ${gender}`, slug: slugify(`${sport} ${event || ""} ${gender}`), format: fmt };
  categories.push(c);
  return c;
};

/* Spread school entries across categories so every school competes. */
let entryPool = [];
const nextSchools = (n) => {
  const out = [];
  while (out.length < n) {
    if (!entryPool.length) entryPool = shuffle(schools);
    const s = entryPool.shift();
    if (!out.includes(s)) out.push(s); else entryPool.push(s);
  }
  return out;
};
const addAthlete = (school, sport, gender) => {
  const a = { id: uuid(), school: school.id, sport: sportBy[sport].id, name: personName(gender), gender, cls: int(9, 12) };
  athletes.push(a);
  return a;
};

/* ------------------------------------------------------------ scores */
const setScores = (rules, winnerSide) => {
  // Returns [sidesA, sidesB] per-set points, with winnerSide (0 or 1) winning the match.
  const need = Math.ceil(rules.best_of / 2);
  const a = [], b = []; let wa = 0, wb = 0;
  while (wa < need && wb < need) {
    const setNo = a.length + 1, decider = setNo === rules.best_of;
    const to = decider && rules.decider_to ? rules.decider_to : rules.to;
    // the eventual winner takes most sets; the loser can take one
    const loserTakes = (winnerSide === 0 ? wb : wa) < need - 1 && rand() < 0.35;
    const setWinner = loserTakes ? 1 - winnerSide : winnerSide;
    let w = to, l;
    if (rules.unit === "games") { l = int(0, 4); if (rand() < 0.2) { w = 7; l = int(5, 6); } }
    else { l = int(Math.max(0, to - 12), to - 2); if (rand() < 0.2) { l = to - 1; w = to + 1; } }
    if (setWinner === 0) { a.push(w); b.push(l); wa++; } else { a.push(l); b.push(w); wb++; }
  }
  return [a, b];
};
/* Final score for a two-sided match; side index `win` wins. */
const finalScores = (fmt, sport, win) => {
  const s = sportBy[sport];
  if (fmt === "goals") { let g = [int(0, 4), int(0, 4)]; if (g[0] === g[1]) { const p = [int(3, 5), int(2, 4)]; if (p[0] === p[1]) p[0]++; const pw = win === 0 ? p : [p[1], p[0]]; return [{ goals: g[0], pens: pw[0] }, { goals: g[1], pens: pw[1] }]; } if ((g[0] > g[1]) !== (win === 0)) g = [g[1], g[0]]; return [{ goals: g[0] }, { goals: g[1] }]; }
  if (fmt === "points") { let p = [int(28, 64), int(28, 64)]; if (p[0] === p[1]) p[0] += 2; if ((p[0] > p[1]) !== (win === 0)) p = [p[1], p[0]]; return [{ points: p[0] }, { points: p[1] }]; }
  if (fmt === "runs_wickets") return cricketInnings(win);
  if (fmt === "sets") { const [a, b] = setScores(s.rules, win); return [{ sets: a }, { sets: b }]; }
  throw new Error(fmt);
};
/* Cricket, T10: side 0 bats first. Side 0 wins by defending its total, side 1 by chasing it down. */
function cricketInnings(win) {
  const first = { runs: int(64, 128), wickets: int(3, 9), overs: "10.0" };
  const second = win === 0
    ? { runs: first.runs - int(4, 30), wickets: int(5, 9), overs: "10.0" }
    : { runs: first.runs + int(1, 5), wickets: int(2, 7), overs: `${int(7, 9)}.${int(0, 5)}` };
  return [first, second];
}
/* A partial, in-progress score for a live match. */
const liveScores = (fmt, sport) => {
  if (fmt === "goals") return { period: "2nd half", scores: [{ goals: 1 }, { goals: 1 }], steps: [[{ goals: 0 }, { goals: 0 }], [{ goals: 1 }, { goals: 0 }], [{ goals: 1 }, { goals: 1 }]] };
  if (fmt === "points") return { period: "Q3", scores: [{ points: 34 }, { points: 31 }], steps: [[{ points: 12 }, { points: 9 }], [{ points: 21 }, { points: 22 }], [{ points: 30 }, { points: 29 }], [{ points: 34 }, { points: 31 }]] };
  if (fmt === "runs_wickets") return { period: "Innings 2", scores: [{ runs: 96, wickets: 6, overs: "10.0" }, { runs: 58, wickets: 3, overs: "6.2" }], steps: [[{ runs: 41, wickets: 2, overs: "5.0" }, {}], [{ runs: 96, wickets: 6, overs: "10.0" }, {}], [{ runs: 96, wickets: 6, overs: "10.0" }, { runs: 22, wickets: 1, overs: "3.0" }], [{ runs: 96, wickets: 6, overs: "10.0" }, { runs: 58, wickets: 3, overs: "6.2" }]] };
  if (fmt === "sets" && sport === "badminton") return { period: "Game 2", scores: [{ sets: [21, 14] }, { sets: [17, 11] }], steps: [[{ sets: [11] }, { sets: [8] }], [{ sets: [21] }, { sets: [17] }], [{ sets: [21, 6] }, { sets: [17, 6] }], [{ sets: [21, 14] }, { sets: [17, 11] }]] };
  if (fmt === "sets") return { period: "Game 4", scores: [{ sets: [11, 9, 12, 5] }, { sets: [8, 11, 10, 7] }], steps: [[{ sets: [11] }, { sets: [8] }], [{ sets: [11, 9] }, { sets: [8, 11] }], [{ sets: [11, 9, 12] }, { sets: [8, 11, 10] }], [{ sets: [11, 9, 12, 5] }, { sets: [8, 11, 10, 7] }]] };
  throw new Error(fmt);
};
const finalPeriod = (fmt, sc) => (fmt === "goals" ? (sc.some((x) => x.pens !== undefined) ? "Penalties" : "Full time") : fmt === "points" ? "Full time" : fmt === "runs_wickets" ? "Innings 2" : null);
const zero = (fmt, n) => Array.from({ length: n }, () => ({}));

/* ------------------------------------------------------------ match builders */
const SLOT_MIN = { cricket: 120, football: 60, basketball: 60, volleyball: 60, badminton: 45, tennis: 90, "table-tennis": 40, squash: 45 };

const addMatch = (cat, stage, label, courtObj, when, statusOverride) => {
  const m = { id: uuid(), cat, stage, label, court: courtObj.id, at: when, status: statusOverride || (addMin(when, 0) < NOW ? "final" : "scheduled"), period: null, version: 0, started: null, ended: null, winner_to: null, winner_to_slot: null, loser_to: null, loser_to_slot: null, sides: [] };
  matches.push(m);
  return m;
};
const snapshotOf = (m, scores, status, period, places) => ({
  status, period,
  sides: m.sides.map((s, i) => ({ slot: s.slot, score: scores[i] || {}, place: places ? places[i] : null, is_winner: places ? places[i] === 1 : null })),
});
/* Plays a finished two-sided match: scores, places, events, and the winner/loser for later rounds. */
const playTwoSided = (m, sport) => {
  const win = rand() < 0.5 ? 0 : 1;
  const sc = finalScores(m.cat.format, sport, win);
  const places = win === 0 ? [1, 2] : [2, 1];
  m.sides.forEach((s, i) => { s.score = sc[i]; s.place = places[i]; s.is_winner = places[i] === 1; });
  const len = SLOT_MIN[sport] - 10;
  m.status = "final"; m.started = m.at; m.ended = addMin(m.at, len); m.period = finalPeriod(m.cat.format, sc);
  const half = sc.map((x) => halfway(x));
  events.push({ match: m.id, kind: "start", snapshot: snapshotOf(m, zero(m.cat.format, 2), "live", null, null), at: m.at });
  events.push({ match: m.id, kind: "score", snapshot: snapshotOf(m, half, "live", null, null), at: addMin(m.at, Math.round(len / 2)) });
  events.push({ match: m.id, kind: "score", snapshot: snapshotOf(m, sc, "live", m.period, null), at: addMin(m.at, len - 1) });
  events.push({ match: m.id, kind: "final", snapshot: snapshotOf(m, sc, "final", m.period, places), at: m.ended });
  m.version = 4;
  return { winner: m.sides[win], loser: m.sides[1 - win] };
};
const halfway = (x) => {
  if (x.goals !== undefined) return { goals: Math.floor(x.goals / 2) };
  if (x.points !== undefined) return { points: Math.floor(x.points / 2) };
  if (x.runs !== undefined) return { runs: Math.floor(x.runs / 2), wickets: Math.floor(x.wickets / 2), overs: "5.0" };
  if (x.sets) return { sets: x.sets.slice(0, 1) };
  return {};
};
const addSides = (m, entrants) => { m.sides = entrants.map((e, i) => ({ slot: i + 1, school: e ? e.school : null, athlete: e ? e.athlete : null, score: {}, place: null, is_winner: null })); };

/* Knockout of 8 for a team or racquet category. */
const DAY3 = {
  // [boys bronze, girls bronze] times on day 3, and court index; matches spanning 14:00 are live
  cricket: [["09:00", 0], ["12:30", 0]], football: [["10:00", 0], ["13:30", 0]], basketball: [["13:40", 0], ["11:00", 1]],
  volleyball: [["09:30", 0], ["15:00", 1]], badminton: [["10:30", 0], ["13:45", 1]], tennis: [["12:00", 0], ["15:30", 1]],
  "table-tennis": [["13:50", 0], ["11:30", 2]], squash: [["16:00", 0], ["10:00", 1]],
};
/* [boys final, girls final] on day 4. Against 14:45: three are live (basketball boys, football girls,
   table tennis girls), three are still to come (squash boys and girls, basketball girls), the rest are decided. */
const DAY4 = { cricket: ["09:00", "12:00"], football: ["10:00", "14:15"], basketball: ["14:00", "15:15"], volleyball: ["09:30", "10:45"], badminton: ["11:00", "11:50"], tennis: ["09:00", "11:00"], "table-tennis": ["13:00", "14:20"], squash: ["15:00", "15:50"] };

const knockout = (sport) => {
  const cs = courtsFor(sport), len = SLOT_MIN[sport];
  const perGender = ["boys", "girls"].map((gender) => {
    const cat = addCategory(sport, gender);
    const entrants = nextSchools(8).map((school) => ({ school: school.id, athlete: sportBy[sport].team ? null : addAthlete(school, sport, gender).id }));
    return { cat, gender, entrants };
  });
  // day 1 quarter-finals and day 2 semi-finals share the sport's courts, boys then girls
  const qfPairs = [[0, 7], [3, 4], [2, 5], [1, 6]];
  const slotTime = (day, k) => addMin(at(day, "08:30"), Math.floor(k / cs.length) * len);
  let k1 = 0, k2 = 0;
  for (const g of perGender) {
    const qf = qfPairs.map(([a, b], i) => { const m = addMatch(g.cat, "quarterfinal", `Quarter-final ${i + 1}`, cs[k1 % cs.length], slotTime(1, k1)); k1++; addSides(m, [g.entrants[a], g.entrants[b]]); return m; });
    const sf = [0, 1].map((i) => { const m = addMatch(g.cat, "semifinal", `Semi-final ${i + 1}`, cs[k2 % cs.length], slotTime(2, k2)); k2++; addSides(m, [null, null]); return m; });
    const [bt, bc] = DAY3[sport][g.gender === "boys" ? 0 : 1];
    const bronze = addMatch(g.cat, "bronze", "Bronze medal match", cs[bc % cs.length], at(3, bt), "scheduled");
    addSides(bronze, [null, null]);
    const fin = addMatch(g.cat, "final", "Final", cs[0], at(4, DAY4[sport][g.gender === "boys" ? 0 : 1]), "scheduled");
    addSides(fin, [null, null]);
    qf.forEach((m, i) => { m.winner_to = sf[Math.floor(i / 2)].id; m.winner_to_slot = (i % 2) + 1; });
    sf.forEach((m, i) => { m.winner_to = fin.id; m.winner_to_slot = i + 1; m.loser_to = bronze.id; m.loser_to_slot = i + 1; });
    // play it forward
    const qfWin = qf.map((m) => playTwoSided(m, sport).winner);
    sf.forEach((m, i) => { m.sides[0].school = qfWin[i * 2].school; m.sides[0].athlete = qfWin[i * 2].athlete; m.sides[1].school = qfWin[i * 2 + 1].school; m.sides[1].athlete = qfWin[i * 2 + 1].athlete; });
    const sfRes = sf.map((m) => playTwoSided(m, sport));
    sfRes.forEach((r, i) => {
      fin.sides[i].school = r.winner.school; fin.sides[i].athlete = r.winner.athlete;
      bronze.sides[i].school = r.loser.school; bronze.sides[i].athlete = r.loser.athlete;
    });
    // bronze and final: finished, live or still to come, depending on where each sits against NOW
    const settle = (m, places) => {
      const end = addMin(m.at, len - 10);
      if (end <= NOW) {
        const r = playTwoSided(m, sport);
        if (places.length === 1) results.push({ cat: g.cat, match: m.id, place: 3, school: r.winner.school, athlete: r.winner.athlete, at: m.ended });
        else [r.winner, r.loser].forEach((x, i) => results.push({ cat: g.cat, match: m.id, place: places[i], school: x.school, athlete: x.athlete, at: m.ended }));
      } else if (m.at <= NOW) {
        const live = liveScores(g.cat.format, sport);
        m.status = "live"; m.period = live.period; m.started = "rel";
        m.sides.forEach((s, i) => { s.score = live.scores[i]; });
        const steps = live.steps.length;
        events.push({ match: m.id, kind: "start", snapshot: snapshotOf(m, zero(g.cat.format, 2), "live", null, null), rel: (steps + 1) * 9 });
        live.steps.forEach((st, i) => events.push({ match: m.id, kind: "score", snapshot: snapshotOf(m, st, "live", i === steps - 1 ? live.period : null, null), rel: (steps - i) * 9 - 6 }));
        m.version = steps + 1;
      }
    };
    settle(bronze, [3]);
    settle(fin, [1, 2]);
  }
};

/* Races and field events: heats then a final of 8, or a straight final. */
const race = (sport, event, gender, opts) => {
  const cat = addCategory(sport, gender, event);
  const cs = court(opts.court);
  const fmt = cat.format;
  const perf = () => (fmt === "distance" ? { cm: int(opts.range[0], opts.range[1]) } : { time_ms: int(opts.range[0], opts.range[1]) * 10 });
  const better = (a, b) => (fmt === "distance" ? b.cm - a.cm : a.time_ms - b.time_ms);
  const run = (m, entrants) => {
    addSides(m, entrants);
    /* no two marks alike within a race, so the places never contradict the times */
    const used = new Set();
    m.sides.forEach((s) => { let p; do { p = perf(); } while (used.has(JSON.stringify(p))); used.add(JSON.stringify(p)); s.score = p; });
    const order = [...m.sides].sort((a, b) => better(a.score, b.score));
    order.forEach((s, i) => { s.place = i + 1; s.is_winner = i === 0; });
    m.status = "final"; m.started = m.at; m.ended = addMin(m.at, fmt === "distance" ? 75 : 6); m.period = null;
    const places = m.sides.map((s) => s.place);
    events.push({ match: m.id, kind: "start", snapshot: snapshotOf(m, zero(fmt, m.sides.length), "live", null, null), at: m.at });
    events.push({ match: m.id, kind: "score", snapshot: snapshotOf(m, m.sides.map((s) => s.score), "live", null, null), at: addMin(m.ended, -1) });
    events.push({ match: m.id, kind: "final", snapshot: snapshotOf(m, m.sides.map((s) => s.score), "final", null, places), at: m.ended });
    m.version = 3;
    return order;
  };
  const mk = (school) => ({ school: school.id, athlete: addAthlete(school, sport, gender).id });
  let finalists;
  if (opts.heats) {
    const field = nextSchools(16).map(mk);
    const heats = opts.heats.map((t, i) => { const m = addMatch(cat, "heat", `Heat ${i + 1}`, cs, at(opts.day, t)); return run(m, field.slice(i * 8, i * 8 + 8)); });
    finalists = heats.flatMap((order) => order.slice(0, 4).map((s) => ({ school: s.school, athlete: s.athlete })));
  } else finalists = nextSchools(8).map(mk);
  const fin = addMatch(cat, "final", "Final", cs, at(opts.day, opts.final));
  const order = run(fin, shuffle(finalists));
  order.slice(0, 3).forEach((s, i) => results.push({ cat, match: fin.id, place: i + 1, school: s.school, athlete: s.athlete, at: fin.ended }));
};

/* ------------------------------------------------------------ build the competition */
for (const sport of ["cricket", "football", "basketball", "volleyball", "badminton", "tennis", "table-tennis", "squash"]) knockout(sport);
race("athletics", "100m", "boys", { court: "running-track", day: 1, heats: ["08:00", "08:15"], final: "16:00", range: [1120, 1280] });
race("athletics", "100m", "girls", { court: "running-track", day: 1, heats: ["08:30", "08:45"], final: "16:20", range: [1240, 1420] });
race("athletics", "long jump", "boys", { court: "long-jump-pit", day: 2, final: "09:00", range: [520, 640] });
race("athletics", "long jump", "girls", { court: "long-jump-pit", day: 2, final: "11:00", range: [420, 540] });
race("swimming", "50m freestyle", "boys", { court: "competition-pool", day: 2, heats: ["08:00", "08:15"], final: "16:00", range: [2550, 3000] });
race("swimming", "50m freestyle", "girls", { court: "competition-pool", day: 2, heats: ["08:30", "08:45"], final: "16:20", range: [2800, 3300] });

/* ------------------------------------------------------------ squads and player stats
   These use their own random stream, so adding them leaves every match, result and demo account
   exactly as the main build made them. */
let state2 = 9122026;
const rand2 = () => {
  state2 |= 0; state2 = (state2 + 0x6d2b79f5) | 0;
  let t = Math.imul(state2 ^ (state2 >>> 15), 1 | state2);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const int2 = (a, b) => a + Math.floor(rand2() * (b - a + 1));
const pick2 = (arr) => arr[Math.floor(rand2() * arr.length)];
const uuid2 = () => { const h = () => Math.floor(rand2() * 16).toString(16); const x = Array.from({ length: 32 }, h); x[12] = "4"; x[16] = "89ab"[Math.floor(rand2() * 4)]; const j = x.join(""); return `${j.slice(0, 8)}-${j.slice(8, 12)}-${j.slice(12, 16)}-${j.slice(16, 20)}-${j.slice(20)}`; };
const name2 = (gender) => { for (;;) { const n = `${pick2(FIRST[gender])} ${pick2(LAST)}`; if (!usedNames.has(n)) { usedNames.add(n); return n; } } };
const weighted = (weights) => { const sum = weights.reduce((a, b) => a + b, 0); let r = rand2() * sum; for (let i = 0; i < weights.length; i++) { r -= weights[i]; if (r < 0) return i; } return weights.length - 1; };

/* realistic squads: 14 for cricket and football, 10 for basketball and volleyball */
const SQUAD = { cricket: 14, football: 14, basketball: 10, volleyball: 10 };
const squads = new Map(); // `${category}|${school}` -> players in squad-number order
for (const cat of categories.filter((c) => sportBy[c.sportSlug].team)) {
  const entered = [...new Set(matches.filter((m) => m.cat === cat).flatMap((m) => m.sides.map((x) => x.school)).filter(Boolean))];
  for (const school of entered) {
    squads.set(`${cat.id}|${school}`, Array.from({ length: SQUAD[cat.sportSlug] }, (_, i) => {
      const a = { id: uuid2(), school, sport: cat.sport, name: name2(cat.gender), gender: cat.gender, cls: int2(9, 12), no: i + 1 };
      athletes.push(a);
      return a;
    }));
  }
}
/* racquet sports: the entered player is no. 1, with a reserve as no. 2 */
for (const cat of categories.filter((c) => ["badminton", "tennis", "table-tennis", "squash"].includes(c.sportSlug))) {
  const firstRound = matches.filter((m) => m.cat === cat && m.stage === "quarterfinal").flatMap((m) => m.sides);
  for (const side of firstRound) {
    const entrant = athletes.find((a) => a.id === side.athlete);
    entrant.no = 1;
    athletes.push({ id: uuid2(), school: side.school, sport: cat.sport, name: name2(cat.gender), gender: cat.gender, cls: int2(9, 12), no: 2 });
  }
}

/* per-player stats that add up to each side's score, for every finished or live team match */
const stats = new Map(); // `${match}|${athlete}|${stat}` -> value
const addStat = (match, athlete, stat, n) => { const k = `${match.id}|${athlete.id}|${stat}`; stats.set(k, (stats.get(k) ?? 0) + n); };
const STAT_WEIGHTS = {
  football: (i) => (i >= 8 && i <= 10 ? 5 : i >= 5 && i <= 7 ? 2 : i >= 11 ? 1 : 0.4),
  basketball: (i) => (i < 5 ? 3 : 1),
  volleyball: (i) => (i < 6 ? 2 + (i % 3) : 0.3),
};
for (const m of matches.filter((x) => sportBy[x.cat.sportSlug].team && (x.status === "final" || x.status === "live"))) {
  const sport = m.cat.sportSlug;
  m.sides.forEach((side, i) => {
    const squad = squads.get(`${m.cat.id}|${side.school}`);
    if (!squad) return;
    const sc = side.score ?? {};
    if (sport === "football") for (let g = 0; g < (sc.goals ?? 0); g++) addStat(m, squad[weighted(squad.map((_, k) => STAT_WEIGHTS.football(k)))], "goals", 1);
    if (sport === "basketball") {
      let left = sc.points ?? 0;
      while (left > 0) { const c = left >= 3 && rand2() < 0.25 ? 3 : left >= 2 && rand2() < 0.8 ? 2 : 1; addStat(m, squad[weighted(squad.map((_, k) => STAT_WEIGHTS.basketball(k)))], "points", c); left -= c; }
    }
    if (sport === "volleyball") {
      let left = (sc.sets ?? []).reduce((a, b) => a + b, 0);
      while (left > 0) { addStat(m, squad[weighted(squad.map((_, k) => STAT_WEIGHTS.volleyball(k)))], "points", 1); left -= 1; }
    }
    if (sport === "cricket" && sc.runs !== undefined) {
      /* runs to the batters who batted (top order heavier), wickets to the other side's bowlers */
      const batted = Math.min(11, (sc.wickets ?? 0) + 2);
      let left = sc.runs;
      while (left > 0) { const c = Math.min(left, pick2([1, 1, 1, 2, 4, 4, 6])); addStat(m, squad[weighted(squad.slice(0, batted).map((_, k) => 11 - k))], "runs", c); left -= c; }
      const other = m.sides[1 - i];
      const bowlers = squads.get(`${m.cat.id}|${other?.school}`)?.slice(6, 11) ?? [];
      for (let w = 0; w < (sc.wickets ?? 0) && bowlers.length; w++) addStat(m, pick2(bowlers), "wickets", 1);
    }
  });
}

/* player of the day for the two finished days, picked from their standout performances */
const dayOf = (m) => Object.entries(DAYS).find(([, d]) => m.at.toISOString().startsWith(d) || new Date(m.at.getTime() + 5.5 * 3600000).toISOString().startsWith(d))?.[0];
const sprintFinal = matches.find((m) => m.cat.slug === "athletics-100m-girls" && m.stage === "final");
const sprinter = sprintFinal.sides.find((x) => x.place === 1);
const topDay2 = [...stats.entries()]
  .map(([k, v]) => { const [mid, aid, stat] = k.split("|"); return { m: matches.find((x) => x.id === mid), a: athletes.find((x) => x.id === aid), stat, v }; })
  .filter((r) => r.stat === "points" && r.m.cat.sportSlug === "basketball" && dayOf(r.m) === "2")
  .sort((a, b) => b.v - a.v)[0];
/* day 3: the biggest innings of the cricket bronze medal matches */
const topDay3 = [...stats.entries()]
  .map(([k, v]) => { const [mid, aid, stat] = k.split("|"); return { m: matches.find((x) => x.id === mid), a: athletes.find((x) => x.id === aid), stat, v }; })
  .filter((r) => r.stat === "runs" && dayOf(r.m) === "3")
  .sort((a, b) => b.v - a.v)[0];
const playersOfDay = [
  { day: 1, athlete: athletes.find((a) => a.id === sprinter.athlete), reason: `Won the girls’ 100m final in ${(sprinter.score.time_ms / 1000).toFixed(2)} seconds.` },
  { day: 2, athlete: topDay2.a, reason: `Scored ${topDay2.v} points in the basketball ${topDay2.m.label.toLowerCase()}.` },
  { day: 3, athlete: topDay3.a, reason: `Made ${topDay3.v} runs in the ${topDay3.m.cat.gender === "boys" ? "boys’" : "girls’"} cricket bronze medal match.` },
];

/* ------------------------------------------------------------ sample past edition and gallery
   A third random stream, so none of the above changes. The sample edition is invented and labelled
   as such everywhere: School Sports League 2027 is the founding edition. */
let state3 = 26012026;
const rand3 = () => {
  state3 |= 0; state3 = (state3 + 0x6d2b79f5) | 0;
  let t = Math.imul(state3 ^ (state3 >>> 15), 1 | state3);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const int3 = (a, b) => a + Math.floor(rand3() * (b - a + 1));
const pick3 = (arr) => arr[Math.floor(rand3() * arr.length)];
const shuffle3 = (arr) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const k = Math.floor(rand3() * (i + 1)); [a[i], a[k]] = [a[k], a[i]]; } return a; };
const name3 = (gender) => `${pick3(FIRST[gender])} ${pick3(LAST)}`;

const SAMPLE = { id: 0, slug: "sample-2026", name: "Sample edition 2026", starts: "2026-01-10", ends: "2026-01-13" };
/* medals: one gold, silver and bronze per category, as in 2027 */
const medalTally = new Map(schools.map((x) => [x.id, { g: 0, s: 0, b: 0 }]));
const strong = shuffle3(schools).slice(0, 18); // some schools win more often
const medalWinner = () => (rand3() < 0.6 ? pick3(strong) : pick3(schools));
for (let c = 0; c < categories.length; c++) {
  const podium = new Set();
  for (const k of ["g", "s", "b"]) { let w; do { w = medalWinner(); } while (podium.has(w.id)); podium.add(w.id); medalTally.get(w.id)[k]++; }
}
const sampleStandings = schools
  .map((x) => { const t = medalTally.get(x.id); return { school: x, ...t, points: t.g * 10 + t.s * 6 + t.b * 3 }; })
  .sort((a, b) => b.points - a.points || b.g - a.g || b.s - a.s || b.b - a.b);
sampleStandings.forEach((r, i, all) => { const p = all[i - 1]; r.rank = p && p.points === r.points && p.g === r.g && p.s === r.s && p.b === r.b ? p.rank : i + 1; });

/* records: within reach of 2027, so some fall this year and some stand */
const sampleDay = () => `2026-01-${String(int3(10, 13)).padStart(2, "0")}`;
const sampleRecords = [];
for (const c of categories.filter((x) => x.format === "time" || x.format === "distance")) {
  const range = { "athletics-100m-boys": [1135, 1175], "athletics-100m-girls": [1250, 1290], "athletics-long-jump-boys": [600, 640], "athletics-long-jump-girls": [500, 540], "swimming-50m-freestyle-boys": [2560, 2620], "swimming-50m-freestyle-girls": [2810, 2870] }[c.slug];
  const holder = pick3(schools);
  sampleRecords.push({ kind: "mark", sport: c.sportSlug, event: `${c.event}, ${c.gender}`, format: c.format, value: c.format === "time" ? int3(range[0], range[1]) * 10 : int3(range[0], range[1]), athlete: name3(c.gender), school: holder, label: pick3(["Final", "Heat 1", "Heat 2"]) });
}
for (const c of categories.filter((x) => sportBy[x.sportSlug].team)) {
  const value = { football: int3(4, 6), basketball: int3(62, 74), cricket: int3(128, 146), volleyball: int3(64, 72) }[c.sportSlug];
  sampleRecords.push({ kind: "team_score", sport: c.sportSlug, event: `${sportBy[c.sportSlug].name}, ${c.gender}`, format: c.format, value, athlete: null, school: pick3(schools), label: pick3(["Quarter-final 2", "Semi-final 1", "Final"]) });
}

/* gallery: placeholder artwork only (nothing that shows a student), one or two per sport per day played */
const photos = [];
for (const day of [1, 2, 3, 4]) {
  const played = [...new Set(matches.filter((m) => m.status !== "scheduled" && dayOf(m) === String(day)).map((m) => m.cat.sportSlug))];
  for (const sport of played) {
    const courtsUsed = [...new Set(matches.filter((m) => m.cat.sportSlug === sport && dayOf(m) === String(day)).map((m) => COURTS[m.court - 1].name))];
    for (let n = 1; n <= (rand3() < 0.5 ? 2 : 1); n++) {
      const court = pick3(courtsUsed);
      photos.push({ day, sport: sportBy[sport], url: `/sites/ssl/gallery/${sport}-${((day + n) % 3) + 1}.svg`, caption: `${sportBy[sport].name} on ${court}, day ${day}`, alt: `Placeholder artwork in ${sportBy[sport].name.toLowerCase()} colours: a real photo of ${court} goes here.` });
    }
  }
}
photos.push({ day: null, sport: null, url: "/sites/ssl/gallery/venue-1.svg", caption: "The Centre for Sports Excellence", alt: "Placeholder artwork for a photo of the venue." });

/* ------------------------------------------------------------ demo accounts' scope */
const liveMatches = matches.filter((m) => m.status === "live");
const footballLive = liveMatches.find((m) => m.cat.sportSlug === "football");
const coachSchool = footballLive.sides[0].school;
const scorerCourt = liveMatches.find((m) => m.cat.sportSlug === "basketball").court;

/* ------------------------------------------------------------ SQL */
const L = [];
L.push(`-- Generated by scripts/portal/generate-seed.mjs. Do not edit by hand.`);
L.push(`-- Demo data: every school, student and result below is invented.`);
L.push(`begin;`);
L.push(`truncate public.recaps, public.photos, public.edition_records, public.edition_standings, public.player_of_day, public.player_stats, public.admin_log, public.score_events, public.results, public.match_sides, public.matches, public.athletes, public.announcements, public.staff, public.categories, public.courts, public.sports, public.schools, public.points_rules, public.settings, public.editions restart identity cascade;`);
L.push(`insert into public.editions (id, slug, name, city, starts_on, ends_on, is_current, status, is_sample, archived_at, note) values
  (1, 'ssl27', 'School Sports League 2027', 'Bengaluru', '2027-01-09', '2027-01-12', true, 'live', false, null, 'The founding edition.'),
  (${SAMPLE.id}, ${q(SAMPLE.slug)}, ${q(SAMPLE.name)}, 'Bengaluru', ${q(SAMPLE.starts)}, ${q(SAMPLE.ends)}, false, 'archived', true, '2026-01-13T20:00:00+05:30', 'Sample data, invented to show how the archive works. No 2026 edition took place: School Sports League 2027 is the founding edition.');`);
L.push(`insert into public.points_rules (edition_id, place, points) values (1, 1, 10), (1, 2, 6), (1, 3, 3);`);
L.push(`insert into public.settings (key, value, description) values
  ('public_athlete_names', 'true'::jsonb, 'Show athletes'' names on public pages. Names only appear for athletes whose school has confirmed consent. Turn off to show schools only.'),
  ('demo_data', 'true'::jsonb, 'This edition is filled with invented demo data.'),
  ('demo_now', ${j(NOW.toISOString())}, 'The moment the demo is frozen at: day 4, 14:45 IST.');`);
L.push(`insert into public.sports (id, slug, name, format, team, surface, on_surface, sort, rules) values\n` + SPORTS.map((s, i) => `  (${s.id}, ${q(s.slug)}, ${q(s.name)}, ${q(s.format)}, ${s.team}, ${q(s.surface)}, ${q(s.on)}, ${i + 1}, ${j(s.rules)})`).join(",\n") + ";");
L.push(`insert into public.courts (id, slug, name, area, sport_id) values\n` + COURTS.map((c) => `  (${c.id}, ${q(c.slug)}, ${q(c.name)}, ${q(c.area)}, ${c.sport})`).join(",\n") + ";");
L.push(`insert into public.schools (id, slug, name, short_name, city, colour, is_fictional) values\n` + schools.map((s) => `  (${q(s.id)}, ${q(s.slug)}, ${q(s.name)}, ${q(s.short)}, ${q(s.city)}, ${q(s.colour)}, true)`).join(",\n") + ";");
L.push(`insert into public.categories (id, edition_id, sport_id, gender, event, name, slug, format) values\n` + categories.map((c) => `  (${c.id}, 1, ${c.sport}, ${q(c.gender)}, ${q(c.event)}, ${q(c.name)}, ${q(c.slug)}, ${q(c.format)})`).join(",\n") + ";");
L.push(`insert into public.athletes (id, school_id, sport_id, display_name, gender, class, squad_no, consent_public, is_fictional) values\n` + athletes.map((a) => `  (${q(a.id)}, ${q(a.school)}, ${a.sport}, ${q(a.name)}, ${q(a.gender)}, ${a.cls}, ${q(a.no)}, true, true)`).join(",\n") + ";");
const rel = (min) => `now() - interval '${min} minutes'`;
L.push(`insert into public.matches (id, edition_id, category_id, stage, label, court_id, scheduled_at, status, period, version, started_at, ended_at) values\n` +
  matches.map((m) => `  (${q(m.id)}, 1, ${m.cat.id}, ${q(m.stage)}, ${q(m.label)}, ${m.court}, ${ts(m.at)}, ${q(m.status)}, ${q(m.period)}, ${m.version}, ${m.started === "rel" ? rel(60) : m.started ? ts(m.started) : "null"}, ${m.ended ? ts(m.ended) : "null"})`).join(",\n") + ";");
L.push(matches.filter((m) => m.winner_to || m.loser_to).map((m) => `update public.matches set winner_to = ${q(m.winner_to)}, winner_to_slot = ${q(m.winner_to_slot)}, loser_to = ${q(m.loser_to)}, loser_to_slot = ${q(m.loser_to_slot)} where id = ${q(m.id)};`).join("\n"));
L.push(`insert into public.match_sides (match_id, slot, school_id, athlete_id, score, place, is_winner) values\n` +
  matches.flatMap((m) => m.sides.map((s) => `  (${q(m.id)}, ${s.slot}, ${q(s.school)}, ${q(s.athlete)}, ${j(s.score || {})}, ${q(s.place)}, ${q(s.is_winner)})`)).join(",\n") + ";");
L.push(`insert into public.score_events (match_id, kind, snapshot, created_at) values\n` +
  events.map((e) => `  (${q(e.match)}, ${q(e.kind)}, ${j(e.snapshot)}, ${e.rel !== undefined ? rel(e.rel) : ts(e.at)})`).join(",\n") + ";");
L.push(`insert into public.results (category_id, match_id, place, school_id, athlete_id, recorded_at) values\n` +
  results.map((r) => `  (${r.cat.id}, ${q(r.match)}, ${r.place}, ${q(r.school)}, ${q(r.athlete)}, ${ts(r.at)})`).join(",\n") + ";");
const ANN = [
  ["Welcome to SSL'27", "Fifty schools, ten sports, four days. Results and live scores appear here as they happen. Every school, student and result in this demo is invented.", "info", null, true, 240],
  ["Day 4: finals day", "Finals run all day across every venue. The Baton of Pride is presented at 18:30, after the last final, on the athletics stadium.", "important", null, true, 300],
  ["Hydration breaks", "Drinking water is available at every court. Referees will call a short break at the end of each period when it is above 30°C.", "info", null, false, 150],
  ["Schedule change: girls football final", "Girls football final now starts at 14:15 on Day 4, Football turf A.", "important", "football", false, 200],
  ["Last three finals", "Still to come today: the boys’ squash final at 15:00, the girls’ basketball final at 15:15 and the girls’ squash final at 15:50.", "info", null, false, 20],
  ["Pool closed 17:00 to 18:00", "The competition pool closes for cleaning between 17:00 and 18:00 today.", "info", "swimming", false, 45],
];
L.push(`insert into public.announcements (edition_id, title, body, priority, sport_id, pinned, published_at) values\n` +
  ANN.map(([t, b, p, s, pin, min]) => `  (1, ${q(t)}, ${q(b)}, ${q(p)}, ${s ? sportBy[s].id : "null"}, ${pin}, ${rel(min)})`).join(",\n") + ";");
L.push(`insert into public.player_stats (match_id, athlete_id, school_id, stat, value) values\n` +
  [...stats.entries()].map(([k, v]) => { const [mid, aid, stat] = k.split("|"); return `  (${q(mid)}, ${q(aid)}, ${q(athletes.find((a) => a.id === aid).school)}, ${q(stat)}, ${v})`; }).join(",\n") + ";");
L.push(`insert into public.player_of_day (edition_id, day, athlete_id, school_id, reason, picked_at) values\n` +
  playersOfDay.map((p) => `  (1, ${p.day}, ${q(p.athlete.id)}, ${q(p.athlete.school)}, ${q(p.reason)}, ${ts(at(p.day, "20:00"))})`).join(",\n") + ";");
L.push(`insert into public.edition_standings (edition_id, rank, school_id, school_name, school_short, school_city, school_colour, points, golds, silvers, bronzes) values\n` +
  sampleStandings.map((r) => `  (${SAMPLE.id}, ${r.rank}, ${q(r.school.id)}, ${q(r.school.name)}, ${q(r.school.short)}, ${q(r.school.city)}, ${q(r.school.colour)}, ${r.points}, ${r.g}, ${r.s}, ${r.b})`).join(",\n") + ";");
L.push(`insert into public.edition_records (edition_id, kind, sport_slug, event, format, value, athlete_name, school_id, school_name, school_short, school_colour, match_label, set_on) values\n` +
  sampleRecords.map((r) => `  (${SAMPLE.id}, ${q(r.kind)}, ${q(r.sport)}, ${q(r.event)}, ${q(r.format)}, ${r.value}, ${q(r.athlete)}, ${q(r.school.id)}, ${q(r.school.name)}, ${q(r.school.short)}, ${q(r.school.colour)}, ${q(r.label)}, ${q(sampleDay())})`).join(",\n") + ";");
L.push(`insert into public.photos (edition_id, day, sport_id, url, caption, alt, credit, is_placeholder, created_at) values\n` +
  photos.map((p, i) => `  (1, ${q(p.day)}, ${p.sport ? p.sport.id : "null"}, ${q(p.url)}, ${q(p.caption)}, ${q(p.alt)}, 'Placeholder', true, ${rel(600 - i)})`).join(",\n") + ";");
L.push(`commit;`);
L.push(`-- demo scope: coach school ${coachSchool}, scorer court ${scorerCourt}`);
writeFileSync(OUT, L.join("\n\n") + "\n");

/* summary for the console, and the ids the demo accounts need */
const byStatus = matches.reduce((o, m) => ((o[m.status] = (o[m.status] || 0) + 1), o), {});
console.log(JSON.stringify({ out: OUT, sampleTop: sampleStandings.slice(0, 3).map((r) => `${r.rank}. ${r.school.name} ${r.points}`), sampleRecords: sampleRecords.length, photos: photos.length, schools: schools.length, categories: categories.length, athletes: athletes.length, playerStats: stats.size, playersOfDay: playersOfDay.map((p) => `${p.day}: ${p.athlete.name}, ${p.reason}`), matches: matches.length, byStatus, events: events.length, results: results.length,
  live: liveMatches.map((m) => `${m.cat.name} @ ${COURTS[m.court - 1].name}`), coachSchool: schools.find((s) => s.id === coachSchool).name, scorerCourt: COURTS[scorerCourt - 1].name,
  schoolsWithoutEntry: schools.filter((s) => !matches.some((m) => m.sides.some((x) => x.school === s.id))).length }, null, 1));
