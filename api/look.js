// POST /api/look  { stage: "outfit"|"style"|"portrait"|"makeup", image: dataURL, look: {...}, aspect?: "3:4", retry?: string }
// -> { image: dataURL }
const { handler } = require("../lib/http");
const { editImage } = require("../lib/gemini");
const { resolveBikini } = require("../lib/catalog");
const { outfitPrompt, stylePrompt, portraitPrompt, makeupPrompt, faceMakeupPrompt } = require("../lib/prompts");

module.exports = handler(async ({ stage, image, look, aspect, retry }) => {
  if (!image || !look) throw Object.assign(new Error("image and look are required"), { status: 400 });
  const lk = { ...look, _b: look.bikini ? resolveBikini(look.bikini, look.ref) : null };
  if (stage === "outfit") {
    const { prompt, refs } = outfitPrompt(lk, retry);
    return { image: await editImage(prompt, [image, ...refs], aspect) };
  }
  if (stage === "style") {
    const { prompt } = stylePrompt(lk, retry);
    return { image: await editImage(prompt, [image], aspect) };
  }
  if (stage === "portrait") {
    return { image: await editImage(portraitPrompt({ ...lk, retry }), [image], aspect) };
  }
  if (stage === "makeup") {
    return { image: await editImage(makeupPrompt({ ...lk, retry }), [image], aspect) };
  }
  if (stage === "facemakeup") {
    return { image: await editImage(faceMakeupPrompt({ ...lk, retry }), [image], "1:1") };
  }
  throw Object.assign(new Error("unknown stage"), { status: 400 });
}, { perMinute: 60 });
