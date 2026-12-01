const C = require("./catalog");

const OUTPUT = "OUTPUT RULES: return exactly ONE photograph: the edited version of image 1, with the same aspect ratio, " +
  "camera angle and framing as image 1. Never return a collage, split screen, side-by-side, inset or " +
  "picture-in-picture. Any other image is only a reference and must not appear in the output. " +
  "No text, logos or watermarks. Photorealistic stage photo.";

const FACE_LOCK = "FACE LOCK: her face must stay exactly the same real person, recognizable at first glance. Do NOT change the shape or size of her face, " +
  "jaw, chin, cheekbones, forehead, eyes, eye shape, eyebrow shape and position, nose, lips, smile, teeth, ears, skin texture, freckles, moles or age. " +
  "Do not slim, beautify, retouch or reshape the face, and do not change her expression or head angle. " +
  "Makeup is only a thin cosmetic color layer that follows her real features (color on eyelids, lashes, brows, cheeks and lips); it never changes their shape.";

// Nothing may be added to her body or face: the user's photo is only edited where requested.
const SKIN_LOCK = "SKIN LOCK: do NOT add any tattoo, mole, beauty mark, freckle, spot, scar, blemish, piercing, birthmark or skin texture that is not in image 1, " +
  "and do not remove or move the ones she has. Every mark on her skin must be identical to image 1 (same number, size and position); if she has no tattoos, she has no tattoos. " +
  "Change ONLY what is listed in this instruction; everything else in the photo stays exactly as in image 1.";

const KEEP_ID = "her face and identity (same woman, same eyes, nose, lips, teeth and face shape), her body shape, size, weight, proportions and muscle definition, " +
  "her pose and the position of her arms, hands and legs, her tattoos, the competitor number and camera angle";

// Stage 1 also places her on a competition stage when the photo was taken somewhere else.
const STAGE_BG = "BACKGROUND: look at the background of image 1. If it is already a fitness competition stage (stage backdrop, banners, LED screen, stage lights), keep it exactly as it is. " +
  "If it is NOT a stage (a room, home, mirror selfie, gym, studio wall, street or outdoors), replace ONLY the background with a realistic fitness competition stage: " +
  "a dark stage floor, a large blurred LED backdrop with soft pink and purple lights, spotlights and light haze, like a professional bikini fitness show photo. " +
  "Her feet stand naturally on the stage floor with a soft shadow, and the light on her matches the stage spotlights without changing her skin tone. Do not change her body or pose.";

// Stage 1: bikini + heels + jewelry. Returns { prompt, refs } where refs are extra reference images.
function outfitPrompt(look, retry) {
  const b = (look._b || C.bikini[look.bikini]);
  if (!b) throw Object.assign(new Error("Unknown bikini"), { status: 400 });
  const refs = [];
  let bikiniLine;
  if (b.img) {
    refs.push({ url: b.img });
    bikiniLine = "Image 2 is a product photo of a competition bikini lying flat (ignore the small brand tag and the background). " +
      `Change her competition suit (both the top and the bottom) to EXACTLY the competition bikini from image 2 (${b.t}). It is a real product: reproduce it faithfully. ` +
      "TOP: the same cup shape, fully covered with the same large raised 3D crystal stones — the stones have real volume and facets, catch the stage light and cast tiny shadows; they must not look flat, printed or like small sequins. " +
      "Same stone colors in the same places and the same stone sizes and density as image 2. " +
      (C.CUT[look.cat]
        ? "BOTTOM: replace her bikini bottom with a bottom made from the product in image 2 — same base fabric color, same stones and colors — but with the division cut described below. "
        : "BOTTOM: replace her bikini bottom with the bottom piece shown in image 2 — same base fabric color, same stones and colors, same front shape, connectors and side straps. ") +
      "The new suit covers the same areas as her current suit. No color, fabric or stones of her old suit may remain on the top or the bottom. Do not invent a different design or simplify it.";
    if (C.CUT[look.cat]) bikiniLine += " " + C.CUT[look.cat];
  } else if (b.plain) {
    bikiniLine = `This is the Fit Model category. Change her competition suit (top and bottom) to ${b.t}. It must look like a real competition swimsuit.`;
  } else if (b.sport) {
    bikiniLine = `This is the Sport Model category. Change her competition suit (top and bottom) to a two-piece athletic outfit: ${b.t}. ` +
      "It must look like real premium sportswear with visible seams and fabric texture. No crystals, no rhinestones, no bikini.";
  } else {
    bikiniLine = `Change her competition suit to ${C.bikiniText(look.bikini) || b.t}.`;
  }
  const heel = C.heels[look.heels] || C.heels.h1;
  const jewel = C.jewelry[look.jewelry];
  const prompt = [
    "Edit image 1, a photo of a bikini fitness competitor on stage.",
    bikiniLine,
    (b.sport || b.plain) ? "The new outfit must fit her body naturally and follow her pose under the same stage lighting." : "The new competition bikini must fit her body naturally, follow her pose and sparkle under the same stage lighting.",
    `Replace her shoes with ${heel}, keeping her feet in the same position.`,
    jewel ? `Replace her jewelry with ${jewel}.` : "Remove her jewelry.",
    retry && /face/.test(retry) ? "A previous attempt altered her face. Copy her face from image 1 unchanged: identical eyes, nose, lips, jaw, face shape and expression." :
    retry ? `A previous attempt did not reproduce the product bikini accurately (${retry}). Fix it: both the top and the bottom must look exactly like image 2, with raised 3D crystals.` : "",
    STAGE_BG,
    FACE_LOCK, SKIN_LOCK,
    `Keep exactly the same: ${KEEP_ID}, her hairstyle and her skin tone.`,
    OUTPUT,
  ].filter(Boolean).join(" ");
  return { prompt, refs };
}

