/* ============================================================================
   DEPORTIVO ADMIN — APPLICATION LOGIC (AUTH + SUPABASE CRUD + STORAGE)
   ============================================================================ */

(() => {
  "use strict";

  const STORAGE_TAB_KEY = "deportivo_admin_active_tab";
  const MAX_IMAGE_BYTES = 5 * 1024 * 1024;  // 5 MB
  const MAX_AUDIO_BYTES = 15 * 1024 * 1024; // 15 MB
  const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
  const ALLOWED_AUDIO_TYPES = new Set(["audio/mpeg", "audio/mp3"]);
  const BANNER_TIMEOUT_MS = 5000;
  const BANNER_FADE_MS = 360;

  const state = {
    supabase: null,
    user: null,
    releases: [],
    shows: [],
    shopItems: [],
  };

  let bannerTimer = 0;
  let bannerFadeTimer = 0;
  let bannerSeq = 0;

  // ---- DOM Elements ----
  const loadingView = document.getElementById("loading-view");
  const loginView = document.getElementById("login-view");
  const dashboardView = document.getElementById("dashboard-view");

  const loginForm = document.getElementById("login-form");
  const loginEmail = document.getElementById("login-email");
  const loginPassword = document.getElementById("login-password");
  const togglePasswordBtn = document.getElementById("toggle-password");
  const loginError = document.getElementById("login-error");
  const loginSubmitBtn = document.getElementById("login-submit");

  const adminEmailEl = document.getElementById("admin-email");
  const logoutBtn = document.getElementById("logout-btn");
  const statusBanner = document.getElementById("status-banner");
  const statusBannerText = document.getElementById("status-banner-text");
  const statusBannerClose = document.getElementById("status-banner-close");

  const tabButtons = [...document.querySelectorAll('[role="tab"]')];
  const tabPanels = [...document.querySelectorAll('[role="tabpanel"]')];

  const releasesList = document.getElementById("releases-list");
  const showsList = document.getElementById("shows-list");
  const shopList = document.getElementById("shop-list");

  const countMusic = document.getElementById("count-music");
  const countLive = document.getElementById("count-live");
  const countShop = document.getElementById("count-shop");

  // Dialogs
  const releaseDialog = document.getElementById("release-dialog");
  const trackDialog = document.getElementById("track-dialog");
  const showDialog = document.getElementById("show-dialog");
  const shopDialog = document.getElementById("shop-dialog");
  const confirmDialog = document.getElementById("confirm-dialog");

  // ---- Utilities ----
  const esc = (str) =>
    String(str ?? "").replace(/[&<>'"]/g, (c) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      "'": "&#39;",
      '"': "&quot;",
    }[c]));

  function safeUrl(raw) {
    const val = String(raw || "").trim();
    if (!val) return "";
    if (/^(https?:\/\/|\/(?!\/)|assets\/img\/|img\/|audio\/)/i.test(val)) return val;
    return "";
  }

  function resolvePreviewUrl(raw) {
    const val = safeUrl(raw);
    if (!val) return "";
    if (/^(https?:\/\/|\/)/i.test(val)) return val;
    return "../" + val.replace(/^img\//i, "assets/img/");
  }

  function formatShowDate(isoDate) {
    if (!isoDate) return "";
    const parts = String(isoDate).split("-").map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return String(isoDate);
    const months = [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December",
    ];
    return `${parts[2]} ${months[parts[1] - 1] || ""} ${parts[0]}`.trim();
  }

  function isUpcomingShow(isoDate) {
    if (!isoDate) return true;
    const today = new Date();
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, "0");
    const d = String(today.getDate()).padStart(2, "0");
    return String(isoDate) >= `${y}-${m}-${d}`;
  }

  function friendlyError(err) {
    const msg = String(err?.message || err || "Something went wrong.");
    if (/invalid login credentials/i.test(msg)) {
      return "Incorrect email or password. Please check your admin account in Supabase.";
    }
    if (/email not confirmed/i.test(msg)) {
      return "Admin email is not confirmed in Supabase Auth (enable Auto Confirm User).";
    }
    if (/row-level security|permission denied|jwt/i.test(msg)) {
      return "Your admin session is invalid or expired. Please sign out and sign in again.";
    }
    return msg;
  }

  function clearBannerTimers() {
    if (bannerTimer) {
      clearTimeout(bannerTimer);
      bannerTimer = 0;
    }
    if (bannerFadeTimer) {
      clearTimeout(bannerFadeTimer);
      bannerFadeTimer = 0;
    }
  }

  function scheduleBannerAutoHide() {
    clearTimeout(bannerTimer);
    const seq = bannerSeq;
    bannerTimer = setTimeout(() => {
      if (seq === bannerSeq) hideBanner();
    }, BANNER_TIMEOUT_MS);
  }

  function showBanner(message, type = "success") {
    clearBannerTimers();
    const seq = ++bannerSeq;

    statusBannerText.textContent = message;
    statusBanner.classList.remove("is-success", "is-error", "is-leaving", "is-visible");
    statusBanner.classList.add(type === "error" ? "is-error" : "is-success");
    statusBanner.hidden = false;

    void statusBanner.offsetWidth;
    if (seq !== bannerSeq) return;
    statusBanner.classList.add("is-visible");

    if (!statusBanner.matches(":hover") && !statusBanner.contains(document.activeElement)) {
      scheduleBannerAutoHide();
    }
  }

  function hideBanner(immediate = false) {
    clearBannerTimers();
    const seq = ++bannerSeq;

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (immediate || statusBanner.hidden || prefersReducedMotion) {
      statusBanner.classList.remove("is-visible", "is-leaving");
      statusBanner.hidden = true;
      statusBannerText.textContent = "";
      return;
    }

    statusBanner.classList.remove("is-visible");
    statusBanner.classList.add("is-leaving");
    bannerFadeTimer = setTimeout(() => {
      if (seq !== bannerSeq) return;
      statusBanner.classList.remove("is-leaving");
      statusBanner.hidden = true;
      statusBannerText.textContent = "";
      bannerFadeTimer = 0;
    }, BANNER_FADE_MS);
  }

  statusBanner.addEventListener("mouseenter", () => clearTimeout(bannerTimer));
  statusBanner.addEventListener("mouseleave", () => {
    if (!statusBanner.hidden && statusBanner.classList.contains("is-visible") && !statusBanner.contains(document.activeElement)) {
      scheduleBannerAutoHide();
    }
  });
  statusBanner.addEventListener("focusin", () => clearTimeout(bannerTimer));
  statusBanner.addEventListener("focusout", (e) => {
    if (!statusBanner.contains(e.relatedTarget) && !statusBanner.hidden && statusBanner.classList.contains("is-visible") && !statusBanner.matches(":hover")) {
      scheduleBannerAutoHide();
    }
  });

  function setFormError(el, message) {
    if (!message) {
      el.hidden = true;
      el.textContent = "";
    } else {
      el.textContent = message;
      el.hidden = false;
    }
  }

  function setView(mode) {
    loadingView.hidden = mode !== "loading";
    loginView.hidden = mode !== "login";
    dashboardView.hidden = mode !== "dashboard";
  }

  function renderThumbPreview(container, url, emptyText) {
    const resolved = resolvePreviewUrl(url);
    if (resolved) {
      container.innerHTML = `<img src="${esc(resolved)}" alt="Preview">`;
    } else {
      container.textContent = emptyText;
    }
  }

  // ---- Storage Upload ----
  async function uploadToMediaBucket(file, folder, maxBytes) {
    const isAudio = folder === "audio";
    const allowedTypes = isAudio ? ALLOWED_AUDIO_TYPES : ALLOWED_IMAGE_TYPES;
    const mime = String(file.type || "").toLowerCase();
    const isValidExt = !isAudio || String(file.name || "").toLowerCase().endsWith(".mp3");
    if (!mime || !allowedTypes.has(mime) || !isValidExt) {
      throw new Error(
        isAudio
          ? "Unsupported audio format. Please upload an .mp3 file only."
          : "Unsupported image format. Please upload JPG, PNG, WebP, or GIF."
      );
    }

    if (file.size > maxBytes) {
      const limitMb = Math.round(maxBytes / (1024 * 1024));
      throw new Error(`File is too large (maximum ${limitMb} MB).`);
    }

    const bucket = window.DEPORTIVO_SUPABASE_CONFIG?.storageBucket || "media";
    const cleanName = file.name
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, "-")
      .replace(/-+/g, "-");
    const filePath = `${folder}/${Date.now()}-${cleanName}`;

    const { error: uploadError } = await state.supabase.storage
      .from(bucket)
      .upload(filePath, file, { cacheControl: "3600", upsert: false });

    if (uploadError) throw uploadError;

    const { data } = state.supabase.storage.from(bucket).getPublicUrl(filePath);
    return data.publicUrl;
  }

  // ---- Confirm Dialog Helper ----
  function confirmDelete(title, message) {
    return new Promise((resolve) => {
      document.getElementById("confirm-title").textContent = title;
      document.getElementById("confirm-message").textContent = message;
      confirmDialog.returnValue = "";

      const onClose = () => {
        const confirmed = confirmDialog.returnValue === "confirm";
        confirmDialog.returnValue = "";
        resolve(confirmed);
      };

      confirmDialog.addEventListener("close", onClose, { once: true });
      confirmDialog.showModal();
    });
  }

  // ---- Tabs ----
  function activateTab(tabName) {
    tabButtons.forEach((btn) => {
      const active = btn.dataset.tab === tabName;
      btn.setAttribute("aria-selected", active ? "true" : "false");
      btn.tabIndex = active ? 0 : -1;
    });
    tabPanels.forEach((panel) => {
      panel.hidden = panel.id !== `panel-${tabName}`;
    });
    try {
      sessionStorage.setItem(STORAGE_TAB_KEY, tabName);
    } catch (_) {}
  }

  tabButtons.forEach((btn, idx) => {
    btn.addEventListener("click", () => activateTab(btn.dataset.tab));
    btn.addEventListener("keydown", (e) => {
      let nextIdx = null;
      if (e.key === "ArrowRight") nextIdx = (idx + 1) % tabButtons.length;
      else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + tabButtons.length) % tabButtons.length;
      if (nextIdx !== null) {
        e.preventDefault();
        tabButtons[nextIdx].focus();
        activateTab(tabButtons[nextIdx].dataset.tab);
      }
    });
  });

  // Close buttons inside custom forms (explicit cancel buttons)
  document.querySelectorAll("[data-close-dialog]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const dlg = document.getElementById(btn.dataset.closeDialog);
      if (dlg && dlg.open) dlg.close();
    });
  });

  statusBannerClose.addEventListener("click", () => hideBanner());

  // ---- Auth ----
  togglePasswordBtn.addEventListener("click", () => {
    const show = loginPassword.type === "password";
    loginPassword.type = show ? "text" : "password";
    togglePasswordBtn.textContent = show ? "Hide" : "Show";
    togglePasswordBtn.setAttribute("aria-pressed", show ? "true" : "false");
    togglePasswordBtn.setAttribute("aria-label", show ? "Hide password" : "Show password");
  });

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    setFormError(loginError, "");
    if (!state.supabase) {
      setFormError(loginError, "Supabase configuration is not ready. Check assets/js/supabase-config.js.");
      return;
    }

    loginSubmitBtn.disabled = true;
    loginSubmitBtn.textContent = "Signing in...";

    try {
      const { error } = await state.supabase.auth.signInWithPassword({
        email: loginEmail.value.trim(),
        password: loginPassword.value,
      });
      if (error) throw error;
      loginForm.reset();
      loginPassword.type = "password";
      togglePasswordBtn.textContent = "Show";
      togglePasswordBtn.setAttribute("aria-pressed", "false");
      togglePasswordBtn.setAttribute("aria-label", "Show password");
    } catch (err) {
      setFormError(loginError, friendlyError(err));
    } finally {
      loginSubmitBtn.disabled = false;
      loginSubmitBtn.textContent = "Sign In";
    }
  });

  logoutBtn.addEventListener("click", async () => {
    if (!state.supabase) return;
    logoutBtn.disabled = true;
    try {
      await state.supabase.auth.signOut();
      hideBanner(true);
    } catch (err) {
      showBanner(friendlyError(err), "error");
    } finally {
      logoutBtn.disabled = false;
    }
  });

  // ---- Data Loading ----
  async function loadAllData() {
    const [relRes, showRes, shopRes] = await Promise.all([
      state.supabase
        .from("releases")
        .select("*, tracks(*)")
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: false })
        .order("track_order", { referencedTable: "tracks", ascending: true })
        .order("created_at", { referencedTable: "tracks", ascending: true }),
      state.supabase
        .from("shows")
        .select("*")
        .order("show_date", { ascending: true })
        .order("created_at", { ascending: true }),
      state.supabase
        .from("shop_items")
        .select("*")
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: false }),
    ]);

    if (relRes.error) throw relRes.error;
    if (showRes.error) throw showRes.error;
    if (shopRes.error) throw shopRes.error;

    state.releases = relRes.data || [];
    state.shows = showRes.data || [];
    state.shopItems = shopRes.data || [];

    renderReleases();
    renderShows();
    renderShop();
  }

  // ---- Render: Music (Releases & Tracks) ----
  function renderReleases() {
    countMusic.textContent = String(state.releases.length);

    if (!state.releases.length) {
      releasesList.innerHTML =
        `<div class="empty-state">No music releases yet. Click <strong>+ Add Release</strong> to get started.</div>`;
      return;
    }

    releasesList.innerHTML = state.releases
      .map((r, idx) => {
        const coverResolved = resolvePreviewUrl(r.cover_url);
        const thumbHtml = coverResolved
          ? `<div class="release-thumb"><img src="${esc(coverResolved)}" alt="Cover ${esc(r.title)}"></div>`
          : `<div class="release-thumb is-oval" aria-hidden="true"></div>`;

        const links = Array.isArray(r.links) ? r.links : [];
        const linksHtml = links.length
          ? `<div class="release-links">${links
              .map((l) => {
                const href = safeUrl(l.url);
                return href
                  ? `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(l.label || href)}</a>`
                  : "";
              })
              .join("")}</div>`
          : "";

        const heroBadge = idx === 0 ? `<span class="pill pill-teal">Featured in Hero</span>` : "";
        const moveControls =
          state.releases.length > 1
            ? `<button type="button" class="btn-outline btn-compact" data-action="move-release-up" data-id="${esc(r.id)}" aria-label="Move ${esc(r.title)} up" title="Move up" ${idx === 0 ? "disabled" : ""}>&uarr;</button>` +
              `<button type="button" class="btn-outline btn-compact" data-action="move-release-down" data-id="${esc(r.id)}" aria-label="Move ${esc(r.title)} down" title="Move down" ${idx === state.releases.length - 1 ? "disabled" : ""}>&darr;</button>`
            : "";

        const tracks = Array.isArray(r.tracks) ? r.tracks : [];
        const tracksHtml = tracks.length
          ? `<ol class="track-rows">${tracks
              .map((t, tIdx) => {
                const sourceLabel = t.audio_url
                  ? "MP3"
                  : t.bandcamp_id
                    ? "Bandcamp Embed"
                    : t.external_url
                      ? "External Link"
                      : "No audio";
                return `
                  <li class="track-row">
                    <span class="track-num">${esc(t.track_order ?? tIdx + 1)}.</span>
                    <span class="track-name">${esc(t.title)}</span>
                    <span class="track-source pill">${esc(sourceLabel)}</span>
                    <div class="card-actions">
                      <button type="button" class="btn-outline btn-compact" data-action="edit-track" data-release-id="${esc(r.id)}" data-track-id="${esc(t.id)}">Edit</button>
                      <button type="button" class="btn-ghost btn-compact btn-danger-outline" data-action="delete-track" data-track-id="${esc(t.id)}" data-title="${esc(t.title)}">Delete</button>
                    </div>
                  </li>`;
              })
              .join("")}</ol>`
          : `<p class="track-empty">No tracks in this release yet.</p>`;

        return `
          <article class="card">
            <div class="release-card-top">
              ${thumbHtml}
              <div class="release-meta">
                <h3>${esc(r.title)}</h3>
                <div class="meta-line">
                  <span class="pill">${esc(r.type || "Release")}${r.year ? `, ${esc(r.year)}` : ""}</span>
                  <span class="pill">Order: ${esc(r.sort_order ?? 0)}</span>
                  ${heroBadge}
                </div>
                ${linksHtml}
              </div>
              <div class="card-actions">
                ${moveControls}
                <button type="button" class="btn-outline btn-compact" data-action="edit-release" data-id="${esc(r.id)}">Edit</button>
                <button type="button" class="btn-ghost btn-compact btn-danger-outline" data-action="delete-release" data-id="${esc(r.id)}" data-title="${esc(r.title)}">Delete</button>
              </div>
            </div>
            <div class="tracks-box">
              <div class="tracks-head">
                <h4>Tracks (${tracks.length})</h4>
                <button type="button" class="btn-outline btn-compact" data-action="add-track" data-release-id="${esc(r.id)}">+ Add Track</button>
              </div>
              ${tracksHtml}
            </div>
          </article>`;
      })
      .join("");
  }

  // ---- Render: Live Shows ----
  function renderShows() {
    countLive.textContent = String(state.shows.length);

    if (!state.shows.length) {
      showsList.innerHTML =
        `<div class="empty-state">No live shows scheduled yet. Click <strong>+ Add Show</strong> to add one.</div>`;
      return;
    }

    showsList.innerHTML = state.shows
      .map((s) => {
        const upcoming = isUpcomingShow(s.show_date);
        const badge = upcoming
          ? `<span class="pill pill-ok">Upcoming</span>`
          : `<span class="pill pill-muted">Past</span>`;
        const tixHref = safeUrl(s.ticket_url);
        const tixLink = tixHref
          ? ` &middot; <a href="${esc(tixHref)}" target="_blank" rel="noopener noreferrer" class="text-link">Tickets / Info</a>`
          : "";

        return `
          <article class="card show-card">
            <div class="show-date-col">
              <span class="show-date">${esc(formatShowDate(s.show_date))}</span>
              ${badge}
            </div>
            <div class="show-info">
              <h3>${esc(s.event)}</h3>
              <p class="show-sub">${esc(s.city)}${s.venue ? ` — ${esc(s.venue)}` : ""}${tixLink}</p>
            </div>
            <div class="card-actions">
              <button type="button" class="btn-outline btn-compact" data-action="edit-show" data-id="${esc(s.id)}">Edit</button>
              <button type="button" class="btn-ghost btn-compact btn-danger-outline" data-action="delete-show" data-id="${esc(s.id)}" data-title="${esc(s.event)}">Delete</button>
            </div>
          </article>`;
      })
      .join("");
  }

  // ---- Render: Shop ----
  function renderShop() {
    countShop.textContent = String(state.shopItems.length);

    if (!state.shopItems.length) {
      shopList.innerHTML =
        `<div class="empty-state">No shop items yet. Click <strong>+ Add Item</strong> to add merch or physical releases.</div>`;
      return;
    }

    shopList.innerHTML = state.shopItems
      .map((item) => {
        const imgResolved = resolvePreviewUrl(item.image_url);
        const imgHtml = imgResolved
          ? `<img src="${esc(imgResolved)}" alt="${esc(item.name)}">`
          : `<span>No Photo</span>`;
        const availBadge = item.is_available
          ? `<span class="pill pill-ok">Available</span>`
          : `<span class="pill pill-muted">Sold Out</span>`;
        const buyHref = safeUrl(item.buy_url);

        return `
          <article class="card shop-card">
            <div class="shop-img">${imgHtml}</div>
            <div class="shop-body">
              <div class="shop-top">
                <span class="pill">${esc(item.category || "Merch")}</span>
                ${availBadge}
              </div>
              <h3>${esc(item.name)}</h3>
              ${item.price ? `<p class="shop-price">${esc(item.price)}</p>` : ""}
              ${item.description ? `<p class="shop-desc">${esc(item.description)}</p>` : `<p class="shop-desc"></p>`}
              ${buyHref ? `<p class="hint"><a href="${esc(buyHref)}" target="_blank" rel="noopener noreferrer" class="text-link">${esc(item.buy_label || "Order")}</a></p>` : ""}
              <div class="shop-actions">
                <button type="button" class="btn-outline btn-compact" data-action="toggle-shop" data-id="${esc(item.id)}">
                  ${item.is_available ? "Set Sold Out" : "Set Available"}
                </button>
                <button type="button" class="btn-outline btn-compact" data-action="edit-shop" data-id="${esc(item.id)}">Edit</button>
                <button type="button" class="btn-ghost btn-compact btn-danger-outline" data-action="delete-shop" data-id="${esc(item.id)}" data-title="${esc(item.name)}">Delete</button>
              </div>
            </div>
          </article>`;
      })
      .join("");
  }

  // ---- Release Modal & Links Editor ----
  const releaseForm = document.getElementById("release-form");
  const releaseIdInput = document.getElementById("release-id");
  const releaseTitleInput = document.getElementById("release-title");
  const releaseTypeInput = document.getElementById("release-type");
  const releaseYearInput = document.getElementById("release-year");
  const releaseSortInput = document.getElementById("release-sort");
  const releaseCoverFile = document.getElementById("release-cover-file");
  const releaseCoverUrl = document.getElementById("release-cover-url");
  const releaseCoverPreview = document.getElementById("release-cover-preview");
  const releaseCoverStatus = document.getElementById("release-cover-status");
  const releaseCoverClear = document.getElementById("release-cover-clear");
  const releaseLinksList = document.getElementById("release-links-list");
  const releaseFormError = document.getElementById("release-form-error");
  const releaseSubmitBtn = document.getElementById("release-submit-btn");

  function appendReleaseLinkRow(label = "", url = "") {
    const row = document.createElement("div");
    row.className = "link-item-row";
    row.innerHTML = `
      <input type="text" class="link-label" placeholder="Label (Spotify, Bandcamp)" value="${esc(label)}" aria-label="Link label">
      <input type="url" class="link-url" placeholder="https://..." value="${esc(url)}" aria-label="Link URL">
      <button type="button" class="btn-ghost btn-compact btn-danger-outline" aria-label="Remove link row">Remove</button>
    `;
    row.querySelector("button").addEventListener("click", () => row.remove());
    releaseLinksList.appendChild(row);
  }

  document.getElementById("add-release-link-btn").addEventListener("click", () => {
    appendReleaseLinkRow();
  });

  function openReleaseDialog(release = null) {
    releaseForm.reset();
    setFormError(releaseFormError, "");
    releaseLinksList.innerHTML = "";
    releaseCoverFile.value = "";
    releaseCoverStatus.textContent =
      "Upload an image (max 5 MB) or enter a path/URL below. Leave empty for the default oval motif.";

    if (release) {
      document.getElementById("release-dialog-title").textContent = "Edit Release";
      releaseIdInput.value = release.id;
      releaseTitleInput.value = release.title || "";
      releaseTypeInput.value = release.type || "EP";
      releaseYearInput.value = release.year || "";
      releaseSortInput.value = release.sort_order ?? 1;
      releaseCoverUrl.value = release.cover_url || "";
      renderThumbPreview(releaseCoverPreview, release.cover_url, "Oval");
      const links = Array.isArray(release.links) ? release.links : [];
      if (links.length) {
        links.forEach((l) => appendReleaseLinkRow(l.label || "", l.url || ""));
      } else {
        appendReleaseLinkRow();
      }
    } else {
      document.getElementById("release-dialog-title").textContent = "Add Release";
      releaseIdInput.value = "";
      releaseTypeInput.value = "EP";
      releaseYearInput.value = String(new Date().getFullYear());
      releaseSortInput.value = "1";
      releaseCoverUrl.value = "";
      renderThumbPreview(releaseCoverPreview, "", "Oval");
      appendReleaseLinkRow("Bandcamp", "");
    }

    releaseDialog.showModal();
  }

  releaseCoverUrl.addEventListener("input", () => {
    renderThumbPreview(releaseCoverPreview, releaseCoverUrl.value, "Oval");
  });

  releaseCoverClear.addEventListener("click", () => {
    releaseCoverFile.value = "";
    releaseCoverUrl.value = "";
    renderThumbPreview(releaseCoverPreview, "", "Oval");
  });

  releaseCoverFile.addEventListener("change", async () => {
    const file = releaseCoverFile.files?.[0];
    if (!file) return;
    setFormError(releaseFormError, "");
    releaseCoverStatus.textContent = "Uploading cover to Supabase Storage...";
    releaseSubmitBtn.disabled = true;
    try {
      const publicUrl = await uploadToMediaBucket(file, "covers", MAX_IMAGE_BYTES);
      releaseCoverUrl.value = publicUrl;
      renderThumbPreview(releaseCoverPreview, publicUrl, "Oval");
      releaseCoverStatus.textContent = "Cover uploaded.";
    } catch (err) {
      releaseCoverStatus.textContent = "Upload failed.";
      setFormError(releaseFormError, friendlyError(err));
    } finally {
      releaseSubmitBtn.disabled = false;
    }
  });

  async function syncReleaseOrder(targetId, requestedPos, knownTargetCurrentOrder = null) {
    const others = state.releases.filter((r) => r.id !== targetId);
    const clampedIdx = Math.max(0, Math.min(others.length, (Number(requestedPos) || 1) - 1));
    const orderedIds = others.map((r) => r.id);
    orderedIds.splice(clampedIdx, 0, targetId);

    const currentOrder = new Map(state.releases.map((r) => [r.id, r.sort_order]));
    if (knownTargetCurrentOrder !== null) {
      currentOrder.set(targetId, knownTargetCurrentOrder);
    }

    const updates = orderedIds
      .map((itemId, idx) => ({ itemId, nextOrder: idx + 1 }))
      .filter(({ itemId, nextOrder }) => currentOrder.get(itemId) !== nextOrder)
      .map(async ({ itemId, nextOrder }) => {
        const { error } = await state.supabase
          .from("releases")
          .update({ sort_order: nextOrder })
          .eq("id", itemId);
        if (error) throw error;
      });

    if (updates.length) {
      await Promise.all(updates);
    }
  }

  async function normalizeReleaseOrderAfterDelete(deletedId) {
    const remaining = state.releases.filter((r) => r.id !== deletedId);
    const updates = remaining
      .map((r, idx) => ({ id: r.id, current: r.sort_order, nextOrder: idx + 1 }))
      .filter((item) => item.current !== item.nextOrder)
      .map(async (item) => {
        const { error } = await state.supabase
          .from("releases")
          .update({ sort_order: item.nextOrder })
          .eq("id", item.id);
        if (error) throw error;
      });

    if (updates.length) {
      await Promise.all(updates);
    }
  }

  releaseForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    setFormError(releaseFormError, "");

    const links = [...releaseLinksList.querySelectorAll(".link-item-row")]
      .map((row) => ({
        label: row.querySelector(".link-label").value.trim(),
        url: row.querySelector(".link-url").value.trim(),
      }))
      .filter((item) => item.label && item.url);

    const id = releaseIdInput.value;
    const totalAfterSave = id ? state.releases.length : state.releases.length + 1;
    const requestedPos = Math.max(1, Number.parseInt(releaseSortInput.value, 10) || 1);
    const clampedOrder = Math.max(1, Math.min(Math.max(1, totalAfterSave), requestedPos));

    const payload = {
      title: releaseTitleInput.value.trim(),
      type: releaseTypeInput.value,
      year: releaseYearInput.value.trim(),
      sort_order: clampedOrder,
      cover_url: releaseCoverUrl.value.trim(),
      links,
    };

    releaseSubmitBtn.disabled = true;
    releaseSubmitBtn.textContent = "Saving...";

    try {
      let targetId = id;
      if (id) {
        const { error } = await state.supabase.from("releases").update(payload).eq("id", id);
        if (error) throw error;
      } else {
        const { data: inserted, error } = await state.supabase
          .from("releases")
          .insert(payload)
          .select("id")
          .single();
        if (error) throw error;
        targetId = inserted.id;
      }
      await syncReleaseOrder(targetId, clampedOrder, clampedOrder);
      await loadAllData();
      releaseDialog.close();
      showBanner(id ? `Release "${payload.title}" updated.` : `Release "${payload.title}" added.`);
    } catch (err) {
      setFormError(releaseFormError, friendlyError(err));
    } finally {
      releaseSubmitBtn.disabled = false;
      releaseSubmitBtn.textContent = "Save Release";
    }
  });

  document.getElementById("add-release-btn").addEventListener("click", () => openReleaseDialog());

  // ---- Track Modal ----
  const trackForm = document.getElementById("track-form");
  const trackIdInput = document.getElementById("track-id");
  const trackReleaseIdInput = document.getElementById("track-release-id");
  const trackTitleInput = document.getElementById("track-title");
  const trackOrderInput = document.getElementById("track-order");
  const trackAudioFile = document.getElementById("track-audio-file");
  const trackAudioUrl = document.getElementById("track-audio-url");
  const trackAudioStatus = document.getElementById("track-audio-status");
  const trackAudioClear = document.getElementById("track-audio-clear");
  const trackExternalUrl = document.getElementById("track-external-url");
  const trackBandcampId = document.getElementById("track-bandcamp-id");
  const trackFormError = document.getElementById("track-form-error");
  const trackSubmitBtn = document.getElementById("track-submit-btn");

  function openTrackDialog(release, track = null) {
    trackForm.reset();
    setFormError(trackFormError, "");
    trackAudioFile.value = "";
    trackAudioStatus.textContent =
      "Upload an MP3 (max 15 MB) to Supabase Storage or enter a path/URL below.";
    document.getElementById("track-parent-name").textContent = `Release: ${release.title}`;
    trackReleaseIdInput.value = release.id;

    if (track) {
      document.getElementById("track-dialog-title").textContent = "Edit Track";
      trackIdInput.value = track.id;
      trackTitleInput.value = track.title || "";
      trackOrderInput.value = track.track_order ?? 1;
      trackAudioUrl.value = track.audio_url || "";
      trackExternalUrl.value = track.external_url || "";
      trackBandcampId.value = track.bandcamp_id || "";
    } else {
      document.getElementById("track-dialog-title").textContent = "Add Track";
      trackIdInput.value = "";
      const nextOrder = (release.tracks?.length || 0) + 1;
      trackOrderInput.value = String(nextOrder);
    }

    trackDialog.showModal();
  }

  trackAudioClear.addEventListener("click", () => {
    trackAudioFile.value = "";
    trackAudioUrl.value = "";
  });

  trackAudioFile.addEventListener("change", async () => {
    const file = trackAudioFile.files?.[0];
    if (!file) return;
    setFormError(trackFormError, "");
    trackAudioStatus.textContent = "Uploading audio to Supabase Storage...";
    trackSubmitBtn.disabled = true;
    try {
      const publicUrl = await uploadToMediaBucket(file, "audio", MAX_AUDIO_BYTES);
      trackAudioUrl.value = publicUrl;
      trackAudioStatus.textContent = "Audio file uploaded.";
    } catch (err) {
      trackAudioStatus.textContent = "Upload failed.";
      setFormError(trackFormError, friendlyError(err));
    } finally {
      trackSubmitBtn.disabled = false;
    }
  });

  trackForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    setFormError(trackFormError, "");

    const payload = {
      release_id: trackReleaseIdInput.value,
      title: trackTitleInput.value.trim(),
      track_order: Number.parseInt(trackOrderInput.value, 10) || 1,
      audio_url: trackAudioUrl.value.trim(),
      external_url: trackExternalUrl.value.trim(),
      bandcamp_id: trackBandcampId.value.trim(),
    };

    trackSubmitBtn.disabled = true;
    trackSubmitBtn.textContent = "Saving...";

    try {
      const id = trackIdInput.value;
      if (id) {
        const { error } = await state.supabase.from("tracks").update(payload).eq("id", id);
        if (error) throw error;
      } else {
        const { error } = await state.supabase.from("tracks").insert(payload);
        if (error) throw error;
      }
      await loadAllData();
      trackDialog.close();
      showBanner(id ? `Track "${payload.title}" updated.` : `Track "${payload.title}" added.`);
    } catch (err) {
      setFormError(trackFormError, friendlyError(err));
    } finally {
      trackSubmitBtn.disabled = false;
      trackSubmitBtn.textContent = "Save Track";
    }
  });

  // ---- Show Modal ----
  const showForm = document.getElementById("show-form");
  const showIdInput = document.getElementById("show-id");
  const showDateInput = document.getElementById("show-date");
  const showCityInput = document.getElementById("show-city");
  const showEventInput = document.getElementById("show-event");
  const showVenueInput = document.getElementById("show-venue");
  const showTicketUrl = document.getElementById("show-ticket-url");
  const showFormError = document.getElementById("show-form-error");
  const showSubmitBtn = document.getElementById("show-submit-btn");

  function openShowDialog(show = null) {
    showForm.reset();
    setFormError(showFormError, "");

    if (show) {
      document.getElementById("show-dialog-title").textContent = "Edit Show";
      showIdInput.value = show.id;
      showDateInput.value = show.show_date || "";
      showCityInput.value = show.city || "";
      showEventInput.value = show.event || "";
      showVenueInput.value = show.venue || "";
      showTicketUrl.value = show.ticket_url || "";
    } else {
      document.getElementById("show-dialog-title").textContent = "Add Show";
      showIdInput.value = "";
    }

    showDialog.showModal();
  }

  showForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    setFormError(showFormError, "");

    const payload = {
      show_date: showDateInput.value,
      city: showCityInput.value.trim(),
      event: showEventInput.value.trim(),
      venue: showVenueInput.value.trim(),
      ticket_url: showTicketUrl.value.trim(),
    };

    showSubmitBtn.disabled = true;
    showSubmitBtn.textContent = "Saving...";

    try {
      const id = showIdInput.value;
      if (id) {
        const { error } = await state.supabase.from("shows").update(payload).eq("id", id);
        if (error) throw error;
      } else {
        const { error } = await state.supabase.from("shows").insert(payload);
        if (error) throw error;
      }
      await loadAllData();
      showDialog.close();
      showBanner(id ? `Show "${payload.event}" updated.` : `Show "${payload.event}" added.`);
    } catch (err) {
      setFormError(showFormError, friendlyError(err));
    } finally {
      showSubmitBtn.disabled = false;
      showSubmitBtn.textContent = "Save Show";
    }
  });

  document.getElementById("add-show-btn").addEventListener("click", () => openShowDialog());

  // ---- Shop Modal ----
  const shopForm = document.getElementById("shop-form");
  const shopIdInput = document.getElementById("shop-id");
  const shopNameInput = document.getElementById("shop-name");
  const shopCategoryInput = document.getElementById("shop-category");
  const shopPriceInput = document.getElementById("shop-price");
  const shopSortInput = document.getElementById("shop-sort");
  const shopDescInput = document.getElementById("shop-description");
  const shopImageFile = document.getElementById("shop-image-file");
  const shopImageUrl = document.getElementById("shop-image-url");
  const shopImagePreview = document.getElementById("shop-image-preview");
  const shopImageStatus = document.getElementById("shop-image-status");
  const shopImageClear = document.getElementById("shop-image-clear");
  const shopBuyLabel = document.getElementById("shop-buy-label");
  const shopBuyUrl = document.getElementById("shop-buy-url");
  const shopAvailable = document.getElementById("shop-available");
  const shopFormError = document.getElementById("shop-form-error");
  const shopSubmitBtn = document.getElementById("shop-submit-btn");

  function openShopDialog(item = null) {
    shopForm.reset();
    setFormError(shopFormError, "");
    shopImageFile.value = "";
    shopImageStatus.textContent = "Upload a photo (max 5 MB) or enter an image URL below.";

    if (item) {
      document.getElementById("shop-dialog-title").textContent = "Edit Shop Item";
      shopIdInput.value = item.id;
      shopNameInput.value = item.name || "";
      shopCategoryInput.value = item.category || "Merch";
      shopPriceInput.value = item.price || "";
      shopSortInput.value = item.sort_order ?? 1;
      shopDescInput.value = item.description || "";
      shopImageUrl.value = item.image_url || "";
      shopBuyLabel.value = item.buy_label || "Order";
      shopBuyUrl.value = item.buy_url || "";
      shopAvailable.checked = item.is_available !== false;
      renderThumbPreview(shopImagePreview, item.image_url, "Photo");
    } else {
      document.getElementById("shop-dialog-title").textContent = "Add Shop Item";
      shopIdInput.value = "";
      shopCategoryInput.value = "Merch";
      shopSortInput.value = String(state.shopItems.length + 1);
      shopBuyLabel.value = "Order";
      shopAvailable.checked = true;
      renderThumbPreview(shopImagePreview, "", "Photo");
    }

    shopDialog.showModal();
  }

  shopImageUrl.addEventListener("input", () => {
    renderThumbPreview(shopImagePreview, shopImageUrl.value, "Photo");
  });

  shopImageClear.addEventListener("click", () => {
    shopImageFile.value = "";
    shopImageUrl.value = "";
    renderThumbPreview(shopImagePreview, "", "Photo");
  });

  shopImageFile.addEventListener("change", async () => {
    const file = shopImageFile.files?.[0];
    if (!file) return;
    setFormError(shopFormError, "");
    shopImageStatus.textContent = "Uploading photo to Supabase Storage...";
    shopSubmitBtn.disabled = true;
    try {
      const publicUrl = await uploadToMediaBucket(file, "shop", MAX_IMAGE_BYTES);
      shopImageUrl.value = publicUrl;
      renderThumbPreview(shopImagePreview, publicUrl, "Photo");
      shopImageStatus.textContent = "Product photo uploaded.";
    } catch (err) {
      shopImageStatus.textContent = "Upload failed.";
      setFormError(shopFormError, friendlyError(err));
    } finally {
      shopSubmitBtn.disabled = false;
    }
  });

  shopForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    setFormError(shopFormError, "");

    const payload = {
      name: shopNameInput.value.trim(),
      category: shopCategoryInput.value,
      price: shopPriceInput.value.trim(),
      description: shopDescInput.value.trim(),
      image_url: shopImageUrl.value.trim(),
      buy_label: shopBuyLabel.value.trim() || "Order",
      buy_url: shopBuyUrl.value.trim(),
      is_available: shopAvailable.checked,
      sort_order: Number.parseInt(shopSortInput.value, 10) || 0,
    };

    shopSubmitBtn.disabled = true;
    shopSubmitBtn.textContent = "Saving...";

    try {
      const id = shopIdInput.value;
      if (id) {
        const { error } = await state.supabase.from("shop_items").update(payload).eq("id", id);
        if (error) throw error;
      } else {
        const { error } = await state.supabase.from("shop_items").insert(payload);
        if (error) throw error;
      }
      await loadAllData();
      shopDialog.close();
      showBanner(id ? `Item "${payload.name}" updated.` : `Item "${payload.name}" added.`);
    } catch (err) {
      setFormError(shopFormError, friendlyError(err));
    } finally {
      shopSubmitBtn.disabled = false;
      shopSubmitBtn.textContent = "Save Item";
    }
  });

  document.getElementById("add-shop-btn").addEventListener("click", () => openShopDialog());

  // ---- Delegated List Actions ----
  releasesList.addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const { action, id, releaseId, trackId, title } = btn.dataset;

    if (action === "edit-release") {
      const release = state.releases.find((r) => r.id === id);
      if (release) openReleaseDialog(release);
    } else if (action === "move-release-up" || action === "move-release-down") {
      const currentIdx = state.releases.findIndex((r) => r.id === id);
      if (currentIdx === -1) return;
      const targetPos = action === "move-release-up" ? currentIdx : currentIdx + 2;
      btn.disabled = true;
      try {
        await syncReleaseOrder(id, targetPos);
        await loadAllData();
        showBanner(`Moved "${state.releases[targetPos - 1]?.title || "release"}" to position ${targetPos}.`);
      } catch (err) {
        showBanner(friendlyError(err), "error");
        btn.disabled = false;
      }
    } else if (action === "delete-release") {
      const ok = await confirmDelete(
        `Delete release "${title}"?`,
        "All tracks inside this release will also be deleted."
      );
      if (!ok) return;
      try {
        const { error } = await state.supabase.from("releases").delete().eq("id", id);
        if (error) throw error;
        await normalizeReleaseOrderAfterDelete(id);
        await loadAllData();
        showBanner(`Release "${title}" deleted.`);
      } catch (err) {
        showBanner(friendlyError(err), "error");
      }
    } else if (action === "add-track") {
      const release = state.releases.find((r) => r.id === releaseId);
      if (release) openTrackDialog(release);
    } else if (action === "edit-track") {
      const release = state.releases.find((r) => r.id === releaseId);
      const track = release?.tracks?.find((t) => t.id === trackId);
      if (release && track) openTrackDialog(release, track);
    } else if (action === "delete-track") {
      const ok = await confirmDelete(`Delete track "${title}"?`, "This track will be removed from the release.");
      if (!ok) return;
      try {
        const { error } = await state.supabase.from("tracks").delete().eq("id", trackId);
        if (error) throw error;
        await loadAllData();
        showBanner(`Track "${title}" deleted.`);
      } catch (err) {
        showBanner(friendlyError(err), "error");
      }
    }
  });

  showsList.addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const { action, id, title } = btn.dataset;

    if (action === "edit-show") {
      const show = state.shows.find((s) => s.id === id);
      if (show) openShowDialog(show);
    } else if (action === "delete-show") {
      const ok = await confirmDelete(`Delete show "${title}"?`, "This show will be removed from the Live page.");
      if (!ok) return;
      try {
        const { error } = await state.supabase.from("shows").delete().eq("id", id);
        if (error) throw error;
        await loadAllData();
        showBanner(`Show "${title}" deleted.`);
      } catch (err) {
        showBanner(friendlyError(err), "error");
      }
    }
  });

  shopList.addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const { action, id, title } = btn.dataset;

    if (action === "edit-shop") {
      const item = state.shopItems.find((x) => x.id === id);
      if (item) openShopDialog(item);
    } else if (action === "toggle-shop") {
      const item = state.shopItems.find((x) => x.id === id);
      if (!item) return;
      btn.disabled = true;
      try {
        const nextAvail = !item.is_available;
        const { error } = await state.supabase
          .from("shop_items")
          .update({ is_available: nextAvail })
          .eq("id", id);
        if (error) throw error;
        await loadAllData();
        showBanner(`"${item.name}" marked as ${nextAvail ? "Available" : "Sold Out"}.`);
      } catch (err) {
        showBanner(friendlyError(err), "error");
        btn.disabled = false;
      }
    } else if (action === "delete-shop") {
      const ok = await confirmDelete(`Delete item "${title}"?`, "This item will be removed from the Shop catalog.");
      if (!ok) return;
      try {
        const { error } = await state.supabase.from("shop_items").delete().eq("id", id);
        if (error) throw error;
        await loadAllData();
        showBanner(`Item "${title}" deleted.`);
      } catch (err) {
        showBanner(friendlyError(err), "error");
      }
    }
  });

  // ---- App Initialization ----
  async function handleSession(session) {
    state.user = session?.user || null;
    if (!state.user) {
      adminEmailEl.textContent = "";
      setView("login");
      return;
    }

    adminEmailEl.textContent = state.user.email || "";
    setView("dashboard");

    try {
      const savedTab = sessionStorage.getItem(STORAGE_TAB_KEY);
      if (savedTab && ["music", "live", "shop"].includes(savedTab)) {
        activateTab(savedTab);
      }
    } catch (_) {}

    try {
      await loadAllData();
    } catch (err) {
      showBanner(friendlyError(err), "error");
    }
  }

  async function init() {
    setView("loading");

    if (!window.isSupabaseConfigured || !window.isSupabaseConfigured()) {
      setView("login");
      setFormError(loginError, "Supabase configuration is not set in assets/js/supabase-config.js.");
      return;
    }

    try {
      state.supabase = window.getSupabaseClient();
      const { data, error } = await state.supabase.auth.getSession();
      if (error) throw error;

      await handleSession(data.session);

      state.supabase.auth.onAuthStateChange((event, nextSession) => {
        if (event === "INITIAL_SESSION") return;
        if (event === "TOKEN_REFRESHED" && state.user?.id === nextSession?.user?.id) {
          state.user = nextSession?.user || null;
          return;
        }
        handleSession(nextSession);
      });
    } catch (err) {
      setView("login");
      setFormError(loginError, friendlyError(err));
    }
  }

  init();
})();
