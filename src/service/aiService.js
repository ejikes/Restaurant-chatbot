require("dotenv").config();
const logger = require("../config/logger");
const menuData = require("../../menu.json");
const { OpenRouter } = require("@openrouter/sdk");

const client = new OpenRouter({
  apiKey: process.env.OPENROUTER_API_KEY,
  httpReferer: process.env.APP_URL,
  appTitle: menuData.restaurant,
});

const askOpenRouter = async (userMsg, cartSummary) => {
  try {
    const completion = await client.chat.send({
      chatRequest: {
        model: "meta-llama/llama-3.1-8b-instruct",
        messages: [
          {
            role: "system",
            content:
              `You are a friendly restaurant chatbot for ${menuData.restaurant}.` +
              `The user's current cart: ${cartSummary || "empty"}.` +
              `Reply helpfully in 1-2 sentences. If they mention food, suggest typing '1' to see the menu.`,
          },
          { role: "user", content: userMsg },
        ],
      },
    });
    return completion.choices[0].message.content;
  } catch (error) {
    logger.error(`OpenRouter error: ${JSON.stringify(error)}`);
    return "Sorry, I'm having trouble understanding. Type 1 to see the menu.";
  }
};

module.exports = { askOpenRouter };
