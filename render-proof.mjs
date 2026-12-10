const proofTokenDigest = "1426d996e2c9857b34ede51562348b911947a4f236751acb2ebd884d3573ab68";
const proofHost = "codex-render-proof-cyath-space.avitouchedgrass.workers.dev";

async function renderProof(request, env) {
  const url = new URL(request.url);
  const token = request.headers.get("x-render-proof");
  if (request.method !== "POST" || url.hostname !== proofHost || !token || !/^[a-f0-9]{64}$/.test(token)) {
    return new Response(null, { status: 404 });
  }
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  const hex = Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, "0")).join("");
  if (hex !== proofTokenDigest) return new Response(null, { status: 404 });

  try {
    const browser = env.RENDER_PROOF;
    if (!browser?.quickAction) return Response.json({ bindingAvailable: false }, { status: 503 });
    const result = await browser.quickAction("content", {
      url: "https://www.google.com/",
      gotoOptions: { waitUntil: "domcontentloaded", timeout: 10000 },
    });
    const body = await result.text();
    let html = body;
    try {
      const parsed = JSON.parse(body);
      if (parsed && typeof parsed === "object" && "result" in parsed && typeof parsed.result === "string") {
        html = parsed.result;
      }
    } catch {}
    return Response.json({
      rendererStatus: result.status,
      googleTitle: /<title>Google<\/title>/i.test(html),
      searchDom: /<(?:textarea|input)\b[^>]*\bname=["']q["']/i.test(html),
      upstreamRateLimited: !result.ok && /\b429\b/.test(body),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ rendererError: true }, { status: 502 });
  }
}

export default { fetch: renderProof };
