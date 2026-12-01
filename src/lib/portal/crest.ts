/* School crests: a shield in the school's colour with its initials, drawn in code for every school. */

export const SHIELD_PATH = "M20 1.5 L38 6.5 V21 C38 33 30.5 40.5 20 44.5 C9.5 40.5 2 33 2 21 V6.5 Z";
export const SHIELD_VIEWBOX = "0 0 40 46";

/** What a crest shows: two letters, never a digit (older data had "MM2"-style de-duplication codes). */
export const crestInitials = (short: string) => short.replace(/[^A-Za-z]/g, "").slice(0, 2).toUpperCase();

/** Initials sized to fit the shield. */
export const crestFontSize = (initials: string) => (initials.length <= 2 ? 15 : initials.length === 3 ? 12 : 10);

/** The shield alone, as an SVG string (for images that draw the initials themselves). */
export const shieldSvg = (colour: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${SHIELD_VIEWBOX}"><path d="${SHIELD_PATH}" fill="${colour}"/><path d="${SHIELD_PATH}" fill="none" stroke="#FBF7EE" stroke-opacity="0.55" stroke-width="2" transform="translate(4 4.2) scale(0.8)"/></svg>`;