// Stage 2: hairstyle + tan + makeup, applied to the stage-1 image.
function stylePrompt(look, retry) {
  const hair = C.hair[look.hair] || C.hair.r1;
  const mk = C.makeup[look.makeup] || C.makeup.m1;
  const t = C.tan[look.tan];
  const shade = t ? t.shade : 0;
  const bk = (look._b || C.bikini[look.bikini]);
  const color = bk ? bk.cols.slice(0, 2).map((k) => C.COLOR[k]).join(" and ") : "the bikini color";
  const lines = [
    "Edit image 1, a photo of a bikini fitness competitor on stage. Make ALL of these changes; each one must be clearly visible:",
    `1) HAIR: completely restyle her hair into ${hair}. The new hairstyle must look obviously different from her current hairstyle ` +
      "(different shape, volume and texture). Keep her natural hair color.",
    shade
      ? `2) TAN: give her ${t.t}. Apply it evenly to the whole body, face, neck, arms, hands, legs and feet, ` +
        "with no orange tones, streaks or patches. Her skin must look visibly darker than in image 1."
      : "2) SKIN: keep her skin tone exactly as it is.",
    "3) FACE: do not touch her face at all (no makeup, no retouching): her real face is restored from her photo afterwards.",
    FACE_LOCK, SKIN_LOCK,
    retry === "face" ? "A previous attempt altered her face or added marks to her skin. This time copy her face and skin from image 1 unchanged: identical eyes, nose, lips, jaw, face shape and expression, no new tattoos, moles or spots; only add the makeup colors." :
      retry ? `A previous attempt did not change enough: make the ${retry} change much more obvious.` : "",
    `Keep exactly the same: ${KEEP_ID}, the background, the lighting, the bikini, shoes and jewelry.`,
    OUTPUT,
  ];
  return { prompt: lines.filter(Boolean).join(" ") };
}

