import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Mascot } from "@/components/brand/mascot";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";

const HERO_CHIPS = [
  { key: "classes", icon: "layers" },
  { key: "stages", icon: "dashboard" },
  { key: "languages", icon: "globe" },
  { key: "board", icon: "book" },
] as const;

export function Hero() {
  const t = useTranslations("home.hero");
  const ts = useTranslations("subjects");

  return (
    <section className="relative overflow-hidden border-b border-border">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 top-10 hidden h-72 w-72 rounded-full bg-accent-soft blur-3xl lg:block"
      />
      <div className="container-page relative grid items-center gap-10 py-12 sm:py-16 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-14 lg:py-20">
        <div>
          <Badge variant="brand" className="px-3 py-1">
            {t("eyebrow")}
          </Badge>
          <h1 className="mt-5 font-display text-[clamp(2.5rem,6.2vw,4.1rem)] font-extrabold leading-[1.02] tracking-[-0.035em] text-ink">
            {t("title")}
          </h1>
          <svg
            viewBox="0 0 220 12"
            className="mt-3 h-3 w-44 text-accent sm:w-56"
            aria-hidden="true"
            focusable="false"
          >
            <path
              d="M3 9C60 3 160 3 217 8"
              fill="none"
              stroke="currentColor"
              strokeWidth="5"
              strokeLinecap="round"
            />
          </svg>
          <p className="mt-5 max-w-xl text-base leading-7 text-muted sm:text-lg sm:leading-8">
            {t("body")}
          </p>

          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Link href="/#classes" className={buttonStyles({ size: "lg" })}>
              {t("primary")}
              <Icon name="arrow-right" size={18} />
            </Link>
            <Link
              href="/#how-it-works"
              className={buttonStyles({ variant: "secondary", size: "lg" })}
            >
              {t("secondary")}
            </Link>
          </div>

          <p className="mt-4 flex items-start gap-2 text-xs leading-5 text-muted">
            <Icon name="info" size={15} className="mt-0.5 shrink-0" />
            <span>{t("note")}</span>
          </p>

          <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-border pt-6 sm:grid-cols-4">
            {HERO_CHIPS.map((chip) => (
              <li key={chip.key} className="flex items-center gap-2">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand-strong">
                  <Icon name={chip.icon} size={16} />
                </span>
                <span className="text-xs font-semibold leading-4 text-ink-soft">
                  {t(`chips.${chip.key}`)}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative">
          <div className="relative mx-auto w-full max-w-md rounded-[2rem] border border-border bg-surface p-5 shadow-raised sm:p-7">
            <div
              aria-hidden="true"
              className="surface-dots pointer-events-none absolute inset-x-10 top-8 h-40 opacity-60"
            />
            <svg
              viewBox="0 0 320 190"
              className="pointer-events-none absolute inset-x-4 top-2 h-44 w-[calc(100%-2rem)] opacity-80"
              aria-hidden="true"
              focusable="false"
            >
              <circle cx="282" cy="30" r="17" fill="#FFB340" />
              <path
                d="M36 150c0-58 47-104 104-104 10 0 20 1 28 4"
                fill="none"
                stroke="#F2785C"
                strokeWidth="9"
                strokeLinecap="round"
              />
              <path
                d="M58 150c0-44 36-80 80-80 8 0 16 1 23 3"
                fill="none"
                stroke="#FFB340"
                strokeWidth="9"
                strokeLinecap="round"
              />
              <path
                d="M80 150c0-30 24-54 54-54 6 0 12 1 17 2"
                fill="none"
                stroke="#3F9D7B"
                strokeWidth="9"
                strokeLinecap="round"
              />
              <path
                d="M250 128l3.2 7 7.3 1-5.4 5.1 1.4 7.4-6.5-3.6-6.5 3.6 1.4-7.4-5.4-5.1 7.3-1z"
                fill="#6C50CD"
              />
              <rect
                x="24"
                y="104"
                width="34"
                height="10"
                rx="3"
                fill="#6C50CD"
                transform="rotate(-8 41 109)"
              />
              <rect
                x="28"
                y="116"
                width="30"
                height="10"
                rx="3"
                fill="#2F9E77"
                transform="rotate(-8 43 121)"
              />
              <rect
                x="32"
                y="128"
                width="26"
                height="10"
                rx="3"
                fill="#FFB340"
                transform="rotate(-8 45 133)"
              />
            </svg>
            <div className="relative mx-auto w-60 sm:w-72">
              <Mascot
                expression="welcoming"
                decorative={false}
                alt={t("mascotAlt")}
                priority
                className="drop-shadow-[0_18px_28px_rgba(36,36,62,0.16)]"
              />
            </div>

            <span className="absolute left-3 top-16 hidden items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-bold text-ink-soft shadow-card sm:inline-flex">
              <Icon name="math" size={14} className="text-brand-strong" />
              {ts("mathematics")}
            </span>
            <span className="absolute right-3 top-28 hidden items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-bold text-ink-soft shadow-card sm:inline-flex">
              <Icon name="science" size={14} className="text-brand-strong" />
              {ts("science")}
            </span>
            <span className="absolute bottom-36 left-3 hidden items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-bold text-ink-soft shadow-card sm:inline-flex">
              <Icon name="reading" size={14} className="text-brand-strong" />
              {ts("english")}
            </span>

            <Link
              href="/preview/class/6"
              className="relative mt-4 block rounded-xl border border-border bg-canvas p-3.5 transition-colors hover:border-brand/40"
            >
              <span className="text-[0.65rem] font-bold uppercase tracking-[0.16em] text-brand-strong">
                {t("card.label")}
              </span>
              <span className="mt-1 block font-display text-sm font-extrabold text-ink">
                {t("card.title")}
              </span>
              <span className="mt-1 block text-xs leading-5 text-muted">{t("card.body")}</span>
              <span className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-brand-strong">
                {t("card.cta")}
                <Icon name="arrow-right" size={13} />
              </span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
