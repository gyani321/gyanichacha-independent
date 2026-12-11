import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icons";

/** Persistent reminder at the end of every dashboard preview. */
export function PreviewFooter() {
  const t = useTranslations("preview");
  const td = useTranslations("preview.demo");

  return (
    <footer className="mt-10 border-t border-border pt-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-start gap-2 text-xs leading-5 text-muted">
          <Badge variant="outline" className="shrink-0">
            {td("label")}
          </Badge>
          <span>{td("note")}</span>
        </p>
        <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
          <Link href="/preview" className="text-brand-strong hover:underline">
            {t("backToAll")}
          </Link>
          <Link href="/" className="inline-flex items-center gap-1 text-muted hover:text-ink">
            {t("backHome")}
            <Icon name="arrow-right" size={13} />
          </Link>
        </div>
      </div>
    </footer>
  );
}
