import { APLIKASI } from "../src/aplikasi.js";

export const BEROPERASI = "Beroperasi";
export const TERGANGGU = "Terganggu";
export const TIDAK_DIKETAHUI = "Tidak diketahui";

const AMBANG_GAGAL = 2; // gagal berturut-turut sebelum menjadi Terganggu
const BATAS_WAKTU_MS = 10_000;
const BASI_MS = 15 * 60_000; // tiga jadwal cron terlewat
const JAM_MS = 3_600_000;
const JAM_DISIMPAN = 30 * 24;

// "riwayat": sumber kebenaran, hanya dibaca cron.
// "ringkasan": kecil, dibaca landing dan /api/status.
const KUNCI_RIWAYAT = "riwayat";
const KUNCI_RINGKASAN = "ringkasan";

async function periksa(url) {
  const mulai = Date.now();
  try {
    const res = await fetch(url, {
      redirect: "follow",
      cache: "no-store",
      headers: { "user-agent": "cianjur-space-uptime/1.0" },
      signal: AbortSignal.timeout(BATAS_WAKTU_MS),
    });
    const ms = Date.now() - mulai;
    await res.body?.cancel();
    return { ok: res.ok, http: res.status, ms, galat: null };
  } catch (e) {
    const galat = e?.name === "TimeoutError" ? "timeout" : "koneksi gagal";
    return { ok: false, http: null, ms: Date.now() - mulai, galat };
  }
}

/** Menggabungkan satu hasil pemeriksaan ke catatan aplikasi (fungsi murni). */
export function terapkan(lama, hasil, waktu) {
  const gagalBeruntun = hasil.ok ? 0 : (lama?.gagalBeruntun ?? 0) + 1;
  let status = lama?.status ?? TIDAK_DIKETAHUI;
  if (hasil.ok) status = BEROPERASI;
  else if (gagalBeruntun >= AMBANG_GAGAL) status = TERGANGGU;

  // Riwayat per jam: { "<jam sejak epoch>": [berhasil, total] }
  const jamIni = Math.floor(waktu / JAM_MS);
  const jam = {};
  for (const [k, v] of Object.entries(lama?.jam ?? {})) {
    if (Number(k) > jamIni - JAM_DISIMPAN) jam[k] = v;
  }
  const [berhasil, total] = jam[jamIni] ?? [0, 0];
  jam[jamIni] = [berhasil + (hasil.ok ? 1 : 0), total + 1];

  return {
    status,
    gagalBeruntun,
    http: hasil.http,
    ms: hasil.ms,
    galat: hasil.galat,
    waktu,
    sejak: lama?.sejak ?? waktu,
    jam,
  };
}

/** Persentase berhasil pada `jumlahJam` terakhir, atau null bila kosong. */
export function uptime(jam, waktu, jumlahJam) {
  const batas = Math.floor(waktu / JAM_MS) - jumlahJam;
  let berhasil = 0;
  let total = 0;
  for (const [k, [b, t]] of Object.entries(jam)) {
    if (Number(k) > batas) {
      berhasil += b;
      total += t;
    }
  }
  return {
    persen: total ? Math.round((berhasil / total) * 10_000) / 100 : null,
    pemeriksaan: total,
  };
}

export async function jalankanPemeriksaan(env, waktu = Date.now()) {
  const lama = (await env.STATUS.get(KUNCI_RIWAYAT, "json")) ?? {};
  const hasil = await Promise.all(APLIKASI.map((a) => periksa(a.url)));

  const riwayat = {};
  const ringkasan = {};
  const berubah = [];
  APLIKASI.forEach((a, i) => {
    const baru = terapkan(lama[a.id], hasil[i], waktu);
    riwayat[a.id] = baru;
    const { jam, ...inti } = baru;
    ringkasan[a.id] = {
      ...inti,
      uptime24Jam: uptime(jam, waktu, 24),
      uptime30Hari: uptime(jam, waktu, 30 * 24),
    };
    const sebelum = lama[a.id]?.status;
    if (
      baru.status !== sebelum &&
      (baru.status === TERGANGGU || sebelum === TERGANGGU)
    ) {
      berubah.push(`${a.nama}: ${baru.status}`);
    }
  });

  await env.STATUS.put(KUNCI_RIWAYAT, JSON.stringify(riwayat));
  await env.STATUS.put(KUNCI_RINGKASAN, JSON.stringify(ringkasan));

  if (berubah.length) await beritahu(env, berubah);
}

// Mati secara default; hanya aktif bila secret NOTIFY_WEBHOOK_URL diisi.
async function beritahu(env, berubah) {
  if (!env.NOTIFY_WEBHOOK_URL) return;
  try {
    const res = await fetch(env.NOTIFY_WEBHOOK_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: berubah.join("\n") }),
      signal: AbortSignal.timeout(BATAS_WAKTU_MS),
    });
    if (!res.ok) console.error(`webhook menjawab ${res.status}`);
    await res.body?.cancel();
  } catch (e) {
    console.error(`webhook gagal: ${e?.name}`); // jangan mencatat URL-nya
  }
}

const iso = (ms) => (ms ? new Date(ms).toISOString() : null);

/** Bentuk yang dipakai landing dan /api/status. */
export async function bacaStatus(env, sekarang = Date.now()) {
  let ringkasan = {};
  try {
    ringkasan = (await env.STATUS.get(KUNCI_RINGKASAN, "json")) ?? {};
  } catch (e) {
    console.error(`KV gagal dibaca: ${e?.message}`);
  }
  let terakhir = null;
  const aplikasi = APLIKASI.map((a) => {
    const r = ringkasan[a.id];
    if (r) terakhir = Math.max(terakhir ?? 0, r.waktu);
    // Bila cron berhenti, status lama tidak boleh tampil seolah masih berlaku.
    const segar = r && sekarang - r.waktu <= BASI_MS;
    return {
      id: a.id,
      nama: a.nama,
      url: a.url,
      status: segar ? r.status : TIDAK_DIKETAHUI,
      http: r?.http ?? null,
      waktu_respons_ms: r?.ms ?? null,
      galat: r?.galat ?? null,
      gagal_beruntun: r?.gagalBeruntun ?? 0,
      diperiksa: iso(r?.waktu),
      uptime_24_jam: r?.uptime24Jam ?? null,
      uptime_30_hari: r?.uptime30Hari ?? null,
      data_sejak: iso(r?.sejak),
    };
  });
  return { diperiksa_terakhir: iso(terakhir), aplikasi };
}
