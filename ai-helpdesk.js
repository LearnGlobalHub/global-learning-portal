
/**
 * GLOBAL LEARNING HUB
 * AI HELP DESK - Frontend
 * Backend: Cloudflare Worker + Gemini
 */

(() => {
  "use strict";

  const API_URL =
    "https://glh-ai-helpdesk.jeeclassroom.workers.dev/chat";

  const HISTORY_LIMIT = 12;

  // Prevent duplicate installation
  if (document.getElementById("glh-ai-helpdesk")) return;

  // Load separate CSS file
  if (!document.querySelector('[data-glh-helpdesk-css]')) {
    const scriptElement =
      document.currentScript ||
      document.querySelector('script[src*="ai-helpdesk.js"]');

    const cssLink = document.createElement("link");
    cssLink.rel = "stylesheet";
    cssLink.href = scriptElement
      ? new URL("./ai-helpdesk.css", scriptElement.src).href
      : "./ai-helpdesk.css";
    cssLink.dataset.glhHelpdeskCss = "true";
    document.head.appendChild(cssLink);
  }

  // Create Help Desk interface
  const container = document.createElement("div");
  container.id = "glh-ai-helpdesk";

  container.innerHTML = `
    <button id="glh-helpdesk-toggle"
      type="button"
      aria-label="Open AI Help Desk"
      title="AI Help Desk">
      💬
    </button>

    <section id="glh-helpdesk-window"
      role="dialog"
      aria-label="Global Learning Hub AI Help Desk">

      <header id="glh-helpdesk-header">
        <div>
          <strong>Global Learning Hub</strong>
          <small>AI Help Desk • Online assistance</small>
        </div>
        <button id="glh-helpdesk-close"
          type="button"
          aria-label="Close Help Desk">×</button>
      </header>

      <div id="glh-helpdesk-messages"
        aria-live="polite">
      </div>

      <form id="glh-helpdesk-form">
        <input
          id="glh-helpdesk-input"
          type="text"
          placeholder="Ask your question..."
          autocomplete="off"
          aria-label="Type your question"
          required
        />
        <button id="glh-helpdesk-send"
          type="submit"
          aria-label="Send message">➤</button>
      </form>

      <div id="glh-helpdesk-footer">
        Powered by Global Learning Hub AI
      </div>
    </section>
  `;

  document.body.appendChild(container);

  const toggle = document.getElementById("glh-helpdesk-toggle");
  const close = document.getElementById("glh-helpdesk-close");
  const chatWindow = document.getElementById("glh-helpdesk-window");
  const messages = document.getElementById("glh-helpdesk-messages");
  const form = document.getElementById("glh-helpdesk-form");
  const input = document.getElementById("glh-helpdesk-input");
  const send = document.getElementById("glh-helpdesk-send");

  let history = [];
  let isSending = false;

  // Display a message safely
  function addMessage(text, sender) {
    const message = document.createElement("div");

    message.className =
      "glh-message " +
      (sender === "user"
        ? "glh-user-message"
        : "glh-bot-message");

    message.textContent = text;
    messages.appendChild(message);

    messages.scrollTop = messages.scrollHeight;
  }

  // Open chat
  function openChat() {
    chatWindow.classList.add("glh-open");
    toggle.setAttribute("aria-expanded", "true");
    input.focus();
  }

  // Close chat
  function closeChat() {
    chatWindow.classList.remove("glh-open");
    toggle.setAttribute("aria-expanded", "false");
  }

  toggle.addEventListener("click", () => {
    if (chatWindow.classList.contains("glh-open")) {
      closeChat();
    } else {
      openChat();
    }
  });

  close.addEventListener("click", closeChat);

  // Initial greeting
  addMessage(
    "Hello! Welcome to Global Learning Hub. How can I help you today?",
    "bot"
  );

  // Extract reply from supported Worker response formats
  function getReply(data) {
    if (typeof data === "string") return data;

    if (data && typeof data.reply === "string") return data.reply;
    if (data && typeof data.response === "string") return data.response;
    if (data && typeof data.text === "string") return data.text;

    const candidateText =
      data?.candidates?.[0]?.content?.parts
        ?.map(part => part.text || "")
        .join("\n");

    if (candidateText) return candidateText;

    throw new Error(
      data?.error || data?.message || "The AI did not return a response."
    );
  }

  // Send question to Cloudflare Worker
  async function askAI(question) {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        message: question,
        history: history
      })
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok || data.success === false) {
      throw new Error(
        data.error || data.message || "Unable to contact the AI Help Desk."
      );
    }

    return getReply(data);
  }

  // Handle form submission
  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const question = input.value.trim();

    if (!question || isSending) return;

    isSending = true;
    send.disabled = true;
    input.disabled = true;

    addMessage(question, "user");
    input.value = "";

    history.push({
      role: "user",
      text: question
    });

    const typing = document.createElement("div");
    typing.className = "glh-message glh-bot-message";
    typing.textContent = "Thinking...";
    messages.appendChild(typing);

    messages.scrollTop = messages.scrollHeight;

    try {
      const answer = await askAI(question);

      typing.remove();
      addMessage(answer, "bot");

      history.push({
        role: "assistant",
        text: answer
      });

      // Keep recent conversation only
      history = history.slice(-HISTORY_LIMIT);

    } catch (error) {
      typing.remove();

      addMessage(
        "Sorry, I could not connect to the AI Help Desk. Please try again in a moment.",
        "bot"
      );

      console.error("GLH AI Help Desk:", error);

    } finally {
      isSending = false;
      send.disabled = false;
      input.disabled = false;
      input.focus();
    }
  });

})();
