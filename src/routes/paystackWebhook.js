const crypto = require("crypto");
const express = require("express");
const Order = require("../models/order");
const logger = require("../config/logger");

const router = express.Router();

// io is passed in from server.js so we can emit to the right socket room
const initWebhook = (io) => {

  // ⚠️ IMPORTANT: This route must receive the RAW body (not JSON-parsed)
  // Make sure in server.js this route is registered BEFORE express.json() middleware
  // or use express.raw() on this route specifically (handled below)
  router.post(
    "/webhook/paystack",
    express.raw({ type: "application/json" }), // raw body for signature verification
    async (req, res) => {
      // ── 1. Verify the request is genuinely from Paystack ─────────────────
      const secret = process.env.PAYSTACK_SECRET_KEY;
      const signature = req.headers["x-paystack-signature"];

      if (!signature) {
        logger.warn("Webhook received with no Paystack signature");
        return res.status(400).send("Missing signature");
      }

      const hash = crypto
        .createHmac("sha512", secret)
        .update(req.body) // req.body is raw Buffer here
        .digest("hex");

      if (hash !== signature) {
        logger.warn("Webhook signature mismatch — possible spoofed request");
        return res.status(401).send("Invalid signature");
      }

      // ── 2. Parse and handle the event ────────────────────────────────────
      let event;
      try {
        event = JSON.parse(req.body.toString());
      } catch (err) {
        logger.error("Webhook body parse error");
        return res.status(400).send("Invalid JSON");
      }

      // Always respond 200 to Paystack immediately (they retry on non-200)
      res.sendStatus(200);

      // ── 3. Handle charge.success event ───────────────────────────────────
      if (event.event === "charge.success") {
        const { reference, metadata, amount } = event.data;

        logger.info(`Payment confirmed: ${reference}`);

        try {
          // Find the order — reference format is ORDER_<mongoId>
          const order = await Order.findOneAndUpdate(
            { _id: reference.replace("ORDER_", ""), status: "pending" },
            { status: "paid", paidAt: new Date() },
            { returnDocument: true }
          );

          if (!order) {
            logger.warn(`Webhook: order not found or already updated for ref ${reference}`);
            return;
          }

          logger.info(`Order ${order._id} marked as paid`);

          // ── 4. Notify the user's chatbot via their session room ───────────
          const sessionId = metadata?.sessionId;
          if (sessionId) {
            const amountPaid = (amount / 100).toLocaleString("en-NG", {
              style: "currency",
              currency: "NGN",
            });

            let receiptMsg =
              `🎉 Payment confirmed! Thank you for your order.\n\n` +
              `📋 Order Summary:\n`;

            order.items.forEach((item) => {
              receiptMsg += `  • ${item.name} x${item.quantity} - ₦${(item.price * item.quantity).toLocaleString()}\n`;
            });

            receiptMsg +=
              `\nTotal Paid: ${amountPaid}\n` +
              `Order ID: ${order._id}\n` +
              `Status: ✅ Paid\n\n` +
              `Your order is being prepared and we'll be delivered to you! Type 1 to order again.`;

            io.to(sessionId).emit("bot-message", receiptMsg);
            logger.info(`Payment notification sent to session: ${sessionId}`);
          } else {
            logger.warn(`Webhook: no sessionId in metadata for order ${order._id}`);
          }
        } catch (error) {
          logger.error(`Webhook processing error: ${error.message}`);
        }
      }
    }
  );

  return router;
};

module.exports = initWebhook;