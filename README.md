# 🍽️ Mama Put – AI Restaurant Chatbot

A real‑time restaurant chatbot with order management, AI fallback (OpenRouter), payment integration (Paystack), order scheduling, and full session persistence using Redis + MongoDB.

## Features

- 🗣️ Real‑time chat with Socket.IO
- 📋 Browse menu and add items to cart
- 🛒 View current order, order history
- 💳 Checkout with Paystack payment link
- 📅 Schedule orders for a future date/time
- 🤖 AI fallback (Llama 3 via OpenRouter) for natural language
- 🔒 Session management with Redis
- 🧩 Modular code structure

## Tech Stack

- **Backend**: Node.js, Express, Socket.IO
- **Database**: MongoDB (orders), Redis (sessions)
- **AI**: OpenRouter (Llama 3.1 8B)
- **Payments**: Paystack API
- **Frontend**: HTML, CSS, vanilla JS

## Installation

1. Clone the repository  
   `git clone ...`

2. Install dependencies  
   `npm install`

3. Create `.env` file (see `.env.example`)

4. Start Redis (local or cloud). For local: `redis-server`

5. Run the server  
   `npm run dev`

6. Open `http://localhost:3000`

## Environment Variables

See `.env.example` for required variables.

## Deployment

Deploy to Render, Railway, or any Node.js hosting:

- Set all environment variables in the hosting dashboard.
- Ensure Redis is accessible (use Upstash for free cloud Redis).
- Paystack webhook URL must be your public URL + `/api/webhook/paystack`.

## License

MIT