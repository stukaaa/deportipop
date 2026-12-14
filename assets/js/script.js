/* ==========================================================
   DATA CADANGAN (FALLBACK) — dipakai jika Supabase belum diisi / sedang offline
   ========================================================== */

const BC = "https://deportipop.bandcamp.com/track/";
const FALLBACK_RELEASES = [
  { title: "Cosmos EP", year: "2026", type: "EP", cover: "assets/img/cosmos.jpg",
    tracks: [
      { title: "Limits From Above", audio: "audio/limits-from-above.mp3", url: BC + "01-limits-from-above" },
      { title: "Happy Thoughts",    id: "", audio: "audio/happythoughts.mp3", url: BC + "02-happy-thoughts" },
      { title: "Perfect Cosmos",    id: "", audio: "audio/perfectcosmos.mp3", url: BC + "03-perfect-cosmos" },
      { title: "Bloom (hidden track)", id: "", audio: "audio/bloom.mp3",      url: "" },
      { title: "Faithless",         id: "", audio: "audio/faithless.mp3",     url: BC + "04-faithless" },
    ],
    links: [{ label: "YouTube Music", url: "https://bit.ly/DeportivoCosmosEP" },
            { label: "Bandcamp", url: "https://deportipop.bandcamp.com/music" }] },
  { title: "Limits From Above (Demo)", year: "2026", type: "Demo", cover: "",
    tracks: [],
    links: [{ label: "Bandcamp", url: BC + "limits-from-above-demo" }] },
];

const FALLBACK_SHOWS = [
  { date: "19 December 2026", city: "Jakarta", event: "Jakarta Popfest - Christmas Party 2026", venue: "Kios Ojo Keos",
    ticket: "https://www.instagram.com/p/Dgtw9biJLiJ/" },
];

/* ==========================================================
   KODE — biasanya tidak perlu diubah
   ========================================================== */
