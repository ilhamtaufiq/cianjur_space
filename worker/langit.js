/** Suasana langit menurut jam di Cianjur (WIB, UTC+7). */
export function langit(sekarang = Date.now()) {
  const d = new Date(sekarang + 7 * 3_600_000);
  const jam = d.getUTCHours() + d.getUTCMinutes() / 60;
  if (jam >= 5 && jam < 9) return "pagi";
  if (jam >= 9 && jam < 15.5) return "siang";
  if (jam >= 15.5 && jam < 18.25) return "sore";
  return "malam";
}
