// Shared by the build (index.astro) and the browser (FoundingOffer.astro), so a
// stale deploy can never keep showing an offer that has ended.

export type OfferWindow = {
  spotsTotal: number;
  spotsTaken: number;
  /** Last day of the offer, inclusive, as YYYY-MM-DD. */
  endsOn: string;
};

/** YYYY-MM-DD for `date` in the viewer's local time zone. */
export function localDay(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Spots still open, never below zero. */
export function spotsLeft(offer: OfferWindow): number {
  return Math.max(0, offer.spotsTotal - offer.spotsTaken);
}

/** The offer runs until all spots are taken or the end date has passed. */
export function isOfferOpen(offer: OfferWindow, now: Date): boolean {
  return spotsLeft(offer) > 0 && localDay(now) <= offer.endsOn;
}
