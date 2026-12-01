// Shared request helpers: access key check, simple per-instance rate limit, JSON body.
const hits = new Map();

function checkAccess(req) {
  const need = process.env.APP_KEY;
  if (!need) return; // open if no key configured
  const got = req.headers["x-app-key"] || "";
  if (got !== need) throw Object.assign(new Error("Invalid access key"), { status: 401 });
}

function rateLimit(req, perMinute) {
  const ip = (req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "local";
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 60000);
  if (list.length >= perMinute) throw Object.assign(new Error("Too many requests, wait a minute"), { status: 429 });
  list.push(now);
  hits.set(ip, list);
}

async function readJson(req) {
  if (req.body && typeof req.body === "object") return req.body;
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString("utf8");
  try { return JSON.parse(raw || "{}"); } catch { throw Object.assign(new Error("Bad JSON"), { status: 400 }); }
}

function handler(fn, { methods = ["POST"], perMinute = 20 } = {}) {
  return async (req, res) => {
    try {
      if (!methods.includes(req.method)) throw Object.assign(new Error("Method not allowed"), { status: 405 });
      checkAccess(req);
      rateLimit(req, perMinute);
      const body = req.method === "POST" ? await readJson(req) : {};
      const out = await fn(body, req);
      res.status(200).json(out);
    } catch (e) {
      res.status(e.status || 500).json({ error: e.message || "Server error" });
    }
  };
}

module.exports = { handler };
