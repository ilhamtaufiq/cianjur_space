# cianjur-space-landing

Satu Cloudflare Worker untuk apex `cianjur.space`: situs Cianjur Space,
proyek kolektif sumber terbuka yang membangun dan menjalankan aplikasi untuk
pekerjaan di Kabupaten Cianjur, pemeriksaan uptime empat aplikasinya tiap
5 menit, dan `GET /api/status`. `www.cianjur.space` dialihkan 301 ke apex.
Deploy manual, tanpa CI.

Astro membangun halaman statis ke `dist/`: beranda, halaman layanan
(`/layanan/` beserta lima halaman rinciannya), studi kasus empat aplikasi
(`/studi-kasus/` beserta halaman tiap aplikasi), `/tentang/`, `/model/`,
`/artikel/` (indeks catatan yang direncanakan, belum ada yang terbit), dan
`/kontak/`. Tiap halaman punya judul, keterangan, dan canonical sendiri,
ditambah Open Graph, `sitemap.xml` dari daftar halaman yang sama
(`src/halaman.js`), `robots.txt`, dan data terstruktur ProfessionalService
dengan wilayah layanan Kabupaten Cianjur serta FAQPage di beranda.
Pendaftaran ke Google Search Console dan Bing Webmaster Tools belum
dilakukan; peringkat pencarian tidak dijanjikan.

Worker mengisi status nyata ke halaman pada tiap permintaan. Satu-satunya
JavaScript yang dijalankan di browser adalah `public/utama.js` (tab studi
kasus, FAQ, menu ponsel, tombol tampilan terang/gelap yang tersimpan);
tanpa JavaScript semua panel dan jawaban FAQ tampil dan tautan ke tiap
aplikasi tetap bisa diakses. CSP hanya mengizinkan skrip dari origin sendiri
(`script-src 'self'`), tanpa skrip inline selain blok data JSON-LD.

Tampilannya meja kerja dan arsip berkas: kertas krem bergaris, garis kontur
gunung, cap, dan label map, dengan palet lambang Kabupaten Cianjur (kuning
emas, hijau gunung, biru air). Lambangnya sendiri tidak dipasang karena
situs ini bukan kanal resmi Pemerintah Kabupaten Cianjur. Logo Cianjur Space
adalah siluet gunung hijau tua bergaris kontur emas dengan gelombang biru di
bawahnya (favicon di `public/favicon.svg`). Font Archivo, Bricolage
Grotesque, Spectral, dan IBM Plex Mono di-host sendiri lewat paket
`@fontsource`, tanpa CDN.

Empat aplikasi milik Cianjur Space — arumanis, arsgis, pertamak, siman —
kodenya terbuka berlisensi MIT; data di dalamnya hanya untuk kepentingan
dinas atau instansi pemiliknya. Pendampingan yang ditawarkan hanya seputar
aplikasi. Pekerjaan aplikasi untuk klien tertutup dan rahasia.

| Berkas | Isi |
| --- | --- |
| `src/aplikasi.js` | Daftar aplikasi (satu-satunya tempat) |
| `src/halaman.js` | Daftar halaman publik untuk sitemap dan tautan antarhalaman |
| `src/faq.js` | Pertanyaan yang sering diajukan (tampilan dan data terstruktur) |
| `src/pages/` | Beranda dan halaman layanan, studi kasus, tentang, model, artikel, kontak, sitemap |
| `src/layouts/Utama.astro` | Kerangka halaman: metadata SEO, header, footer |
| `src/components/` | Bagian halaman (hero, layanan, studi kasus, tentang, model, FAQ, kontak) |
| `src/gaya.css` | Gaya meja kerja dan arsip berkas, terang dan gelap |
| `public/utama.js` | Tab studi kasus, FAQ, menu ponsel, tampilan terang/gelap |
| `worker/index.js` | Routing semua halaman, header keamanan, pengisian status |
| `worker/uptime.js` | Pemeriksaan, ambang gagal, riwayat, webhook opsional |
| `scripts/cadangan.mjs` | Ekspor DNS, domain/route Worker, ingress tunnel (hanya baca) |
| `cadangan/` | Hasil cadangan, tidak masuk git |

## Uji lokal

```bash
npm install
npm test
npm run preview
```

`npm run dev` hanya untuk mengerjakan tampilan (tanpa status). Pada
`npm run preview`, picu cron dengan
`curl "http://localhost:8787/__scheduled?cron=*/5+*+*+*+*"`.

## Akses Cloudflare

Pilih salah satu: `npx wrangler login`, atau env `CLOUDFLARE_API_TOKEN`.
`scripts/cadangan.mjs` memerlukan token. Izin token:

