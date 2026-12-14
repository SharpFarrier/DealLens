import 'server-only';
import { supabaseAdmin } from '@/lib/supabase/server';
import { env } from '@/lib/env';
import { sdFetch } from '@/lib/checks';
import { MUMBAI_PINCODES, parseFbaOffers, istDate } from '@/lib/fbaPincodeLogic';

const SD = process.env.SCRAPINGDOG_BASE?.startsWith('http://localhost') ? process.env.SCRAPINGDOG_BASE : 'https://api.scrapingdog.com';

// Once a day: for every FBA listing that is Active in the latest Amazon listings snapshot
// (amazon_listing_status, loaded by Good Morning Jarvis), asks Amazon which offers a buyer at each
// Mumbai pincode sees, and records whether the FBA offer is shown. Skips pairs already checked today.
export async function checkFbaPincodes(deadline: number) {
  const db = supabaseAdmin();
  const today = istDate(Date.now());

  const { data: snap, error: e0 } = await db.from('amazon_listing_status').select('snapshot_date').order('snapshot_date', { ascending: false }).limit(1);
  if (e0) throw new Error(e0.message);
  if (!snap?.length) return { snapshot: null, checked: 0, remaining: 0, fbaShown: 0 };
  const snapshot = snap[0].snapshot_date as string;

  const { data: rows, error: e1 } = await db.from('amazon_listing_status').select('seller_sku, asin')
    .eq('snapshot_date', snapshot).eq('fulfillment_channel', 'AMAZON_IN').eq('status', 'Active');
  if (e1) throw new Error(e1.message);
  const skuOf = new Map<string, string>();
  for (const r of rows || []) if (r.asin && !skuOf.has(r.asin as string)) skuOf.set(r.asin as string, r.seller_sku as string);

  const { data: done, error: e2 } = await db.from('amazon_fba_pincode_checks').select('asin, pincode').eq('check_date', today);
  if (e2) throw new Error(e2.message);
  const seen = new Set((done || []).map(d => `${d.asin}|${d.pincode}`));
  const todo = [...skuOf.keys()].flatMap(asin => MUMBAI_PINCODES.map(pincode => ({ asin, pincode }))).filter(t => !seen.has(`${t.asin}|${t.pincode}`));

  const key = env('SCRAPINGDOG_API_KEY');
  const out: Record<string, unknown>[] = [];
  for (const t of todo) {
    if (Date.now() > deadline) break;
    try {
      const res = await sdFetch(`${SD}/amazon/offers?api_key=${encodeURIComponent(key)}&asin=${t.asin}&domain=in&country=in&postal_code=${t.pincode}`, deadline);
      if (!res.ok) continue; // left for the next call; nothing is saved for a failed lookup
      const r = parseFbaOffers(await res.json());
      out.push({ check_date: today, asin: t.asin, pincode: t.pincode, seller_sku: skuOf.get(t.asin) ?? null,
        fba_shown: r.fba_shown, delivery_date: r.delivery_date, price: r.price, offers: r.offers, checked_at: new Date().toISOString() });
    } catch { /* timed out or unreachable: retried on the next call */ }
  }
  if (out.length) {
    const { error } = await db.from('amazon_fba_pincode_checks').upsert(out, { onConflict: 'check_date,asin,pincode' });
    if (error) throw new Error(error.message);
  }
  return { snapshot, checked: out.length, remaining: todo.length - out.length, fbaShown: out.filter(o => o.fba_shown).length };
}
