import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractJsonArray, validateBeats } from './gemini-cross-check.mjs';

test('extractJsonArray parses plain JSON', () => {
  const input = '[{"timestamp": 0, "onScreen": "intro"}]';
  assert.deepEqual(extractJsonArray(input), [{ timestamp: 0, onScreen: 'intro' }]);
});

test('extractJsonArray parses JSON wrapped in a markdown fence', () => {
  const input = 'Sure, here you go:\n```json\n[{"timestamp": 5}]\n```\nHope that helps!';
  assert.deepEqual(extractJsonArray(input), [{ timestamp: 5 }]);
});

test('extractJsonArray parses JSON embedded in prose without fences', () => {
  const input = 'Here is the breakdown: [{"timestamp": 1}, {"timestamp": 2}] as requested.';
  assert.deepEqual(extractJsonArray(input), [{ timestamp: 1 }, { timestamp: 2 }]);
});

test('extractJsonArray throws with the raw text when nothing parses', () => {
  assert.throws(() => extractJsonArray('not json at all'), /Could not extract/);
});

test('validateBeats accepts a well-formed array', () => {
  const beats = [{ timestamp: 0 }, { timestamp: 12.5 }];
  assert.equal(validateBeats(beats), beats);
});

test('validateBeats rejects a non-array', () => {
  assert.throws(() => validateBeats({ timestamp: 0 }), /Expected a JSON array/);
});

test('validateBeats rejects a beat missing a numeric timestamp', () => {
  assert.throws(
    () => validateBeats([{ timestamp: 0 }, { onScreen: 'no timestamp' }]),
    /non-numeric timestamp/
  );
});
