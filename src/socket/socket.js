const axios = require("axios");
const Order = require("../models/order");
const logger = require("../config/logger");
const menuData = require("../../menu.json");
const { GoogleGenerativeAI } = require("@google/generative-ai");

// Helper === formats the menu as a readable string to display
const formatMenu = () => {
  let msg = `  🍽️ ${menuData.restaurant} = Menu\n`;
  msg += "-".repeat(40) + "\n";
  menuData.menu.forEach((item) => {
    msg += `  [${item.id}] ${item.name} - ₦${item.price.toLocaleString()}\n`;
    msg += `        ${item.description}\n`;
  });
  msg += "-".repeat(40) + "\n";
  msg += "Type the item NUMBER to add it to your order.";
  return msg;
};

// Helper === format the options menu
const optionsMenu = () => {
  return (
    "👋 Welcome! Select an option:\n" +
    "  1  → Browse menu & place order\n" +
    "  97 → View current order\n" +
    "  98 → Order history\n" +
    "  99 → Checkout (pay)\n" +
    "  0  → Cancel current order"
  );
};

//Helper === calculate total from session cart
const calcTotal = (cart) => {
  return cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
};

// Helper === ask Gemini for natural reply
const askGemini = async (userMsg, cartSummary) => {
  try {
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
    const prompt = `
    You are a friendly restaurant chatbot for ${menuData.restaurant}.
    The user's current cart: ${cartSummary || "empty"}.
    The user said: '${userMsg}'.
    Reply helpfully in 1-2 sentences. if they mention food, suggest they type '1' to see the menu.
    `.trim();
    const result = await model.generateContent(prompt);
    return result.response.text();
  } catch (error) {
    logger.error(`Gemini error: ${error.message}`);
    return "Sorry, I'm having trouble understanding. Type 1 to see the menu.";
  }
};

// Main Socket Handler
const initSocket = (io, sessionMiddleware) => {
  // Share express-session with Socket.io to access req.session
  io.use((socket, next) => {
    sessionMiddleware(socket.request, socket.request.res || {}, next);
  });

  io.on("connection", (socket) => {
    const session = socket.request.session;

    // Initialize cart in session if it does not exist
    if (!session.cart) {
      session.cart = [];
      session.save();
    }

    logger.info(`User connected: ${socket.id}`);

    // Send welcome message
    socket.emit("bot-message", optionsMenu());

    // Listen for messages from the user
    socket.on("user-message", async (msg) => {
      const text = msg.trim();
      logger.info(`Message from ${socket.id}: ${text}`);

      // Command Show menu
      if (text === "1") {
        socket.emit("bot-message", formatMenu());
        return;
      }

      // Comand view current order
      if (text === "97") {
        if (!session.cart || session.cart.length === 0) {
          socket.emit(
            "bot-message",
            "🛒 Your cart is empty. Type 1 to see the menu",
          );
        } else {
          let reply = "🛒 Your current order:\n";
          session.cart.forEach((item) => {
            reply += `  •${item.name} x${item.quantity} - ₦${(item.price * item.quantity).toLocaleString()}\n`;
          });
          reply += `Total: ₦${calcTotal(session.cart).toLocaleString()}`;
          socket.emit("bot-message", reply);
        }
        return;
      }

      // Command Order history
      if (text === "98") {
        try {
          const orders = await Order.find({ sessionId: session.id })
            .sort({ createdAt: -1 })
            .limit(5);
          if (orders.length === 0) {
            socket.emit("bot-message", "No order history found");
            return;
          }
          let history = "📋 Your last orders:\n";
          orders.forEach((order, idx) => {
            history += `${idx + 1}. ${new Date(order.createdAt).toLocaleDateString()} 
            - ₦${order.totalAmount.toLocaleString()} (${order.status})\n`;
            order.items.forEach((item) => {
              history += `   •${item.name} x${item.quantity}\n`;
            });
          });
          socket.emit("bot-message", history);
        } catch (error) {
          logger.error(`History error: ${error.message}`);
          socket.emit("bot-message", "Sorry, could not fetch order history.");
        }
        return;
      }

      // Command checkout
      if (text === "99") {
        if (!session.cart || session.cart.length === 0) {
          socket.emit(
            "bot-message",
            "⚠️ No order to place. Type 1 to start ordering.",
          );
          return;
        }
        try {
          const total = calcTotal(session.cart);
          const newOrder = new Order({
            sessionId: session.id,
            items: session.cart,
            totalAmount: total,
            status: "placed",
          });
          await newOrder.save();
          logger.info(`Order placed: ${newOrder._id}`);

          // Generate Paystack payment link
          const paystackRes = await axios.post(
            "https://api.paystack.co/transaction/initialize",
            {
              amount: total * 100, // amount in kobo
              email: `guest_${session.id}@restaurant.com`,
              reference: `ORDER_${newOrder._id}`,
              metadata: { orderId: newOrder._id.toString() },
            },
            {
              headers: {
                Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
                "Content-Type": "application/json",
              },
            },
          );
          const paymentLink = paystackRes.data.data.authorization_url;

          // Clear cart
          session.cart = [];
          session.save();

          // Send responses
          socket.emit(
            "bot-message",
            `✅ Order placed! Total: ₦${total.toLocaleString()}\n\n` +
            `💳 Pay securely here:\n${paymentLink}\n\n` +
            `Order ID: ${newOrder._id}`
          );
        } catch (error) {
          logger.error(`Checkout error: ${error.message}`);
          socket.emit("bot-message", "Checkout failed. Please try again.");
        }
        return;
      }

      // Command cancel order
      if (text === "0") {
        session.cart = [];
        session.save();
        socket.emit(
          "bot-message",
          "🗑️ Order cancelled. Type 1 to start again.",
        );
        return;
      }

      // Add item by number (only if not a commandd)
      const itemNum = parseInt(text);
      const menuItem =
        !isNaN(itemNum) && menuData.menu.find((m) => m.id === itemNum);
      if (menuItem) {
        const existing = session.cart.find((c) => c.menuItemId === menuItem.id);
        if (existing) {
          existing.quantity += 1;
        } else {
          session.cart.push({
            menuItemId: menuItem.id,
            name: menuItem.name,
            price: menuItem.price,
            quantity: 1,
          });
        }
        session.save();
        socket.emit(
          "bot-message",
          `✅ Added ${menuItem.name} (₦${menuItem.price.toLocaleString()}) to your order.\n Type 97 to view cart, 99 to checkout, 0 to cancel.`,
        );
        return;
      }

      // Fallback
      const cartSummary =
        session.cart.map((i) => `${i.name} x${i.quantity}`).join(",") ||
        "empty";
      const geminiReply = await askGemini(text, cartSummary);
      socket.emit("bot-message", geminiReply);
    });
  });
};

module.exports = initSocket;
