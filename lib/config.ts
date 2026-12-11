export type Side = "w" | "e";

/** Voting closes 15 Dec 2026, 11:59 pm IST. */
export const ENDS_AT = Date.parse("2026-12-15T23:59:00+05:30");

export type CountryRow = { code: string; w: number; e: number };

export type Score = {
  w: number;
  e: number;
  countries: CountryRow[];
  endsAt: number;
};
