import test from 'node:test';
import assert from 'node:assert/strict';
import {pendingStorageKey,readPending,confirmedReceipt,clearPending} from '../src/workspace/catalogPending.js';
const marker = {account:'owner',storeId:'shop',key:'attempt-1',kind:'stock',targetId:'pool',expectedVersion:2};
function storage(value) {
  const data = new Map([[pendingStorageKey('owner','shop'),value]]);
  return {getItem:key => data.get(key),removeItem:key => data.delete(key)};
}
test('pending commands remain scoped to the current account and store', () => {
  const saved = storage(JSON.stringify(marker));
  assert.deepEqual(readPending(saved,'owner','shop'),marker);
  assert.equal(readPending(saved,'manager','shop'),null);
  assert.equal(readPending(saved,'owner','other'),null);
});
test('corrupt or mismatched markers are discarded without replay', () => {
  for (const value of ['not-json',JSON.stringify({...marker,account:'other'}),JSON.stringify({...marker,expectedVersion:-1})]) {
    assert.equal(readPending(storage(value),'owner','shop'),null);
  }
});
test('recovery requires a receipt for the exact command key, including wrapped event receipts', () => {
  assert.equal(confirmedReceipt(marker,null),null);
  assert.equal(confirmedReceipt(marker,{state:'UNRESOLVED'}),null);
  assert.equal(confirmedReceipt(marker,{requestKey:'different',onHandAfter:2}),null);
  const receipt = {requestKey:marker.key,onHandAfter:500,stockVersion:3};
  assert.equal(confirmedReceipt(marker,receipt),receipt);
  assert.equal(confirmedReceipt(marker,{result:receipt}),receipt);
});

test('late command completion cannot erase a newer unresolved command', () => {
  const newer = {...marker,key:'attempt-2',expectedVersion:3};
  const saved = storage(JSON.stringify(newer));
  assert.equal(clearPending(saved,'owner','shop',marker.key),false);
  assert.deepEqual(readPending(saved,'owner','shop'),newer);
  assert.equal(clearPending(saved,'owner','shop',newer.key),true);
  assert.equal(readPending(saved,'owner','shop'),null);
});
test('a completion cannot clear another account or store namespace', () => {
  const saved = storage(JSON.stringify(marker));
  assert.equal(clearPending(saved,'manager','shop',marker.key),false);
  assert.equal(clearPending(saved,'owner','other',marker.key),false);
  assert.deepEqual(readPending(saved,'owner','shop'),marker);
});
