
/*
 GLOBAL LEARNING HUB
 TRANSPARENT 3D PANEL IMAGE MANAGER
 Version 3.0
 GitHub ZIP publishing + browser-side saved workspace
*/

(() => {
  "use strict";

  const $ = id => document.getElementById(id);

  const state = {
    images: [],
    slots: [],
    db: null,
    started: false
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

  const DB_NAME = "GLH_Panel_Image_Manager";
  const DB_VERSION = 1;
  const MAX_FILE_SIZE = 20 * 1024 * 1024;

  function uid() {
    return "img-" + Date.now().toString(36) +
      "-" + Math.random().toString(36).slice(2, 9);
  }

  function safeName(name) {
    return name.normalize("NFKD")
      .replace(/[^a-zA-Z0-9._-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .toLowerCase() || "image";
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

  function status(id, message) {
    const element = $(id);
    if (element) element.textContent = message;
  }

  function openDatabase() {
    return new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) {
        reject(new Error("Browser storage is unavailable."));
        return;
      }

      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;

        if (!db.objectStoreNames.contains("images")) {
          db.createObjectStore("images", { keyPath: "id" });
        }

        if (!db.objectStoreNames.contains("settings")) {
          db.createObjectStore("settings", { keyPath: "key" });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  function dbRequest(storeName, mode, action) {
    return new Promise((resolve, reject) => {
      const transaction = state.db.transaction(storeName, mode);
      const store = transaction.objectStore(storeName);
      const request = action(store);

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function saveImageRecord(image) {
    await dbRequest("images", "readwrite", store =>
      store.put({
        id: image.id,
        name: image.name,
        path: image.path,
        blob: image.blob
      })
    );
  }

  async function saveSlots() {
    if (!state.db) return;

    const slots = state.slots.map(slot => ({
      ...slot,
      imageIds: [...slot.imageIds]
    }));

    await dbRequest("settings", "readwrite", store =>
      store.put({ key: "slots", value: slots })
    );
  }

  async function restoreWorkspace() {
    const records = await dbRequest(
      "images",
      "readonly",
      store => store.getAll()
    );

    state.images = (records || []).map(record => ({
      id: record.id,
      name: record.name,
      path: record.path,
      blob: record.blob,
      url: URL.createObjectURL(record.blob)
    }));

    const saved = await dbRequest(
      "settings",
      "readonly",
      store => store.get("slots")
    );

    state.slots = Array.isArray(saved?.value)
      ? saved.value.map(slot => ({
          ...slot,
          imageIds: Array.isArray(slot.imageIds)
            ? slot.imageIds
            : [],
          selectedIndex: Number(slot.selectedIndex) || 0,
          rotationIntervalMs:
            Math.max(2000, Number(slot.rotationIntervalMs) || 7000),
          controls: slot.controls !== false
        }))
      : [];

    if (!state.slots.length) {
      state.slots.push({
        id: uid(),
        role: "student",
        page: "dashboard",
        panel: "hero",
        imageIds: [],
        mode: "automatic",
        selectedIndex: 0,
        rotationIntervalMs: 7000,
        controls: true
      });

      await saveSlots();
    }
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
        Math.max(2000, Number(data.rotationIntervalMs) || 7000),
      controls: data.controls !== false
    });

    renderSlots();
    saveSlots().catch(console.error);
  }

  function renderSlots() {
    const container = $("slots");
    if (!container) return;

    container.innerHTML = "";

    if (!state.slots.length) {
      container.innerHTML =
        "<p>No panels added yet. Click Add Panel.</p>";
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
        `<option value="${escapeHtml(img.id)}"
          ${slot.imageIds.includes(img.id) ? "selected" : ""}>
          ${escapeHtml(img.name)}
        </option>`
      ).join("");

      const assigned = slot.imageIds
        .map(id => state.images.find(img => img.id === id))
        .filter(Boolean);

      const selectedImageOptions = assigned.length
        ? assigned.map((img, index) =>
            `<option value="${index}"
              ${index === slot.selectedIndex ? "selected" : ""}>
              ${escapeHtml(img.name)}
            </option>`
          ).join("")
        : '<option value="0">Upload and assign images first</option>';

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
              maxlength="60"
            >
          </div>

          <label style="margin-top:10px">
            Assign Images (select multiple)
          </label>

          <select data-k="images" multiple size="5">
            ${imageOptions}
          </select>

          <small>
            Hold Ctrl (Windows) or Command (Mac) to select multiple images.
          </small>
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
          <label>Rotation Interval (milliseconds)</label>

          <input
            type="number"
            min="2000"
            max="120000"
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
            saveSlots().catch(console.error);
            return;
          }

          if (key === "selectedIndex") {
            slot.selectedIndex = Number(control.value) || 0;
          } else if (key === "rotationIntervalMs") {
            slot.rotationIntervalMs = Math.min(
              120000,
              Math.max(2000, Number(control.value) || 7000)
            );
          } else if (key === "controls") {
            slot.controls = control.checked;
          } else {
            slot[key] = control.value;
          }

          renderPreview();
          saveSlots().catch(console.error);
        });
      });

      el.querySelector(".remove").addEventListener("click", () => {
        if (!confirm("Remove this panel assignment?")) return;

        state.slots = state.slots.filter(item => item.id !== slot.id);

        renderSlots();
        saveSlots().catch(console.error);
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
      image.loading = "lazy";

      const info = document.createElement("div");
      info.textContent =
        `${slot.role} / ${slot.page} / ${slot.panel}`;

      const mode = document.createElement("small");
      mode.textContent =
        slot.mode === "automatic"
          ? `Automatic rotation · ${slot.rotationIntervalMs / 1000}s`
          : "Manual selection";

      card.append(image, info, mode);
      preview.appendChild(card);

      count++;
    });

    if (!count) {
      preview.innerHTML =
        "<p>Upload images and assign them to a panel to see previews.</p>";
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
          selectedIndex: Math.min(
            slot.selectedIndex,
            Math.max(0, images.length - 1)
          ),
          rotationIntervalMs: Math.min(
            120000,
            Math.max(2000, Number(slot.rotationIntervalMs) || 7000)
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

    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  async function handleImageUpload(event) {
    const selectedFiles = [...event.target.files];

    let added = 0;
    let rejected = 0;

    for (const file of selectedFiles) {
      if (!["image/png", "image/webp", "image/jpeg"].includes(file.type)) {
        rejected++;
        continue;
      }

      if (file.size > MAX_FILE_SIZE) {
        rejected++;
        continue;
      }

      const extension = file.type === "image/jpeg"
        ? "jpg"
        : file.type === "image/png"
          ? "png"
          : "webp";

      const filename =
        safeName(file.name.replace(/\.[^.]+$/, "")) +
        "-" + uid() + "." + extension;

      const image = {
        id: uid(),
        name: file.name,
        path: "images/3d-education/uploads/" + filename,
        blob: file,
        url: URL.createObjectURL(file)
      };

      try {
        await saveImageRecord(image);
        state.images.push(image);
        added++;
      } catch (error) {
        console.error("Could not save image:", error);
        URL.revokeObjectURL(image.url);
        rejected++;
      }
    }

    status(
      "uploadStatus",
      `Added ${added} image(s). ${rejected} file(s) rejected. ` +
      "Your browser workspace has been saved."
    );

    renderSlots();
    event.target.value = "";
  }

  async function exportJson() {
    const manifest = createManifest();

    const blob = new Blob(
      [JSON.stringify(manifest, null, 2)],
      { type: "application/json" }
    );

    downloadBlob(blob, "education-images.json");

    status("exportStatus", "Image configuration downloaded.");
  }

  async function exportPackage() {
    if (!state.images.length) {
      status("exportStatus", "Please upload at least one image first.");
      return;
    }

    if (!createManifest().groups.length) {
      status("exportStatus", "Assign at least one image to a panel first.");
      return;
    }

    if (!window.JSZip) {
      status(
        "exportStatus",
        "ZIP library did not load. Check your internet connection."
      );
      return;
    }

    status("exportStatus", "Preparing your GitHub ZIP package...");

    try {
      await saveSlots();

      const zip = new JSZip();
      const manifest = createManifest();

      zip.file(
        "data/education-images.json",
        JSON.stringify(manifest, null, 2)
      );

      state.images.forEach(img => {
        zip.file(img.path, img.blob);
      });

      zip.file(
        "README-PUBLISH.txt",
        `GLOBAL LEARNING HUB - TRANSPARENT 3D PANEL IMAGE PACKAGE

CONTENTS
- data/education-images.json
- images/3d-education/uploads/
- This publishing guide

PUBLISHING STEPS
1. Download and extract this ZIP file.
2. Open your Global Learning Hub GitHub repository.
3. Upload the extracted images folder and data folder.
4. Merge with the existing repository folders.
5. Do not delete your existing website files.
6. Allow the new education-images.json to replace the old version.
7. Commit the changes to the main branch.
8. Wait for GitHub Pages to deploy.

IMPORTANT
- Keep the original folder structure.
- Do not rename the uploaded image files.
- Do not upload the ZIP file itself as a replacement for your website.
- The public website cannot securely write directly into GitHub.

IMAGE DISPLAY
- Automatic mode rotates assigned images.
- Manual mode keeps the selected image.
- Previous / Next controls appear when enabled.
- Rotation interval is set separately for each panel.

PANEL IDENTIFICATION
Each image group is identified by:
role + page + panel

The matching website panel must contain the corresponding
data-glh-image attribute for the image to appear.

SUPPORTED IMAGE FORMATS
PNG, WebP and JPEG.

Generated: ${new Date().toISOString()}
`
      );

      const blob = await zip.generateAsync({
        type: "blob",
        compression: "DEFLATE",
        compressionOptions: { level: 5 }
      });

      downloadBlob(
        blob,
        "glh-education-images-github-package.zip"
      );

      status(
        "exportStatus",
        "ZIP downloaded successfully. Extract it and follow README-PUBLISH.txt."
      );
    } catch (error) {
      console.error(error);
      status(
        "exportStatus",
        "Could not create ZIP. Please try again."
      );
    }
  }

  async function resetWorkspace() {
    if (!confirm(
      "Clear all uploaded images and panel assignments from this browser?"
    )) return;

    state.images.forEach(img => URL.revokeObjectURL(img.url));

    state.images = [];
    state.slots = [];

    await dbRequest("images", "readwrite", store => store.clear());
    await dbRequest("settings", "readwrite", store => store.clear());

    $("imageFiles").value = "";

    status("uploadStatus", "Workspace cleared.");
    status("exportStatus", "");

    addSlot({
      role: "student",
      page: "dashboard",
      panel: "hero",
      mode: "automatic",
      rotationIntervalMs: 7000,
      controls: true
    });
  }

  async function start() {
    if (state.started) return;
    state.started = true;

    const requiredIds = [
      "imageFiles",
      "slots",
      "preview",
      "addSlot",
      "exportPackage",
      "exportJson",
      "reset",
      "uploadStatus",
      "exportStatus"
    ];

    const missing = requiredIds.filter(id => !$(id));

    if (missing.length) {
      console.error("GLH Image Manager: Missing HTML elements:", missing);
      return;
    }

    try {
      state.db = await openDatabase();
      await restoreWorkspace();

      status(
        "uploadStatus",
        `${state.images.length} saved image(s) restored. ` +
        "You can continue editing your panels."
      );
    } catch (error) {
      console.error(error);

      status(
        "uploadStatus",
        "Browser storage is unavailable. Keep this page open and export your ZIP before leaving."
      );

      state.slots = [{
        id: uid(),
        role: "student",
        page: "dashboard",
        panel: "hero",
        imageIds: [],
        mode: "automatic",
        selectedIndex: 0,
        rotationIntervalMs: 7000,
        controls: true
      }];
    }

    $("imageFiles").addEventListener("change", handleImageUpload);

    $("addSlot").addEventListener("click", () => {
      addSlot();
    });

    $("exportJson").addEventListener("click", exportJson);

    $("exportPackage").addEventListener("click", exportPackage);

    $("reset").addEventListener("click", () => {
      resetWorkspace().catch(error => {
        console.error(error);
        status("exportStatus", "Could not clear the workspace.");
      });
    });

    renderSlots();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }

})();
