const TZ = "Africa/Cairo";

function offsetMinutes(at: Date): number {
  const v = new Intl.DateTimeFormat("en-US", { timeZone: TZ, timeZoneName: "longOffset" })
    .formatToParts(at).find(p => p.type === "timeZoneName")?.value ?? "GMT+00:00";
  const m = /GMT([+-])(\d{2}):(\d{2})/.exec(v);
  return m ? (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) : 0;
}

/** "2026-12-05T10:00" typed by the user = Cairo wall-clock time -> real instant (handles Egypt's summer time). */
export function cairoLocalToDate(local: string): Date {
  const [d, t] = local.split("T");
  const [y, mo, da] = d.split("-").map(Number);
  const [h, mi] = t.split(":").map(Number);
  const wall = Date.UTC(y, mo - 1, da, h, mi);
  const first = new Date(wall - offsetMinutes(new Date(wall)) * 60000);
  return new Date(wall - offsetMinutes(first) * 60000);
}

/** Instant -> value for <input type="datetime-local"> in Cairo time. */
export function toCairoLocalInput(date: Date): string {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).format(date).replace(" ", "T");
}

export const fmtDateTime = new Intl.DateTimeFormat("ar-EG", { dateStyle: "medium", timeStyle: "short", timeZone: TZ });

export const fmtDate = new Intl.DateTimeFormat("ar-EG", { dateStyle: "long", timeZone: TZ });
