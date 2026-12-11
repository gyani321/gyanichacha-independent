import { useTranslations } from "next-intl";
import { FEATURE_STATUS_LABEL_KEY, type FeatureStatus } from "@/config";
import { Badge, type BadgeVariant } from "./badge";

const STATUS_VARIANTS: Record<FeatureStatus, BadgeVariant> = {
  available: "success",
  inDevelopment: "accent",
  planned: "neutral",
};

export function StatusBadge({ status }: { status: FeatureStatus }) {
  const t = useTranslations("common");

  return <Badge variant={STATUS_VARIANTS[status]}>{t(FEATURE_STATUS_LABEL_KEY[status])}</Badge>;
}
