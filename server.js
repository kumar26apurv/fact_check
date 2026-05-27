require("dotenv").config();
const express = require("express");
const multer = require("multer");
const path = require("path");
const Groq = require("groq-sdk");
const pdfParse = require("pdf-parse");
const fetch = require("node-fetch");

const app = express();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 },
});

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/health", (req, res) => res.json({ status: "ok" }));

// ── Brave Search helper (free 2000 req/month) ─────────────────────────────
async function searchWeb(query) {
  const key = process.env.BRAVE_API_KEY;
  if (!key) return [];
  try {
    const url = `https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}&count=5`;
    const res = await fetch(url, {
      headers: { Accept: "application/json", "X-Subscription-Token": key },
    });
    const data = await res.json();
    return (data.web?.results || []).map((r) => ({
      title: r.title,
      url: r.url,
      snippet: r.description || "",
    }));
  } catch {
    return [];
  }
}

// ── Main endpoint ──────────────────────────────────────────────────────────
app.post("/api/factcheck", upload.single("pdf"), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "No PDF uploaded" });

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("Access-Control-Allow-Origin", "*");

  const send = (type, data) =>
    res.write(`data: ${JSON.stringify({ type, ...data })}\n\n`);

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    send("error", { message: "GROQ_API_KEY not set in .env file." });
    return res.end();
  }

  const groq = new Groq({ apiKey });

  try {
    // ── 1. Parse PDF ──────────────────────────────────────────────
    send("status", { message: "📄 Reading PDF and extracting text..." });

    let pdfText = "";
    try {
      const parsed = await pdfParse(req.file.buffer);
      pdfText = parsed.text.trim();
    } catch (e) {
      send("error", { message: "Could not read PDF. Please use a text-based (non-scanned) PDF." });
      return res.end();
    }

    if (!pdfText || pdfText.length < 50) {
      send("error", { message: "PDF appears empty or is image-only. Please use a text-based PDF." });
      return res.end();
    }

    // ── 2. Extract claims via Groq (llama-3.3-70b) ───────────────
    send("status", { message: "🔎 Identifying verifiable claims with AI..." });

    const extractResp = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      temperature: 0.1,
      max_tokens: 3000,
      messages: [
        {
          role: "system",
          content:
            "You are a precise claim extractor. Output ONLY valid raw JSON — no markdown, no code fences, no explanation whatsoever.",
        },
        {
          role: "user",
          content: `Extract ALL specific verifiable factual claims from the document below.
Focus on: statistics/percentages, dates/timelines, financial figures, technical specs, rankings, research claims, company/product facts.

Return a JSON array:
[
  {
    "id": 1,
    "claim": "exact claim text",
    "category": "statistic|date|financial|technical|ranking|research|company",
    "searchQuery": "specific search query to verify this on the web"
  }
]

Extract 5–15 claims. Output ONLY the JSON array.

DOCUMENT:
${pdfText.substring(0, 14000)}`,
        },
      ],
    });

    let claimsText = extractResp.choices[0].message.content.trim();
    claimsText = claimsText.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
    const cs = claimsText.indexOf("[");
    const ce = claimsText.lastIndexOf("]");
    if (cs !== -1 && ce !== -1) claimsText = claimsText.slice(cs, ce + 1);

    let claims;
    try {
      claims = JSON.parse(claimsText);
      if (!Array.isArray(claims) || claims.length === 0) throw new Error();
    } catch {
      send("error", {
        message: "Could not extract claims. Make sure your PDF has factual statements, stats, or data.",
      });
      return res.end();
    }

    send("claims_found", { count: claims.length, claims });
    send("status", {
      message: `🔍 Found ${claims.length} claims — verifying each against live web data...`,
    });

    // ── 3. Verify each claim ──────────────────────────────────────
    const results = [];

    for (let i = 0; i < claims.length; i++) {
      const claim = claims[i];
      send("verifying", { index: i, total: claims.length, claim: claim.claim });

      try {
        // Search web for evidence
        const searchResults = await searchWeb(claim.searchQuery);
        const searchContext =
          searchResults.length > 0
            ? searchResults
                .map((r, idx) => `[${idx + 1}] ${r.title}\n${r.snippet}\nURL: ${r.url}`)
                .join("\n\n")
            : "No web search results available — use your training knowledge to assess this claim.";

        const verifyResp = await groq.chat.completions.create({
          model: "llama-3.3-70b-versatile",
          temperature: 0.1,
          max_tokens: 800,
          messages: [
            {
              role: "system",
              content:
                "You are a fact-checker. Output ONLY valid raw JSON — no markdown, no code fences, no preamble.",
            },
            {
              role: "user",
              content: `Fact-check this claim using the web search results below.

CLAIM: "${claim.claim}"

WEB SEARCH RESULTS:
${searchContext}

Respond with ONLY this JSON object:
{
  "verdict": "VERIFIED" | "INACCURATE" | "FALSE" | "UNVERIFIABLE",
  "confidence": "HIGH" | "MEDIUM" | "LOW",
  "explanation": "2-3 sentences explaining your verdict based on evidence",
  "correctFact": "correct information if claim is wrong, otherwise null",
  "sources": ["source name or URL"]
}

Verdict definitions:
- VERIFIED: evidence confirms the claim is accurate
- INACCURATE: claim has wrong/outdated numbers (a correct version exists)
- FALSE: claim is demonstrably fabricated or wrong
- UNVERIFIABLE: not enough evidence to confirm or deny`,
            },
          ],
        });

        let verifyText = verifyResp.choices[0].message.content.trim();
        verifyText = verifyText.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
        const vs = verifyText.indexOf("{");
        const ve = verifyText.lastIndexOf("}");
        if (vs !== -1 && ve !== -1) verifyText = verifyText.slice(vs, ve + 1);

        let verification;
        try {
          verification = JSON.parse(verifyText);
          const valid = ["VERIFIED", "INACCURATE", "FALSE", "UNVERIFIABLE"];
          if (!valid.includes(verification.verdict)) verification.verdict = "UNVERIFIABLE";
        } catch {
          verification = {
            verdict: "UNVERIFIABLE",
            confidence: "LOW",
            explanation: "Could not process verification response.",
            correctFact: null,
            sources: searchResults.slice(0, 2).map((r) => r.url),
          };
        }

        // Merge search source URLs if sources empty
        if (!verification.sources || verification.sources.length === 0) {
          verification.sources = searchResults.slice(0, 2).map((r) => r.url);
        }

        const result = { ...claim, ...verification };
        results.push(result);
        send("result", { result });
      } catch (err) {
        console.error("Verify error:", err.message);
        results.push({
          ...claim,
          verdict: "UNVERIFIABLE",
          confidence: "LOW",
          explanation: `Verification failed: ${err.message}`,
          correctFact: null,
          sources: [],
        });
        send("result", { result: results[results.length - 1] });
      }

      // Rate limit buffer
      await new Promise((r) => setTimeout(r, 800));
    }

    // ── 4. Summary ────────────────────────────────────────────────
    send("complete", {
      summary: {
        verified: results.filter((r) => r.verdict === "VERIFIED").length,
        inaccurate: results.filter((r) => r.verdict === "INACCURATE").length,
        false: results.filter((r) => r.verdict === "FALSE").length,
        unverifiable: results.filter((r) => r.verdict === "UNVERIFIABLE").length,
        total: results.length,
      },
      results,
    });

    res.end();
  } catch (err) {
    console.error("Fatal:", err);
    send("error", { message: err.message || "Unexpected server error." });
    res.end();
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () =>
  console.log(`✅ TruthLayer (Groq) running → http://localhost:${PORT}`)
);
