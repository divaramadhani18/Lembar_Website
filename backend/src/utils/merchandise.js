function selectMerchandise(totalQuantity, rules) {
  const selected = rules
    .filter((rule) => totalQuantity >= Number(rule.min_quantity))
    .sort((a, b) => Number(b.min_quantity) - Number(a.min_quantity))[0] || null;
  return selected && Number(selected.stock) > 0 ? selected : null;
}

function toMoneyString(cents) {
  return (cents / 100).toFixed(2);
}

module.exports = { selectMerchandise, toMoneyString };
