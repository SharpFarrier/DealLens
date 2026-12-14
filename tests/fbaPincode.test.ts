import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseFbaOffers, istDate, MUMBAI_PINCODES } from '../lib/fbaPincodeLogic';

// Real Scrapingdog response (14 Dec 2026, B0D6NC5C1F at 400053): only the seller-fulfilled offer is shown.
const real = JSON.parse(readFileSync(new URL('./fixtures/fba_offers_400053.json', import.meta.url), 'utf8'));
const r = parseFbaOffers(real);
assert.equal(r.fba_shown, false);
assert.equal(r.offers.length, 1);
assert.equal(r.offers[0].fba, false);
assert.equal(r.offers[0].price, 6799);
assert.equal(r.delivery_date, null);

// Same response with the offer fulfilled by Amazon.
const fba = JSON.parse(JSON.stringify(real));
fba.offers[0].delivery.fulfilled_by_amazon = true;
fba.offers[0].delivery.date = 'Tuesday, 15 December';
const f = parseFbaOffers(fba);
assert.equal(f.fba_shown, true);
assert.equal(f.delivery_date, 'Tuesday, 15 December');
assert.equal(f.price, 6799);

// Empty / odd bodies never throw.
assert.equal(parseFbaOffers({}).fba_shown, false);
assert.equal(parseFbaOffers(null).offers.length, 0);

assert.equal(istDate(Date.parse('2026-12-14T20:00:00Z')), '2026-12-15');
assert.deepEqual([...MUMBAI_PINCODES], ['400001', '400053', '400080']);
console.log('fbaPincode tests passed');
