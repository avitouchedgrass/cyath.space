const campaign = "dec15";
export const campaignDemoShareId = "xv998Viq_Zb8TfMbgbpeVeor";
const googleMarkerKey = "cyath_campaign_google_signup";
const markerLifetimeMs = 15 * 60 * 1000;

type CampaignAttribution = { utm_campaign: typeof campaign; utm_source: string };

export function readCampaignAttribution(params: Pick<URLSearchParams, "getAll">): CampaignAttribution | undefined {
  const campaigns = params.getAll("utm_campaign");
  const sources = params.getAll("utm_source");
  if (campaigns.length !== 1 || campaigns[0] !== campaign || sources.length !== 1) return;
  const source = sources[0].toLowerCase();
  if (/^[a-z0-9_-]{1,80}$/.test(source)) return { utm_campaign: campaign, utm_source: source };
}

export function rememberGoogleSignup(attribution: CampaignAttribution | undefined, now = Date.now(), storage?: Storage) {
  try {
    const session = storage ?? window.sessionStorage;
    if (attribution) session.setItem(googleMarkerKey, JSON.stringify({ source: attribution.utm_source, startedAt: now }));
    else session.removeItem(googleMarkerKey);
  } catch {
    // Optional attribution must not interrupt authentication.
  }
}

export function consumeGoogleSignup(account: {
  provider?: string;
  createdAt: string;
  hasAttribution: boolean;
}, now = Date.now(), storage?: Storage): CampaignAttribution | undefined {
  try {
    const session = storage ?? window.sessionStorage;
    const raw = session.getItem(googleMarkerKey);
    if (!raw) return;
    session.removeItem(googleMarkerKey);

    const { source, startedAt } = JSON.parse(raw) as { source?: unknown; startedAt?: unknown };
    if (account.provider !== "google" || account.hasAttribution || typeof startedAt !== "number" ||
        typeof source !== "string" || startedAt > now || now - startedAt > markerLifetimeMs) return;

    const createdAt = Date.parse(account.createdAt);
    // Supabase timestamps have second precision in some responses.
    if (!Number.isFinite(createdAt) || createdAt < Math.floor(startedAt / 1000) * 1000 || createdAt > now + 1000) return;
    return readCampaignAttribution(new URLSearchParams({ utm_campaign: campaign, utm_source: source }));
  } catch {
    // Optional attribution must not delay or fail the dashboard.
  }
}
