import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canRequestAnotherCheck, photoGuidance, photoStatusLabel } from '../src/workspace/photoStatus.js';

const photo = (status, failure = null) => ({ status, failure });

test('a scan-rejected photo is labelled as rejected and offers no retry', () => {
  const rejected = photo('FAILED', 'SCAN_REJECTED');
  assert.equal(photoStatusLabel(rejected), 'Rejected by security scan');
  assert.equal(canRequestAnotherCheck(rejected), false);
  assert.match(photoGuidance(rejected), /remove it and add a different photo/i);
});

test('an operational failure such as a scan timeout can still be checked again', () => {
  const timedOut = photo('FAILED', 'SCAN_TIMEOUT');
  assert.equal(photoStatusLabel(timedOut), 'Photo could not be prepared');
  assert.equal(canRequestAnotherCheck(timedOut), true);
  assert.match(photoGuidance(timedOut), /request another check/i);
});

test('a photo waiting for its scan can be checked again, but a ready photo cannot', () => {
  assert.equal(canRequestAnotherCheck(photo('PENDING_SCAN')), true);
  assert.equal(canRequestAnotherCheck(photo('READY')), false);
  assert.equal(photoGuidance(photo('READY')), null);
  assert.equal(photoStatusLabel(photo('PENDING_SCAN')), 'Waiting for a security scan');
});
