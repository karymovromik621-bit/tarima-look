// POST /api/translate { lang: "en"|"fr"|"de"|"pt", texts: [Spanish UI strings] } -> { out: [translations] }
const { handler } = require("../lib/http");
const { judge } = require("../lib/gemini");

const NAMES = { en: "English", fr: "French", de: "German", pt: "Brazilian Portuguese" };
const cache = new Map(); // per instance: lang|text -> translation

module.exports = handler(async ({ lang, texts }) => {
  if (!NAMES[lang] || !Array.isArray(texts)) throw Object.assign(new Error("lang and texts are required"), { status: 400 });
  const list = texts.slice(0, 120).map((t) => String(t).slice(0, 600));
  const out = list.map((t) => cache.get(lang + "|" + t));
  const miss = list.map((t, i) => (out[i] == null ? i : -1)).filter((i) => i >= 0);
  if (miss.length) {
    const prompt =
      `Translate these user-interface strings of a mobile app for women bikini fitness competitors from Spanish to ${NAMES[lang]}. ` +
      "Use a friendly, informal tone addressing the user directly (like the Spanish 'tú'). Keep exactly unchanged: emojis, symbols, numbers, prices, units, " +
      "punctuation at the start and end, and these names: Tarima Look, Sportitud, Master Bikinis, Pro Tan, NPC, ANBF, WFF, INBA, PNBA, IFBB, Bikini, Wellness, Figure, " +
      "Fit Model, Sport Model, Tiferet, Venus, Lookbook, Close-up, Smoky, T-walk, I-walk, MXN, USD. Person names stay as they are. " +
      "Some strings are fragments of a longer sentence: translate them as fragments. " +
      'Answer JSON only: {"t": [the translations, same order and same number of items as the input]}. Input: ' +
      JSON.stringify(miss.map((i) => list[i]));
    const r = await judge(prompt, []);
    const arr = r && Array.isArray(r.t) ? r.t : [];
    miss.forEach((i, k) => {
      const v = typeof arr[k] === "string" && arr[k].trim() ? arr[k] : null;
      if (v != null) { out[i] = v; if (cache.size > 20000) cache.clear(); cache.set(lang + "|" + list[i], v); }
    });
  }
  return { out };
}, { perMinute: 120 });