// Colorimetry close-up from the portrait: one color + one hairstyle + her competition tan.
function portraitPrompt(look) {
  const color = C.COLOR[look.color] || "emerald green";
  const hair = C.hair[look.hair] || C.hair.r1;
  const t = C.tan[look.tan];
  return [
    "Edit image 1, a portrait photo of a bikini fitness competitor, for a stage colorimetry test. Keep the same framing, camera angle and pose " +
      "as image 1 (a close-up of her head and shoulders). Make all of these changes, clearly visible:",
    look.sport
      ? `1) COLOR: she wears a fitted matte sports bra top in ${color} (only the straps and the top edge are visible at the bottom of the frame) and small gold hoop earrings.`
      : `1) COLOR: she wears a sparkling crystal-covered competition bikini top in ${color} (only the straps and the top edge are visible at the bottom of the frame) ` +
        `and long crystal earrings that reflect ${color}.`,
    `2) HAIR: restyle her hair into ${hair}, fully visible in the frame. Keep her natural hair color.`,
    t && t.shade ? `3) SKIN: give her ${t.t}, even on face, neck and shoulders, no orange tones.` : "3) SKIN: keep her skin tone as it is.",
    `4) MAKEUP: soft stage glam (false lashes, defined brows) with eyeshadow harmonized with ${color}, only as color on her real features. It is only a quick preview to judge how the chosen color works with her skin tone.`,
    "Background: replace it with a plain neutral mid-gray studio backdrop, so the effect of the color on her skin is easy to judge.",
    FACE_LOCK, SKIN_LOCK, "Keep her eye color.",
    look.retry === "face" ? "A previous attempt altered her face or added tattoos, moles or spots: keep her face and skin exactly as in image 1, with no new marks." : "",
    "OUTPUT RULES: return exactly ONE photograph. No collage, split screen, inset, color swatches, text, logos or watermarks. Photorealistic.",
  ].filter(Boolean).join(" ");
}

// Makeup close-up: apply the personalised makeup plan to her own portrait.
function makeupPrompt(look) {
  const plan = String(look.plan || "").slice(0, 900);
  return [
    "Edit image 1, a close-up portrait of a bikini fitness competitor. Keep the same framing, camera angle, pose, hair and background.",
    look.style && C.makeup[look.style] ? `The chosen makeup style is: ${C.makeup[look.style]}. Follow it exactly.` : "",
    `Apply this stage makeup: ${plan}`,
    "The makeup must be clearly visible in detail: brows, eyeliner, eyeshadow, lashes, blush, contour and lips.",
    FACE_LOCK, SKIN_LOCK,
    look.retry === "face" ? "A previous attempt altered her face or added tattoos, moles or spots: keep her face and skin exactly as in image 1, with no new marks." : "",
    "OUTPUT RULES: return exactly ONE photograph. No collage, split screen, inset, color swatches, text, logos or watermarks. Photorealistic.",
  ].filter(Boolean).join(" ");
}

// Personalised makeup guide (text model looks at her portrait). Answer in Spanish for the athlete.
function makeupGuidePrompt(ctx) {
  const b = ctx._b || C.bikini[ctx.bikini];
  const t = C.tan[ctx.tan];
  return "Eres maquillista profesional de competencias de fitness (bikini, wellness). Mira el retrato (imagen 1) y crea un maquillaje de tarima " +
    "que favorezca SU rostro real, para que la atleta pueda repetirlo sola en casa. Datos: " +
    `tono de piel con bronceado: ${ctx.tone || "medio"}; subtono: ${ctx.under || "cálido"}; ` +
    `bronceado: ${t && t.shade ? t.n : "sin bronceado"}; bikini: ${b ? b.n + " (" + b.t + ")" : "por definir"}. ` +
    (ctx.style && C.makeup[ctx.style]
      ? `ESTILO ELEGIDO POR LA ATLETA (obligatorio): "${String(ctx.styleName || ctx.style).slice(0, 60)}" = ${C.makeup[ctx.style].replace("the bikini color", b ? "the main bikini color" : "the bikini color")}. ` +
        "La guía debe describir EXACTAMENTE este estilo (mismo tipo de ojo, mismos colores de sombra, mismo tipo de pestaña y el mismo labio); no propongas otro estilo. " +
        "Ajústalo con precisión a lo que ves en el retrato: menciona su forma de rostro, la forma de sus ojos y párpados, el grosor y arco de sus cejas, la forma y el volumen de sus labios, " +
        "y explica en cada paso cómo aplicar el estilo en SUS rasgos (por ejemplo, dónde empezar el delineado según su forma de ojo). El campo plan_en debe describir este mismo estilo. "
      : "") +
    "Analiza forma del rostro, forma de ojos, cejas y labios actuales. Responde SOLO JSON en español con esta forma: " +
    '{"rostro":"forma del rostro y rasgos a resaltar","ojos":"forma de ojos","base":"tipo y tono de base para piel bronceada",' +
    '"cejas":{"forma":"","color":"","como":"cómo hacerlo"},' +
    '"delineado":{"tipo":"","color":"","como":""},' +
    '"sombras":{"colores":[{"nombre":"","hex":"#RRGGBB"}],"como":""},' +
    '"pestanas":"tipo de pestañas postizas",' +
    '"labios":{"tipo":"acabado (mate, satinado, gloss)","tono":"","hex":"#RRGGBB","perfilador":"","como":""},' +
    '"rubor":"","contorno":"","iluminador":"",' +
    '"estilo":"nombre del estilo elegido","ajuste":"2 o 3 frases que expliquen cómo se adaptó el estilo a sus rasgos reales del retrato",' +
    '"pasos":["8 a 10 pasos cortos en orden"],' +
    '"productos":["tipos de producto necesarios, sin marcas"],' +
    '"plan_en":"one English paragraph describing exactly this makeup for an image editor (brow shape and color, eyeliner style, eyeshadow colors and placement, lashes, blush, contour, highlighter, lip finish and color)"}. ' +
    "Los consejos deben respetar sus rasgos: no proponer cambiar la forma de la cara, solo realzarla con maquillaje." +
    ({ en: " IMPORTANT: keep the JSON keys exactly as written, but write ALL the text values in English (plan_en stays in English).",
       fr: " IMPORTANT : garde exactement les clés JSON, mais écris TOUTES les valeurs de texte en français (plan_en reste en anglais).",
       de: " WICHTIG: Behalte die JSON-Schlüssel genau bei, aber schreibe ALLE Textwerte auf Deutsch (plan_en bleibt auf Englisch).",
       pt: " IMPORTANTE: mantenha as chaves JSON exatamente iguais, mas escreva TODOS os valores de texto em português (plan_en fica em inglês)." }[ctx.lang] || "");
}

