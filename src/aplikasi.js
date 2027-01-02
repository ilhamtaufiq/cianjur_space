// Satu-satunya daftar aplikasi: dipakai landing, pemeriksaan, dan /api/status.
// `id` adalah kunci riwayat di KV; jangan diganti untuk aplikasi yang sama.
// Hanya aplikasi publik. Jangan menambah aplikasi admin/internal di sini.
// Ilustrasi antarmuka per aplikasi ada di src/components/Ilustrasi.astro,
// dipilih menurut `id`; aplikasi baru perlu ilustrasinya sendiri di sana.
export const APLIKASI = [
  {
    id: "arumanis",
    nama: "arumanis",
    pertanyaan: "Pekerjaan mana yang progresnya tertinggal?",
    deskripsi: "Pemantauan pekerjaan air minum dan sanitasi.",
    url: "https://arumanis.cianjur.space",
  },
  {
    id: "arsgis",
    nama: "arsgis",
    pertanyaan: "Di mana jalur pipa SPAM di desa ini?",
    deskripsi:
      "arumanis Geographic Information System: peta jaringan Sistem Penyediaan Air Minum (SPAM).",
    url: "https://arsgis.cianjur.space",
  },
  {
    id: "pertamak",
    nama: "pertamak",
    pertanyaan: "Kegiatan apa yang dikerjakan petugas hari ini?",
    deskripsi: "Jurnal kegiatan UPTD Pertamanan dan Pemakaman.",
    url: "https://pertamak.cianjur.space",
  },
  {
    id: "siman",
    nama: "siman",
    pertanyaan: "Bagaimana mengurus surat izin penguburan?",
    deskripsi: "Layanan pemakaman dan surat izin penguburan.",
    url: "https://siman.cianjur.space",
  },
];
