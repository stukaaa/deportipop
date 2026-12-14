/* ============================================================================
   KONFIGURASI SUPABASE — DEPORTIVO WEBSITE
   Dipakai bersama oleh halaman utama (pengunjung) dan halaman admin (/admin).
   ============================================================================ */

// 1. Buka Supabase Dashboard -> Project Settings -> Data API / API Keys.
// 2. Tempel Project URL dan Publishable key (atau anon public key) di bawah ini.
//
// PERINGATAN KEAMANAN:
// - HANYA gunakan "Publishable key" (sb_publishable_...) atau "anon public" key.
// - JANGAN PERNAH menempelkan "Secret key" (sb_secret_...) atau "service_role" key
//   di file frontend ini karena bisa dilihat publik di browser!
// - Publishable / anon key aman ditaruh di sini karena database sudah dilindungi
//   oleh Row Level Security (RLS) dari supabase/schema.sql.

const SUPABASE_URL = "https://awfjkycuwhkcshwxmgqf.supabase.co";
const SUPABASE_KEY = "sb_publishable_kXb8gdmDCt5Np3n8tXfLXA_6wLT5M9h";

window.DEPORTIVO_SUPABASE_CONFIG = {
  url: SUPABASE_URL,
  key: SUPABASE_KEY,
  storageBucket: "media",
};

/**
 * Mengecek apakah URL & key Supabase sudah diisi oleh user.
 */
window.isSupabaseConfigured = function isSupabaseConfigured() {
  return (
    Boolean(SUPABASE_URL) &&
    Boolean(SUPABASE_KEY) &&
    !SUPABASE_URL.includes("ISI_PROJECT_URL") &&
    !SUPABASE_KEY.includes("ISI_PUBLISHABLE_KEY")
  );
};

let supabaseClientInstance = null;

/**
 * Mengembalikan instance client Supabase (singleton).
 * Membutuhkan library CDN @supabase/supabase-js@2 yang dimuat di HTML.
 */
window.getSupabaseClient = function getSupabaseClient() {
  if (supabaseClientInstance) {
    return supabaseClientInstance;
  }

  if (!window.supabase || typeof window.supabase.createClient !== "function") {
    throw new Error(
      "Library Supabase JS belum dimuat. Pastikan tag <script> CDN @supabase/supabase-js@2 sudah terpasang."
    );
  }

  if (!window.isSupabaseConfigured()) {
    throw new Error(
      "Konfigurasi Supabase belum diisi. Lengkapi SUPABASE_URL dan SUPABASE_KEY di assets/js/supabase-config.js."
    );
  }

  supabaseClientInstance = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  return supabaseClientInstance;
};
