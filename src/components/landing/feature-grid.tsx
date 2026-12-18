import { useTranslations } from "next-intl";
import { Icon, type IconName } from "@/components/ui/icons";
const groups = {
  strip: ["reading", "layers", "chart", "quiz"],
  curriculum: ["book", "quiz", "layers", "chart"],
  features: ["book", "notebook", "trophy", "chart"],
} as const satisfies Record<string, readonly IconName[]>;

export function FeatureGrid({ group }: { group: keyof typeof groups }) {
  const t = useTranslations("home");
  return (
    <ul className={`academic-grid ${group}`}>
      {groups[group].map((name, i) => (
        <li
          key={name}
          id={
            i === 2
              ? { strip: undefined, curriculum: "boards", features: "earn" }[group]
              : undefined
          }
        >
          <Icon name={name} size={34} strokeWidth={1.5} />
          <div>
            <strong>{t(`${group}.items.${i}.title`)}</strong>
            <p>{t(`${group}.items.${i}.body`)}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
