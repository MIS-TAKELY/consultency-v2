export function parseNepaliFiscalYear(dateBs?: string | null): string {
  if (!dateBs) return "2082/83";
  const cleaned = dateBs.trim();
  const delimiter = cleaned.includes("/") ? "/" : "-";
  const parts = cleaned.split(delimiter);
  if (parts.length < 2) return "2082/83";
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10);
  if (isNaN(year) || isNaN(month)) return "2082/83";

  // In Nepal, the fiscal year begins around Shrawan (Month 04)
  if (month >= 4) {
    const nextYear = (year + 1).toString().slice(-2);
    return `${year}/${nextYear}`;
  } else {
    const prevYear = year - 1;
    const thisYear = year.toString().slice(-2);
    return `${prevYear}/${thisYear}`;
  }
}

export function getCurrentNepaliDateBs(): string {
  // Approximate standard BS date offset from current UTC/NPT date
  const now = new Date();
  // NPT is UTC+5:45
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  const npt = new Date(utc + 3600000 * 5.75);

  const adYear = npt.getFullYear();
  const adMonth = npt.getMonth() + 1;
  const adDay = npt.getDate();

  // Basic reference calibration: 2026-11-21 AD corresponds to 2083-08-06 BS
  let bsYear = adYear + 57;
  let bsMonth = (adMonth + 8) % 12 || 12;
  if (adMonth < 4 || (adMonth === 4 && adDay < 14)) {
    bsYear -= 1;
  }
  const dayStr = adDay.toString().padStart(2, "0");
  const monthStr = bsMonth.toString().padStart(2, "0");
  return `${bsYear}-${monthStr}-${dayStr}`;
}

export function isValidBsDate(dateBs: string): boolean {
  if (!dateBs || typeof dateBs !== "string") return false;
  const regex = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[0-2])$/;
  return regex.test(dateBs);
}
