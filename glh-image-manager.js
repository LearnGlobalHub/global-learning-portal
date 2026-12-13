
/*
 GLOBAL LEARNING HUB
 TRANSPARENT 3D PANEL IMAGE MANAGER
 Manual + Automatic Modes
*/

(() => {
  "use strict";

  const $ = id => document.getElementById(id);

  const state = {
    images: [],
    slots: []
  };

  const roles = [
    "student",
    "faculty",
    "admin",
    "parent",
    "public"
  ];

  const pages = [
    "home",
    "login",
    "dashboard",
    "courses",
    "library",
    "exams",
    "assignments",
    "tutoring",
    "announcements",
    "profile",
    "other"
  ];

  function uid() {
    return "img-" + Date.now().toString(36) +
      "-" + Math.random().toString(36).slice(2, 7);
  }

  function safeName(name) {
    return name.normalize("NFKD")
      .replace(/[^a-zA-Z0-9._-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .toLowerCase() || "image.png";
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);
  }

  function addSlot(data = {}) {
    state.slots.push({
      id: uid(),
      role: data.role || "student",
      page: data.page || "dashboard",
      panel: data.panel || "hero",
      imageIds: data.imageIds || [],
      mode: data.mode || "automatic",
      selectedIndex: Number(data.selectedIndex) || 0,
      rotationIntervalMs:
        Number(data.rotationIntervalMs) || 7000,
      controls: data.controls !== false
    });

    renderSlots();
  }

  function renderSlots() {
    const container = $("slots");
    if (!container) return;

    container.innerHTML = "";

    if (!state.slots.length) {
      container.innerHTML =
        '<p>No panels added yet. Click Add Panel.</p>';
    }

    state.slots.forEach(slot => {
      const el = document.createElement("div");
      el.className = "slot";

      const roleOptions = roles.map(role =>
        `<option value="${role}"
          ${slot.role === role ? "selected" : ""}>
          ${role.charAt(0).toUpperCase() + role.slice(1)}
        </option>`
      ).join("");

      const pageOptions = pages.map(page =>
        `<option value="${page}"
          ${slot.page === page ? "selected" : ""}>
          ${page}
        </option>`
      ).join("");

      const imageOptions = state.images.map(img =>
        `<option value="${img.id}"
          ${slot.imageIds.includes(img.id) ? "selected" : ""}>
          ${escapeHtml(img.name)}
        </option>`
      ).join("");

      const selectedImageOptions = slot.imageIds.map((id, index) => {
        const img = state.images.find(item => item.id === id);
        if (!img) return "";

        return `<option value="${index}"
          ${index === slot.selectedIndex ? "selected" : ""}>
          ${escapeHtml(img.name)}
        </option>`;
      }).join("");

      el.innerHTML = `
        <div class="field">
          <label>Portal / Role</label>
          <select data-k="role">${roleOptions}</select>
        </div>

        <div class="field">
          <label>Page and Panel</label>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
            <select data-k="page">${pageOptions}</select>

            <input
              data-k="panel"
              value="${escapeHtml(slot.panel)}"
              placeholder="e.g. welcome-card"
            >
          </div>

          <label style="margin-top:10px">
            Select Images (multiple allowed)
          </label>

          <select data-k="images" multiple size="5">
            ${imageOptions}
          </select>
        </div>

        <div class="field">
          <label>Image Display Mode</label>

          <select data-k="mode">
            <option value="manual"
              ${slot.mode === "manual" ? "selected" : ""}>
              Manual Selection
            </option>

            <option value="automatic"
              ${slot.mode === "automatic" ? "selected" : ""}>
              Automatic Rotation
            </option>
          </select>
        </div>

        <div class="field">
          <label>Initial / Manual Image</label>

          <select data-k="selectedIndex">
            ${selectedImageOptions}
          </select>
        </div>

        <div class="field">
          <label>Automatic Rotation Interval (milliseconds)</label>

          <input
            type="number"
            min="2000"
            step="1000"
            data-k="rotationIntervalMs"
            value="${slot.rotationIntervalMs}"
          >
        </div>

        <div class="field">
          <label>
            <input
              type="checkbox"
              data-k="controls"
              ${slot.controls ? "checked" : ""}
              style="width:auto;margin-right:7px"
            >
            Show Previous / Next Controls
          </label>
        </div>

        <button class="remove" type="button">
          Remove Panel
        </button>
      `;

      el.querySelectorAll("[data-k]").forEach(control => {
        control.addEventListener("change", () => {
          const key = control.dataset.k;

          if (key === "images") {
            slot.imageIds =
              [...control.selectedOptions].map(option => option.value);

            slot.selectedIndex = 0;
            renderSlots();
            return;
          }

          if (key === "selectedIndex") {
            slot.selectedIndex = Number(control.value) || 0;
          } else if (key === "rotationIntervalMs") {
            slot.rotationIntervalMs = Math.max(
              2000,
              Number(control.value) || 7000
            );
          } else if (key === "controls") {
            slot.controls = control.checked;
          } else {
            slot[key] = control.value;
          }

          renderPreview();
        });
      });

      el.querySelector(".remove").addEventListener("click", () => {
        state.slots = state.slots.filter(
          item => item.id !== slot.id
        );

        renderSlots();
      });

      container.appendChild(el);
    });

    renderPreview();
  }

  function renderPreview() {
    const preview = $("preview");
    if (!preview) return;

    preview.innerHTML = "";

    let count = 0;

    state.slots.forEach(slot => {
      const assigned = slot.imageIds
        .map(id => state.images.find(img => img.id === id))
        .filter(Boolean);

      if (!assigned.length) return;

      const selected = assigned[
        Math.min(slot.selectedIndex, assigned.length - 1)
      ];

      const card = document.createElement("div");
      card.className = "preview-card";

      const image = document.createElement("img");
      image.src = selected.url;
      image.alt = selected.name;

      const info = document.createElement("div");
      info.textContent =
        `${slot.role} / ${slot.page} / ${slot.panel}`;

      const mode = document.createElement("small");
      mode.textContent =
        slot.mode === "automatic"
          ? "Automatic rotation"
          : "Manual selection";

      card.append(image, info, mode);
      preview.appendChild(card);

      count++;
    });

    if (!count) {
      preview.innerHTML =
        "<p>Assign images to a panel to see previews.</p>";
    }
  }

  function createManifest() {
    return {
      version: 2,
      updatedAt: new Date().toISOString(),
      rotationIntervalMs: 7000,

      groups: state.slots.map(slot => {
        const images = slot.imageIds
          .map(id => state.images.find(img => img.id === id))
          .filter(Boolean)
          .map(img => ({
            src: img.path,
            alt: img.name
          }));

        return {
          role: slot.role,
          page: slot.page,
          panel: slot.panel,
          mode: slot.mode,
          selectedIndex: slot.selectedIndex,
          rotationIntervalMs: Math.max(
            2000,
            Number(slot.rotationIntervalMs) || 7000
          ),
          controls: slot.controls,
          images
        };
      }).filter(group => group.images.length > 0)
    };
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  $("imageFiles").addEventListener("change", async event => {
    const selectedFiles = [...event.target.files];
    let added = 0;

    for (const file of selectedFiles) {
      if (!/^image\/(png|webp|jpeg)$/.test(file.type)) {
        continue;
      }

      const data = await file.arrayBuffer();

      const extension =
        file.type === "image/jpeg"
          ? "jpg"
          : file.type.split("/")[1];

      const filename =
        safeName(file.name.replace(/\.[^.]+$/, "")) +
        "-" + uid() + "." + extension;

      state.images.push({
        id: uid(),
        name: file.name,
        path: "images/3d-education/uploads/" + filename,
        data,
        url: URL.createObjectURL(file)
      });

      added++;
    }

    $("uploadStatus").textContent =
      `Added ${added} image(s). Assign them to panels below.`;

    renderSlots();
  });

  $("addSlot").addEventListener("click", () => {
    addSlot();
  });

  $("exportJson").addEventListener("click", () => {
    const manifest = createManifest();

    const blob = new Blob(
      [JSON.stringify(manifest, null, 2)],
      { type: "application/json" }
    );

    downloadBlob(blob, "education-images.json");

    $("exportStatus").textContent =
      "Image configuration downloaded.";
  });

  $("exportPackage").addEventListener("click", async () => {
    if (!state.images.length) {
      $("exportStatus").textContent =
        "Please upload at least one image first.";
      return;
    }

    if (!window.JSZip) {
      $("exportStatus").textContent =
        "ZIP library did not load. Check your internet connection.";
      return;
    }

    const zip = new JSZip();

    zip.file(
      "data/education-images.json",
      JSON.stringify(createManifest(), null, 2)
    );

    state.images.forEach(img => {
      zip.file(img.path, img.data);
    });

    zip.file(
      "README-PUBLISH.txt",
      `GLOBAL LEARNING HUB IMAGE PACKAGE

1. Extract this ZIP file.
2. Copy the images and data folders into your GitHub repository root.
3. Merge with existing folders. Do not delete existing files.
4. Commit the changes to the main branch.
5. Wait for GitHub Pages to deploy.

Manual mode:
The selected image is displayed until the visitor changes it.

Automatic mode:
Images rotate using the interval saved for that panel.

Previous / Next controls:
These are displayed when enabled in the panel settings.

The public website cannot securely write files directly into GitHub.
`
    );

    $("exportStatus").textContent =
      "Preparing your ZIP package...";

    try {
      const blob = await zip.generateAsync({
        type: "blob"
      });

      downloadBlob(
        blob,
        "glh-education-images-github-package.zip"
      );

      $("exportStatus").textContent =
        "ZIP downloaded. Follow README-PUBLISH.txt inside it.";
    } catch (error) {
      console.error(error);

      $("exportStatus").textContent =
        "Could not create ZIP. Please try again.";
    }
  });

  $("reset").addEventListener("click", () => {
    if (!confirm("Clear all current images and assignments?")) {
      return;
    }

    state.images.forEach(img => {
      URL.revokeObjectURL(img.url);
    });

    state.images = [];
    state.slots = [];

    $("imageFiles").value = "";
    $("uploadStatus").textContent = "No images selected.";

    renderSlots();
  });

  addSlot({
    role: "student",
    page: "dashboard",
    panel: "hero",
    mode: "automatic",
    rotationIntervalMs: 7000,
    controls: true
  });

})();
