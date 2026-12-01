// Small wrapper around the Gemini REST API (no SDK, no dependencies).
const API = "https://generativelanguage.googleapis.com/v1beta/models";

function key() {
  const k = process.env.GEMINI_API_KEY;
  if (!k) throw Object.assign(new Error("GEMINI_API_KEY is not set on the server"), { status: 500 });
  return k;
}

function splitDataUrl(dataUrl) {
  const m = /^data:(image\/[a-z+.-]+);base64,(.+)$/i.exec(dataUrl || "");
  if (!m) throw Object.assign(new Error("Image must be a base64 data URL"), { status: 400 });
  return { mimeType: m[1], data: m[2] };
}

const refCache = new Map();
async function urlToPart(url) {
  if (refCache.has(url)) return refCache.get(url);
  // Photos hosted with the app (/bikinis/...) are read from disk.
  if (/^\/bikinis\/[\w-]+\.jpg$/.test(url)) {
    const buf = require("fs").readFileSync(require("path").join(__dirname, "..", url));
    const part = { inlineData: { mimeType: "image/jpeg", data: buf.toString("base64") } };
    refCache.set(url, part);
    return part;
  }
  const r = await fetch(url, { headers: { "user-agent": "Mozilla/5.0 (TarimaLook)", accept: "image/*" } });
  if (!r.ok) throw Object.assign(new Error(`No se pudo cargar la foto del bikini en Master Bikinis (${r.status})`), { status: 424 });
  const buf = Buffer.from(await r.arrayBuffer());
  const part = { inlineData: { mimeType: (r.headers.get("content-type") || "image/jpeg").split(";")[0], data: buf.toString("base64") } };
  if (refCache.size > 40) refCache.clear();
  refCache.set(url, part);
  return part;
}

