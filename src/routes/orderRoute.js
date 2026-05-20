const express = require("express");
const logger = require("../config/logger");
const Order = require("../models/order");

const router = express.Router();

//POST === save new order
router.post("/", async (req, res) => {
  try {
    const { items, totalAmount } = req.body;
    if (!items || items.length === 0) {
      logger.warn("Item is not valid");
      return res
        .status(400)
        .json({ success: false, message: "No items in order" });
    }
    const order = new Order({
      sessionId: req.session.id,
      items,
      totalAmount,
      status: "placed",
    });
    await order.save();
    logger.info(`Order saved for session: ${req.session.id}`);
    res.status(201).json({ success: true, order });
  } catch (error) {
    logger.error(`Save order error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Server error" });
  }
});

//GET === get order history for a session
router.get("/history", async (req, res) => {
  try {
    const orders = await Order.find({ sessionId: req.session.id }).sort({
      createdAt: -1,
    });
    logger.info("Gotten order history");
    res.status(200).json({ success: true, orders });
  } catch (error) {
    logger.error(`Order history failed: ${error.message}`);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

//DELETE === cancel current pending order
router.delete("/cancel", async (req, res) => {
  try {
    const cancelledOrder = await Order.findOneAndUpdate(
      { sessionId: req.session.id, status: "pending" },
      { status: "cancelled" },
      { returnDocument: true },
    );
    if (!cancelledOrder) {
      return res
        .status(404)
        .json({ success: false, message: "No active order to cancel" });
    }
    logger.info("Order cancelled");
    res
      .status(200)
      .json({
        success: true,
        message: "Order cancelled",
        order: cancelledOrder,
      });
  } catch (error) {
    logger.error(`Cancel order error: ${error.message}`);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

module.exports = router;
