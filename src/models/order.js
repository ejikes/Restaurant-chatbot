const mongoose = require('mongoose')

const orderItemSchema = new mongoose.Schema({
    menuItemId: { type: Number, required: true },
    name: { type: String, required: true },
    price: { type: Number, required: true },
    quantity: { type: Number, required: true, default: 1, min: [1, 'Quantity must be atleast 1'] },
})

const orderSchema = new mongoose.Schema({
    sessionId: { type: String, required: true }, //links order to user
    items: [orderItemSchema], //array of subdocuments for order items
    totalAmount: { type: Number, required: true }, //sum of all items
    status: {
        type: String,
        enum: ['pending', 'placed', 'paid', 'completed', 'cancelled'],
        default: 'pending'
    },
    paymentRef: { type: String, default: null }, //payment reference
    scheduledFor: { type: Date, default: null },
},
    { timestamps: true }
)

const Order = mongoose.model('Order', orderSchema)

module.exports = Order