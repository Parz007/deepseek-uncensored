// api/index.js — drop this into your /api folder on GitHub
// Works with Vercel serverless functions
//
// Required env var in Vercel dashboard:
//   OPENROUTER_API_KEY  → get free key at https://openrouter.ai/keys
//
// Models used (both FREE, no credits needed):
//   Vision:  google/gemma-4-26b-a4b-it:free  — reads uploaded images
//   Reply:   openai/gpt-oss-20b:free          — writes the chat reply
//
// Endpoints:
//   POST /api/chat       — main chat endpoint (supports image)
//   GET  /api/healthz    — health check

const OPENROUTER_API = "https://openrouter.ai/api/v1/chat/completions";
const VISION_MODEL   = "google/gemma-4-26b-a4b-it:free";
const REPLY_MODEL    = "openai/gpt-oss-20b:free";

// ─── OpenRouter helper ──────────────────────────────────────────────────────

async function callOpenRouter(model, messages) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error("OPENROUTER_API_KEY is not set");

  const res = await fetch(OPENROUTER_API, {
    method: "POST",
    headers: {
      "Content-Type":  "application/json",
      "Authorization": `Bearer ${apiKey}`,
      "HTTP-Referer":  "https://github.com/Parz007/deepseek",
      "X-Title":       "DeepSeek Chat",
    },
    body: JSON.stringify({ model, messages, max_tokens: 1024 }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`OpenRouter ${res.status}: ${text}`);
  }

  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? "";
}

// ─── Main handler (Vercel serverless) ───────────────────────────────────────

export default async function handler(req, res) {
  // CORS — allow any origin so your frontend can call this
  res.setHeader("Access-Control-Allow-Origin",  "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  if (req.method === "OPTIONS") {
    res.status(200).end();
    return;
  }

  const path = req.url?.split("?")[0];

  // ── GET /api/healthz ───────────────────────────────────────────────────────
  if (req.method === "GET" && path === "/api/healthz") {
    res.status(200).json({ status: "ok" });
    return;
  }

  // ── POST /api/chat ─────────────────────────────────────────────────────────
  if (req.method === "POST" && path === "/api/chat") {
    const { message, image } = req.body ?? {};

    if (!message || typeof message !== "string" || message.trim() === "") {
      res.status(400).json({ error: "message is required" });
      return;
    }

    try {
      let context = "";

      // Step 1 — if an image was sent, describe it with the vision model
      if (image && typeof image === "string") {
        const visionMessages = [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: "Describe this image in detail. Be concise but thorough.",
              },
              {
                type: "image_url",
                image_url: { url: image }, // works with https:// URLs and data:image/... base64
              },
            ],
          },
        ];

        const description = await callOpenRouter(VISION_MODEL, visionMessages);
        context = `[Image content: ${description}]\n\n`;
      }

      // Step 2 — generate the reply
      const replyMessages = [
        {
          role: "system",
          content:
            "You are a helpful assistant. If image content is provided in the user message, use it to inform your response.",
        },
        {
          role: "user",
          content: `${context}${message}`,
        },
      ];

      const reply = await callOpenRouter(REPLY_MODEL, replyMessages);
      res.status(200).json({ reply });
    } catch (err) {
      console.error("Chat error:", err?.message ?? err);
      res.status(500).json({ error: err?.message ?? "Failed to generate reply" });
    }

    return;
  }

  // ── 404 for everything else ────────────────────────────────────────────────
  res.status(404).json({ error: "Not found" });
}
