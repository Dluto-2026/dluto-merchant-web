import {test,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
function storage() { const values=new Map(); return {getItem:key=>values.get(key)||null,setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)}; }
globalThis.localStorage=storage(); globalThis.sessionStorage=storage();
globalThis.window=new EventTarget(); window.location={origin:'http://localhost:5173'};
const {confirmItemAccess}=await import('../src/workspace/itemAccess.js');
let denials;
beforeEach(()=>{denials=[];});
window.addEventListener('merchant-items-denied',event=>denials.push(event.detail));

test('item 404 and owner-only 403 preserve authorized store scope and recovery evidence', async () => {
  globalThis.fetch=async url=>{
    assert.equal(url,'/api/v1/merchant/stores/shop/item-configuration');
    return Response.json({canEdit:true,canPublish:false});
  };
  await confirmItemAccess('shop',{status:404});
  await confirmItemAccess('shop',{status:403});
  assert.deepEqual(denials,[]);
});

test('confirmed store access loss emits the scoped clearing event', async () => {
  globalThis.fetch=async()=>Response.json({message:'Membership removed'},{status:404});
  await confirmItemAccess('shop',{status:404});
  assert.equal(denials.length,1);
  assert.equal(denials[0].storeId,'shop');
  assert.equal(denials[0].error.status,404);
});

test('an access-probe outage does not establish revocation or discard unknown command evidence', async () => {
  globalThis.fetch=async()=>Response.json({message:'Unavailable'},{status:503});
  await confirmItemAccess('shop',{status:404});
  assert.deepEqual(denials,[]);
});
