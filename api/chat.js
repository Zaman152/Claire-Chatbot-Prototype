// Vercel serverless function: proxies chat requests to the n8n webhook.
// Runs server-side, so the browser never makes a cross-origin call (no CORS issue).
const WEBHOOK_URL = "https://projectre.app.n8n.cloud/webhook/james-bot-chat/chat";

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    res.status(405).json({ error: "method_not_allowed" });
    return;
  }

  try {
    // Vercel parses JSON bodies automatically; fall back to raw string if needed.
    const payload =
      typeof req.body === "string" ? req.body : JSON.stringify(req.body || {});

    const upstream = await fetch(WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
    });

    const text = await upstream.text();
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.status(upstream.status).send(text);
  } catch (e) {
    res.status(502).json({ error: "proxy_failed", detail: e.message });
  }
};
