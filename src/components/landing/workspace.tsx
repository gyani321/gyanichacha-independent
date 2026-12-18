import { useTranslations } from "next-intl";
import { APP_NAME } from "@/config";
import { Icon } from "@/components/ui/icons";

const sections = [
  ["dashboard", "navDashboard"],
  ["book", "navSubjects"],
  ["quiz", "navAssessments"],
  ["star", "navBookmarks"],
  ["chart", "navActivity"],
] as const;
const measures = [
  ["book", "progressTitle"],
  ["trophy", "xp"],
  ["coins", "coins"],
] as const;

export function Workspace() {
  const t = useTranslations("home.workspace");
  const nav = useTranslations("auth.learning");
  const dashboard = useTranslations("auth.dashboard");
  return (
    <section className="workspace" id="how-it-works">
      <div className="container-page spread">
        <div id="age-adaptive" className="demo-frame">
          <div className="demo-menu">
            <b className="font-editorial">{APP_NAME}</b>
            {sections.map(([name, key]) => (
              <span key={name}>
                <Icon name={name} size={16} />
                {nav(key)}
              </span>
            ))}
          </div>
          <div className="demo-content">
            <h3>{t("demo")}</h3>
            <div className="my-4 grid grid-cols-3 gap-2">
              {measures.map(([name, key]) => (
                <div className="rounded-md border border-border p-2 sm:p-3" key={name}>
                  <Icon name={name} className="mb-2 text-accent-strong" />
                  {dashboard(key)}
                </div>
              ))}
            </div>
            <strong>{dashboard("continueTitle")}</strong>
            <p className="mt-2 flex items-center gap-3 border-t border-border pt-3 text-ink-soft">
              <Icon name="reading" size={32} className="shrink-0 text-brand" />
              {t("empty")}
            </p>
          </div>
        </div>
        <div>
          <p className="eyebrow">{t("label")}</p>
          <h2>
            {t("title")}
            <br />
            {t("second")}
          </h2>
          <p>{t("body")}</p>
          <ul className="mt-5 space-y-2 text-sm font-medium">
            {["lessons", "results", "rewards"].map((key) => (
              <li key={key} className="flex items-start gap-2">
                <Icon
                  name="check"
                  size={18}
                  className="mt-0.5 shrink-0 rounded-full bg-brand p-0.5 text-on-brand"
                />
                {t(key)}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
