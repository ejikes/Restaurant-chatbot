const express = require("express");
const logger = require("../config/logger");
const menuData = require("../../menu.json");

const router = express.Router();

//Get route -- return the full menu
router.get("/", (req, res) => {
  try {
    res.json({
      success: true,
      restaurant: menuData.restaurant,
      menu: menuData.menu,
    });
  } catch (error) {
    logger.error(`Menu list error: ${error.message}`);
    res.status(500).json({ success: false, message: "Failed to fetch menu" });
  }
});

//Get id -- returns a single menu item by id
router.get("/:id", (req, res) => {
  try {
    const id = parseInt(req.params.id, 10); //tells JS to treat as number
    const foundItem = menuData.menu.find((item) => item.id === id);
    if (!foundItem) {
      logger.warn("Item missing");
      return res
        .status(404)
        .json({ success: false, message: "Item not found" });
    }
    res.json({ success: true, item: foundItem });
  } catch (error) {
    logger.error(`Menu item error ${error.message}`);
    res.status(500).json({ success: false, message: "Failed to fetch item" });
  }
});

module.exports = router;
