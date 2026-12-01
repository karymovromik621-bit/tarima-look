// POST /api/check { original, result, look, mode?: "face" } -> quality verdict JSON
const { handler } = require("../lib/http");
const { judge } = require("../lib/gemini");
const { resolveBikini } = require("../lib/catalog");
const { judgePrompt, FACE_JUDGE, SKIN_JUDGE, BOX_JUDGE } = require("../lib/prompts");

module.exports = handler(async ({ original, result, look, mode }) => {
  if (mode === "box") {
    if (!original) throw Object.assign(new Error("original is required"), { status: 400 });
    return judge(BOX_JUDGE, [original]);
  }
  if (mode === "skin") {
    if (!original) throw Object.assign(new Error("original is required"), { status: 400 });
    return judge(SKIN_JUDGE, [original]);
  }
  if (!original || !result) throw Object.assign(new Error("original and result are required"), { status: 400 });
  if (mode === "face") return judge(FACE_JUDGE, [original, result]);
  const b = look && look.bikini ? resolveBikini(look.bikini, look.ref) : null;
  return judge(judgePrompt({ ...(look || {}), _b: b }), b && b.img ? [original, result, { url: b.img }] : [original, result]);
}, { perMinute: 60 });
