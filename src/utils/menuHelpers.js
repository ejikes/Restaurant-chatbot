const menuData = require("../../menu.json");

const formatMenu = () => {
  let msg = `🍽️ ${menuData.restaurant} - Menu\n`;
  msg += "-".repeat(40) + "\n";
  menuData.menu.forEach((item) => {
    msg += `  [${item.id}] ${item.name} - ₦${item.price.toLocaleString()}\n`;
    msg += `        ${item.description}\n`;
  });
  msg += "-".repeat(40) + "\n";
  msg += "Type the item NUMBER to add it to your order.";
  return msg;
};

const optionsMenu = () =>
  "👋 Welcome! Select an option:\n" +
  "  1  → Browse menu & place order\n" +
  "  97 → View current order\n" +
  "  98 → Order history\n" +
  "  99 → Checkout (pay)\n" +
  "  0  → Cancel current order";

const calcTotal = (cart) =>
  cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

module.exports = { formatMenu, optionsMenu, calcTotal };