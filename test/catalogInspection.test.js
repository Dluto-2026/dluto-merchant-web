import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { beginCatalogInspection, setCatalogInspection, subscribeCatalogInspection, catalogCurl } from '../src/workspace/catalogInspection.js';

const path = '/api/v1/merchant/stores/store-a/item-onboarding/1';
const exchange = {method:'PATCH', url:'http://localhost:8080'+path, status:200, requestHeaders:{'Content-Type':'application/json','Idempotency-Key':'test-key'}, request:{expectedVersion:1}, response:{version:2, nullable:null}};
let entries;
beforeEach(() => { setCatalogInspection('store-a', false); entries=[]; });

function watch() { return subscribeCatalogInspection(value => { entries = value; }); }

test('capture is opt-in and limited to the selected store and item routes', () => {
  assert.equal(beginCatalogInspection('store-a', path), undefined);
  setCatalogInspection('store-a', true);
  assert.equal(beginCatalogInspection('store-b', path), undefined);
  assert.equal(beginCatalogInspection('store-a', '/api/v1/auth/otp/verify'), undefined);
  assert.equal(beginCatalogInspection('store-a', '/api/v1/merchant/stores/store-a/team'), undefined);
});

test('scope change rejects late responses and clears existing payloads', () => {
  const stop=watch(); setCatalogInspection('store-a', true);
  const observe=beginCatalogInspection('store-a', path);
  observe(exchange); assert.equal(entries.length,1);
  setCatalogInspection('store-b',true); observe(exchange);
  assert.deepEqual(entries,[]); stop();
});

test('revocation clears capture and rejects other in-flight responses', () => {
  const stop=watch(); setCatalogInspection('store-a',true);
  const observe=beginCatalogInspection('store-a',path);
  observe(exchange); observe({...exchange,status:403}); observe(exchange);
  assert.deepEqual(entries,[]); stop();
});

test('redacts nested credentials and private URLs while retaining null and business versions', () => {
  const stop=watch(); setCatalogInspection('store-a',true);
  beginCatalogInspection('store-a',path)({...exchange,response:{version:2,nullable:null,children:[{accessToken:'SECRET',url:'https://example.test/image?X-Amz-Signature=SECRET',draftUri:'s3://private/source'}]}});
  const encoded=JSON.stringify(entries);
  assert.ok(!encoded.includes('SECRET')); assert.ok(!encoded.includes('s3://'));
  assert.equal(entries[0].response.nullable,null); assert.equal(entries[0].response.version,2); stop();
});

test('history and payloads are bounded and oversized data is explicitly omitted', () => {
  const stop=watch(); setCatalogInspection('store-a',true);
  const observe=beginCatalogInspection('store-a',path);
  for(let i=0;i<40;i++) observe(exchange);
  assert.equal(entries.length,30);
  observe({...exchange,response:{text:'x'.repeat(70_000)}});
  assert.equal(entries[0].response.omitted,true); stop();
});

test('curl is shell quoted and uses a credential placeholder', () => {
  const output=catalogCurl({...exchange,request:{name:"Chef's $(touch bad)"}});
  assert.ok(output.includes('<ACCESS_TOKEN>'));
  assert.ok(output.includes("'\\''"));
  assert.ok(output.includes('Idempotency-Key: test-key'));
});

test('incomplete or redacted requests never generate an executable curl example', () => {
  assert.ok(catalogCurl({...exchange, request:{omitted:true}}).startsWith('#'));
  assert.ok(catalogCurl({...exchange, request:{draftUri:'[REDACTED]'}}).startsWith('#'));
});
