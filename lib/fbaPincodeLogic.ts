// Pure parsing for the FBA Mumbai-pincode check. No server imports, so it can be tested in node.

// Mumbai pincodes checked for every active FBA listing: Fort (South Mumbai), Andheri West, Mulund.
export const MUMBAI_PINCODES = ['400001', '400053', '400080'] as const;

export interface FbaPincodeResult {
  fba_shown: boolean;
  delivery_date: string | null;
  price: number | null;
  offers: { seller: string | null; fba: boolean; price: number | null; delivery: string | null }[];
}

type Json = Record<string, unknown>;
const obj = (v: unknown): Json => (v && typeof v === 'object' ? (v as Json) : {});
const num = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : Number(String(v ?? '').replace(/[^\d.]/g, ''));
  return Number.isFinite(n) && String(v ?? '') !== '' ? n : null;
};

// Reads a Scrapingdog /amazon/offers response (amazon.in, with postal_code) and says whether an
// offer fulfilled by Amazon is shown for that pincode, with its delivery date and price.
export function parseFbaOffers(body: unknown): FbaPincodeResult {
  const raw = Array.isArray(obj(body).offers) ? (obj(body).offers as unknown[]) : [];
  const offers = raw.map(o => {
    const d = obj(obj(o).delivery);
    return {
      seller: (obj(obj(o).seller).name as string) ?? null,
      fba: d.fulfilled_by_amazon === true,
      price: num(obj(obj(o).price).value),
      delivery: (d.date as string) || null,
    };
  });
  const fba = offers.find(o => o.fba);
  return { fba_shown: !!fba, delivery_date: fba?.delivery ?? null, price: fba?.price ?? null, offers };
}

// India calendar date for a timestamp, as YYYY-MM-DD.
export const istDate = (ms: number) => new Date(ms + 330 * 60_000).toISOString().slice(0, 10);
