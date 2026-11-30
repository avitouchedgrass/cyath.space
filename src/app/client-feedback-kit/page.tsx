import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, MessageSquare } from "lucide-react";
import { campaignDemoShareId, readCampaignAttribution } from "@/lib/campaign-attribution";
import { CopyTemplate } from "./copy-template";
import "./kit.css";

export const metadata: Metadata = {
  title: "Client Feedback Kit · Cyath",
  description: "A free client review checklist, a copyable handoff email, and a five-minute design critique exercise.",
  alternates: { canonical: "https://cyath.space/client-feedback-kit" },
};

const template = `Subject: [Project] review by [day, time, time zone]

Hi [name],

The latest [page or design] is ready. Can you review it by [deadline] so we can [next step]?

Review link: [your review link]

Please focus on [decision one] and [decision two]. Pin each note to the part of the design you mean. Start anything that blocks launch with “Must fix.”

Once everyone has weighed in, could [decision-maker] confirm what we’re approving?

Thanks,
[your name]`;

const checklist = [
  ["Share one version", "Send a single review link. For a second round, say what changed."],
  ["Name the decision", "Ask for a call on the layout, the copy, or whatever you need to move forward."],
  ["Set the deadline", "Include the time zone and the name of the person who resolves conflicting notes."],
  ["Close the loop", "Confirm what was approved, which version it applies to, and what happens next."],
];

type KitSearchParams = Promise<Record<string, string | string[] | undefined>>;

async function ReviewActions({ searchParams }: { searchParams: KitSearchParams }) {
  const incoming = await searchParams;
  const params = new URLSearchParams();
  for (const key of ["utm_campaign", "utm_source"]) {
    const value = incoming[key];
    for (const entry of typeof value === "string" ? [value] : value ?? []) params.append(key, entry);
  }

  const attribution = readCampaignAttribution(params) ?? { utm_campaign: "dec15", utm_source: "feedback_kit" };
  const demoParams = new URLSearchParams(attribution);
  const signupParams = new URLSearchParams({ mode: "signup", ...attribution });

  return (
    <div className="cyath-kit-actions">
      {/* Document navigation preserves Back to the kit's critique anchor. */}
      <a className="cyath-kit-primary" href={`/r/${campaignDemoShareId}?${demoParams}`}>
        <MessageSquare size={17} aria-hidden="true" /> Try a demo pin
      </a>
      <a className="cyath-kit-secondary" href={`/login?${signupParams}`}>
        Start your own review <ArrowRight size={17} aria-hidden="true" />
      </a>
    </div>
  );
}

export default function ClientFeedbackKit({ searchParams }: { searchParams: KitSearchParams }) {
  return (
    <div className="cyath-kit-page">
      <header className="cyath-kit-header">
        <Link className="cyath-kit-brand" href="/" aria-label="Cyath home">
          <Image src="/favicon.svg" width={26} height={26} alt="" /> cyath
        </Link>
        <a className="cyath-kit-jump" href="#critique">Critique exercise</a>
      </header>

      <main className="cyath-kit-main">
        <section className="cyath-kit-hero" aria-labelledby="kit-title">
          <div className="cyath-kit-intro">
            <h1 id="kit-title">Client Feedback Kit</h1>
            <p>A copyable handoff email and a checklist for getting useful feedback on your next web design review.</p>
            <Suspense fallback={<div className="cyath-kit-actions" aria-hidden="true" />}>
              <ReviewActions searchParams={searchParams} />
            </Suspense>
            <p className="cyath-kit-note">Free during public beta. Reviewers can leave a pin without an account.</p>
          </div>

          <section className="cyath-kit-template" aria-labelledby="handoff-title">
            <div className="cyath-kit-template-header">
              <h2 id="handoff-title">Client handoff email</h2>
              <CopyTemplate text={template} />
            </div>
            <pre className="cyath-kit-email">{template}</pre>
          </section>
        </section>

        <section className="cyath-kit-details" aria-label="Review checklist and critique exercise">
          <div>
            <h2>Run one review round</h2>
            <ol className="cyath-kit-checklist">
              {checklist.map(([title, detail]) => (
                <li key={title}><strong>{title}</strong><span>{detail}</span></li>
              ))}
            </ol>
          </div>

          <div id="critique" className="cyath-kit-exercise">
            <h2>Five-minute critique</h2>
            <p>Use this in a design cohort or peer review. Open the demo above and ask everyone to do the same three things.</p>
            <ol className="cyath-kit-exercise-steps">
              <li>Find the main action on the sample homepage.</li>
              <li>Pin one thing that makes it hard to spot.</li>
              <li>Compare notes and choose the smallest change you’d make.</li>
            </ol>
            <blockquote>“On the homepage hero, make the Book a call button easier to spot than the secondary link.”</blockquote>
          </div>
        </section>
      </main>
    </div>
  );
}
