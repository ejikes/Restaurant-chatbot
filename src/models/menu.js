const mongoose = require("mongoose");

const menuSchema = new mongoose.Schema(
    {
        name: { type: String, required: true },
        description: { type: String, default: "" },
        price: { type: Number },
        category: { type: String },
        available: { type: Boolean, default: true },
    },
    { timestamps: true },
);

const Menu = mongoose.model("Menu", menuSchema);

module.exports = Menu;
