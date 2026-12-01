// Descriptions the AI uses to draw each item. Bikinis and tans come from catalog-data.js
// (real products). Every bikini has `img`, so the server sends its photo to the AI as a reference.
const DATA = require("../catalog-data.js");

const COLOR = {
  emerald: "emerald green", ruby: "ruby red", sapphire: "royal sapphire blue", fuchsia: "neon fuchsia pink",
  turquoise: "turquoise aqua", gold: "champagne gold", silver: "silver", lilac: "soft lilac", black: "black",
  neon: "neon lime green", orange: "neon orange", purple: "deep purple",
};

const bikini = Object.fromEntries(DATA.bikinis.map((b) => [b.id, b]));
const tan = Object.fromEntries(DATA.tan.map((t) => [t.id, t]));

const heels = {
  h1: "clear acrylic stage heels, 5 inch heel, 1 inch platform, clear straps",
  h2: "stage heels with a crystal-covered heel and clear straps, 5 inch heel",
  h3: "stage heels with a colored strap matching the bikini, 5 inch heel",
};
for (const sh of DATA.sportShoes || []) heels[sh.id] = sh.t;

const hair = {
  r1: "big glamorous Hollywood waves with lots of volume, swept to one side over one shoulder",
  r2: "very voluminous long defined spiral curls, big stage curls all over",
  r3: "sleek, glossy, poker-straight long hair with a center part",
  r4: "a high sleek ponytail at the crown with big curled ends",
  r5: "a voluminous half-up half-down style with a crown bump and curled lengths",
  r6: "a sleek, smooth high sporty ponytail with straight lengths and no loose strands",
};

const makeup = {
  m1: "classic stage glam: sculpted brows, smoky eyes, full false lashes, contour, glossy nude lips",
  m2: "warm bronze glam: bronze eyeshadow, false lashes, caramel lips",
  m3: "stage glam with eyeshadow matching the bikini color, false lashes, nude lips",
  m4: "neutral eyes with false lashes and an intense berry lip",
};

const jewelry = {
  j0: null,
  j1: "long crystal drop earrings",
  j2: "a wide three-row crystal bracelet",
  j3: "medium gold hoop earrings",
  j4: "a thin bracelet and two delicate rings",
};

function bikiniText(id) {
  const b = bikini[id];
  return b ? `a two-piece crystal competition bikini: ${b.t}` : null;
}

// Resolve a bikini: built-in catalog, or a live Master Bikinis product sent by the app as a reference
// ({ n, img, cols, multi }); only images hosted on masterbikinis.com are accepted.
const MB_UPLOADS = "https://masterbikinis.com/wp-content/uploads/";
const okImg = (ref) => ref && typeof ref.img === "string" && ref.img.startsWith(MB_UPLOADS) && !ref.img.includes("..");
// Sport Model outfit ids: "sp-<style>-<color>".
function sportOutfit(id) {
  const m = /^sp-(\w+)-(\w+)$/.exec(String(id || ""));
  const st = m && (DATA.sportStyles || []).find((x) => x.id === m[1]);
  if (!st || !COLOR[m[2]]) return null;
  return { id, n: st.n, cols: [m[2]], sport: true,
    t: `${st.t}, all in ${COLOR[m[2]]} matte technical sports fabric (fashionable gym wear, no crystals, no rhinestones, not a swimsuit)` };
}
// Fit Model suit ids: "fm-<color>" (solid color, no crystals).
function fitModelSuit(id) {
  const m = /^fm-(\w+)$/.exec(String(id || ""));
  if (!m || !COLOR[m[1]]) return null;
  return { id, n: "Fit Model", cols: [m[1]], plain: true,
    t: `a solid ${COLOR[m[1]]} two-piece Fit Model competition swimsuit in smooth matte fabric, one single color, no crystals, no rhinestones, no connectors, moderate coverage with about half of the glutes covered at the back` };
}
// How the suit cut changes by division (the product's colors and stones stay the same).
const CUT = {
  figure: "FIGURE DIVISION CUT: adapt the suit to a Figure competition suit: a structured, supportive top with fuller cups (not a tiny triangle top), " +
    "and a bottom with balanced front and back coverage: V-shaped front, moderate leg line, full seat coverage at the back with no scrunch and no thong. " +
    "Keep the exact colors, stone layout and 3D crystals of the product.",
  wellness: "WELLNESS DIVISION CUT: adapt the suit to a Wellness competition suit: a bottom with fuller coverage that frames the glutes and hips, " +
    "wider sides and a moderate leg line (not a narrow bikini bottom), and a top with fuller coverage. Keep the exact colors, stone layout and 3D crystals of the product.",
};
function resolveBikini(id, ref) {
  if (/^sp-/.test(String(id || ""))) return sportOutfit(id);
  if (/^fm-/.test(String(id || ""))) return fitModelSuit(id);
  // Built-in item: the app sends the current photo from the live store (product photos change over time).
  if (bikini[id]) return okImg(ref) ? { ...bikini[id], img: ref.img } : bikini[id];
  if (!/^mbx\d+$/.test(String(id || "")) || !okImg(ref)) return null;
  const n = String(ref.n || "Master Bikinis").slice(0, 80);
  const cols = (Array.isArray(ref.cols) ? ref.cols : []).filter((k) => COLOR[k]).slice(0, 4);
  return { id, n, img: ref.img, cols: cols.length ? cols : ["fuchsia"],
    t: `the "${n}" crystal competition bikini from the product photo${ref.multi ? " (multicolor)" : ""}${cols.length ? ", colors: " + cols.map((k) => COLOR[k]).join(", ") : ""}` };
}

module.exports = { CUT, resolveBikini, bikini, heels, hair, makeup, tan, jewelry, bikiniText, COLOR };
