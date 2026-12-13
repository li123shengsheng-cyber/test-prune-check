'use strict';
const assert = require('node:assert');

function add(a, b) { return a + b; }

describe('add', () => {
  it('adds two positive numbers', () => {
    assert.equal(add(2, 3), 5);
  });
  it('handles negative numbers', () => {
    assert.equal(add(-1, -2), -3);
  });
  it('returns zero when both inputs are zero', () => {
    assert.equal(add(0, 0), 0);
  });
});
