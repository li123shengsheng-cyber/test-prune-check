'use strict';
// Deliberately bloated example — every rule should fire somewhere in this folder.
describe('messy suite', () => {
  it('test1', () => {
    expect(true).toBe(true);
  });
  it('adds numbers', () => {});
  it('adds numbers', () => {
    expect(1).toBe(1);
  });
  it.skip('skipped for now', () => {
    expect(2).toBe(2);
  });
  it.only('focused by accident', () => {
    expect(3).toBe(3);
  });
  // it('old test nobody deleted', () => { expect(4).toBe(4); });
  it('waits a long time', async () => {
    await new Promise(r => setTimeout(r, 5000));
    expect(5).toBe(5);
  });
});
