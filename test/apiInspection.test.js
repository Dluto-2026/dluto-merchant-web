import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
function storage() {const values=new Map();return {getItem:key=>values.get(key)||null,setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)};}
globalThis.localStorage=storage(); globalThis.sessionStorage=storage();
globalThis.window=new EventTarget(); window.location={origin:'http://localhost:5173'};
const {request,storeSession}=await import('../src/api.js');
beforeEach(()=>storeSession(null));

test('inspector receives serialized business payload without authorization and does not consume JSON twice',async()=>{
  storeSession({accessToken:'SECRET'}); const captured=[];
  globalThis.fetch=async(url,options)=>{
    assert.equal(options.headers.Authorization,'Bearer SECRET');
    assert.equal(options.body,'{"version":1}');
    return new Response('{"version":2,"nullable":null}',{status:200,headers:{'content-type':'application/json'}});
  };
  const result=await request('/test',{method:'PATCH',body:{version:1,omitted:undefined},key:'same-key',observe:value=>captured.push(value)});
  assert.deepEqual(result,{version:2,nullable:null});
  assert.deepEqual(captured[0].request,{version:1});
  assert.ok(!JSON.stringify(captured).includes('SECRET'));
});

test('refresh preserves body and key and records HTTP attempts without capturing refresh tokens',async()=>{
  storeSession({accessToken:'OLD',refreshToken:'REFRESH'}); let count=0; const captured=[];
  globalThis.fetch=async(url,options)=>{
    count++;
    if(url.includes('/token/refresh')) return Response.json({accessToken:'NEW',refreshToken:'NEXT'});
    assert.equal(options.headers['Idempotency-Key'],'stable');
    assert.equal(options.body,'{"expectedVersion":3}');
    return count===1 ? new Response(null,{status:401}) : Response.json({version:4});
  };
  const result=await request('/test',{method:'PATCH',key:'stable',body:{expectedVersion:3},observe:value=>captured.push(value)});
  assert.equal(result.version,4); assert.equal(count,3);
  assert.deepEqual(captured.map(x=>x.attempt),[1,2]);
  assert.equal(captured[0].outcome,'AUTH_REFRESH');
  assert.ok(!JSON.stringify(captured).includes(':"REFRESH"'));
});

test('network failures and empty HTTP responses are distinct',async()=>{
  const captured=[]; globalThis.fetch=async()=>{throw new TypeError('offline')};
  await assert.rejects(request('/test',{retryRead:false,observe:value=>captured.push(value)}),/Cannot reach/);
  assert.equal(captured[0].outcome,'NO_RESPONSE'); assert.equal(captured[0].status,0);
  globalThis.fetch=async()=>new Response(null,{status:204});
  assert.equal(await request('/test',{observe:value=>captured.push(value)}),null);
  assert.equal(captured[1].outcome,'EMPTY_RESPONSE');
});

test('a photo removal with no response retries once with the exact key and body', async () => {
  const attempts = [];
  globalThis.fetch = async (url, options) => {
    attempts.push({ url, method: options.method, key: options.headers['Idempotency-Key'], body: options.body });
    if (attempts.length === 1) throw new TypeError('socket closed');
    return Response.json({ version: 3 });
  };
  const path = '/item-onboarding/975/photos/photo';
  const result = await request(path, {
    method: 'DELETE', key: 'original-key', body: { expectedVersion: 2 }, retryKeyedNetworkFailure: true,
  });
  assert.deepEqual(result, { version: 3 });
  assert.deepEqual(attempts, Array(2).fill({
    url: path, method: 'DELETE', key: 'original-key', body: '{"expectedVersion":2}',
  }));
});

test('multipart and binary inspection retain metadata without file bytes',async()=>{
  const captured=[]; const body=new FormData(); body.append('expectedVersion','3');
  body.append('file',new Blob(['PRIVATE BYTES'],{type:'image/jpeg'}),'photo.jpg');
  globalThis.fetch=async()=>new Response('IMAGE BYTES',{headers:{'content-type':'image/jpeg'}});
  const result=await request('/test',{method:'POST',body,raw:true,observe:value=>captured.push(value)});
  assert.equal(await result.text(),'IMAGE BYTES');
  assert.equal(captured[0].request.multipart[1].filename,'photo.jpg');
  assert.equal(captured[0].response.bytes,11);
  assert.ok(!JSON.stringify(captured).includes('PRIVATE BYTES'));
});

test('observer failure does not change successful business request',async()=>{
  globalThis.fetch=async()=>Response.json({version:2});
  assert.deepEqual(await request('/test',{observe:()=>{throw new Error('observer failure')}}),{version:2});
});

test('a delayed refresh cannot restore a signed-out or replaced account', async () => {
  storeSession({user:{userId:'owner-a'},accessToken:'A-OLD',refreshToken:'A-REFRESH'});
  let releaseRefresh, startedRefresh;
  const refreshStarted = new Promise(resolve => { startedRefresh = resolve; });
  let businessAttempts = 0;
  globalThis.fetch = async url => {
    if (url.includes('/token/refresh')) {
      startedRefresh();
      return new Promise(resolve => { releaseRefresh = resolve; });
    }
    businessAttempts++;
    return new Response(null,{status:401});
  };
  const pending = request('/old-account-operation',{method:'POST',body:{expectedVersion:0},key:'old-key'});
  const rejected = assert.rejects(pending,/session changed/i);
  await refreshStarted;
  const replacement = {user:{userId:'owner-b'},accessToken:'B',refreshToken:'B-REFRESH'};
  storeSession(null);
  storeSession(replacement);
  releaseRefresh(Response.json({accessToken:'A-NEW',refreshToken:'A-NEXT'}));
  await rejected;
  const {session} = await import('../src/api.js');
  assert.deepEqual(session(),replacement);
  assert.equal(businessAttempts,1);
});

