// Daftar halaman publik: satu sumber untuk sitemap dan tautan antarhalaman.
// Judul dan keterangan tiap halaman ditulis di berkas halamannya masing-masing.
export const LAYANAN = [
  { slug: "memakai-aplikasi-sumber-terbuka", nama: "Memakai aplikasi yang sudah terbuka" },
  { slug: "aplikasi-sistem-informasi", nama: "Aplikasi dan sistem informasi" },
  { slug: "peta-data-lapangan", nama: "Peta dan data lapangan" },
  { slug: "aplikasi-ponsel-lapangan", nama: "Aplikasi ponsel lapangan" },
  { slug: "pendampingan-aplikasi", nama: "Pelatihan, dukungan, dan pengembangan lanjutan" },
];

export const HALAMAN = [
  "/",
  "/layanan/",
  ...LAYANAN.map((l) => `/layanan/${l.slug}/`),
  "/studi-kasus/",
  "/studi-kasus/arumanis/",
  "/studi-kasus/arsgis/",
  "/studi-kasus/pertamak/",
  "/studi-kasus/siman/",
  "/tentang/",
  "/model/",
  "/artikel/",
  "/kontak/",
];