const el = (tag, attrs = {}, html = "") => {
  const n = document.createElement(tag);
  Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v));
  n.innerHTML = html;
  return n;
};
const esc = s => String(s ?? "").replace(/[&<>'"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[c]));
const EXT = 'target="_blank" rel="noopener noreferrer"';
const safeUrl = raw => {
  const val = String(raw || "").trim();
  if (!/^(https?:\/\/|\/(?!\/)|assets\/img\/|img\/|audio\/)/i.test(val)) return "";
  return val.replace(/^img\//i, "assets/img/");
};
function formatShowDate(rawDate) {
  const val = String(rawDate || "").trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(val);
  if (!match) return val;
  const months = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];
  const monthName = months[Number(match[2]) - 1] || "";
  return `${Number(match[3])} ${monthName} ${match[1]}`.trim();
}

// Dinamika bar (waveform): tinggi batang acak-tapi-tetap (seed dari judul lagu). Ubah BAR_COUNT untuk jumlah batang.
const BAR_COUNT = 56;
function waveBars(seed) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const rnd = () => { h |= 0; h = h + 0x6D2B79F5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  let prev = .5, out = "";
  for (let i = 0; i < BAR_COUNT; i++) {
    prev = prev * .25 + rnd() * .75;
    const envelope = .55 + .45 * Math.sin((i / BAR_COUNT) * Math.PI);
    out += `<i style="height:${Math.round(12 + Math.min(1, prev * envelope * 1.1) * 88)}%"></i>`;
  }
  return out;
}

// ---- Music ----
const relList = document.getElementById("releases");
const latest = document.getElementById("latest");
const BC_BG = "F4E6DA", BC_LINK = "2C6E8A"; // warna embed Bandcamp (hanya dipakai jika lagu belum punya "audio")

// Player sendiri: satu lagu aktif pada satu waktu
const audio = new Audio();
if (/^https?:$/.test(location.protocol)) audio.crossOrigin = "anonymous";
audio.preload = "none";
let current = null; // { btn, bar, cells }

function renderReleases(list) {
  if (current) { audio.pause(); stopBeat(); current = null; }
  relList.innerHTML = "";
  latest.innerHTML = "";

  if (!list.length) {
    relList.append(el("li", { class: "empty" }, "No releases yet."));
    return;
  }

  list.forEach(r => {
    const coverSrc = safeUrl(r.cover_url ?? r.cover);
    const cover = el("div", { class: "cover" }, coverSrc ? `<img src="${esc(coverSrc)}" alt="Cover art for ${esc(r.title)}">` : "");
    const rawLinks = Array.isArray(r.links) ? r.links : [];
    const links = rawLinks
      .map(l => {
        const href = safeUrl(l.url);
        return href ? `<a href="${esc(href)}" ${EXT}>${esc(l.label || href)}</a>` : "";
      })
      .join("");
    const meta = r.year ? `${r.type || "Release"}, ${r.year}` : (r.type || "Release");
    const rawTracks = Array.isArray(r.tracks) ? r.tracks : [];
    const tracks = rawTracks.length
      ? `<ol class="tracks">${rawTracks.map(t => {
          const audioSrc = safeUrl(t.audio_url ?? t.audio);
          const extUrl = safeUrl(t.external_url ?? t.url);
          const bcId = String(t.bandcamp_id ?? t.id ?? "").trim();
          if (audioSrc) {
            const bars = waveBars(t.title || "");
            return `<li class="track" data-url="${esc(extUrl)}"><span class="track-title">${esc(t.title)}</span>` +
                   `<div class="controls"><button type="button" class="play" data-src="${esc(audioSrc)}" aria-pressed="false" aria-label="Play ${esc(t.title)}"></button>` +
                   `<div class="wave"><div class="bars base" aria-hidden="true">${bars}</div><div class="bars fill" aria-hidden="true">${bars}</div>` +
                   `<input type="range" class="bar" min="0" max="100" step="0.1" value="0" aria-label="Seek ${esc(t.title)}"></div></div></li>`;
          }
          const player = bcId
            ? `<iframe loading="lazy" title="Play ${esc(t.title)} on Bandcamp" src="https://bandcamp.com/EmbeddedPlayer/track=${encodeURIComponent(bcId)}/size=small/bgcol=${BC_BG}/linkcol=${BC_LINK}/transparent=true/" style="border:0;width:100%;height:42px" seamless></iframe>`
            : (extUrl ? `<div class="links"><a href="${esc(extUrl)}" ${EXT}>Listen</a></div>` : "<span></span>");
          return `<li class="track"><span class="track-title">${esc(t.title)}</span>${player}</li>`;
        }).join("")}</ol>` : "";
    const head = el("div", { class: "release-head" }, `<h3>${esc(r.title)}</h3><p>${esc(meta)}</p>`);
    const info = el("div", { class: "item" }, `${tracks}<div class="links">${links}</div>`);
    const li = el("li", { class: "release" }); li.append(cover, head, info); relList.append(li);
  });

  if (list[0]) latest.innerHTML = `${esc(list[0].title)}: <a href="#music">Listen</a>`;
}
// ---- Waveform bergerak mengikuti musik (Web Audio API) ----
// Tiap batang bereaksi pada rentang frekuensi tertentu (bass di kiri, treble di kanan), jadi batang
// bergerak mengikuti beat. Hanya aktif di http(s), mis. GitHub Pages. Jika halaman dibuka langsung
// dari folder (file://), browser membisukan audio bila dihubungkan ke analyser, jadi animasi dilewati
// dan lagu tetap terdengar normal.
const BEAT_MIN = 0.3;   // tinggi minimum batang saat musik pelan (0 - 1). Naikkan agar gerakan lebih halus.
const BEAT_GAIN = 1.25; // kepekaan terhadap musik. Naikkan agar batang lebih "naik-turun".
const canAnimate = /^https?:$/.test(location.protocol) && !matchMedia("(prefers-reduced-motion: reduce)").matches;
let audioCtx = null, analyser = null, freqData = null, beatRaf = 0;
function setupAnalyser() {
  if (!canAnimate || analyser) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AC();
    const src = audioCtx.createMediaElementSource(audio);
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 512;
    analyser.smoothingTimeConstant = 0.75;
    src.connect(analyser);
    analyser.connect(audioCtx.destination);
    freqData = new Uint8Array(analyser.frequencyBinCount);
  } catch (err) { console.warn("Deportivo: animasi waveform tidak aktif", err); analyser = null; }
}
function beatFrame() {
  beatRaf = 0;
  if (!current || !analyser || audio.paused) return;
  analyser.getByteFrequencyData(freqData);
  const n = BAR_COUNT, cells = current.cells;
  for (let i = 0; i < n; i++) {
    const bin = 1 + Math.floor(Math.pow(i / (n - 1), 1.6) * 110);
    const k = BEAT_MIN + (1 - BEAT_MIN) * Math.min(1, (freqData[bin] / 255) * BEAT_GAIN);
    const tf = "scaleY(" + k.toFixed(3) + ")";
    cells[i].style.transform = tf;      // lapisan redup
    cells[i + n].style.transform = tf;  // lapisan terisi (bagian yang sudah diputar)
  }
  beatRaf = requestAnimationFrame(beatFrame);
}
function startBeat() { if (analyser && current && !beatRaf) beatRaf = requestAnimationFrame(beatFrame); }
function stopBeat() {
  if (beatRaf) { cancelAnimationFrame(beatRaf); beatRaf = 0; }
  if (current && current.cells) current.cells.forEach(c => { c.style.transform = ""; }); // kembali ke bentuk waveform semula
}

const setProgress = (bar, pct) => { bar.value = pct; bar.closest(".wave").style.setProperty("--p", pct + "%"); };
relList.addEventListener("click", e => {
  const btn = e.target.closest(".play");
  if (!btn) return;
  const bar = btn.closest(".track").querySelector(".bar");
  setupAnalyser(); // harus dipanggil dari klik pengguna
  if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
  if (current && current.btn === btn) { audio.paused ? audio.play() : audio.pause(); return; }
  if (current) { audio.pause(); stopBeat(); current.btn.setAttribute("aria-pressed", "false"); setProgress(current.bar, 0); }
  const cells = [...btn.closest(".track").querySelectorAll(".bars i")]; // 56 batang redup + 56 batang terisi
  cells.forEach(c => { c.style.transformOrigin = "bottom"; c.style.transition = "transform .09s linear"; });
  current = { btn, bar, cells };
  audio.src = btn.dataset.src;
  btn.setAttribute("aria-pressed", "true");
  audio.play().catch(err => {
    if (!current || current.btn !== btn) return; // sudah pindah ke lagu lain
    if (err && err.name === "NotSupportedError") audioFailed(err.name); // file tidak ditemukan / format tidak didukung
    else btn.setAttribute("aria-pressed", "false");
  });
});
relList.addEventListener("input", e => {
  const bar = e.target.closest(".bar");
  if (!bar) return;
  if (current && current.bar === bar && audio.duration) audio.currentTime = (bar.value / 100) * audio.duration;
  else setProgress(bar, 0);
});
// Jika file audio gagal dimuat (mis. 404 di hosting), jangan diam saja: tampilkan pesan / link pengganti.
// Detail error juga tercatat di Console browser (F12 > Console) untuk diagnosis.
function audioFailed(why) {
  if (!current) return;
  stopBeat();
  console.warn("Deportivo: audio gagal dimuat ->", audio.src, "| alasan:", why);
  const row = current.btn.closest(".track");
  const ctrl = row.querySelector(".controls");
  ctrl.innerHTML = row.dataset.url
    ? `<div class="links"><a href="${esc(row.dataset.url)}" ${EXT}>Listen on Bandcamp</a></div>`
    : "<span>Audio unavailable</span>";
  current = null;
}
audio.addEventListener("error", () => audioFailed(audio.error ? "MediaError " + audio.error.code : "unknown"));
audio.addEventListener("play",  () => { if (current) { current.btn.setAttribute("aria-pressed", "true"); startBeat(); } });
audio.addEventListener("pause", () => { if (current && audio.paused) { current.btn.setAttribute("aria-pressed", "false"); stopBeat(); } });
audio.addEventListener("timeupdate", () => { if (current && audio.duration) setProgress(current.bar, (audio.currentTime / audio.duration) * 100); });
audio.addEventListener("ended", () => { if (current) { stopBeat(); current.btn.setAttribute("aria-pressed", "false"); setProgress(current.bar, 0); } });

// ---- Live ----
const liveList = document.getElementById("livelist");
function renderShows(list) {
  liveList.innerHTML = "";
  if (!list.length) {
    liveList.append(el("li", { class: "empty" }, "No shows announced yet. Follow us on Instagram for updates."));
    return;
  }
  list.forEach(s => {
    const tixHref = safeUrl(s.ticket_url ?? s.ticket);
    const tix = tixHref ? `<a class="btn" href="${esc(tixHref)}" ${EXT}>Tickets</a>` : "";
    const dateLabel = formatShowDate(s.show_date ?? s.date);
    liveList.append(el("li", {},
      `<span class="d">${esc(dateLabel)}</span><span class="c">${esc(s.city)}</span>` +
      `<span class="v">${esc(s.event)}<small>${esc(s.venue)}</small></span>${tix}`));
  });
}

// ---- Shop ----
const shopList = document.getElementById("shoplist");
function renderShop(list) {
  if (!shopList) return;
  shopList.innerHTML = "";
  if (!list.length) {
    shopList.append(el("li", { class: "empty" }, "Coming soon."));
    return;
  }
  list.forEach(item => {
    const imgSrc = safeUrl(item.image_url);
    const cover = `<div class="shop-cover">${imgSrc ? `<img src="${esc(imgSrc)}" alt="${esc(item.name)}" loading="lazy">` : ""}</div>`;
    const meta = item.category ? `<p class="shop-meta">${esc(item.category)}</p>` : "";
    const price = item.price ? `<p class="shop-price">${esc(item.price)}</p>` : "";
    const desc = item.description ? `<p class="shop-desc">${esc(item.description)}</p>` : `<p class="shop-desc"></p>`;
    const buyHref = safeUrl(item.buy_url);
    let action = "";
    if (item.is_available === false) {
      action = `<div class="shop-actions"><span class="shop-status">Sold Out</span></div>`;
    } else if (buyHref) {
      action = `<div class="shop-actions"><a class="btn" href="${esc(buyHref)}" ${EXT}>${esc(item.buy_label || "Order")}</a></div>`;
    }
    shopList.append(el("li", { class: "shop-item" }, `${cover}${meta}<h3>${esc(item.name)}</h3>${price}${desc}${action}`));
  });
}

// ---- Muat data dari Supabase (dengan fallback jika offline / belum dikonfigurasi) ----
async function loadSiteData() {
  if (!window.isSupabaseConfigured || !window.isSupabaseConfigured() || typeof window.getSupabaseClient !== "function") {
    renderReleases(FALLBACK_RELEASES);
    renderShows(FALLBACK_SHOWS);
    renderShop([]);
    return;
  }

  relList.innerHTML = '<li class="loading-note">Loading music...</li>';
  liveList.innerHTML = '<li class="loading-note">Loading shows...</li>';
  if (shopList) shopList.innerHTML = '<li class="loading-note">Loading shop...</li>';

  try {
    const supabase = window.getSupabaseClient();
    const [relRes, showRes, shopRes] = await Promise.all([
      supabase
        .from("releases")
        .select("*, tracks(*)")
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: false })
        .order("track_order", { referencedTable: "tracks", ascending: true })
        .order("created_at", { referencedTable: "tracks", ascending: true }),
      supabase
        .from("shows")
        .select("*")
        .order("show_date", { ascending: true })
        .order("created_at", { ascending: true }),
      supabase
        .from("shop_items")
        .select("*")
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: false }),
    ]);

    if (relRes.error) {
      console.warn("Deportivo: gagal memuat rilisan dari Supabase", relRes.error);
      renderReleases(FALLBACK_RELEASES);
    } else {
      renderReleases(relRes.data || []);
    }

    if (showRes.error) {
      console.warn("Deportivo: gagal memuat jadwal dari Supabase", showRes.error);
      renderShows(FALLBACK_SHOWS);
    } else {
      renderShows(showRes.data || []);
    }

    if (shopRes.error) {
      console.warn("Deportivo: gagal memuat shop dari Supabase", shopRes.error);
      renderShop([]);
    } else {
      renderShop(shopRes.data || []);
    }
  } catch (err) {
    console.warn("Deportivo: koneksi Supabase gagal, memakai data cadangan", err);
    renderReleases(FALLBACK_RELEASES);
    renderShows(FALLBACK_SHOWS);
    renderShop([]);
  }
}

loadSiteData();

// ---- Header: solid setelah discroll ----
const onScroll = () => document.body.classList.toggle("scrolled", window.scrollY > 40);
window.addEventListener("scroll", onScroll, { passive: true });
onScroll();

// ---- Oval bergerak halus mengikuti kursor di hero (dimatikan jika reduced motion) ----
const ovals = document.querySelector(".ovals");
if (ovals && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
  window.addEventListener("pointermove", e => {
    ovals.style.setProperty("--px", ((e.clientX / innerWidth - .5) * 24) + "px");
    ovals.style.setProperty("--py", ((e.clientY / innerHeight - .5) * 24) + "px");
  });
}
