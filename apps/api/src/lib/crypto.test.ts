import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decryptString, encryptString } from './crypto.js';

// Two distinct 32-byte (64 hex char) keys.
const KEY = '71ff0ef4627254bbf294cde29afd3c13112f3c2fe22db0cd876b14a0eda0237e';
const OTHER_KEY = '00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff';

test('round-trips plaintext, including unicode', () => {
  for (const text of ['Hello, how are you?', 'línea con acento — 日本語 — 😊', '']) {
    assert.equal(decryptString(encryptString(text, KEY), KEY), text);
  }
});

test('ciphertext does not contain the plaintext and is non-deterministic', () => {
  const text = 'I have been feeling anxious lately';
  const a = encryptString(text, KEY);
  const b = encryptString(text, KEY);
  assert.ok(!a.includes(text));
  assert.notEqual(a, b); // random IV per encryption
  // Both still decrypt back to the same plaintext.
  assert.equal(decryptString(a, KEY), text);
  assert.equal(decryptString(b, KEY), text);
});

test('decryption with the wrong key fails', () => {
  const payload = encryptString('secret note', KEY);
  assert.throws(() => decryptString(payload, OTHER_KEY));
});

test('tampered ciphertext fails authentication', () => {
  const payload = encryptString('secret note', KEY);
  const [iv, tag, ct] = payload.split(':');
  // Flip a byte in the ciphertext.
  const buf = Buffer.from(ct!, 'base64');
  buf[0] = buf[0]! ^ 0xff;
  const tampered = [iv, tag, buf.toString('base64')].join(':');
  assert.throws(() => decryptString(tampered, KEY));
});

test('malformed payloads are rejected', () => {
  assert.throws(() => decryptString('not-a-valid-payload', KEY));
});
