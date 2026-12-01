#!/usr/bin/env node
/* Draws the gallery's placeholder artwork into public/sites/ssl/gallery: for each sport, its own
   court, pitch, track or pool markings in the sport's colours, in three framings; plus the venue.
   Nothing in them shows a person. Static files, so they load straight from the CDN.
   Usage: node scripts/portal/generate-placeholders.mjs */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "../../public/sites/ssl/gallery");
const W = 1200, H = 900;

/* colours match the sports in generate-seed.mjs */
const SPORTS = {
  cricket: ["Cricket", "#2D69FF", "#FFFFFF"], football: ["Football", "#00804C", "#FFFFFF"], basketball: ["Basketball", "#DAF561", "#121212"],
  volleyball: ["Volleyball", "#2A3ED7", "#FFFFFF"], badminton: ["Badminton", "#74C365", "#121212"], tennis: ["Tennis", "#2D69FF", "#FFFFFF"],
  "table-tennis": ["Table tennis", "#00804C", "#FFFFFF"], squash: ["Squash", "#DAF561", "#121212"], athletics: ["Athletics", "#2A3ED7", "#FFFFFF"],
  swimming: ["Swimming", "#74C365", "#121212"], venue: ["The venue", "#121212", "#FBF7EE"],
};

/* Markings drawn around the canvas centre (600, 450). Lines use the "on" colour. */
const MARKS = {
  cricket: () => `
    <ellipse cx="600" cy="450" rx="560" ry="420"/>
    <ellipse cx="600" cy="450" rx="300" ry="240" stroke-dasharray="18 16"/>
    <rect x="565" y="300" width="70" height="300" fill="currentColor" fill-opacity="0.12"/>
    <line x1="545" y1="340" x2="655" y2="340"/><line x1="545" y1="560" x2="655" y2="560"/>
    <line x1="560" y1="315" x2="640" y2="315"/><line x1="560" y1="585" x2="640" y2="585"/>`,
  football: () => `
    <rect x="60" y="90" width="1080" height="720"/>
    <line x1="600" y1="90" x2="600" y2="810"/><circle cx="600" cy="450" r="110"/><circle cx="600" cy="450" r="7" fill="currentColor"/>
    <rect x="60" y="250" width="170" height="400"/><rect x="60" y="360" width="60" height="180"/><circle cx="175" cy="450" r="6" fill="currentColor"/>
    <rect x="970" y="250" width="170" height="400"/><rect x="1080" y="360" width="60" height="180"/><circle cx="1025" cy="450" r="6" fill="currentColor"/>
    <path d="M230 385 A 90 90 0 0 1 230 515"/><path d="M970 385 A 90 90 0 0 0 970 515"/>`,
  basketball: () => `
    <rect x="70" y="120" width="1060" height="660"/>
    <line x1="600" y1="120" x2="600" y2="780"/><circle cx="600" cy="450" r="80"/>
    <rect x="70" y="350" width="240" height="200"/><circle cx="310" cy="450" r="80"/>
    <rect x="890" y="350" width="240" height="200"/><circle cx="890" cy="450" r="80"/>
    <path d="M70 170 H160 A 290 290 0 0 1 160 730 H70"/><path d="M1130 170 H1040 A 290 290 0 0 0 1040 730 H1130"/>
    <circle cx="125" cy="450" r="16"/><circle cx="1075" cy="450" r="16"/>`,
  volleyball: () => `
    <rect x="150" y="200" width="900" height="500"/>
    <line x1="600" y1="170" x2="600" y2="730" stroke-width="22"/>
    <line x1="450" y1="200" x2="450" y2="700"/><line x1="750" y1="200" x2="750" y2="700"/>
    <circle cx="600" cy="170" r="10" fill="currentColor"/><circle cx="600" cy="730" r="10" fill="currentColor"/>`,
  badminton: () => `
    <rect x="120" y="170" width="960" height="560"/>
    <line x1="120" y1="215" x2="1080" y2="215"/><line x1="120" y1="685" x2="1080" y2="685"/>
    <line x1="600" y1="150" x2="600" y2="750" stroke-width="16"/>
    <line x1="470" y1="170" x2="470" y2="730"/><line x1="730" y1="170" x2="730" y2="730"/>
    <line x1="175" y1="170" x2="175" y2="730"/><line x1="1025" y1="170" x2="1025" y2="730"/>
    <line x1="120" y1="450" x2="470" y2="450"/><line x1="730" y1="450" x2="1080" y2="450"/>`,
  tennis: () => `
    <rect x="80" y="160" width="1040" height="580"/>
    <line x1="80" y1="230" x2="1120" y2="230"/><line x1="80" y1="670" x2="1120" y2="670"/>
    <line x1="600" y1="130" x2="600" y2="770" stroke-width="16"/>
    <line x1="360" y1="230" x2="360" y2="670"/><line x1="840" y1="230" x2="840" y2="670"/>
    <line x1="360" y1="450" x2="840" y2="450"/>
    <line x1="80" y1="450" x2="104" y2="450"/><line x1="1096" y1="450" x2="1120" y2="450"/>`,
  "table-tennis": () => `
    <rect x="240" y="260" width="720" height="400" rx="6" fill="currentColor" fill-opacity="0.14"/>
    <line x1="240" y1="460" x2="960" y2="460" stroke-width="6"/>
    <line x1="600" y1="225" x2="600" y2="695" stroke-width="20"/>
    <line x1="600" y1="225" x2="600" y2="695" stroke-width="4" stroke-dasharray="6 10" stroke="#121212" stroke-opacity="0.35"/>
    <line x1="270" y1="660" x2="270" y2="790"/><line x1="930" y1="660" x2="930" y2="790"/>`,
  squash: () => `
    <rect x="260" y="80" width="680" height="740"/>
    <line x1="260" y1="420" x2="940" y2="420"/>
    <line x1="600" y1="420" x2="600" y2="820"/>
    <rect x="260" y="420" width="160" height="160"/><rect x="780" y="420" width="160" height="160"/>
    <line x1="260" y1="80" x2="940" y2="80" stroke-width="22"/>`,
  athletics: () => Array.from({ length: 6 }, (_, i) => {
    const r = 170 + i * 42, x1 = 330, x2 = 870;
    return `<path d="M${x1} ${450 - r} H${x2} A ${r} ${r} 0 0 1 ${x2} ${450 + r} H${x1} A ${r} ${r} 0 0 1 ${x1} ${450 - r} Z"/>`;
  }).join("") + `<line x1="870" y1="${450 + 170}" x2="870" y2="${450 + 170 + 5 * 42}" stroke-width="14"/>`,
  swimming: () => `
    <rect x="80" y="130" width="1040" height="640" rx="8"/>
    ${Array.from({ length: 7 }, (_, i) => `<line x1="80" y1="${210 + i * 80}" x2="1120" y2="${210 + i * 80}" stroke-dasharray="14 12"/>`).join("")}
    ${Array.from({ length: 8 }, (_, i) => `<path d="M170 ${170 + i * 80} H1030 M1030 ${152 + i * 80} V${188 + i * 80} M170 ${152 + i * 80} V${188 + i * 80}" stroke-opacity="0.6"/>`).join("")}
    <line x1="240" y1="130" x2="240" y2="770" stroke-dasharray="4 18"/><line x1="960" y1="130" x2="960" y2="770" stroke-dasharray="4 18"/>`,
  venue: () => `
    <ellipse cx="330" cy="330" rx="230" ry="170"/><path d="M240 330 H420" />
    <rect x="640" y="160" width="460" height="300" rx="6"/><line x1="640" y1="310" x2="1100" y2="310"/><line x1="870" y1="160" x2="870" y2="460"/>
    <rect x="120" y="560" width="420" height="230" rx="6"/>${Array.from({ length: 5 }, (_, i) => `<line x1="120" y1="${600 + i * 38}" x2="540" y2="${600 + i * 38}" stroke-dasharray="10 10"/>`).join("")}
    <rect x="640" y="560" width="200" height="230" rx="6"/><rect x="880" y="560" width="220" height="230" rx="6"/>`,
};

