import { z } from "zod";
import { HttpsError } from "firebase-functions/v2/https";

export const id = z
  .string()
  .trim()
  .min(1)
  .max(180)
  .regex(/^[^/]+$/);
const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((v) => Number.isFinite(Date.parse(v)) && new Date(v).toISOString().startsWith(v));
export const filter = z
  .object({
    period: z
      .enum(["today", "week", "month", "year", "custom", "weekly", "monthly"])
      .default("week"),
    from: date.optional(),
    to: date.optional(),
    subject: id.optional(),
    chapter: id.optional(),
    topic: id.optional(),
  })
  .strict();
export type Filter = z.infer<typeof filter>;
export const categories = [
  "materials",
  "assessments",
  "rewards",
  "reports",
  "membership",
  "reminders",
  "announcements",
] as const;
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
export const prefsSchema = z
  .object({
    zone: z
      .string()
      .max(60)
      .refine((v) => {
        try {
          new Intl.DateTimeFormat("en", { timeZone: v });
          return true;
        } catch {
          return false;
        }
      }),
    categories: z.array(z.enum(categories)).max(7),
    email: z.boolean(),
    weekly: z.boolean(),
    monthly: z.boolean(),
    minutes: z.number().int().min(0).max(180),
    lessons: z.number().int().min(0).max(50),
    practice: z.number().int().min(0).max(50),
    reminders: z.enum(["off", "daily", "weekly"]),
    assessment: z.boolean(),
    at: time,
    quietStart: time,
    quietEnd: time,
    locale: z.enum(["en", "hi"]),
  })
  .strict();
export type Prefs = z.infer<typeof prefsSchema>;
export const defaults: Prefs = {
  zone: "Asia/Kolkata",
  categories: [...categories],
  email: false,
  weekly: false,
  monthly: false,
  minutes: 0,
  lessons: 0,
  practice: 0,
  reminders: "off",
  assessment: false,
  at: "17:00",
  quietStart: "20:00",
  quietEnd: "08:00",
  locale: "en",
};
export const rules = ["revise", "resume", "chapter", "practice", "review", "streak"] as const;
export const policySchema = z
  .object({
    reports: z.boolean(),
    weekly: z.boolean(),
    monthly: z.boolean(),
    retention: z.number().int().min(7).max(365),
    noticeDays: z.number().int().min(7).max(180),
    categories: z.array(z.enum(categories)).max(7),
    priority: z
      .array(z.enum(rules))
      .length(6)
      .refine((v) => new Set(v).size === 6),
    yearMonth: z.number().int().min(1).max(12),
    template: z.enum(["standard", "compact"]),
  })
  .strict();
export type Policy = z.infer<typeof policySchema>;
export const standard: Policy = {
  reports: true,
  weekly: true,
  monthly: true,
  retention: 90,
  noticeDays: 30,
  categories: [...categories],
  priority: [...rules],
  yearMonth: 4,
  template: "standard",
};
const clockCache = new Map<string, Intl.DateTimeFormat>();
export function local(ms: number, zone: string) {
  if (!clockCache.has(zone))
    clockCache.set(
      zone,
      new Intl.DateTimeFormat("sv-SE", {
        timeZone: zone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }),
    );
  const [day, clock] = clockCache.get(zone)!.format(ms).split(" ");
  return { day: day!, clock: clock! };
}
export const shift = (day: string, n: number) =>
  new Date(Date.parse(day) + n * 86400000).toISOString().slice(0, 10);
export const monday = (day: string) => shift(day, -((new Date(day).getUTCDay() + 6) % 7));
export function range(f: Filter, today: string, start = 4) {
  let to = today,
    from = shift(to, -6);
  switch (f.period) {
    case "today":
      from = to;
      break;
    case "month":
      from = shift(to, -29);
      break;
    case "year":
      from =
        String(Number(to.slice(0, 4)) - Number(Number(to.slice(5, 7)) < start)) +
        "-" +
        String(start).padStart(2, "0") +
        "-01";
      break;
    case "weekly":
      to = shift(monday(today), -1);
      from = shift(to, -6);
      break;
    case "monthly":
      to = shift(today.slice(0, 7) + "-01", -1);
      from = to.slice(0, 7) + "-01";
      break;
    case "custom":
      if (!f.from || !f.to || f.from > f.to || f.to > today || f.from < shift(f.to, -365))
        throw new HttpsError(
          "invalid-argument",
          "Select up to 366 days ending no later than today.",
        );
      from = f.from;
      to = f.to;
  }
  const prior = shift(from, -1);
  return {
    from,
    to,
    previous: {
      from:
        f.period === "monthly"
          ? prior.slice(0, 7) + "-01"
          : shift(prior, (Date.parse(from) - Date.parse(to)) / 86400000),
      to: prior,
    },
  };
}
export function due(p: Prefs, now: number) {
  const { day, clock } = local(now, p.zone);
  const quiet =
    p.quietStart === p.quietEnd
      ? false
      : p.quietStart < p.quietEnd
        ? clock >= p.quietStart && clock < p.quietEnd
        : clock >= p.quietStart || clock < p.quietEnd;
  return (
    !quiet &&
    clock >= p.at &&
    p.reminders !== "off" &&
    (p.reminders === "daily" || day === monday(day))
  );
}
export const mean = (values: number[]) =>
  values.length ? Math.round((values.reduce((s, n) => s + n, 0) / values.length) * 10) / 10 : null;
export function points(values: boolean[]) {
  const recent = values.slice(0, 5);
  return {
    n: values.length,
    accuracy: mean(values.map((v) => (v ? 100 : 0))),
    sample: recent.length,
    missed: recent.filter((v) => !v).length,
  };
}
export function countTime(now: number, previous: number, seconds: number) {
  return previous && now > previous
    ? Math.min(45, seconds, Math.floor((now - previous) / 1000))
    : 0;
}
