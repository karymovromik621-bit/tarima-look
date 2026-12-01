// GET /api/health -> tells the app whether real AI is configured (and which models are in use)
const { pickModel, listModels } = require("../lib/gemini");

module.exports = async (req, res) => {
  const ok = !!process.env.GEMINI_API_KEY;
  const out = { ok, needsKey: !!process.env.APP_KEY };
  if (ok) {
    try {
      out.model = await pickModel("image");
      out.textModel = await pickModel("text");
      if (/[?&]models=1/.test(req.url || "")) out.available = (await listModels()).filter((n) => /gemini/.test(n));
    } catch (e) { out.modelError = e.message; }
  }
  res.status(200).json(out);
};