test('an old 401 response never retries its business request under a new sign-in', async () => {
  storeSession({user:{userId:'owner-a'},accessToken:'A',refreshToken:'A-REFRESH'});
  let releaseResponse;
  let attempts = 0;
  globalThis.fetch = async () => {
    attempts++;
    return attempts === 1 ? new Promise(resolve => { releaseResponse = resolve; }) : Response.json({accessToken:'WRONG'});
  };
  const pending = request('/old-account-operation',{method:'POST',body:{expectedVersion:0},key:'old-key'});
  const rejected = assert.rejects(pending,/session changed/i);
  const replacement = {user:{userId:'owner-b'},accessToken:'B',refreshToken:'B-REFRESH'};
  storeSession(replacement);
  releaseResponse(new Response(null,{status:401}));
  await rejected;
  const {session} = await import('../src/api.js');
  assert.deepEqual(session(),replacement);
  assert.equal(attempts,1);
});

test('same-session requests share one refresh without cancelling one another', async () => {
  storeSession({user:{userId:'owner-a'},accessToken:'OLD',refreshToken:'REFRESH'});
  let releaseRefresh, startedRefresh;
  const refreshStarted = new Promise(resolve => { startedRefresh = resolve; });
  let refreshes = 0;
  globalThis.fetch = async (url,options) => {
    if (url.includes('/token/refresh')) {
      refreshes++;
      startedRefresh();
      return new Promise(resolve => { releaseRefresh = resolve; });
    }
    return options.headers.Authorization === 'Bearer OLD'
      ? new Response(null,{status:401}) : Response.json({path:url});
  };
  const first = request('/first');
  const second = request('/second');
  await refreshStarted;
  releaseRefresh(Response.json({accessToken:'NEW',refreshToken:'NEXT'}));
  assert.deepEqual(await Promise.all([first,second]),[{path:'/first'},{path:'/second'}]);
  assert.equal(refreshes,1);
});

test('public configuration may finish across sign-in without leaving the app unconfigured', async () => {
  const {api} = await import('../src/api.js');
  let releaseResponse;
  globalThis.fetch = async () => new Promise(resolve => { releaseResponse = resolve; });
  const pending = api.configuration();
  storeSession({user:{userId:'owner'},accessToken:'TOKEN'});
  releaseResponse(Response.json({shopManagementEnabled:true}));
  assert.deepEqual(await pending,{shopManagementEnabled:true});
});

test('private successful responses are discarded after their sign-in changes', async () => {
  storeSession({user:{userId:'owner-a'},accessToken:'A'});
  let releaseResponse;
  globalThis.fetch = async () => new Promise(resolve => { releaseResponse = resolve; });
  const pending = request('/private-item');
  const rejected = assert.rejects(pending,/session changed/i);
  storeSession({user:{userId:'owner-b'},accessToken:'B'});
  releaseResponse(Response.json({privateBusinessData:'owner-a'}));
  await rejected;
});

test('transient GET failure is recorded and retried once without repeating mutations', async () => {
  const captured = [], activity = [];
  const log = event => activity.push(event.detail.status);
  window.addEventListener('merchant-api', log);
  let count = 0;
  globalThis.fetch = async () => {
    count++;
    if (count === 1) throw new TypeError('connection dropped');
    return Response.json({ recovered: true });
  };
  try {
    assert.deepEqual(await request('/capacity', { observe: entry => captured.push(entry) }), { recovered: true });
    assert.deepEqual(activity, [0, 200]);
    assert.deepEqual(captured.map(entry => [entry.attempt, entry.outcome]), [[1, 'NO_RESPONSE'], [2, 'SUCCESS']]);
    count = 0;
    await assert.rejects(request('/capacity', { method: 'PUT', body: { expectedVersion: 0 } }), /Cannot reach/);
    assert.equal(count, 1);
  } finally {
    window.removeEventListener('merchant-api', log);
  }
});

test('bad gateway reads get one retry and feature-gated responses remain ordinary errors', async () => {
  let statuses = [502, 504];
  globalThis.fetch = async () => new Response(null, { status: statuses.shift() });
  await assert.rejects(request('/catalog'), error => error.status === 504);
  assert.deepEqual(statuses, []);
  statuses = [503, 200];
  await assert.rejects(request('/catalog'), error => error.status === 503);
  assert.deepEqual(statuses, [200]);
});

test('a delayed 401 reuses the refreshed access token without rotating it again', async () => {
  storeSession({user:{userId:'owner'}, accessToken:'OLD', refreshToken:'REFRESH'});
  let releaseLateResponse, refreshes = 0;
  globalThis.fetch = async (url, options) => {
    if (url.endsWith('/token/refresh')) {
      refreshes++;
      return Response.json({accessToken:'NEW', refreshToken:'NEXT'});
    }
    if (options.headers.Authorization !== 'Bearer OLD') return Response.json({path:url});
    if (url === '/late') return new Promise(resolve => { releaseLateResponse = resolve; });
    return new Response(null,{status:401});
  };
  const late = request('/late');
  assert.deepEqual(await request('/first'), {path:'/first'});
  releaseLateResponse(new Response(null,{status:401}));
  assert.deepEqual(await late, {path:'/late'});
  assert.equal(refreshes,1);
});
