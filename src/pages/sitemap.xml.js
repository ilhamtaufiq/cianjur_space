import { HALAMAN } from "../halaman.js";

// Daftar halaman untuk mesin pencari, dibuat dari daftar halaman yang sama
// dengan tautan antarhalaman supaya tidak ada halaman yang tertinggal.
export function GET() {
  const isi = HALAMAN.map(
    (path) => `  <url><loc>https://cianjur.space${path}</loc></url>`,
  ).join("\n");
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${isi}\n</urlset>\n`,
    { headers: { "content-type": "application/xml; charset=utf-8" } },
  );
}
