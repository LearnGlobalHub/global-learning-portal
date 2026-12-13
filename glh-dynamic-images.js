
/*
 GLOBAL LEARNING HUB
 DYNAMIC EDUCATION IMAGE DISPLAY
*/

(() => {
  "use strict";

  const script = document.currentScript;

  const configURL = new URL(
    "./data/education-images.json",
    script.src
  ).href;

  const indexes = new Map();
  let config = null;

  function findGroup(key) {
    const [role, page, panel] = key.split("|");

    return config.groups.find(group =>
      group.role === role &&
      group.page === page &&
      group.panel === panel
    );
  }

  function displayImage(element) {
    const key = element.getAttribute("data-glh-image");

    if (!key) return;

    const group = findGroup(key);

    if (!group || !group.images.length) return;

    const current = indexes.get(key) || 0;

    const image = group.images[current];

    const imageURL = new URL(
      image.src,
      configURL
    ).href;

    if (element.tagName === "IMG") {
      element.src = imageURL;
      element.alt = image.alt || "Learning illustration";
    } else {
      element.style.backgroundImage =
        `url("${imageURL}")`;

      element.style.backgroundSize = "contain";
      element.style.backgroundPosition = "center";
      element.style.backgroundRepeat = "no-repeat";
    }

    indexes.set(
      key,
      (current + 1) % group.images.length
    );
  }

  async function initialize() {
    try {
      const response = await fetch(
        configURL,
        { cache: "no-cache" }
      );

      if (!response.ok) {
        throw new Error("Image configuration not found");
      }

      config = await response.json();

      if (!Array.isArray(config.groups)) {
        throw new Error("Invalid image configuration");
      }

      const elements = [
        ...document.querySelectorAll("[data-glh-image]")
      ];

      elements.forEach(displayImage);

      const interval = Math.max(
        2000,
        Number(config.rotationIntervalMs) || 7000
      );

      const hasMultipleImages = elements.some(element => {
        const group = findGroup(
          element.getAttribute("data-glh-image")
        );

        return group && group.images.length > 1;
      });

      if (hasMultipleImages) {
        window.setInterval(() => {
          elements.forEach(displayImage);
        }, interval);
      }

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
