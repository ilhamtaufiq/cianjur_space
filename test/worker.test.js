import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { after, before, beforeEach, test } from "node:test";
import { Miniflare, Response, convertV4MiniflareOptions } from "miniflare";
import { APLIKASI } from "../src/aplikasi.js";
import { terapkan, uptime } from "../worker/uptime.js";

const HTML = readFileSync("dist/index.html", "utf8"); // hasil `astro build`
const HOOK = "https://hook.test/x";
let mf, env, worker;
let jawaban; // host -> fungsi yang membuat Response
let hook = [];
let diperiksa = [];

const opsi = (bindings = {}) => convertV4MiniflareOptions({
  modulesRoot: ".",
  modules: ["worker/index.js", "worker/uptime.js", "src/aplikasi.js"].map(
    (path) => ({ type: "ESModule", path }),
  ),
  serviceBindings: {
    // Meniru penyajian aset statis Cloudflare dari hasil astro build.
    ASSETS: (req) => {
      const path = new URL(req.url).pathname;
      const berkas =
        path === "/"
          ? "dist/index.html"
          : `dist${path.endsWith("/") ? `${path}index.html` : path}`;
      if (!existsSync(berkas)) return new Response("tidak ada", { status: 404 });
      const tipe = berkas.endsWith(".html")
        ? "text/html"
        : berkas.endsWith(".xml")
          ? "application/xml"
          : berkas.endsWith(".txt")
            ? "text/plain"
            : "application/octet-stream";
      return new Response(readFileSync(berkas), {
        headers: { "content-type": tipe },
      });
    },
  },
  compatibilityDate: "2026-12-01",
  compatibilityFlags: ["global_fetch_strictly_public"],
  kvNamespaces: ["STATUS"],
  bindings,
  async outboundService(req) {
    if (req.url === HOOK) {
      hook.push(await req.json());
      return new Response("ok");
    }
    diperiksa.push(req.url);
    const host = new URL(req.url).host;
    return (jawaban[host] ?? (() => new Response("ok")))();
  },
});

before(async () => {
  mf = new Miniflare(opsi());
});
after(() => mf.dispose());
beforeEach(async () => {
  await mf.setOptions(opsi());
  jawaban = {};
  hook = [];
  diperiksa = [];
  const kv = await mf.getKVNamespace("STATUS");
  for (const { name } of (await kv.list()).keys) await kv.delete(name);
  worker = await mf.getWorker();
});

const cron = (menitLalu = 0) =>
  worker.scheduled({
    scheduledTime: new Date(Date.now() - menitLalu * 60_000),
    cron: "*/5 * * * *",
  });
const ambil = (url, init) => mf.dispatchFetch(url, { redirect: "manual", ...init });
const api = async () => (await ambil("https://cianjur.space/api/status")).json();
const statusSiman = async () =>
  (await api()).aplikasi.find((a) => a.id === "siman").status;
const rusak = () => new Response("x", { status: 502 });

test("sebelum ada hasil: Tidak diketahui", async () => {
  const d = await api();
  assert.equal(d.diperiksa_terakhir, null);
  assert.deepEqual(d.aplikasi.map((a) => a.status), Array(4).fill("Tidak diketahui"));
  const html = await (await ambil("https://cianjur.space/")).text();
  assert.equal(html.match(/>Tidak diketahui</g).length, 8); // registri + panel
  assert.doesNotMatch(html, />Beroperasi</);
});

test("cron memeriksa persis empat aplikasi dan landing memakai hasilnya", async () => {
  await cron();
  assert.deepEqual(
    diperiksa.map((u) => new URL(u).origin).sort(),
    APLIKASI.map((a) => a.url).sort(),
  );
  const d = await api();
  assert.ok(d.aplikasi.every((a) => a.status === "Beroperasi" && a.http === 200));
  assert.equal(d.aplikasi[0].uptime_24_jam.persen, 100);
  const html = await (await ambil("https://cianjur.space/")).text();
  assert.equal(html.match(/>Beroperasi</g).length, 8); // registri + panel
  assert.equal(html.match(/data-status="ok"/g).length, 12); // titik + status + chip
  assert.match(html, /pemeriksaan terakhir \d+ \w+ \d{4} pukul \d\d\.\d\d WIB/);
});

