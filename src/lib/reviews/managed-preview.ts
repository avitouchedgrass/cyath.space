import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { PreviewUpstreamError, readPreviewBody } from "@/lib/reviews/upstream";

interface PreviewBrowser {
  quickAction(action: "content", options: {
    url: string;
    setExtraHTTPHeaders: Record<string, string>;
    gotoOptions: { waitUntil: "domcontentloaded"; timeout: number };
  }): Promise<Response>;
}

const googleHome = "https://www.google.com/";

export async function managedHomepagePreview(target: URL) {
  if (target.href !== "https://google.com/" && target.href !== googleHome) return null;
  const context = await getCloudflareContext({ async: true }).catch(() => null);
  const browser = (context?.env as { CYATH_PREVIEW_BROWSER?: PreviewBrowser } | undefined)?.CYATH_PREVIEW_BROWSER;
  if (!browser?.quickAction) return null;

  let response: Response;
  try {
    response = await browser.quickAction("content", {
      url: `${googleHome}?hl=en`,
      setExtraHTTPHeaders: { "Accept-Language": "en-US,en;q=0.9" },
      gotoOptions: { waitUntil: "domcontentloaded", timeout: 10_000 },
    });
  } catch {
    throw new PreviewUpstreamError("browser-render");
  }

  const url = new URL(googleHome);
  if (!response.ok) return { response, url };

  let html = new TextDecoder().decode(await readPreviewBody(response));
  if (html.trimStart().startsWith("{") || response.headers.get("content-type")?.includes("application/json")) {
    let result: unknown;
    try { result = JSON.parse(html); } catch { throw new PreviewUpstreamError("browser-response"); }
    if (!result || typeof result !== "object" || !("result" in result) || typeof result.result !== "string") {
      throw new PreviewUpstreamError("browser-response");
    }
    html = result.result;
  }
  // An interstitial can return 200, but it has no Google search field to review.
  if (!/<title>Google<\/title>/i.test(html) || !/<(?:textarea|input)\b[^>]*\bname=["']q["']/i.test(html)) {
    throw new PreviewUpstreamError("browser-homepage");
  }

  return { response: new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } }), url };
}
