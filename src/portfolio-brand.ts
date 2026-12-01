/** Designs by FA portfolio brand data. Pure data: display names and slogans only; no bundle identifiers. */
export const portfolioBrand = {
  publisher: "Designs by FA",
  casitaDex: {
    name: "CasitaDex",
    slogan: "A little home for what you want to remember.",
  },
  eventCommand: {
    name: "Event Command",
    slogan: "A little home for your special occasions.",
  },
  holidayCalendar: {
    name: "Holiday Calendar",
    slogan: "A little home for your favorite days.",
  },
} as const;

/** Shared layout spacing in points. */
export const portfolioSpacing = {
  screen: 18,
  section: 16,
  row: 12,
  controlRadius: 16,
  minTarget: 48,
} as const;