test("satu kegagalan belum Terganggu, dua berturut-turut iya, lalu pulih", async () => {
  await cron(14);
  jawaban["siman.cianjur.space"] = rusak;
  await cron(10);
  assert.equal(await statusSiman(), "Beroperasi");
  await cron(5);
  assert.equal(await statusSiman(), "Terganggu");
  const html = await (await ambil("https://cianjur.space/")).text();
  assert.equal(html.match(/data-app-status="siman" data-status="ganggu"/g).length, 3); // titik + status + chip
  assert.equal(html.match(/>Terganggu</g).length, 2);
  const d = await api();
  assert.equal(d.aplikasi.filter((a) => a.status === "Terganggu").length, 1);
  assert.equal(d.aplikasi.find((a) => a.id === "siman").http, 502);
  jawaban = {};
  await cron(0);
  assert.equal(await statusSiman(), "Beroperasi");
});

test("gagal-berhasil-gagal tidak menjadi Terganggu", async () => {
  jawaban["siman.cianjur.space"] = rusak;
  await cron(10);
  assert.equal(await statusSiman(), "Tidak diketahui");
  jawaban = {};
  await cron(5);
  jawaban["siman.cianjur.space"] = rusak;
  await cron(0);
  assert.equal(await statusSiman(), "Beroperasi");
});

test("origin yang menggantung dicatat sebagai timeout", async () => {
  jawaban["siman.cianjur.space"] = () =>
    new Promise((r) => setTimeout(() => r(new Response("lambat")), 12_000));
  await cron();
  const s = (await api()).aplikasi.find((a) => a.id === "siman");
  assert.equal(s.galat, "timeout");
  assert.equal(s.http, null);
});

test("hasil basi (cron berhenti) menjadi Tidak diketahui", async () => {
  await cron(20);
  assert.equal(await statusSiman(), "Tidak diketahui");
});

test("webhook mati secara default, aktif hanya bila diisi", async () => {
  jawaban["siman.cianjur.space"] = rusak;
  await cron(10);
  await cron(5);
  assert.equal(hook.length, 0);

  await mf.setOptions(opsi({ NOTIFY_WEBHOOK_URL: HOOK }));
  worker = await mf.getWorker();
  await cron(3); // masih Terganggu: tidak mengirim ulang
  assert.equal(hook.length, 0);
  jawaban = {};
  await cron(0);
  assert.deepEqual(hook, [{ text: "siman: Beroperasi" }]);
});

test("www dialihkan permanen ke apex beserta path dan query", async () => {
  const r = await ambil("https://www.cianjur.space/api/status?a=1");
  assert.equal(r.status, 301);
  assert.equal(r.headers.get("location"), "https://cianjur.space/api/status?a=1");
});

test("header, 404, 405, dan noindex pada preview", async () => {
  const r = await ambil("https://cianjur.space/");
  assert.equal(r.headers.get("cache-control"), "public, max-age=60");
  assert.match(r.headers.get("content-security-policy"), /default-src 'none'; script-src 'self'/);
  assert.equal(r.headers.get("x-robots-tag"), null);
  assert.match((await ambil("https://x.workers.dev/")).headers.get("x-robots-tag"), /noindex/);
  assert.equal((await ambil("https://cianjur.space/nihil")).status, 404);
  assert.equal((await ambil("https://cianjur.space/", { method: "POST" })).status, 405);
});

