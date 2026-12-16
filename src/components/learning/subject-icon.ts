import type { IconName } from "@/components/ui/icons";

/** Catalogue-derived subject icon: keyword match only, defaults to book. */
export function subjectIconFor(subjectId: string, nameEn?: string | null): IconName {
  const haystack = `${subjectId} ${nameEn ?? ""}`.toLowerCase();
  if (/(math|algebra|geometry|arithmetic|number)/.test(haystack)) return "math";
  if (/(science|physics|chemistry|biology|evs|lab)/.test(haystack)) return "science";
  if (/(english|hindi|language|literature|reading|social|history|geography)/.test(haystack)) {
    return "reading";
  }
  if (/(quiz|test|exam)/.test(haystack)) return "quiz";
  if (/(art|music|dance)/.test(haystack)) return "sparkles";
  return "book";
}
