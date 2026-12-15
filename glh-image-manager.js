
/*
 GLOBAL LEARNING HUB
 TRANSPARENT 3D PANEL IMAGE MANAGER
 Version 4.1
 Improved browser storage + panel assignment
 Explicit image saving + GitHub ZIP publishing
*/

(() => {
  "use strict";

  const $ = id => document.getElementById(id);

  const state = {
    images: [],
    pendingFiles: [],
    slots: [],
    db: null,
    started: false,
    storageAvailable: false,
    savingImages: false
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

  function status(id, message, type) {
    const element = $(id);
    if (!element) return;

    element.textContent = message;

    if (type) {
      element.className = "message " + type;
      element.style.display = "block";
    }
  }

  function updateSaveButton() {
    const button = $("saveUploadedImages");
    if (!button) return;

    const count = state.pendingFiles.length;

    button.disabled = count === 0 || state.savingImages;

    button.textContent = state.savingImages
      ? "SAVING IMAGES..."
      : count
        ? `SAVE UPLOADED IMAGES (${count})`
        : "SAVE UPLOADED IMAGES";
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

      request.onsuccess = () => {
        const db = request.result;

        db.onversionchange = () => db.close();

        resolve(db);
      };

      request.onerror = () => reject(request.error);

      request.onblocked = () => {
        reject(new Error(
          "Close other Global Learning Hub tabs and refresh."
        ));
      };
    });
  }

  function dbRequest(storeName, mode, action) {
    return new Promise((resolve, reject) => {
      if (!state.db) {
        reject(new Error("Browser storage is unavailable."));
        return;
      }

      let request;
      let result;

      const transaction = state.db.transaction(storeName, mode);
      const store = transaction.objectStore(storeName);

      try {
        request = action(store);
      } catch (error) {
        reject(error);
        return;
      }

      request.onsuccess = () => {
        result = request.result;
      };

      request.onerror = () => reject(request.error);

      transaction.oncomplete = () => resolve(result);

      transaction.onerror = () => reject(transaction.error);

      transaction.onabort = () => reject(
        transaction.error ||
        new Error("Storage operation was cancelled.")
      );
    });
  }

  async function saveImageRecord(image) {
    if (!state.db) {
      throw new Error("Browser storage is unavailable.");
    }

    await dbRequest("images", "readwrite", store =>
      store.put({
        id: image.id,
        name: image.name,
        path: image.path,
        blob: image.blob
      })
    );

    return true;
  }

  async function saveSlots() {
    if (!state.db) return;

    const slots = state.slots.map(slot => ({
      ...slot,
      imageIds: [...slot.imageIds]
    }));

    await dbRequest("settings", "readwrite", store =>
      store.put({
        key: "slots",
        value: slots
      })
    );
  }

  async function restoreWorkspace() {
    const records = await dbRequest(
      "images",
      "readonly",
      store => store.getAll()
    );

    state.images = (records || [])
      .filter(record => record.blob)
      .map(record => ({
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
          id: slot.id || uid(),

          role: roles.includes(slot.role)
            ? slot.role
            : "student",

          page: pages.includes(slot.page)
            ? slot.page
            : "dashboard",

          panel: String(slot.panel || "hero"),

          imageIds: Array.isArray(slot.imageIds)
            ? slot.imageIds
            : [],

          mode: slot.mode === "manual"
            ? "manual"
            : "automatic",

          selectedIndex: Math.max(
            0,
            Number(slot.selectedIndex) || 0
          ),

          rotationIntervalMs: Math.min(
            120000,
            Math.max(
              2000,
              Number(slot.rotationIntervalMs) || 7000
            )
          ),

          controls: slot.controls !== false
        }))
      : [];

    if (!state.slots.length) {
      state.slots.push(createDefaultSlot());
      await saveSlots();
    }
  }

  function createDefaultSlot(data = {}) {
    return {
      id: uid(),

      role: roles.includes(data.role)
        ? data.role
        : "student",

      page: pages.includes(data.page)
        ? data.page
        : "dashboard",

      panel: data.panel || "hero",

      imageIds: Array.isArray(data.imageIds)
        ? [...data.imageIds]
        : [],

      mode: data.mode === "manual"
        ? "manual"
        : "automatic",

      selectedIndex: Number(data.selectedIndex) || 0,

      rotationIntervalMs: Math.min(
        120000,
        Math.max(
          2000,
          Number(data.rotationIntervalMs) || 7000
        )
      ),

      controls: data.controls !== false
    };
  }

  function addSlot(data = {}) {
    state.slots.push(createDefaultSlot(data));

    renderSlots();

    saveSlots().catch(error => {
      console.error(error);

      status(
        "exportStatus",
        "Panel added, but browser saving failed.",
        "failure"
      );
    });
  }

  function getAssignedImages(slot) {
    return slot.imageIds
      .map(id => state.images.find(img => img.id === id))
      .filter(Boolean);
  }

  function clampSelectedIndex(slot) {
    const assigned = getAssignedImages(slot);

    if (!assigned.length) {
      slot.selectedIndex = 0;
      return;
    }

    slot.selectedIndex = Math.min(
      Math.max(0, Number(slot.selectedIndex) || 0),
      assigned.length - 1
    );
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
      clampSelectedIndex(slot);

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

      const assigned = getAssignedImages(slot);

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
            slot.imageIds = [
              ...control.selectedOptions
            ].map(option => option.value);

            slot.selectedIndex = 0;

          } else if (key === "selectedIndex") {
            slot.selectedIndex = Number(control.value) || 0;

          } else if (key === "rotationIntervalMs") {
            slot.rotationIntervalMs = Math.min(
              120000,
              Math.max(2000, Number(control.value) || 7000)
            );

          } else if (key === "controls") {
            slot.controls = control.checked;

          } else if (key === "panel") {
            slot.panel = control.value.trim() || "hero";

          } else {
            slot[key] = control.value;
          }

          clampSelectedIndex(slot);

          renderSlots();

          saveSlots().catch(console.error);
        });
      });

      el.querySelector(".remove").addEventListener("click", () => {
        if (!confirm("Remove this panel assignment?")) return;

        state.slots = state.slots.filter(
          item => item.id !== slot.id
        );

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
      const assigned = getAssignedImages(slot);

      if (!assigned.length) return;

      clampSelectedIndex(slot);

      const selected = assigned[slot.selectedIndex];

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
      version: 3,
      updatedAt: new Date().toISOString(),
      rotationIntervalMs: 7000,

      groups: state.slots.map(slot => {
        clampSelectedIndex(slot);

        const images = getAssignedImages(slot).map(img => ({
          src: img.path,
          alt: img.name
        }));

        return {
          role: slot.role,
          page: slot.page,
          panel: slot.panel,
          mode: slot.mode,
          selectedIndex: slot.selectedIndex,
          rotationIntervalMs: slot.rotationIntervalMs,
          controls: slot.controls,
          images
        };
      }).filter(group => group.images.length > 0)
    };
  }

  function getUsedImages() {
    const usedIds = new Set();

    state.slots.forEach(slot => {
      slot.imageIds.forEach(id => usedIds.add(id));
    });

    return state.images.filter(img => usedIds.has(img.id));
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = filename;

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 3000);
  }

  /*
   STAGE SELECTED IMAGES
   Images are NOT saved until the Save button is clicked.
  */

  async function handleImageUpload(event) {
    const selectedFiles = [...(event.target.files || [])];

    let added = 0;
    let rejected = 0;

    for (const file of selectedFiles) {
      if (![
        "image/png",
        "image/webp",
        "image/jpeg"
      ].includes(file.type)) {
        rejected++;
        continue;
      }

      if (!file.size || file.size > MAX_FILE_SIZE) {
        rejected++;
        continue;
      }

      const extension = file.type === "image/jpeg"
        ? "jpg"
        : file.type === "image/png"
          ? "png"
          : "webp";

      const imageId = uid();

      const image = {
        id: imageId,
        name: file.name,

        path:
          "images/3d-education/uploads/" +
          safeName(file.name.replace(/\.[^.]+$/, "")) +
          "-" + imageId + "." + extension,

        blob: file,
        url: URL.createObjectURL(file)
      };

      state.pendingFiles.push(image);
      added++;
    }

    updateSaveButton();

    const pendingCount = state.pendingFiles.length;

    let message =
      `${added} image(s) selected. ` +
      `${rejected} file(s) rejected. `;

    if (pendingCount) {
      message +=
        `${pendingCount} image(s) waiting to be saved. ` +
        "Click SAVE UPLOADED IMAGES to continue.";
    } else {
      message += "No pending images.";
    }

    if (!state.storageAvailable) {
      message +=
        " Browser storage is unavailable; download the ZIP before closing this page.";
    }

    status(
      "uploadStatus",
      message,
      rejected ? "failure" : ""
    );

    event.target.value = "";
  }

  /*
   SAVE PENDING IMAGES
   Saves images to IndexedDB after explicit user confirmation.
  */

  async function saveSelectedImages() {
    if (state.savingImages || !state.pendingFiles.length) {
      return;
    }

    state.savingImages = true;
    updateSaveButton();

    const pending = [...state.pendingFiles];
    const failed = [];

    let saved = 0;

    status(
      "uploadStatus",
      "Saving selected images. Please wait..."
    );

    try {
      for (const image of pending) {
        try {
          if (state.storageAvailable) {
            await saveImageRecord(image);
          }

          state.images.push(image);
          saved++;

        } catch (error) {
          console.error(
            "Could not save image:",
            image.name,
            error
          );

          failed.push(image);
        }
      }

      state.pendingFiles = failed;

      renderSlots();

      if (failed.length) {
        status(
          "uploadStatus",
          `${saved} image(s) saved successfully. ` +
          `${failed.length} image(s) could not be saved. ` +
          "Please click Save again to retry.",
          "failure"
        );

      } else if (!state.storageAvailable) {
        status(
          "uploadStatus",
          `${saved} image(s) added to this session. ` +
          "Browser storage is unavailable. Download the GitHub ZIP before closing this page.",
          "failure"
        );

      } else {
        status(
          "uploadStatus",
          `${saved} image(s) saved successfully to browser storage. ` +
          "You can now assign them to your panels.",
          "success"
        );
      }

    } finally {
      state.savingImages = false;
      updateSaveButton();
    }
  }

  async function exportJson() {
    const manifest = createManifest();

    if (!manifest.groups.length) {
      status(
        "exportStatus",
        "Assign at least one image to a panel before exporting.",
        "failure"
      );
      return;
    }

    const blob = new Blob(
      [JSON.stringify(manifest, null, 2)],
      { type: "application/json" }
    );

    downloadBlob(blob, "education-images.json");

    status(
      "exportStatus",
      "Image configuration downloaded successfully.",
      "success"
    );
  }

  async function exportPackage() {
    if (state.pendingFiles.length) {
      status(
        "exportStatus",
        "You still have unsaved images. Click SAVE UPLOADED IMAGES before creating the ZIP.",
        "failure"
      );
      return;
    }

    const manifest = createManifest();
    const usedImages = getUsedImages();

    if (!usedImages.length || !manifest.groups.length) {
      status(
        "exportStatus",
        "Upload images and assign them to at least one panel first.",
        "failure"
      );
      return;
    }

    if (!window.JSZip) {
      status(
        "exportStatus",
        "ZIP library did not load. Check your internet connection.",
        "failure"
      );
      return;
    }

    status(
      "exportStatus",
      "Preparing your GitHub ZIP package..."
    );

    try {
      await saveSlots();

      const zip = new window.JSZip();

      zip.file(
        "data/education-images.json",
        JSON.stringify(manifest, null, 2)
      );

      usedImages.forEach(img => {
        if (img.blob) {
          zip.file(img.path, img.blob);
        }
      });

      zip.file(
        "README-PUBLISH.txt",
        `GLOBAL LEARNING HUB
TRANSPARENT 3D PANEL IMAGE PACKAGE

CONTENTS
- data/education-images.json
- images/3d-education/uploads/
- This publishing guide

PUBLISHING STEPS
1. Download and extract this ZIP file.
2. Open your Global Learning Hub GitHub repository.
3. Upload the extracted data and images folders.
4. Merge them with the existing repository folders.
5. Do not delete existing website files.
6. Replace the old data/education-images.json.
7. Commit changes to the main branch.
8. Wait for GitHub Pages to deploy.

IMPORTANT
- Preserve the original folder structure.
- Do not rename image files.
- Do not upload this ZIP as a replacement for your website.
- Only images assigned to panels are included.
- GitHub Pages cannot securely write directly to GitHub from this browser.

IMAGE DISPLAY
- Automatic mode rotates assigned images.
- Manual mode displays the selected image.
- Previous / Next controls can be enabled.
- Each panel has its own rotation interval.

PANEL IDENTIFICATION
Each group is identified by:
role + page + panel

The matching website panel must contain the corresponding
data-glh-image attribute.

SUPPORTED FORMATS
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
        `ZIP downloaded successfully. ${usedImages.length} assigned image(s) included. Extract and follow README-PUBLISH.txt.`,
        "success"
      );

    } catch (error) {
      console.error(error);

      status(
        "exportStatus",
        "Could not create ZIP. Please try again.",
        "failure"
      );
    }
  }

  async function resetWorkspace() {
    if (!confirm(
      "Clear all uploaded images and panel assignments from this browser?"
    )) return;

    state.images.forEach(img => {
      URL.revokeObjectURL(img.url);
    });

    state.pendingFiles.forEach(img => {
      URL.revokeObjectURL(img.url);
    });

    state.images = [];
    state.pendingFiles = [];
    state.slots = [];

    if (state.db) {
      await dbRequest(
        "images",
        "readwrite",
        store => store.clear()
      );

      await dbRequest(
        "settings",
        "readwrite",
        store => store.clear()
      );
    }

    $("imageFiles").value = "";

    updateSaveButton();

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

    const requiredIds = [
      "imageFiles",
      "saveUploadedImages",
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
      console.error(
        "GLH Image Manager: Missing HTML elements:",
        missing
      );

      return;
    }

    state.started = true;

    try {
      state.db = await openDatabase();

      state.storageAvailable = true;

      await restoreWorkspace();

      status(
        "uploadStatus",
        `${state.images.length} saved image(s) restored. ` +
        "Select new images and click Save Uploaded Images to add more."
      );

    } catch (error) {
      console.error(error);

      state.storageAvailable = false;

      state.slots = [createDefaultSlot()];

      status(
        "uploadStatus",
        "Browser storage is unavailable. Images can still be added to this session, but download the ZIP before closing this page.",
        "failure"
      );
    }

    $("imageFiles").addEventListener(
      "change",
      handleImageUpload
    );

    $("saveUploadedImages").addEventListener(
      "click",
      saveSelectedImages
    );

    $("addSlot").addEventListener("click", () => {
      addSlot();
    });

    $("exportJson").addEventListener(
      "click",
      exportJson
    );

    $("exportPackage").addEventListener(
      "click",
      exportPackage
    );

    $("reset").addEventListener("click", () => {
      resetWorkspace().catch(error => {
        console.error(error);

        status(
          "exportStatus",
          "Could not clear the workspace.",
          "failure"
        );
      });
    });

    updateSaveButton();
    renderSlots();
  }

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      start,
      { once: true }
    );
  } else {
    start();
  }

})();
