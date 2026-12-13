
/*
 GLOBAL LEARNING HUB
 DYNAMIC TRANSPARENT EDUCATION IMAGES
 Version: 3.0
*/

(() => {
  "use strict";

  const script =
    document.currentScript ||
    document.querySelector('script[src*="glh-dynamic-images.js"]');

  if (!script) {
    console.warn("GLH image script was not found.");
    return;
  }

  // Resolve all paths from the actual script location.
  const scriptURL = new URL(script.src, document.baseURI);
  const siteRoot = new URL("./", scriptURL);
  const configURL = new URL(
    "data/education-images.json",
    siteRoot
  );

  const states = new Map();
  let config = null;

  function getGroup(key) {
    if (!config || !Array.isArray(config.groups)) return null;

    const [role, page, panel] = key.split("|");

    return config.groups.find(group =>
      group.role === role &&
      group.page === page &&
      group.panel === panel
    );
  }

  function getState(key, group) {
    if (!states.has(key)) {
      states.set(key, {
        index: Number(group.selectedIndex) || 0,
        paused: false,
        timer: null,
        controls: new Set()
      });
    }

    return states.get(key);
  }

  function getImageURL(image) {
    if (!image || !image.src) return "";

    return new URL(image.src, siteRoot).href;
  }

  function updateControls(state, group) {
    state.controls.forEach(controls => {
      const counter = controls.querySelector(
        ".glh-image-counter"
      );

      const toggle = controls.querySelector(
        '[data-action="toggle"]'
      );

      if (counter) {
        counter.textContent =
          `${state.index + 1} / ${group.images.length}`;
      }

      if (toggle && group.mode === "automatic") {
        toggle.hidden = false;
        toggle.textContent = state.paused ? "▶" : "Ⅱ";

        toggle.setAttribute(
          "aria-label",
          state.paused
            ? "Resume automatic rotation"
            : "Pause automatic rotation"
        );
      } else if (toggle) {
        toggle.hidden = true;
      }
    });
  }

  function showGroup(key) {
    const group = getGroup(key);

    if (
      !group ||
      !Array.isArray(group.images) ||
      group.images.length === 0
    ) {
      return;
    }

    const state = getState(key, group);
    const total = group.images.length;

    state.index = ((state.index % total) + total) % total;

    const image = group.images[state.index];
    const imageURL = getImageURL(image);

    if (!imageURL) return;

    document
      .querySelectorAll("[data-glh-image]")
      .forEach(element => {
        if (
          element.getAttribute("data-glh-image") !== key
        ) {
          return;
        }

        if (element.tagName === "IMG") {
          element.src = imageURL;
          element.alt =
            image.alt || "Global Learning Hub illustration";
        } else {
          element.style.backgroundImage =
            `url("${imageURL}")`;

          element.style.backgroundSize = "contain";
          element.style.backgroundPosition = "center";
          element.style.backgroundRepeat = "no-repeat";
        }

        element.dataset.glhCurrentImage =
          String(state.index);
      });

    updateControls(state, group);
  }

  function addControlStyle() {
    if (document.getElementById("glh-image-controls-style")) {
      return;
    }

    const style = document.createElement("style");
    style.id = "glh-image-controls-style";

    style.textContent = `
      .glh-image-controls {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 10px;
        margin: 10px auto;
        flex-wrap: wrap;
      }

      .glh-image-controls button {
        min-width: 36px;
        min-height: 34px;
        padding: 5px 12px;
        border: 1px solid #cbd5e1;
        border-radius: 9px;
        background: #ffffff;
        color: #172554;
        font-size: 18px;
        cursor: pointer;
      }

      .glh-image-controls button:hover {
        background: #e0e7ff;
      }

      .glh-image-counter {
        font: 13px Arial, sans-serif;
        color: #475569;
      }
    `;

    document.head.appendChild(style);
  }

  function addControls(element, key, group, state) {
    if (element.dataset.glhControlsAdded === "true") return;

    const requested =
      group.controls === true ||
      element.dataset.glhControls === "true";

    if (!requested || group.images.length < 2) return;

    addControlStyle();

    const controls = document.createElement("div");
    controls.className = "glh-image-controls";

    controls.innerHTML = `
      <button type="button" data-action="previous"
        aria-label="Previous image">‹</button>

      <span class="glh-image-counter" aria-live="polite"></span>

      <button type="button" data-action="next"
        aria-label="Next image">›</button>

      <button type="button" data-action="toggle"
        aria-label="Pause automatic rotation">Ⅱ</button>
    `;

    element.insertAdjacentElement("afterend", controls);
    element.dataset.glhControlsAdded = "true";

    state.controls.add(controls);

    controls.addEventListener("click", event => {
      const button = event.target.closest("button");

      if (!button) return;

      const action = button.dataset.action;

      if (action === "previous") {
        state.index--;
        state.paused = true;
        showGroup(key);
      }

      if (action === "next") {
        state.index++;
        state.paused = true;
        showGroup(key);
      }

      if (action === "toggle") {
        state.paused = !state.paused;
        updateControls(state, group);
      }
    });

    updateControls(state, group);
  }

  function initializeGroup(key, elements, group) {
    if (
      !Array.isArray(group.images) ||
      group.images.length === 0
    ) {
      return;
    }

    const state = getState(key, group);

    showGroup(key);

    elements.forEach(element => {
      addControls(element, key, group, state);
    });

    if (state.timer) {
      clearInterval(state.timer);
      state.timer = null;
    }

    if (
      group.mode !== "automatic" ||
      group.images.length < 2
    ) {
      return;
    }

    const interval = Math.max(
      2000,
      Number(group.rotationIntervalMs) ||
      Number(config.rotationIntervalMs) ||
      7000
    );

    state.timer = window.setInterval(() => {
      if (state.paused) return;

      state.index++;
      showGroup(key);
    }, interval);
  }

  async function initialize() {
    try {
      const response = await fetch(configURL.href, {
        cache: "no-cache"
      });

      if (!response.ok) {
        throw new Error(
          `Image configuration could not be loaded (${response.status}).`
        );
      }

      config = await response.json();

      if (!Array.isArray(config.groups)) {
        throw new Error("Invalid education-images.json format.");
      }

      const groupedElements = new Map();

      document
        .querySelectorAll("[data-glh-image]")
        .forEach(element => {
          const key = element.getAttribute("data-glh-image");

          if (!key) return;

          if (!groupedElements.has(key)) {
            groupedElements.set(key, []);
          }

          groupedElements.get(key).push(element);
        });

      groupedElements.forEach((elements, key) => {
        const group = getGroup(key);

        if (group) {
          initializeGroup(key, elements, group);
        }
      });

      console.log(
        "Global Learning Hub dynamic image system loaded.",
        configURL.href
      );

    } catch (error) {
      console.warn(
        "Global Learning Hub image system:",
        error
      );
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      initialize,
      { once: true }
    );
  } else {
    initialize();
  }

})();