// Face-only check for close-ups.
const FACE_JUDGE = "Image 1 is the original portrait, image 2 is an AI-edited version where only hair, makeup, clothing color, tan or background " +
  "may change. Answer JSON only: {\"same_person\": true|false, \"face_changed\": true|false, \"marks_added\": true|false, \"double_brows\": true|false, \"collage\": true|false, \"score\": 0-100}. " +
  "marks_added = image 2 shows a tattoo, mole, beauty mark, freckles, spots or scar that is not in image 1. " +
  "face_changed = the shape, size or position of the face, eyes, eyebrows, nose, lips, teeth or jaw is different, or the face proportions changed (makeup color alone does not count). " +
  "double_brows = image 2 shows a second eyebrow, a ghost or doubled eyebrow line, or brows drawn at a different height. collage = more than one photo.";

// Skin undertone from the athlete's photo (colorimetry).
const SKIN_JUDGE = "You are a professional colorist for fitness competition styling. Look at the skin of the woman in image 1 (face, neck, chest and arms). " +
  "Decide her natural skin UNDERTONE. Discount makeup, colored stage or room lighting and any spray tan as much as you can. " +
  "Use the clues a colorist uses: yellow/golden/peach vs pink/red/bluish cast of the skin, how the jaw and neck compare, veins at the wrist if visible " +
  "(green = warm, blue/purple = cool, mixed = neutral), and her natural eye and hair color. " +
  'Answer JSON only: {"undertone": "warm"|"cool"|"neutral", "confidence": 0-100, "reason_es": "una frase corta en español que explique qué viste"}. ' +
  "If the photo does not show enough skin or the light is too colored, use \"neutral\" with low confidence.";

