/**
 * Weekday + time-of-day hero artwork for the homepage hero slot.
 * All selection uses Asia/Riyadh so imagery matches local rhythm.
 *
 * Assets live in /public/images/home/hero-week/
 * Naming: hero-{sun|mon|tue|wed|thu|fri|sat}-{morning|afternoon|evening}.png
 */

export type HeroWeekday =
  | "sun"
  | "mon"
  | "tue"
  | "wed"
  | "thu"
  | "fri"
  | "sat";

export type HeroDaypart = "morning" | "afternoon" | "evening";

const WEEKDAYS: HeroWeekday[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

const DAYPART_BY_GREETING: Record<
  "greetingMorning" | "greetingDay" | "greetingEvening" | "greetingNight",
  HeroDaypart
> = {
  greetingMorning: "morning",
  greetingDay: "afternoon",
  greetingEvening: "evening",
  greetingNight: "evening",
};

/** Same hour bands as HomeHero greeting copy. */
export function greetingKeyForRiyadhHour(
  now = new Date()
): keyof typeof DAYPART_BY_GREETING {
  const hour = Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Riyadh",
      hour: "numeric",
      hour12: false,
    }).format(now)
  );
  if (hour >= 5 && hour < 12) return "greetingMorning";
  if (hour >= 12 && hour < 17) return "greetingDay";
  if (hour >= 17 && hour < 21) return "greetingEvening";
  return "greetingNight";
}

export function heroDaypartForRiyadhHour(now = new Date()): HeroDaypart {
  return DAYPART_BY_GREETING[greetingKeyForRiyadhHour(now)];
}

/** 0 = Sunday … 6 = Saturday, in Riyadh. */
export function heroWeekdayForRiyadh(now = new Date()): HeroWeekday {
  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Riyadh",
    weekday: "short",
  }).format(now);

  const map: Record<string, HeroWeekday> = {
    Sun: "sun",
    Mon: "mon",
    Tue: "tue",
    Wed: "wed",
    Thu: "thu",
    Fri: "fri",
    Sat: "sat",
  };

  return map[weekday] ?? "sun";
}

export function heroArtworkPath(weekday: HeroWeekday, daypart: HeroDaypart): string {
  return `/images/home/hero-week/hero-${weekday}-${daypart}.png`;
}

export function resolveHeroArtworkForRiyadh(now = new Date()): string {
  const weekday = heroWeekdayForRiyadh(now);
  const daypart = heroDaypartForRiyadhHour(now);
  return heroArtworkPath(weekday, daypart);
}

/** Fallback chain when a generated asset is missing (dev / partial rollout). */
export function resolveHeroArtworkWithFallback(
  weekday: HeroWeekday,
  daypart: HeroDaypart
): string {
  return heroArtworkPath(weekday, daypart);
}

export const HERO_WEEK_ASSETS = Object.fromEntries(
  WEEKDAYS.flatMap((day) =>
    (["morning", "afternoon", "evening"] as HeroDaypart[]).map((part) => [
      `${day}-${part}`,
      heroArtworkPath(day, part),
    ])
  )
) as Record<string, string>;
