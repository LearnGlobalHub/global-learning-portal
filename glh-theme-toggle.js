
/* GLOBAL LEARNING HUB - DAY / NIGHT TOGGLE */

(function () {
  "use strict";

  function initGLHTheme() {
    const group = document.querySelector(".login-buttons");

    if (!group || document.getElementById("glhThemeToggle")) return;

    const style = document.createElement("style");

    style.textContent = `
      #glhThemeToggle {
        width: 38px;
        height: 38px;
        min-width: 38px;
        border-radius: 50%;
        border: 1px solid #cbd5e1;
        background: #ffffff;
        color: #1e40af;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 19px;
        cursor: pointer;
        margin-left: 8px;
        padding: 0;
        box-shadow: 0 2px 7px rgba(0,0,0,.15);
      }

      #glhThemeToggle:hover {
        transform: scale(1.08);
      }

      body[data-glh-theme="night"] {
        background: #0f172a !important;
        color: #e2e8f0 !important;
      }

      body[data-glh-theme="night"] header {
        background: linear-gradient(120deg,#172554,#312e81) !important;
      }

      body[data-glh-theme="night"] .nav-links a,
      body[data-glh-theme="night"] .logo-title {
        color: #ffffff !important;
      }

      body[data-glh-theme="night"] .hero {
        background: linear-gradient(135deg,#172554,#1e293b) !important;
      }

      body[data-glh-theme="night"] .hero-content,
      body[data-glh-theme="night"] .hero-card {
        background: #1e293b !important;
        color: #ffffff !important;
      }

      body[data-glh-theme="night"] .hero-content h1,
      body[data-glh-theme="night"] .hero-content p,
      body[data-glh-theme="night"] .hero-card h3 {
        color: #ffffff !important;
      }

      @media(max-width:560px) {
        #glhThemeToggle {
          width: 36px;
          height: 36px;
          min-width: 36px;
          margin: 0 0 0 5px;
        }
      }
    `;

    document.head.appendChild(style);

    const button = document.createElement("button");
    button.id = "glhThemeToggle";
    button.type = "button";
    button.setAttribute("aria-label", "Switch theme");

    const elearn = group.querySelector(".eregister-btn");

    if (elearn) {
      elearn.insertAdjacentElement("afterend", button);
    } else {
      group.appendChild(button);
    }

    function setTheme(theme) {
      const night = theme === "night";

      document.body.dataset.glhTheme = night ? "night" : "day";
      button.textContent = night ? "☀️" : "🌙";
      button.title = night ? "Switch to Day Mode" : "Switch to Night Mode";
      button.setAttribute("aria-pressed", String(night));
    }

    let savedTheme = "day";

    try {
      savedTheme = localStorage.getItem("glh-theme") || "day";
    } catch (error) {}

    setTheme(savedTheme);

    button.addEventListener("click", function () {
      const next =
        document.body.dataset.glhTheme === "night" ? "day" : "night";

      setTheme(next);

      try {
        localStorage.setItem("glh-theme", next);
      } catch (error) {}
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initGLHTheme);
  } else {
    initGLHTheme();
  }
})();
