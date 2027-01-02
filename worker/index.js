import { BEROPERASI, TERGANGGU, bacaStatus, jalankanPemeriksaan } from "./uptime.js";

const APEX = "cianjur.space";

const HEADER_KEAMANAN = {
  // script-src 'self' hanya untuk /utama.js (tab, FAQ, menu, tampilan);
  // skrip inline tetap dilarang. Data terstruktur JSON-LD adalah blok data,
  // bukan skrip yang dijalankan.
  "content-security-policy":
    "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=(), geolocation=(), microphone=()",
};

const KODE = { [BEROPERASI]: "ok", [TERGANGGU]: "ganggu" };

const formatWaktu = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  dateStyle: "long",
  timeStyle: "short",
});

function jawab(isi, tipe, { status = 200, cache = "no-store", ...lain } = {}) {
  return new Response(isi, {
    status,
    headers: {
      ...HEADER_KEAMANAN,
      "content-type": `${tipe}; charset=utf-8`,
      "cache-control": cache,
      ...lain,
    },
  });
}

/** Mengisi status nyata ke halaman statis buatan Astro. */
async function halaman(request, env, robots) {
  const [aset, data] = await Promise.all([
    env.ASSETS.fetch(request),
    bacaStatus(env),
  ]);
  if (!aset.ok) return null;

  const tipe = aset.headers.get("content-type") ?? "";
  if (!tipe.includes("text/html")) {
    // Berkas statis lain (gaya, skrip, font, sitemap, robots): teruskan
    // apa adanya dengan header keamanan; cache mengikuti aset/_headers.
    const headers = new Headers(aset.headers);
    for (const [k, v] of Object.entries(HEADER_KEAMANAN)) headers.set(k, v);
    for (const [k, v] of Object.entries(robots)) headers.set(k, v);
    if (!headers.has("cache-control")) {
      headers.set("cache-control", "public, max-age=3600");
    }
    return new Response(aset.body, { status: aset.status, headers });
  }

  // Status tampil di registri hero dan chip tiap panel studi kasus.
  const isi = new HTMLRewriter();
  for (const a of data.aplikasi) {
    isi.on(`[data-app-status="${a.id}"]`, {
      element: (el) => el.setAttribute("data-status", KODE[a.status] ?? "tak-tahu"),
    });
    isi.on(`[data-app-status="${a.id}"] [data-isi="status"]`, {
      element: (el) => el.setInnerContent(a.status),
    });
  }
  if (data.diperiksa_terakhir) {
    const waktu = formatWaktu.format(new Date(data.diperiksa_terakhir));
    isi.on('[data-isi="diperiksa"]', {
      element: (el) => el.setInnerContent(`pemeriksaan terakhir ${waktu} WIB`),
    });
  }

  const { body } = isi.transform(aset);
  return jawab(body, "text/html", { cache: "public, max-age=60", ...robots });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.hostname === `www.${APEX}`) {
      return new Response(null, {
        status: 301,
        headers: {
          ...HEADER_KEAMANAN,
          location: `https://${APEX}${url.pathname}${url.search}`,
          "cache-control": "public, max-age=3600",
        },
      });
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
      return jawab("Metode tidak didukung.\n", "text/plain", {
        status: 405,
        allow: "GET, HEAD",
      });
    }

    // Preview di workers.dev tidak boleh terindeks.
    const robots =
      url.hostname === APEX ? {} : { "x-robots-tag": "noindex, nofollow" };

    if (url.pathname === "/api/status") {
      const isi = JSON.stringify(await bacaStatus(env), null, 2);
      return jawab(isi, "application/json", {
        cache: "public, max-age=30",
        ...robots,
      });
    }

    const hasil = await halaman(request, env, robots);
    if (hasil) return hasil;
    return jawab("Halaman tidak ditemukan.\n", "text/plain", {
      status: 404,
      ...robots,
    });
  },

  async scheduled(event, env) {
    await jalankanPemeriksaan(env, event.scheduledTime);
  },
};
