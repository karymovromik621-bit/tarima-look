// POST /api/makeup { face: dataURL, bikini, tan, tone, under } -> personalised makeup guide (Spanish JSON)
const { handler } = require("../lib/http");
const { judge } = require("../lib/gemini");
const { resolveBikini } = require("../lib/catalog");
const { makeupGuidePrompt } = require("../lib/prompts");

module.exports = handler(async ({ face, bikini, ref, tan, tone, under, style, styleName, lang }) => {
  if (!face) throw Object.assign(new Error("face is required"), { status: 400 });
  const _b = bikini ? resolveBikini(bikini, ref) : null;
  return judge(makeupGuidePrompt({ bikini, tan, tone, under, style, styleName, lang, _b }), [face]);
}, { perMinute: 20 });
