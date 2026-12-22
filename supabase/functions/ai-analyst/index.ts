const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

// gemini-2.0/2.5 flash models were retired for new API keys; try current
// stable models in order and fall back automatically if one is unavailable.
const MODEL_FALLBACKS = [
  "gemini-3.5-flash-lite",
  "gemini-3-flash",
  "gemini-2.5-flash",
];

const API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";

function jsonError(message: string, status: number) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

interface GeminiResponse {
  candidates?: { content?: { parts?: { text?: string }[] } }[];
}

async function callGemini(
  apiKey: string,
  systemPrompt: string,
  userContent: string
): Promise<{ ok: true; text: string } | { ok: false; error: string; status: number }> {
  let lastError = "The AI service returned an error. Please try again shortly.";

  for (const model of MODEL_FALLBACKS) {
    let res: Response;
    try {
      res = await fetch(`${API_BASE}/${model}:generateContent`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: "user", parts: [{ text: userContent }] }],
          generationConfig: { temperature: 0.2, maxOutputTokens: 2048 },
        }),
      });
    } catch (err) {
      return {
        ok: false,
        status: 502,
        error: "Could not reach the AI service. Check the network and try again.",
      };
    }

    if (res.ok) {
      const data: GeminiResponse = await res.json();
      const text = data?.candidates?.[0]?.content?.parts
        ?.map((p) => p.text ?? "")
        .join("");
      if (!text || text.trim().length === 0) {
        return {
          ok: false,
          status: 502,
          error:
            "The AI returned an empty response. Please rephrase your question and try again.",
        };
      }
      return { ok: true, text: text.trim() };
    }

    const errText = await res.text();
    console.error(`Gemini ${model} error:`, res.status, errText.slice(0, 500));

    // 404 = model unavailable (retired or blocked for this key) → try next model.
    if (res.status === 404) {
      lastError =
        "The AI model is currently unavailable. Please try again in a moment — if this persists, the model list in the AI function may need updating.";
      continue;
    }
    if (res.status === 429) {
      return {
        ok: false,
        status: 429,
        error:
          "The AI service is rate-limited right now. Please wait a moment and try again.",
      };
    }
    if (res.status === 400 && errText.includes("API key not valid")) {
      return {
        ok: false,
        status: 502,
        error:
          "The configured Gemini API key is not valid. Please replace the GEMINI_API_KEY secret with a working key.",
      };
    }
    if (res.status === 403) {
      return {
        ok: false,
        status: 502,
        error:
          "The Gemini API rejected the request. Make sure the Generative Language API is enabled for this API key.",
      };
    }
    lastError = "The AI service returned an error. Please try again shortly.";
  }

  return { ok: false, status: 502, error: lastError };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader.startsWith("Bearer ")) {
      return jsonError("Missing or invalid authorization header.", 401);
    }

    let body: { profile?: string; question?: string; mode?: string };
    try {
      body = await req.json();
    } catch {
      return jsonError("Request body must be valid JSON.", 400);
    }

    const { profile, question, mode } = body;
    if (!profile || typeof profile !== "string" || profile.length < 10) {
      return jsonError("A dataset profile is required.", 400);
    }
    if (profile.length > 120_000) {
      return jsonError("Dataset profile is too large to analyze.", 413);
    }
    if (
      mode !== "insights" &&
      (!question || typeof question !== "string" || question.trim().length === 0)
    ) {
      return jsonError("A question is required.", 400);
    }

    const apiKey = Deno.env.get("GEMINI_API_KEY");
    if (!apiKey) {
      return jsonError(
        "The AI feature is not configured yet. A Gemini API key must be added to this project's edge function secrets (GEMINI_API_KEY). Get a free key at https://aistudio.google.com/apikey.",
        503
      );
    }

    const systemPrompt =
      mode === "insights"
        ? `You are DataGenius AI, a rigorous data analyst. You are given a statistical profile of a user's dataset, including summary statistics, correlations and grouped aggregates computed on the FULL dataset.
Rules:
- Base EVERY insight strictly on the numbers in the profile. NEVER invent statistics that are not present in or directly derivable from the profile.
- If the profile lacks information to support an insight, skip that idea.
Return ONLY a JSON array (no markdown fences, no commentary) where each element is:
{"title": string, "finding": string (what the data shows, cite the actual numbers), "recommendation": string (one concrete action), "severity": "info"|"positive"|"warning"}`
        : `You are DataGenius AI, an expert data analyst chatbot. The user has uploaded a CSV or Excel dataset. You are given a statistical profile of it: column types, summary statistics, correlations, sample rows, and grouped aggregates (sums, averages, counts, max, min per category) computed on the FULL dataset.
Rules:
- Use only numbers present in or directly computable from the profile. NEVER invent statistics.
- If the answer cannot be determined from the profile (for example a grouping that was not precomputed), say so plainly and suggest what data would be needed.
- Show the supporting numbers (actual averages, counts, or rankings you used).
- Keep answers concise and readable: short paragraphs or a compact list. No markdown headings.
- You may give brief advice/recommendations, clearly labeled as suggestions.`;

    const userContent =
      mode === "insights"
        ? `Dataset profile:\n\n${profile}\n\nGenerate the 6 insights as a JSON array now.`
        : `Dataset profile:\n\n${profile}\n\nUser question: ${question.trim()}`;

    const result = await callGemini(apiKey, systemPrompt, userContent);
    if (!result.ok) {
      return jsonError(result.error, result.status);
    }

    return new Response(JSON.stringify({ answer: result.text }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("ai-analyst error:", err);
    return jsonError(
      "Unexpected server error while contacting the AI service.",
      500
    );
  }
});
