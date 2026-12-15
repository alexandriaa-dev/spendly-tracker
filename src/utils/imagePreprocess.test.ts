import test from 'node:test';
import assert from 'node:assert/strict';
import { computeScaledDimensions } from './imagePreprocess';

test('computeScaledDimensions preserves small images without upscaling', () => {
  assert.deepEqual(computeScaledDimensions(1200, 900, 1800), {
    width: 1200,
    height: 900,
    resized: false,
  });
  assert.deepEqual(computeScaledDimensions(800, 1600, 1800), {
    width: 800,
    height: 1600,
    resized: false,
  });
});

test('computeScaledDimensions scales landscape and portrait images proportionally', () => {
  assert.deepEqual(computeScaledDimensions(3600, 1800, 1800), {
    width: 1800,
    height: 900,
    resized: true,
  });
  assert.deepEqual(computeScaledDimensions(1800, 3600, 1800), {
    width: 900,
    height: 1800,
    resized: true,
  });
  assert.deepEqual(computeScaledDimensions(4000, 3000, 1800), {
    width: 1800,
    height: 1350,
    resized: true,
  });
});
