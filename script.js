/* ==========================================================
   DATA — edit bagian ini untuk mengubah isi Music & Live
   ========================================================== */

// cover: path gambar (mis. "img/cosmos.jpg"); kosongkan "" untuk pakai cover oval bawaan
// tracks: "audio" = path file MP3 (player sendiri dengan waveform).
//   Jika "audio" kosong tetapi "id" (ID lagu Bandcamp) terisi -> embed Bandcamp; jika keduanya kosong -> link "Listen".
const BC = "https://deportipop.bandcamp.com/track/";
const releases = [
  { title: "Cosmos EP", year: "2026", type: "EP", cover: "img/cosmos.jpg",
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

// Live: kosongkan array ini ([]) jika belum ada jadwal; bagian Live otomatis menampilkan pesan kosong.
const shows = [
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
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const EXT = 'target="_blank" rel="noopener noreferrer"';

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
const BC_BG = "F4E6DA", BC_LINK = "2C6E8A"; // warna embed Bandcamp (hanya dipakai jika lagu belum punya "audio")
releases.forEach(r => {
  const cover = el("div", { class: "cover" }, r.cover ? `<img src="${esc(r.cover)}" alt="Cover art for ${esc(r.title)}">` : "");
  const links = r.links.map(l => `<a href="${esc(l.url)}" ${EXT}>${esc(l.label)}</a>`).join("");
  const meta = r.year ? `${r.type}, ${r.year}` : r.type;
  const tracks = r.tracks && r.tracks.length
    ? `<ol class="tracks">${r.tracks.map(t => {
        if (t.audio) {
          const bars = waveBars(t.title);
          return `<li class="track" data-url="${esc(t.url || "")}"><span class="track-title">${esc(t.title)}</span>` +
                 `<div class="controls"><button type="button" class="play" data-src="${esc(t.audio)}" aria-pressed="false" aria-label="Play ${esc(t.title)}"></button>` +
                 `<div class="wave"><div class="bars base" aria-hidden="true">${bars}</div><div class="bars fill" aria-hidden="true">${bars}</div>` +
                 `<input type="range" class="bar" min="0" max="100" step="0.1" value="0" aria-label="Seek ${esc(t.title)}"></div></div></li>`;
        }
        const player = t.id
          ? `<iframe loading="lazy" title="Play ${esc(t.title)} on Bandcamp" src="https://bandcamp.com/EmbeddedPlayer/track=${encodeURIComponent(t.id)}/size=small/bgcol=${BC_BG}/linkcol=${BC_LINK}/transparent=true/" style="border:0;width:100%;height:42px" seamless></iframe>`
          : (t.url ? `<div class="links"><a href="${esc(t.url)}" ${EXT}>Listen</a></div>` : "<span></span>");
        return `<li class="track"><span class="track-title">${esc(t.title)}</span>${player}</li>`;
      }).join("")}</ol>` : "";
  const head = el("div", { class: "release-head" }, `<h3>${esc(r.title)}</h3><p>${esc(meta)}</p>`);
  const info = el("div", { class: "item" }, `${tracks}<div class="links">${links}</div>`);
  const li = el("li", { class: "release" }); li.append(cover, head, info); relList.append(li);
});

// Player sendiri: satu lagu aktif pada satu waktu
const audio = new Audio();
audio.preload = "none";
let current = null; // { btn, bar }
const setProgress = (bar, pct) => { bar.value = pct; bar.closest(".wave").style.setProperty("--p", pct + "%"); };
relList.addEventListener("click", e => {
  const btn = e.target.closest(".play");
  if (!btn) return;
  const bar = btn.closest(".track").querySelector(".bar");
  if (current && current.btn === btn) { audio.paused ? audio.play() : audio.pause(); return; }
  if (current) { audio.pause(); current.btn.setAttribute("aria-pressed", "false"); setProgress(current.bar, 0); }
  current = { btn, bar };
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
  console.warn("Deportivo: audio gagal dimuat ->", audio.src, "| alasan:", why);
  const row = current.btn.closest(".track");
  const ctrl = row.querySelector(".controls");
  ctrl.innerHTML = row.dataset.url
    ? `<div class="links"><a href="${esc(row.dataset.url)}" ${EXT}>Listen on Bandcamp</a></div>`
    : "<span>Audio unavailable</span>";
  current = null;
}
audio.addEventListener("error", () => audioFailed(audio.error ? "MediaError " + audio.error.code : "unknown"));
audio.addEventListener("play",  () => current && current.btn.setAttribute("aria-pressed", "true"));
audio.addEventListener("pause", () => { if (current && audio.paused) current.btn.setAttribute("aria-pressed", "false"); });
audio.addEventListener("timeupdate", () => { if (current && audio.duration) setProgress(current.bar, (audio.currentTime / audio.duration) * 100); });
audio.addEventListener("ended", () => { if (current) { current.btn.setAttribute("aria-pressed", "false"); setProgress(current.bar, 0); } });

// ---- Live ----
const liveList = document.getElementById("livelist");
if (!shows.length) {
  liveList.append(el("li", { class: "empty" }, "No shows announced yet. Follow us on Instagram for updates."));
} else {
  shows.forEach(s => {
    const tix = s.ticket ? `<a class="btn" href="${esc(s.ticket)}" ${EXT}>Tickets</a>` : "";
    liveList.append(el("li", {},
      `<span class="d">${esc(s.date)}</span><span class="c">${esc(s.city)}</span>` +
      `<span class="v">${esc(s.event)}<small>${esc(s.venue)}</small></span>${tix}`));
  });
}

// ---- Home: rilisan terbaru ----
const latest = document.getElementById("latest");
if (releases[0]) latest.innerHTML = `${esc(releases[0].title)}: <a href="#music">Listen</a>`;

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