test("beranda: posisi aplikasi, hanya empat aplikasi, arumanis huruf kecil", async () => {
  const html = await (await ambil("https://cianjur.space/")).text();
  assert.match(html, /Bawa masalahnya\. Kita lihat bareng, lalu bereskan/);
  assert.match(html, /<title>Jasa Pembuatan Aplikasi Cianjur — Cianjur Space<\/title>/);
  assert.match(html, /rel="canonical" href="https:\/\/cianjur\.space\/">/);
  assert.match(html, /property="og:title"/);
  assert.match(html, /"@type":"ProfessionalService"/);
  assert.match(html, /"@type":"FAQPage"/);
  assert.match(html, /Kabupaten Cianjur/);
  for (const a of APLIKASI) {
    assert.ok(html.includes(`href="${a.url}"`), a.id);
    assert.ok(html.includes(`href="/studi-kasus/${a.id}/"`), a.id);
  }
  assert.doesNotMatch(html, /Arumanis|ARUMANIS/);
  assert.doesNotMatch(html, /financa|tpm|psk|coolify|grafana|komodo|hermes|ruang\.|2fauth|apiamis|perkim/i);
  assert.doesNotMatch(html, /prototipe|status contoh/i);
  assert.doesNotMatch(html, /Air, peta, taman, makam/);
  // Layanan di luar aplikasi disimpan dulu: tidak boleh disebut.
  assert.doesNotMatch(html, /coretax|perpajakan|perizinan|konsultansi konstruksi/i);
  assert.doesNotMatch(html, /(?<![A-Za-z])(DED|KAK|HPS)(?![A-Za-z])/);
  assert.doesNotMatch(html, /Ilham Taufiq/);
  assert.match(html, /status aplikasi diperiksa tiap 5 menit/);
  assert.match(html, /Bukan kanal resmi Pemerintah Kabupaten Cianjur/);
});

test("halaman SEO: semua terlayani, judul unik, canonical benar", async () => {
  const { HALAMAN } = await import("../src/halaman.js");
  const judul = new Set();
  for (const path of HALAMAN) {
    const r = await ambil(`https://cianjur.space${path}`);
    assert.equal(r.status, 200, path);
    const html = await r.text();
    const t = html.match(/<title>([^<]+)<\/title>/)[1];
    assert.ok(!judul.has(t), `judul ganda: ${t}`);
    judul.add(t);
    assert.ok(
      html.includes(`rel="canonical" href="https://cianjur.space${path}"`),
      path,
    );
    assert.match(html, /<html lang="id"/, path);
    assert.match(html, /name="description" content="[^"]{50,}"/, path);
    assert.doesNotMatch(html, /coretax|perizinan|Ilham Taufiq/i, path);
  }
  const sitemap = await (await ambil("https://cianjur.space/sitemap.xml")).text();
  for (const path of HALAMAN) {
    assert.ok(sitemap.includes(`<loc>https://cianjur.space${path}</loc>`), path);
  }
  const robots = await (await ambil("https://cianjur.space/robots.txt")).text();
  assert.match(robots, /Sitemap: https:\/\/cianjur\.space\/sitemap\.xml/);
});

test("riwayat per jam: persentase dan pemangkasan 30 hari", () => {
  const T = Date.UTC(2026, 11, 30, 12);
  const jam = 3_600_000;
  let r;
  for (let i = 40 * 24; i >= 0; i--) r = terapkan(r, { ok: i !== 30, http: 200, ms: 1 }, T - i * jam);
  assert.equal(Object.keys(r.jam).length, 720);
  assert.deepEqual(uptime(r.jam, T, 24), { persen: 100, pemeriksaan: 24 });
  assert.deepEqual(uptime(r.jam, T, 720), { persen: 99.86, pemeriksaan: 720 });
});


test("halaman patuh CSP: hanya skrip eksternal origin sendiri, tanpa gaya inline", () => {
  const skrip = [...HTML.matchAll(/<script[^>]*>/g)].map((m) => m[0]);
  // utama.js satu-satunya skrip yang dijalankan; JSON-LD blok data SEO.
  assert.deepEqual(skrip, [
    '<script type="application/ld+json">',
    '<script type="application/ld+json">',
    '<script src="/utama.js" defer>',
  ]);
  assert.doesNotMatch(HTML, /<style|\sstyle=|url\(data:|fonts\.googleapis|fonts\.gstatic/i);
});
