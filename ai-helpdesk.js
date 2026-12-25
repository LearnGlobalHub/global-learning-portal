 
/**
 * GLOBAL LEARNING HUB
 * AI HELP DESK - FRONTEND
 * Backend: Cloudflare Worker + Gemini
 * Version: 1.3
 */

(() => {
  "use strict";

  const API_URL =
    "https://glh-ai-helpdesk.jeeclassroom.workers.dev/chat";

  const HISTORY_LIMIT = 12;
  const REQUEST_TIMEOUT = 45000;

  // Prevent duplicate installation
  if (document.getElementById("glh-ai-helpdesk")) return;

  // Load CSS
  if (!document.querySelector("[data-glh-helpdesk-css]")) {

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

  // Create Help Desk
  const container = document.createElement("div");

  container.id = "glh-ai-helpdesk";

  container.innerHTML = `
    <button id="glh-helpdesk-toggle"
      type="button"
      aria-label="Open AI Help Desk"
      aria-expanded="false"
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
        aria-live="polite"
        aria-atomic="false">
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

  // Elements
  const toggle = document.getElementById("glh-helpdesk-toggle");
  const close = document.getElementById("glh-helpdesk-close");
  const chatWindow = document.getElementById("glh-helpdesk-window");
  const messages = document.getElementById("glh-helpdesk-messages");
  const form = document.getElementById("glh-helpdesk-form");
  const input = document.getElementById("glh-helpdesk-input");
  const send = document.getElementById("glh-helpdesk-send");

  let history = [];
  let isSending = false;

  // Display messages safely
  function addMessage(text, sender) {

    const message = document.createElement("div");

    message.className =
      "glh-message " +
      (sender === "user"
        ? "glh-user-message"
        : "glh-bot-message");

    message.textContent = String(text);

    messages.appendChild(message);

    messages.scrollTop = messages.scrollHeight;

    return message;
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

  // Extract AI response
  function getReply(data) {

    if (typeof data === "string" && data.trim()) {
      return data.trim();
    }

    if (!data || typeof data !== "object") {
      throw new Error("Invalid response received from the AI server.");
    }

    // Common Worker response formats
    const possibleReplies = [
      data.reply,
      data.response,
      data.text,
      data.answer,
      data.output,
      data.result?.reply,
      data.result?.response,
      data.result?.text,
      data.data?.reply,
      data.data?.response,
      data.data?.text,
      data.data?.answer
    ];

    for (const reply of possibleReplies) {
      if (typeof reply === "string" && reply.trim()) {
        return reply.trim();
      }
    }

    // Gemini response format
    const parts =
      data.candidates?.[0]?.content?.parts;

    if (Array.isArray(parts)) {

      const text = parts
        .map(part => part.text || "")
        .filter(Boolean)
        .join("\n");

      if (text.trim()) return text.trim();
    }

    throw new Error(
      data.error ||
      data.message ||
      data.details ||
      "The AI server returned no readable answer."
    );
  }

  // Communicate with Cloudflare Worker
  async function askAI(question) {

    const controller = new AbortController();

    const timeout = setTimeout(
      () => controller.abort(),
      REQUEST_TIMEOUT
    );

    try {

      const response = await fetch(API_URL, {

        method: "POST",

        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json"
        },

        body: JSON.stringify({

          message: question,

          history: history

        }),

        signal: controller.signal

      });

      const responseText = await response.text();

      let data;

      try {
        data = JSON.parse(responseText);
      } catch (error) {

        console.error(
          "GLH AI: Invalid JSON response:",
          responseText
        );

        throw new Error(
          "Server returned an invalid response. HTTP " +
          response.status
        );
      }

      console.log(
        "GLH AI Server Status:",
        response.status
      );

      if (!response.ok) {

        throw new Error(
          data.error ||
          data.message ||
          "Server error: HTTP " + response.status
        );
      }

      if (data.success === false) {

        throw new Error(
          data.error ||
          data.message ||
          "AI request was unsuccessful."
        );
      }

      return getReply(data);

    } catch (error) {

      if (error.name === "AbortError") {
        throw new Error(
          "Request timed out. Please try again."
        );
      }

      if (error instanceof TypeError) {

        console.error(
          "GLH AI network/CORS error:",
          error
        );

        throw new Error(
          "Network or CORS connection failed. Check Cloudflare Worker settings."
        );
      }

      throw error;

    } finally {

      clearTimeout(timeout);

    }
  }

  // Submit question
  form.addEventListener("submit", async (event) => {

    event.preventDefault();

    const question = input.value.trim();

    if (!question || isSending) return;

    isSending = true;

    send.disabled = true;
    input.disabled = true;

    addMessage(question, "user");

    input.value = "";

    // Show typing indicator
    const typing = addMessage(
      "Thinking...",
      "bot"
    );

    try {

      const answer = await askAI(question);

      typing.remove();

      addMessage(answer, "bot");

      // Update conversation history
      history.push(
        {
          role: "user",
          text: question
        },
        {
          role: "assistant",
          text: answer
        }
      );

      history = history.slice(-HISTORY_LIMIT);

    } catch (error) {

      typing.remove();

      console.error(
        "GLOBAL LEARNING HUB AI HELP DESK ERROR:",
        error
      );

      addMessage(
        "Sorry, I could not connect to the AI Help Desk. Please try again in a moment.",
        "bot"
      );

    } finally {

      isSending = false;

      send.disabled = false;
      input.disabled = false;

      input.focus();

    }

  });

  console.log(
    "Global Learning Hub AI Help Desk v1.3 initialized."
  );

})();
