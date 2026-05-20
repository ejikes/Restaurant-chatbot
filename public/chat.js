const socket = io();

const input = document.getElementById("msg");
const sendBtn = document.getElementById("send");
const messageDiv = document.getElementById("messages");

// Display a message bubble in the chat window
const addMessage = (text, sender) => {
  const div = document.createElement("div");
  div.className = `message ${sender}`; // bot or user
  // Make URLs clickable links
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const textWithLinks = text.replace(
    urlRegex,
    (url) => `<a href="${url}" target="_blank">${url}</a>`,
  );
  div.innerHTML = textWithLinks;
  messageDiv.appendChild(div);
  messageDiv.scrollTop = messageDiv.scrollHeight;
};

// Receives bot message
socket.on("bot-message", (msg) => addMessage(msg, "bot"));

// Send user message
const sendMessage = () => {
  const text = input.value.trim();
  if (!text) return;
  addMessage(text, "user");
  socket.emit("user-message", text);
  input.value = "";
};

sendBtn.addEventListener("click", sendMessage);
input.addEventListener("keypress", (e) => {
  if (e.key === "Enter") sendMessage();
});
