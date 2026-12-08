const test = require('node:test');
const assert = require('node:assert/strict');
const { selectMerchandise, toMoneyString } = require('../src/utils/merchandise');

const rules = [
  { min_quantity: 3, merch_name: 'Bookmark', stock: 100 },
  { min_quantity: 5, merch_name: 'Tote bag', stock: 100 }
];

test('merchandise selects only the highest eligible threshold', () => {
  assert.equal(selectMerchandise(2, rules), null);
  assert.equal(selectMerchandise(3, rules).merch_name, 'Bookmark');
  assert.equal(selectMerchandise(5, rules).merch_name, 'Tote bag');
  assert.equal(selectMerchandise(8, rules).merch_name, 'Tote bag');
  assert.equal(selectMerchandise(8, [{ ...rules[1], stock: 0 }, rules[0]]), null);
});

test('money amounts are formatted to two decimal places', () => {
  assert.equal(toMoneyString(12345), '123.45');
  assert.equal(toMoneyString(0), '0.00');
});
