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
"👋 Welcome! Choose an option:\n" +
" [1]   Menu / Place order\n" +
" [97]  Cart / Current order\n" +
" [98]  History / Past orders\n" +
" [99]  Checkout / Payment\n" +
" [0]   Cancel / Clear order";


const calcTotal = (cart) =>
  cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

module.exports = { formatMenu, optionsMenu, calcTotal };