// Pick models automatically from the account's model list (Google retires model names over time).
let modelList = null, modelListAt = 0;
async function listModels() {
  if (modelList && Date.now() - modelListAt < 6 * 3600 * 1000) return modelList;
  const r = await fetch(`${API}?pageSize=200`, { headers: { "x-goog-api-key": key() } });
  const j = await r.json().catch(() => ({}));
  modelList = (j.models || []).filter((m) => (m.supportedGenerationMethods || []).includes("generateContent")).map((m) => m.name.replace(/^models\//, ""));
  modelListAt = Date.now();
  return modelList;
}
const ver = (n) => { const m = /gemini-(\d+(?:\.\d+)?)/.exec(n); return m ? parseFloat(m[1]) : 0; };
function rank(kind, all) {
  const ok = all.filter((n) => !/tts|audio|live|embedding|thinking|exp/i.test(n));
  const cand = kind === "image"
    ? ok.filter((n) => /^gemini-[\d.]+-(pro|flash)-image(-preview)?$/.test(n))
    : ok.filter((n) => /^gemini-[\d.]+-flash(-latest)?$/.test(n));
  // newest version first; for images prefer "pro" (better product fidelity), stable before preview
  cand.sort((a, b) => ver(b) - ver(a) || (kind === "image" ? (/pro/.test(b) - /pro/.test(a)) : 0) || (/preview/.test(a) - /preview/.test(b)));
  return cand;
}
async function pickModel(kind) {
  if (kind === "image" && process.env.GEMINI_IMAGE_MODEL) return process.env.GEMINI_IMAGE_MODEL;
  if (kind === "text" && process.env.GEMINI_TEXT_MODEL) return process.env.GEMINI_TEXT_MODEL;
  const cand = rank(kind, await listModels().catch(() => []));
  return cand[0] || (kind === "image" ? "gemini-2.5-flash-image" : "gemini-2.5-flash");
}
// Several image models, so a refusal from one model can be retried on another.
async function imageModels() {
  const list = rank("image", await listModels().catch(() => []));
  const first = process.env.GEMINI_IMAGE_MODEL || list[0] || "gemini-2.5-flash-image";
  return [first, ...list.filter((m) => m !== first)].slice(0, 3);
}

async function call(model, body) {
  const r = await fetch(`${API}/${model}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": key() },
    body: JSON.stringify(body),
  });
  const json = await r.json().catch(() => ({}));
  if (!r.ok) {
    const msg = json.error && json.error.message ? json.error.message : `Gemini error ${r.status}`;
    throw Object.assign(new Error(msg), { status: r.status === 429 ? 429 : 502 });
  }
  return json;
}

// Edit an image. images: array of data URLs (first = the photo being edited) or {url}.
const RATIOS = ["1:1", "2:3", "3:2", "3:4", "4:3", "4:5", "5:4", "9:16", "16:9", "21:9"];
// Context sent with every edit: models sometimes refuse "change a person's bikini" requests without it.
const CONTEXT = "Context: this is a virtual try-on in a shop app for fitness competition costumes. The woman in image 1 is an adult athlete " +
  "who uploaded her own stage photo to preview competition suits, accessories and styling she is considering. This is an ordinary, " +
  "non-sexual sportswear edit: the new competition suit covers the same areas as the suit she already wears in image 1. ";

function noImageError(json) {
  const cand = (json.candidates || [])[0];
  const outParts = (cand && cand.content && cand.content.parts) || [];
  const text = outParts.map((p) => p.text).filter(Boolean).join(" ");
  const reason = (cand && cand.finishReason) || (json.promptFeedback && json.promptFeedback.blockReason) || "no image";
  return Object.assign(new Error(`La IA no devolvió imagen (${reason}). ${text}`.trim().slice(0, 300)), { status: 422 });
}

async function editImage(prompt, images, aspect) {
  const parts = [{ text: CONTEXT + prompt }];
  for (const img of images) {
    if (typeof img === "string") parts.push({ inlineData: splitDataUrl(img) });
    else if (img && img.url) parts.push(await urlToPart(img.url));
  }
  const models = await imageModels();
  const t0 = Date.now();
  let lastErr;
  // Try the best model, then the others (and the best one once more) while there is time left.
  const plan = [...models, models[0]];
  for (let i = 0; i < plan.length; i++) {
    if (i > 0 && Date.now() - t0 > 120000) break;
    try {
      const json = await call(plan[i], {
        contents: [{ role: "user", parts }],
        generationConfig: Object.assign({ responseModalities: ["IMAGE", "TEXT"] },
          RATIOS.includes(aspect) ? { imageConfig: { aspectRatio: aspect } } : {}),
      });
      const cand = (json.candidates || [])[0];
      const imgPart = ((cand && cand.content && cand.content.parts) || []).find((p) => p.inlineData || p.inline_data);
      if (imgPart) {
        const d = imgPart.inlineData || imgPart.inline_data;
        return `data:${d.mimeType || d.mime_type || "image/png"};base64,${d.data}`;
      }
      lastErr = noImageError(json);
    } catch (e) {
      lastErr = e;
      // quota/overload: wait a moment and try the next model (each model has its own quota)
      if (e.status === 429 || e.status === 502) await new Promise((r) => setTimeout(r, 2500));
    }
  }
  throw lastErr || Object.assign(new Error("La IA no devolvió imagen"), { status: 422 });
}

// Ask a text model a question about images and get JSON back.
async function judge(prompt, images) {
  const model = await pickModel("text");
  const parts = [{ text: prompt }];
  for (const i of images) parts.push(typeof i === "string" ? { inlineData: splitDataUrl(i) } : await urlToPart(i.url));
  const json = await call(model, {
    contents: [{ role: "user", parts }],
    generationConfig: { responseMimeType: "application/json", temperature: 0.2 },
  });
  const text = (((json.candidates || [])[0] || {}).content || {}).parts?.map((p) => p.text).join("") || "{}";
  try { return JSON.parse(text); } catch { return { raw: text }; }
}

module.exports = { editImage, judge, pickModel, listModels, imageModels };