- Akun: Workers Scripts Edit, Workers KV Storage Edit, Account Settings Read,
  Cloudflare Tunnel Edit
- Zona, dibatasi ke `cianjur.space` saja: Zone Read, DNS Edit, Workers Routes Edit

## Pemasangan pertama (bergerbang)

Keadaan sebelum pemasangan (cadangan 30 Des 2026):

- Apex dilayani Worker lama **`cianjur-space-landing`** lewat route
  `cianjur.space/*`. Worker baru sengaja bernama lain, `cianjur-space-direktori`;
  memakai nama lama akan langsung menimpa apex.
- DNS apex dan `www` berupa CNAME (tunnel `coolify-cianjur-space`, dan apex).
- Tunnel itu masih memuat ingress `cianjur.space` → `http://localhost:2368`.

1. **Cadangan.** Ada di `cadangan/20261230-0043-sebelum/`. Ulangi dengan
   `node scripts/cadangan.mjs` bila pemasangan dilakukan di hari lain.
2. **Preview.** `npm run deploy` dengan `wrangler.jsonc` apa adanya. Buka alamat
   workers.dev yang dicetak, tunggu cron pertama, cek `/` dan `/api/status`.
3. **Custom domain.** Di `wrangler.jsonc` ubah `workers_dev` menjadi `false`, buka
   komentar `routes`, jalankan `npm run deploy` **dari terminal interaktif**.
   Setujui penggantian DNS hanya untuk `cianjur.space` dan `www.cianjur.space`.
   Tanpa terminal interaktif, Wrangler menimpa tanpa bertanya. Apex masih
   menampilkan situs lama, karena route menang atas custom domain.
4. **Pindahkan apex.** Hapus route `cianjur.space/*` (Workers & Pages →
   `cianjur-space-landing` → Domains & Routes). **Jangan hapus Worker-nya.**
   Route `arumanis.cianjur.space/pengawasan/*` tidak disentuh.
5. **Verifikasi**, cadangkan sekali lagi, lalu
   `diff -r cadangan/<sebelum> cadangan/<sesudah>`. Hanya apex/www yang boleh beda.
6. **Ingress.** Baru sesudah apex terverifikasi, hapus entri `cianjur.space` dari
   tunnel `coolify-cianjur-space`. Entri lain dan catch-all tidak diubah.

## Deploy ulang

`npm test`, lalu `npm run deploy`.

## Mengubah daftar aplikasi

Edit `src/aplikasi.js`, buat halaman studi kasusnya di
`src/pages/studi-kasus/` beserta panel catatannya di `src/components/studi/`,
tambahkan halamannya ke `src/halaman.js`, sesuaikan jumlah di
`test/worker.test.js`, lalu deploy ulang. `id` adalah kunci riwayat:
mempertahankannya mempertahankan uptime.

## Rollback

- **Kembali ke situs lama (tercepat):** buat lagi route `cianjur.space/*` ke
  Worker `cianjur-space-landing`. Route menang atas custom domain, jadi DNS tidak
  perlu diubah dulu.
- **Memulihkan DNS sepenuhnya:** sesudah route kembali, lepas custom domain apex
  dan `www` dari `cianjur-space-direktori`, lalu buat ulang kedua CNAME persis
  seperti di `dns.json` cadangan. Jadikan `routes` komentar lagi supaya deploy
  berikutnya tidak mengambil alih apex.
- **Versi Worker yang buruk:** `npx wrangler rollback`.
- **Ingress:** kembalikan entri dari `tunnel-coolify-cianjur-space.json`.

## Catatan perilaku

- **Penyimpanan: KV, dua kunci.** `riwayat` berisi hitungan [berhasil, total] per
  jam selama 30 hari, `ringkasan` berisi hasil terakhir dan uptime siap baca. D1
  berarti skema, migrasi, dan ±34 ribu baris per 30 hari untuk hasil yang sama.
  Penulisan 576 kali per hari, di bawah batas 1.000 per hari paket gratis (batas
  itu berlaku per akun).
- **Status.** Berhasil = respons akhir 2xx dalam 10 detik. Dua kegagalan
  berturut-turut → Terganggu. Satu keberhasilan → Beroperasi. Hasil berumur lebih
  dari 15 menit → Tidak diketahui.
- **Kesegaran.** KV bisa tertunda ±60 detik; cache halaman 60 detik, API 30 detik.
- **Webhook opsional** mati selama secret kosong. Mengaktifkan:
  `npx wrangler secret put NOTIFY_WEBHOOK_URL`. Worker mengirim `{"text": "..."}`
  saat aplikasi masuk atau keluar dari status Terganggu.
