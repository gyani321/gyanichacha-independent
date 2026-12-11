import { useTranslations } from "next-intl";
import { AgeAdaptive } from "@/components/landing/age-adaptive";
import { BoardsSection } from "@/components/landing/boards-section";
import { ClassExplorer } from "@/components/landing/class-explorer";
import { FaqSection } from "@/components/landing/faq-section";
import { FeatureGrid } from "@/components/landing/feature-grid";
import { FinalCta } from "@/components/landing/final-cta";
import { Hero } from "@/components/landing/hero";
import { HowItWorks } from "@/components/landing/how-it-works";
import { LearnEarn } from "@/components/landing/learn-earn";
import { ParentsSection } from "@/components/landing/parents-section";
import { PremiumSection } from "@/components/landing/premium-section";
import { StatusStrip } from "@/components/landing/status-strip";
import type { FaqCopy } from "@/i18n/content";

/**
 * Structured data mirrors the visible FAQ only. It adds no claims that the page
 * does not already make in text.
 */
function FaqStructuredData() {
  const t = useTranslations("home.faq");
  const items = t.raw("items") as FaqCopy[];
  const json = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  }).replace(/</g, "\\u003c");

  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}

export default function HomePage() {
  return (
    <>
      <Hero />
      <ClassExplorer />
      <HowItWorks />
      <FeatureGrid />
      <AgeAdaptive />
      <LearnEarn />
      <ParentsSection />
      <BoardsSection />
      <PremiumSection />
      <FaqSection />
      <StatusStrip />
      <FinalCta />
      <FaqStructuredData />
    </>
  );
}
