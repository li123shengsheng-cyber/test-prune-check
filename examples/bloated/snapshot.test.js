'use strict';
describe('rendering', () => {
  it('matches the snapshot', () => {
    expect('<div>hi</div>').toMatchSnapshot();
  });
});
