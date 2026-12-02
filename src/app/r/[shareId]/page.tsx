import { Suspense } from "react";
import { ReviewCanvas } from "@/components/review/ReviewCanvas";
import type { Metadata } from "next";
import { campaignDemoShareId, readCampaignAttribution } from "@/lib/campaign-attribution";

export const metadata: Metadata = {
  title: "Review · Cyath",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

const attributionKeys = ["utm_source", "utm_medium", "utm_campaign", "utm_content"] as const;

type ReviewPageProps = {
  params: Promise<{ shareId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function ReviewCanvasFetcher({ params, searchParams }: ReviewPageProps) {
  const { shareId } = await params;
  const incoming = await searchParams;
  const signup = new URLSearchParams({ mode: "signup" });
  for (const key of attributionKeys) {
    const value = incoming[key];
    if (typeof value === "string" && /^[a-z0-9_-]{1,80}$/i.test(value)) signup.set(key, value);
  }
  const signupHref = `/login?${signup}`;
  if (shareId === campaignDemoShareId) return <ReviewCanvas shareId={shareId} signupHref={signupHref} />;
  return (
    <ReviewCanvas
      shareId={shareId}
      guestSignupHref={readCampaignAttribution(signup) ? signupHref : undefined}
    />
  );
}

export default function ReviewPage({ params, searchParams }: ReviewPageProps) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#000000] flex items-center justify-center text-xs text-zinc-500 font-mono">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-white animate-pulse" />
            <span>Mounting staging session...</span>
          </div>
        </div>
      }
    >
      <ReviewCanvasFetcher params={params} searchParams={searchParams} />
    </Suspense>
  );
}
