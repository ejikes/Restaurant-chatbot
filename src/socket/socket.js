require("dotenv").config();
const axios = require("axios");
const Order = require("../models/order");
const logger = require("../config/logger");
const menuData = require("../../menu.json");
const { askOpenRouter } = require("../service/aiService");
const { validateInput } = require("../utils/inputValidation");
const { formatScheduleDate } = require("../utils/dateHelpers");
const { formatMenu, optionsMenu, calcTotal } = require("../utils/menuHelpers");
const {
  COMMANDS,
  MAX_AI_CALLS,
  MAX_CART_ITEMS,
} = require("../config/constants");

const initSocket = (io, sessionMiddleware) => {
  io.use((socket, next) => {
    sessionMiddleware(socket.request, socket.request.res || {}, next);
  });

  io.use((socket, next) => {
    if (!socket.request.session) {
      return next(new Error("Unauthorized: no session"));
    }
    next();
  });

  io.on("connection", (socket) => {
    const session = socket.request.session;
    socket.join(session.id);
    logger.info(`User connected: ${socket.id} | Session: ${session.id}`);

    if (!session.cart) session.cart = [];
    if (!session.aiCallCount) session.aiCallCount = 0;
    session.save();

    socket.emit("bot-message", optionsMenu());

    socket.on("user-message", async (msg) => {
      const validation = validateInput(msg);
      if (!validation.valid) {
        logger.warn(`Invalid input from ${socket.id}: ${validation.reason}`);
        socket.emit(
          "bot-message",
          "⚠️ Invalid input. Please type a number or a message.",
        );
        return;
      }
      const text = validation.text;
      logger.info(`Message from ${socket.id}: ${text}`);

      // ─── scheduling state ─────────────────────────────────────────────
      if (session.awaitingSchedule) {
        let scheduledDate = null;
        if (text.toLowerCase() === "now") {
          scheduledDate = new Date();
        } else {
          const parsed = new Date(text);
          if (!isNaN(parsed.getTime()) && parsed > new Date()) {
            scheduledDate = parsed;
          } else {
            socket.emit(
              "bot-message",
              "❌ Invalid date/time. Please use 'now' or a future date/time (e.g., '2025-12-31 18:00').",
            );
            return;
          }
        }

        session.pendingOrder.scheduledFor = scheduledDate;
        session.awaitingSchedule = false;
        session.save();

        const { pendingOrder } = session;
        const total = pendingOrder.total;

        try {
          const newOrder = new Order({
            sessionId: session.id,
            items: pendingOrder.items,
            totalAmount: total,
            status: "pending",
            scheduledFor: pendingOrder.scheduledFor,
          });
          await newOrder.save();
          logger.info(
            `Order created (pending): ${newOrder._id} | Scheduled: ${pendingOrder.scheduledFor}`,
          );

          const paystackRes = await axios.post(
            "https://api.paystack.co/transaction/initialize",
            {
              amount: total * 100,
              email: `order_${newOrder._id}@${process.env.APP_DOMAIN || "restaurant.com"}`,
              reference: `ORDER_${newOrder._id}`,
              metadata: {
                orderId: newOrder._id.toString(),
                sessionId: session.id,
              },
            },
            {
              headers: {
                Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
                "Content-Type": "application/json",
              },
            },
          );

          if (!paystackRes.data?.data?.authorization_url) {
            logger.error("Paystack did not return a payment URL");
            socket.emit(
              "bot-message",
              "⚠️ Payment setup failed. Please try again.",
            );
            return;
          }

          const paymentLink = paystackRes.data.data.authorization_url;
          const scheduleMsg =
            scheduledDate.getTime() !== new Date().getTime()
              ? `\n📅 Scheduled for: ${formatScheduleDate(scheduledDate)}`
              : "";

          socket.emit(
            "bot-message",
            `✅ Order placed!\nTotal: ₦${total.toLocaleString()}${scheduleMsg}\n\n` +
              `💳 Complete your payment here:\n${paymentLink}\n\n` +
              `Order ID: ${newOrder._id}\nWe'll notify you here once payment is confirmed. 🔔`,
          );

          session.cart = [];
          delete session.pendingOrder;
          session.save();
        } catch (error) {
          logger.error(`Checkout error: ${error.message}`);
          socket.emit("bot-message", "Checkout failed. Please try again.");
        }
        return;
      }

      // ─── command handling ────────────────────────────────────────────
      if (text === "1") {
        socket.emit("bot-message", formatMenu());
        return;
      }

      if (text === "97") {
        if (!session.cart || session.cart.length === 0) {
          socket.emit(
            "bot-message",
            "🛒 Your cart is empty. Type 1 to see the menu.",
          );
          return;
        }
        let reply = "🛒 Your current order:\n";
        session.cart.forEach((item) => {
          reply += `  • ${item.name} x${item.quantity} - ₦${(item.price * item.quantity).toLocaleString()}\n`;
        });
        reply += `Total: ₦${calcTotal(session.cart).toLocaleString()}`;
        socket.emit("bot-message", reply);
        return;
      }

      if (text === "98") {
        try {
          const orders = await Order.find({ sessionId: session.id })
            .sort({ createdAt: -1 })
            .limit(5);
          if (orders.length === 0) {
            socket.emit("bot-message", "No order history found.");
            return;
          }
          let history = "📋 Your last orders:\n";
          orders.forEach((order, idx) => {
            history += `${idx + 1}. ${new Date(order.createdAt).toLocaleDateString()} - ₦${order.totalAmount.toLocaleString()} (${order.status})`;
            if (order.scheduledFor) {
              history += ` 📅 Scheduled: ${formatScheduleDate(order.scheduledFor)}`;
            }
            history += `\n`;
            order.items.forEach((item) => {
              history += `   • ${item.name} x${item.quantity}\n`;
            });
          });
          socket.emit("bot-message", history);
        } catch (error) {
          logger.error(`History error: ${error.message}`);
          socket.emit("bot-message", "Sorry, could not fetch order history.");
        }
        return;
      }

      if (text === "99") {
        if (!session.cart || session.cart.length === 0) {
          socket.emit(
            "bot-message",
            "⚠️ No items in cart. Type 1 to start ordering.",
          );
          return;
        }
        const total = calcTotal(session.cart);
        session.pendingOrder = { items: session.cart, total };
        session.awaitingSchedule = true;
        session.save();
        socket.emit(
          "bot-message",
          "📅 *Schedule Your Order*\n\n" +
            "Do you want your order now or later?\n\n" +
            "▸ Type `now` – Immediate delivery/pickup\n" +
            "▸ Type a date/time – Future schedule\n\n" +
            "📌 *Examples:*\n" +
            "  • `tomorrow 2pm`\n" +
            "  • `2025-12-31 18:00`\n" +
            "  • `June 1, 2025 09:30`\n\n" +
            "👉 Just type `now` or your preferred date/time.",
        );
        return;
      }

      if (text === "0") {
        session.cart = [];
        session.save();
        socket.emit(
          "bot-message",
          "🗑️ Order cancelled. Type 1 to start again.",
        );
        return;
      }

      // ─── add item by number ──────────────────────────────────────────
      const itemNum = parseInt(text);
      const menuItem =
        !isNaN(itemNum) && menuData.menu.find((m) => m.id === itemNum);
      if (menuItem) {
        const totalItems = session.cart.reduce((sum, i) => sum + i.quantity, 0);
        if (totalItems >= MAX_CART_ITEMS) {
          socket.emit(
            "bot-message",
            `⚠️ Cart limit reached (max ${MAX_CART_ITEMS} items). Type 99 to checkout or 0 to cancel.`,
          );
          return;
        }
        const existing = session.cart.find((c) => c.menuItemId === menuItem.id);
        if (existing) existing.quantity += 1;
        else {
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
          `✅ Added ${menuItem.name} (₦${menuItem.price.toLocaleString()}) to your order.\n` +
            `Type 97 to view cart | 99 to checkout | 0 to cancel.`,
        );
        return;
      }

      // ─── AI fallback with rate limiting ──────────────────────────────
      if (session.aiCallCount >= MAX_AI_CALLS) {
        socket.emit(
          "bot-message",
          "Type 1 to see the menu, or 99 to checkout.",
        );
        return;
      }
      session.aiCallCount += 1;
      session.save();
      const cartSummary =
        session.cart.map((i) => `${i.name} x${i.quantity}`).join(", ") ||
        "empty";
      const aiReply = await askOpenRouter(text, cartSummary);
      socket.emit("bot-message", aiReply);
    });

    socket.on("disconnect", () => {
      logger.info(`User disconnected: ${socket.id}`);
    });
  });
};

module.exports = { initSocket };
