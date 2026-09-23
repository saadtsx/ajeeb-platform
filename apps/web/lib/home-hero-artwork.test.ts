import { describe, expect, it } from "vitest";
import {
  heroArtworkPath,
  heroDaypartForRiyadhHour,
  heroWeekdayForRiyadh,
  resolveHeroArtworkForRiyadh,
} from "./home-hero-artwork";

describe("home-hero-artwork", () => {
  it("builds predictable asset paths", () => {
    expect(heroArtworkPath("fri", "morning")).toBe(
      "/images/home/hero-week/hero-fri-morning.png"
    );
  });

  it("maps Riyadh Friday morning to Friday morning artwork", () => {
    const fridayMorning = new Date("2026-09-11T06:00:00.000Z");
    expect(heroWeekdayForRiyadh(fridayMorning)).toBe("fri");
    expect(heroDaypartForRiyadhHour(fridayMorning)).toBe("morning");
    expect(resolveHeroArtworkForRiyadh(fridayMorning)).toBe(
      "/images/home/hero-week/hero-fri-morning.png"
    );
  });

  it("uses evening artwork for night hours", () => {
    const lateNight = new Date("2026-09-11T20:00:00.000Z");
    expect(heroDaypartForRiyadhHour(lateNight)).toBe("evening");
  });
});
