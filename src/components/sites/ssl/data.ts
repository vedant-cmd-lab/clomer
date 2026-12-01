/* Content for the School Sports League '27 clone (source: https://www.schoolsportsleague.org/). */

export const SITE_URL = "https://www.schoolsportsleague.org/";

/** Local path of a file extracted from the source's /assets folder. */
export const asset = (file: string) => `/sites/ssl/assets/${file}`;

/* The registration page (school-entry.html) is not part of this clone, so its links go to the live site. */
export const ENTRY_URL = `${SITE_URL}school-entry.html`;
export const FAQ_URL = `${SITE_URL}school-entry.html#faq`;

export type Sport = { name: string; img: string; surf: string; on: string };

/* The 10 sports in the source's order, with each lane's surface colour and the text colour used on it. */
export const SPORTS: Sport[] = [
  { name: "cricket", img: "cricket.jpg", surf: "#2D69FF", on: "#FFFFFF" },
  { name: "football", img: "football-tile.jpg", surf: "#00804C", on: "#FFFFFF" },
  { name: "basketball", img: "basketball.jpg", surf: "#DAF561", on: "#121212" },
  { name: "volleyball", img: "volleyball.jpg", surf: "#2A3ED7", on: "#FFFFFF" },
  { name: "badminton", img: "badminton.jpg", surf: "#74C365", on: "#121212" },
  { name: "tennis", img: "tennis.jpg", surf: "#2D69FF", on: "#FFFFFF" },
  { name: "table tennis", img: "table-tennis.jpg", surf: "#00804C", on: "#FFFFFF" },
  { name: "squash", img: "squash.jpg", surf: "#DAF561", on: "#121212" },
  { name: "athletics", img: "athletics.jpg", surf: "#2A3ED7", on: "#FFFFFF" },
  { name: "swimming", img: "swim-tile.jpg", surf: "#74C365", on: "#121212" },
];

export const MENU_LINKS: { label: string; href: string }[] = [
  { label: "4 days", href: "#days" },
  { label: "the sports", href: "#sports" },
  { label: "the idea", href: "#idea" },
  { label: "the home ground", href: "#ground" },
  { label: "the baton", href: "#baton" },
  { label: "the legacy", href: "#legacy" },
  { label: "live portal", href: "/portal" },
  { label: "register now", href: ENTRY_URL },
  { label: "questions", href: FAQ_URL },
];

export const BOARD: { label: string; value: string }[] = [
  { label: "Schools", value: "50" },
  { label: "Sports", value: "10" },
  { label: "Days", value: "4" },
  { label: "Students", value: "1,500" },
];

export const LEARN: { img: string; alt: string; title: string; text: string }[] = [
  { img: "pool-race.jpg", alt: "Swimmers racing at the Centre", title: "learn it by doing", text: "Nobody learns to swim from a book." },
  { img: "entry-cricket.jpg", alt: "A young batter in the cricket nets, with the keeper behind", title: "sport is learning", text: "It is not a break from it." },
  { img: "track-runners-phone.jpg", alt: "Two school runners on a red running track, seen from above", title: "fall, rise, go again", text: "No exam teaches this." },
];

export const VENUE_SPECS: { label: string; value: string }[] = [
  { label: "Swimming", value: "Olympic-size pools" },
  { label: "Badminton", value: "BWF-approved halls" },
  { label: "Basketball", value: "FIBA-certified courts" },
  { label: "Football", value: "FIFA-preferred turf" },
];

export const PASS_FACTS: { label: string; value: string }[] = [
  { label: "Date", value: "9 January 2027" },
  { label: "Place", value: "Bengaluru" },
  { label: "Admit", value: "Your school" },
];

/* `at` is where each label sits along the baton's height. */
export const BATON_PARTS: { at: string; title: string; text: string }[] = [
  { at: "7%", title: "Strength", text: "Twin elephants, cast in silver." },
  { at: "19%", title: "Respect", text: "An inverted lotus." },
  { at: "52%", title: "Legacy", text: "An ebony shaft, after Ashoka’s pillars." },
  { at: "82%", title: "Wisdom", text: "Ashoka’s words, carved in Brahmi." },
  { at: "93%", title: "Courage", text: "The vajra, a thunderbolt that never breaks." },
];

export const YOUNG: { img: string; name: string; age: number; text: string }[] = [
  { img: "people/lebron.jpg", name: "LeBron James", age: 17, text: "Still in high school, on the cover of Sports Illustrated. 2002." },
  { img: "people/sachin.jpg", name: "Sachin Tendulkar", age: 16, text: "Walked out for India against Pakistan. Karachi, 1989." },
  { img: "people/pele.jpg", name: "Pelé", age: 17, text: "Scored twice in a World Cup final, and won it. Sweden, 1958." },
  { img: "people/phelps.jpg", name: "Michael Phelps", age: 15, text: "Swam at the Sydney Olympics. A world record came within a year. 2000." },
  { img: "people/shafali.jpg", name: "Shafali Verma", age: 15, text: "Opened the batting for India. 2019." },
  { img: "people/rahul.jpg", name: "KL Rahul", age: 17, text: "Played the Under-19 World Cup for India. 2010." },
  { img: "people/anahat.jpg", name: "Anahat Singh", age: 14, text: "Played squash for India at the Commonwealth Games. Birmingham, 2022." },
  { img: "people/saina-young.jpg", name: "Saina Nehwal", age: 16, text: "Became the first Indian woman to win a four-star badminton title. Philippines Open, 2006." },
  { img: "people/sindhu-young.jpg", name: "PV Sindhu", age: 17, text: "Beat the reigning Olympic champion, Li Xuerui, at the China Masters. 2012." },
];

export type Medal = "gold" | "silver" | "bronze";

/* Podium order from the source: gold in the middle, silvers beside it, bronzes on the outside. */
export const MEDALS: { img: string; name: string; sport: string; medal: Medal; alt?: string }[] = [
  { img: "people/hockey.jpg", name: "Men’s hockey team", sport: "Hockey", medal: "bronze" },
  { img: "people/sindhu.jpg", name: "PV Sindhu", sport: "Badminton", medal: "bronze" },
  { img: "people/mirabai.jpg", name: "Mirabai Chanu", sport: "Weightlifting", medal: "silver" },
  { img: "people/neeraj.jpg", name: "Neeraj Chopra", sport: "Javelin", medal: "gold" },
  { img: "people/ravi.jpg", name: "Ravi Kumar Dahiya", sport: "Wrestling", medal: "silver" },
  { img: "people/lovlina.jpg", name: "Lovlina Borgohain", sport: "Boxing", medal: "bronze" },
  { img: "people/bajrang.jpg", name: "Bajrang Punia", sport: "Wrestling", medal: "bronze" },
];

export const MAKERS: { name: string; href: string }[] = [
  { name: "Shreshth", href: "https://shreshthhh.vercel.app/" },
  { name: "Ronit", href: "https://github.com/ronitpahuja08/" },
  { name: "Aadhar", href: "https://github.com/Aadhar-Gupta-0" },
];
