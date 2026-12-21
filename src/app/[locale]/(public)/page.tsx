import {publicMeta} from "@/config/indexing";
import { useLocale,useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Icon } from "@/components/ui/icons";
import { Hero } from "@/components/landing/hero";
import { FeatureGrid } from "@/components/landing/feature-grid";
import { Workspace } from "@/components/landing/workspace";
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
  const hi=useLocale()==="hi";
  const t = useTranslations("home");
  const questions = t.raw("faq.items") as FaqCopy[];
  return (
    <div className="academic">
      <Hero />
      <div className="container-page">
        <FeatureGrid group="strip" />
      </div>
      <section className="paper" id="classes">
        <div className="container-page spread">
          <div>
            <p className="eyebrow">{t("curriculum.label")}</p>
            <h2>
              {t("curriculum.title")}{" "}
              <span className="text-accent-strong">{t("curriculum.range")}</span>
            </h2>
            <p>{t("curriculum.body")}</p>
            <Link href="/preview" className="action mt-5 bg-brand text-on-brand">
              {t("curriculum.action")} <Icon name="arrow-right" size={16} />
            </Link>
          </div>
          <FeatureGrid group="curriculum" />
        </div>
      </section>
      <Workspace />
      <section className="paper" id="features">
        <div className="container-page">
          <div className="mb-5 grid items-center gap-4 md:grid-cols-2">
            <div>
              <p className="eyebrow">{t("features.label")}</p>
              <h2 className="mb-0!">{t("features.title")}</h2>
            </div>
            <p>{t("features.body")}</p>
          </div>
          <FeatureGrid group="features" />
          <div
            id="parents"
            className="mt-8 grid gap-4 border-t border-border pt-6 md:grid-cols-[1fr_2fr]"
          >
            <h2 className="text-2xl!">{t("faq.title")}</h2>
            <div id="faq">
              {questions.map(({ question, answer }, i) => (
                <details
                  key={question}
                  id={["consent", "premium"][i]}
                  className="border-b border-border py-2"
                >
                  <summary className="cursor-pointer py-1 font-semibold">{question}</summary>
                  <p className="py-2 text-ink-soft">{answer}</p>{i===1&&<Link className="font-semibold text-brand underline" href="/premium">{hi?"सदस्यता के बारे में":"How membership works"}</Link>}
                </details>
              ))}
            </div>
          </div>
        </div>
      </section>
      <FaqStructuredData />
    </div>
  );
}

import {getTranslations} from "next-intl/server";
 export async function generateMetadata({params}:{params:Promise<{locale:string}>}){
 const {locale}=await params;const t=await getTranslations({locale,namespace:"meta"});return publicMeta(locale,"",t("title"),t("description"))}
