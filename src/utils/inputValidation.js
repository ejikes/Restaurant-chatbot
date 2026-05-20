const MAX_INPUT_LENGTH = 200;

const validateInput = (msg) => {
  if (typeof msg !== "string") {
    return { valid: false, reason: "Invalid input type." };
  }

  const text = msg.trim().slice(0, MAX_INPUT_LENGTH);

  if (!text) {
    return { valid: false, reason: "Empty input." };
  }

  // XSS prevention
  if (/<[^>]*>/.test(text)) {
    return { valid: false, reason: "Invalid characters detected." };
  }

  // SQL injection pattern prevention
  const sqlPattern = /(['";]|--|\b(DROP|SELECT|INSERT|DELETE|UPDATE)\b)/i;
  if (sqlPattern.test(text)) {
    return { valid: false, reason: "Invalid input detected." };
  }

  if (/^\d+$/.test(text)) {
    const num = parseInt(text, 10);
    if (isNaN(num) || num < 0) {
      return { valid: false, reason: "Invalid number." };
    }
  }

  return { valid: true, text };
};

module.exports = { validateInput, MAX_INPUT_LENGTH };