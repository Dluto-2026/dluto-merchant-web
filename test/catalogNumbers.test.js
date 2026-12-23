import test from 'node:test';
import assert from 'node:assert/strict';
import {assertSafeCatalogNumbers, rupeeInputToPaise} from '../src/workspace/catalogNumbers.js';
test('catalog IDs and versions reject unsafe JSON integers before becoming command input', () => {
  assert.throws(() => assertSafeCatalogNumbers({items:[{id:9007199254740992}]}),/supported browser range/);
  assert.throws(() => assertSafeCatalogNumbers({version:9007199254740992}),/supported browser range/);
});
test('bounded prices, zero versions, null fields, and binary bodies remain unchanged', () => {
  const value = {id:12,version:0,quantity:1000000000,mrpMinor:null};
  assert.equal(assertSafeCatalogNumbers(value),value);
  const blob = new Blob(['photo']);
  assert.equal(assertSafeCatalogNumbers(blob),blob);
});

test("price filters convert rupees to exact paise and reject ambiguous or unsafe values", () => {
  assert.equal(rupeeInputToPaise(" 159.09 "), 15909);
  assert.equal(rupeeInputToPaise("0"), 0);
  assert.equal(rupeeInputToPaise("100.5"), 10050);
  assert.equal(rupeeInputToPaise(""), undefined);
  for (const invalid of ["-1", "1.001", "1e3", "90,000", "90071992547409.92"]) {
    assert.equal(rupeeInputToPaise(invalid), null);
  }
});
