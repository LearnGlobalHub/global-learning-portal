 
/*
 GLOBAL LEARNING HUB
 DYNAMIC TRANSPARENT EDUCATION IMAGES
 Version: 4.0
 Supports Version 2 and Version 3 image manifests
 Dynamic panel detection + automatic rotation
*/

(() => {
  "use strict";

  if (window.GLH_DYNAMIC_IMAGES_STARTED) return;
  window.GLH_DYNAMIC_IMAGES_STARTED = true;

  const script =
    document.currentScript ||
    document.querySelector('script[src*="glh-dynamic-images.js"]');

  if (!script) {
    console.warn("GLH image script was not found.");
    return;
  }

  const scriptURL = new URL(script.src, document.baseURI);
  const siteRoot = new URL("./", scriptURL);

  const configURL = new URL(
    "data/education-images.json",
    siteRoot
  );

  const states = new Map();
  let config = null;
  let observer = null;

  function getGroup(key) {
    if (!config || !Array.isArray(config.groups)) return null;

    const parts = key.split("|");

    if (parts.length !== 3) return null;

    const [role, page, panel] = parts;

    return config.groups.find(group =>
      group.role === role &&
      group.page === page &&
      group.panel === panel
    ) || null;
  }

  function getState(key, group) {
    if (!states.has(key)) {
      states.set(key, {
        index: Math.max(
          0,
          Number(group.selectedIndex) || 0
        ),
        paused: false,
        timer: null,
        controls: new Map()
      });
    }

    return states.get(key);
  }

  function getImageURL(image) {
    if (!image || !image.src) return "";

    try {
      return new URL(image.src, siteRoot).href;
    } catch (error) {
      console.warn("Invalid image path:", image.src);
      return "";
    }
  }

  function getElements(key) {
    return [
      ...document.querySelectorAll("[data-glh-image]")
    ].filter(element =>
      element.getAttribute("data-glh-image") === key
    );
  }

  function updateControls(state, group) {
    const total = group.images.length;

    state.controls.forEach((controls, element) => {
      if (!element.isConnected || !controls.isConnected) {
        state.controls.delete(element);
        return;
      }

      const counter = controls.querySelector(
        ".glh-image-counter"
      );

      const toggle = controls.querySelector(
        '[data-action="toggle"]'
      );

      if (counter) {
        counter.textContent =
          `${state.index + 1} / ${total}`;
      }

      if (toggle) {
        toggle.hidden = group.mode !== "automatic";

        toggle.textContent =
          state.paused ? "▶" : "Ⅱ";

        toggle.setAttribute(
          "aria-label",
          state.paused
            ? "Resume automatic rotation"
            : "Pause automatic rotation"
        );
      }
    });
  }

  function showGroup(key) {
    const group = getGroup(key);

    if (
      !group ||
      !Array.isArray(group.images) ||
      group.images.length === 0
    ) return;

    const state = getState(key, group);
    const total = group.images.length;

    state.index =
      ((state.index % total) + total) % total;

    const image = group.images[state.index];
    const imageURL = getImageURL(image);

    if (!imageURL) return;

    getElements(key).forEach(element => {
      if (element.tagName === "IMG") {
        if (element.src !== imageURL) {
          element.src = imageURL;
        }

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
    if ($("glh-image-controls-style")) return;

    const style = document.createElement("style");
    style.id = "glh-image-controls-style";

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
        background:#fff;
        color:#172554;
        font-size:18px;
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

    document.head.appendChild(style);
  }

  function addControls(element, key, group, state) {
    const requested =
      group.controls === true ||
      element.dataset.glhControls === "true";

    if (!requested || group.images.length < 2) return;

    if (state.controls.has(element)) return;

    addControlStyle();

    const controls = document.createElement("div");
    controls.className = "glh-image-controls";

    controls.innerHTML = `
      <button type="button"
        data-action="previous"
        aria-label="Previous image">‹</button>

      <span class="glh-image-counter"
        aria-live="polite"></span>

      <button type="button"
        data-action="next"
        aria-label="Next image">›</button>

      <button type="button"
        data-action="toggle"
        aria-label="Pause automatic rotation">Ⅱ</button>
    `;

    element.insertAdjacentElement("afterend", controls);

    state.controls.set(element, controls);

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

  function initializeGroup(key) {
    const group = getGroup(key);

    if (
      !group ||
      !Array.isArray(group.images) ||
      group.images.length === 0
    ) return;

    const elements = getElements(key);

    if (!elements.length) return;

    const state = getState(key, group);

    showGroup(key);

    elements.forEach(element => {
      addControls(element, key, group, state);
    });

    if (
      state.timer ||
      group.mode !== "automatic" ||
      group.images.length < 2
    ) return;

    const interval = Math.min(
      120000,
      Math.max(
        2000,
        Number(group.rotationIntervalMs) ||
        Number(config.rotationIntervalMs) ||
        7000
      )
    );

    state.timer = window.setInterval(() => {
      if (state.paused) return;

      state.index++;
      showGroup(key);
    }, interval);
  }

  function scanPanels() {
    if (!config) return;

    const keys = new Set();

    document.querySelectorAll("[data-glh-image]")
      .forEach(element => {
        const key = element.getAttribute("data-glh-image");

        if (key) keys.add(key);
      });

    keys.forEach(key => initializeGroup(key));
  }

  function observeNewPanels() {
    if (!("MutationObserver" in window)) return;

    observer = new MutationObserver(records => {
      let changed = false;

      records.forEach(record => {
        if (record.type === "attributes") {
          changed = true;
        }

        record.addedNodes.forEach(node => {
          if (node.nodeType !== 1) return;

          if (
            node.matches?.("[data-glh-image]") ||
            node.querySelector?.("[data-glh-image]")
          ) {
            changed = true;
          }
        });
      });

      if (changed) scanPanels();
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["data-glh-image"]
    });
  }

  async function initialize() {
    try {
      const response = await fetch(configURL.href, {
        cache: "no-cache"
      });

      if (!response.ok) {
        throw new Error(
          `Image configuration loading failed: ${response.status}`
        );
      }

      config = await response.json();

      if (!Array.isArray(config.groups)) {
        throw new Error(
          "Invalid education-images.json format."
        );
      }

      scanPanels();
      observeNewPanels();

      console.log(
        "GLH dynamic image system Version 4.0 loaded.",
        "Groups:",
        config.groups.length
      );

    } catch (error) {
      console.error(
        "Global Learning Hub image system:",
        error
      );
    }
  }

  function $(id) {
    return document.getElementById(id);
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
