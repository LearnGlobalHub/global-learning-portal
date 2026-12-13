 
/*
 GLOBAL LEARNING HUB
 DYNAMIC + MANUAL EDUCATION IMAGE DISPLAY
 Version: 2.0
*/

(() => {
  "use strict";

  const script = document.currentScript;

  if (!script) return;

  const configURL = new URL(
    "./data/education-images.json",
    script.src
  ).href;

  // Resolve image paths from the website root.
  const siteRoot = new URL("../", configURL);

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
        index: Math.max(
          0,
          Number(group.selectedIndex) || 0
        ),
        paused: false,
        timer: null
      });
    }

    return states.get(key);
  }

  function getImageURL(image) {
    return new URL(image.src, siteRoot).href;
  }

  function showImage(element, group, state) {
    if (!group.images || !group.images.length) return;

    const total = group.images.length;

    state.index = ((state.index % total) + total) % total;

    const image = group.images[state.index];
    const imageURL = getImageURL(image);

    if (element.tagName === "IMG") {
      element.src = imageURL;
      element.alt = image.alt || "Learning illustration";
    } else {
      element.style.backgroundImage =
        `url(${JSON.stringify(imageURL)})`;

      element.style.backgroundSize = "contain";
      element.style.backgroundPosition = "center";
      element.style.backgroundRepeat = "no-repeat";
    }

    element.dataset.glhCurrentImage = String(state.index);
  }

  function showGroup(key) {
    const group = getGroup(key);

    if (!group || !Array.isArray(group.images)) return;

    const state = getState(key, group);

    document
      .querySelectorAll("[data-glh-image]")
      .forEach(element => {
        if (element.getAttribute("data-glh-image") === key) {
          showImage(element, group, state);
        }
      });
  }

  function addControls(element, key, group, state) {
    if (element.dataset.glhControlsAdded === "true") return;

    const controlsRequested =
      group.controls === true ||
      element.dataset.glhControls === "true";

    if (!controlsRequested || group.images.length < 2) return;

    element.dataset.glhControlsAdded = "true";

    const controls = document.createElement("div");

    controls.className = "glh-image-controls";

    controls.innerHTML = `
      <button type="button" data-action="previous"
        aria-label="Previous image">‹</button>

      <span class="glh-image-counter" aria-live="polite"></span>

      <button type="button" data-action="next"
        aria-label="Next image">›</button>

      <button type="button" data-action="toggle"
        aria-label="Pause automatic rotation"></button>
    `;

    const style = document.createElement("style");

    style.textContent = `
      .glh-image-controls {
        display:flex;
        align-items:center;
        justify-content:center;
        gap:10px;
        margin:10px auto;
        flex-wrap:wrap;
      }

      .glh-image-controls button {
        min-width:36px;
        min-height:34px;
        padding:5px 12px;
        border:1px solid #cbd5e1;
        border-radius:9px;
        background:#ffffff;
        color:#172554;
        font-size:19px;
        cursor:pointer;
      }

      .glh-image-controls button:hover {
        background:#e0e7ff;
      }

      .glh-image-counter {
        font:13px Arial,sans-serif;
        color:#475569;
      }
    `;

    if (!document.getElementById("glh-image-controls-style")) {
      style.id = "glh-image-controls-style";
      document.head.appendChild(style);
    }

    element.insertAdjacentElement("afterend", controls);

    const previous = controls.querySelector(
      '[data-action="previous"]'
    );

    const next = controls.querySelector(
      '[data-action="next"]'
    );

    const toggle = controls.querySelector(
      '[data-action="toggle"]'
    );

    const counter = controls.querySelector(
      ".glh-image-counter"
    );

    function updateControls() {
      counter.textContent =
        `${state.index + 1} / ${group.images.length}`;

      if (group.mode === "automatic") {
        toggle.hidden = false;
        toggle.textContent = state.paused ? "▶" : "Ⅱ";
        toggle.setAttribute(
          "aria-label",
          state.paused
            ? "Resume automatic rotation"
            : "Pause automatic rotation"
        );
      } else {
        toggle.hidden = true;
      }
    }

    previous.addEventListener("click", () => {
      state.index--;
      state.paused = true;

      showGroup(key);
      updateControls();
    });

    next.addEventListener("click", () => {
      state.index++;
      state.paused = true;

      showGroup(key);
      updateControls();
    });

    toggle.addEventListener("click", () => {
      state.paused = !state.paused;

      updateControls();
    });

    updateControls();

    state.updateControls = updateControls;
  }

  function initializeGroup(key, elements, group) {
    if (!group.images || !group.images.length) return;

    const state = getState(key, group);

    showGroup(key);

    elements.forEach(element => {
      addControls(element, key, group, state);
    });

    if (group.mode !== "automatic") return;

    const interval = Math.max(
      2000,
      Number(group.rotationIntervalMs) ||
      Number(config.rotationIntervalMs) ||
      7000
    );

    if (state.timer) {
      clearInterval(state.timer);
    }

    if (group.images.length > 1) {
      state.timer = window.setInterval(() => {
        if (state.paused) return;

        state.index++;

        showGroup(key);

        if (state.updateControls) {
          state.updateControls();
        }
      }, interval);
    }
  }

  async function initialize() {
    try {
      const response = await fetch(
        configURL,
        { cache: "no-cache" }
      );

      if (!response.ok) {
        throw new Error(
          "Image configuration not found"
        );
      }

      config = await response.json();

      if (!Array.isArray(config.groups)) {
        throw new Error(
          "Invalid image configuration"
        );
      }

      const elements = [
        ...document.querySelectorAll("[data-glh-image]")
      ];

      const groupedElements = new Map();

      elements.forEach(element => {
        const key = element.getAttribute("data-glh-image");

        if (!key) return;

        if (!groupedElements.has(key)) {
          groupedElements.set(key, []);
        }

        groupedElements.get(key).push(element);
      });

      groupedElements.forEach((groupElements, key) => {
        const group = getGroup(key);

        if (group) {
          initializeGroup(key, groupElements, group);
        }
      });

      console.log(
        "Global Learning Hub image system loaded."
      );

    } catch (error) {
      console.warn(
        "Global Learning Hub image system:",
        error.message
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
