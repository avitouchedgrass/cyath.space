const proofTokenDigest = "1426d996e2c9857b34ede51562348b911947a4f236751acb2ebd884d3573ab68";
const proofHost = "codex-render-proof-cyath-space.avitouchedgrass.workers.dev";

const reviewCheck = `async ({ page }) => {
  await page.goto("https://cyath.space/r/8iKsof4yhTXKRaptZcddz12r", { waitUntil: "domcontentloaded", timeout: 15000 });
  const frame = page.frameLocator("iframe");
  const search = frame.locator('textarea[name="q"],input[name="q"]').first();
  await search.waitFor({ state: "visible", timeout: 16000 });
  const note = "QA check: pin on the restored Google search field.";
  const saved = page.getByText(note, { exact: true });
  if (!(await saved.count())) {
    const commentMode = page.getByRole("button", { name: "Comment", exact: true });
    if ((await commentMode.getAttribute("aria-pressed")) !== "true") await commentMode.click();
    await search.click();
    await page.getByRole("textbox", { name: "Your Name", exact: true }).fill("Cyath QA");
    await page.getByRole("textbox", { name: "Feedback / Change Request" }).fill(note);
    await page.getByRole("button", { name: "Save note", exact: true }).click();
    await saved.waitFor({ state: "visible", timeout: 10000 });
  }
  await frame.locator("#cyath-pins-layer > *").first().waitFor({ state: "visible", timeout: 8000 });
  const anchored = await search.evaluate((element) => {
    const anchor = element.getBoundingClientRect();
    const pins = element.ownerDocument.querySelector("#cyath-pins-layer");
    return Array.from(pins?.children ?? []).some((pin) => {
      const rect = pin.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      return x >= anchor.left && x <= anchor.right && y >= anchor.top && y <= anchor.bottom;
    });
  });
  return { review: page.url(), googleSearchVisible: true, noteSaved: await saved.isVisible(), pinOnSearch: anchored };
}`;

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
    if (url.pathname === "/api/review-check") {
      if (!browser.script) return Response.json({ scriptAvailable: false }, { status: 503 });
      const result = await browser.script(reviewCheck, { library: "playwright", timeout: 40000 });
      const session = result.headers.get("cf-browser-session-id");
      try {
        return new Response(await result.text(), {
          status: result.status,
          headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
        });
      } finally {
        if (session) await browser.closeSession(session).catch(() => {});
      }
    }
    if (url.pathname !== "/api/render-proof") return new Response(null, { status: 404 });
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