// Quality judge: same person + were the requested changes applied?
function judgePrompt(look) {
  const b = (look._b || C.bikini[look.bikini]);
  const t = C.tan[look.tan];
  const hair = C.hair[look.hair] || "";
  return "You are a strict quality checker for an AI try-on app. Image 1 is the original photo of a competitor, " +
    "image 2 is the AI-edited result" + (b && b.img ? ", image 3 is the product photo of the requested bikini" : "") + ". Requested changes: " +
    `bikini = ${b ? b.t : "new bikini"}; hairstyle = ${hair}; ` +
    `tan = ${t && t.shade ? "visibly darker competition tan" : "unchanged skin tone"}. ` +
    "Answer in JSON only: " +
    '{"same_person": true|false, "face_changed": true|false, "body_changed": true|false, "artifacts": true|false, ' +
    '"collage": true|false, "marks_added": true|false, "bikini_matches": true|false, "top_matches": true|false, "bottom_matches": true|false, "crystals_3d": true|false, "hair_changed": true|false, "tan_applied": true|false, ' +
    '"score": 0-100, "issues": ["short text"]}. ' +
    "bikini_matches = the bikini in image 2 has the same colors, gradient and crystal pattern as " + (b && b.img ? "image 3" : "the requested bikini") + ". " +
    (C.CUT[look.cat] ? `The suit cut was adapted to the ${look.cat} division on purpose: judge the match by colors, stones and crystals, not by the cut. ` : "") +
    (b && (b.sport || b.plain) ? "The requested outfit has no crystals: set crystals_3d to true. " : "") +
    "top_matches / bottom_matches = that piece in image 2 matches the product (bottom_matches is false if she still wears her old bottom). " +
    "crystals_3d = the stones look like raised 3D crystals with volume, not flat print. " +
    "face_changed = her facial features in image 2 differ from image 1 (makeup alone does not count). " +
    "marks_added = image 2 shows a tattoo, mole, beauty mark, freckles, spots or scar on her face or body that is not in image 1. " +
    "collage = image 2 contains more than one photo or a split/inset. hair_changed = the hairstyle in image 2 is clearly different from image 1. " +
    "tan_applied = the skin in image 2 is visibly darker than in image 1. " +
    "score is how usable image 2 is as a realistic preview of the same woman with all requested changes (100 = perfect).";
}


// Face box for compositing: the client pastes her real face (with only makeup added) back onto the generated look.
const BOX_JUDGE = "Find the face of the main woman in image 1. Answer JSON only: {\"face\": [ymin, xmin, ymax, xmax]} with integer coordinates normalized to 0-1000 " +
  "(0,0 = top-left of the image). The box must tightly cover her inner face: from the top of her eyebrows to the bottom of her chin, and from the outer edge of one cheek " +
  "to the other (exclude hair, ears and neck). If no face is visible, answer {\"face\": null}.";

// Makeup on a close-up crop of her own face. The crop is pasted back, so the geometry must not move at all.
function faceMakeupPrompt(look) {
  const mk = C.makeup[look.makeup] || C.makeup.m1;
  const bk = (look._b || C.bikini[look.bikini]);
  const color = bk && bk.cols ? bk.cols.slice(0, 2).map((k) => C.COLOR[k]).join(" and ") : "the bikini color";
  const t = C.tan[look.tan];
  return [
    "Edit image 1, a close-up crop of a real woman's face. Apply ONLY stage makeup to her: " + mk.replace("the bikini color", color) + ".",
    t && t.shade ? `Her body has ${t.t}: warm the skin of her face slightly with matching foundation and bronzer so it blends with that tan, without orange tones.` : "Keep her skin tone as it is.",
    "Makeup is a thin layer of color on top of her real features and nothing else. The result is pasted back pixel by pixel onto her photo, so the geometry must not move: " +
      "keep EXACTLY the same framing, position, size and angle of the head; the same face shape, jaw, chin, cheekbones and forehead; the same eye shape, eye size, eyelids and iris color; " +
      "the same eyebrows in the same place, shape and thickness (only tint them; never draw new eyebrows, a second brow line or any line above or below her brows); the same nose; the same lip shape, lip size, teeth and smile; the same expression, skin texture, pores, age, hair, ears, earrings and background.",
    "Do NOT beautify, retouch, slim, smooth, enlarge the eyes, lift, reshape or change anything about her identity. Do not add tattoos, moles, freckles, spots or marks.",
    look.retry ? "A previous attempt changed her facial features. This time copy every feature of image 1 exactly and only add makeup colors." : "",
    "OUTPUT RULES: return exactly ONE photograph, the same crop as image 1 with the same aspect ratio. No collage, text or watermark. Photorealistic.",
  ].filter(Boolean).join(" ");
}

module.exports = { BOX_JUDGE, faceMakeupPrompt, SKIN_JUDGE, outfitPrompt, stylePrompt, portraitPrompt, makeupPrompt, makeupGuidePrompt, judgePrompt, FACE_JUDGE };