/* three framings: straight, closer and turned, wide and turned the other way */
const FRAMES = ["", "rotate(-7 600 450) scale(1.22) translate(-110 -80)", "rotate(5 600 450) scale(0.92) translate(50 40)"];
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

mkdirSync(OUT, { recursive: true });
let n = 0;
for (const [slug, [name, bg, on]] of Object.entries(SPORTS)) {
  FRAMES.forEach((frame, i) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<rect width="${W}" height="${H}" fill="${bg}"/>
<g transform="${frame}" color="${on}" fill="none" stroke="${on}" stroke-opacity="0.38" stroke-width="9" stroke-linejoin="round">${MARKS[slug]()}</g>
<rect x="60" y="700" width="1080" height="140" rx="6" fill="#121212" fill-opacity="0.6"/>
<text x="100" y="764" font-family="Inter, Arial, sans-serif" font-size="54" font-weight="800" fill="#FBF7EE" letter-spacing="-2">${esc(name.toLowerCase())}</text>
<text x="100" y="812" font-family="Inter, Arial, sans-serif" font-size="29" font-weight="600" fill="#FBF7EE" fill-opacity="0.8">Photo placeholder · real photo to come</text>
</svg>
`;
    writeFileSync(join(OUT, `${slug}-${i + 1}.svg`), svg);
    n++;
  });
}
console.log(`wrote ${n} placeholders to ${OUT}`);
