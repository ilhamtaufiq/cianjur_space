// Cadangan zona cianjur.space (hanya GET, tidak mengubah apa pun).
// Token dibaca dari env CLOUDFLARE_API_TOKEN dan tidak pernah dicetak.
//   node scripts/cadangan.mjs
import { mkdir, writeFile } from "node:fs/promises";

const ZONA = "cianjur.space";
const token = process.env.CLOUDFLARE_API_TOKEN;
if (!token) {
  console.error("CLOUDFLARE_API_TOKEN belum ada di env. Tidak ada yang dicadangkan.");
  process.exit(1);
}

async function get(path) {
  const res = await fetch(`https://api.cloudflare.com/client/v4${path}`, {
    headers: { authorization: `Bearer ${token}` },
  });
  const teks = await res.text();
  if (!res.ok) throw new Error(`GET ${path}: ${res.status} ${teks.slice(0, 300)}`);
  return teks;
}

async function semua(path) {
  const hasil = [];
  for (let page = 1; ; page++) {
    const d = JSON.parse(
      await get(`${path}${path.includes("?") ? "&" : "?"}per_page=100&page=${page}`),
    );
    hasil.push(...d.result);
    if (page >= (d.result_info?.total_pages ?? 1)) return hasil;
  }
}

const [zona] = JSON.parse(await get(`/zones?name=${ZONA}`)).result;
if (!zona) throw new Error(`Zona ${ZONA} tidak terlihat oleh token ini.`);
const akun = zona.account.id;

const cap = new Date(Date.now() + 7 * 3_600_000) // WIB
  .toISOString().slice(0, 16).replace(/[-:]/g, "").replace("T", "-");
const dir = `cadangan/${cap}`;
await mkdir(dir, { recursive: true });
const simpan = async (nama, isi) => {
  await writeFile(
    `${dir}/${nama}`,
    typeof isi === "string" ? isi : JSON.stringify(isi, null, 2) + "\n",
  );
  console.log(`${dir}/${nama}`);
};

const dns = await semua(`/zones/${zona.id}/dns_records`);
dns.sort((a, b) =>
  `${a.name} ${a.type} ${a.content}`.localeCompare(`${b.name} ${b.type} ${b.content}`),
);
await simpan("dns.json", dns);
await simpan("dns.bind.txt", await get(`/zones/${zona.id}/dns_records/export`));
await simpan("workers-routes.json", JSON.parse(await get(`/zones/${zona.id}/workers/routes`)).result);
await simpan(
  "workers-domains.json",
  JSON.parse(await get(`/accounts/${akun}/workers/domains?zone_id=${zona.id}`)).result,
);

for (const t of await semua(`/accounts/${akun}/cfd_tunnel?is_deleted=false`)) {
  const konfigurasi = JSON.parse(
    await get(`/accounts/${akun}/cfd_tunnel/${t.id}/configurations`),
  ).result;
  // source "local": ingress ada di config.yml host, bukan di Cloudflare.
  await simpan(`tunnel-${t.name.replace(/[^\w.-]/g, "_")}.json`, {
    id: t.id,
    name: t.name,
    config_src: t.config_src,
    konfigurasi,
  });
}
