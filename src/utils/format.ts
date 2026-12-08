export function generateId(prefix = ''): string {
  const rand = Math.random().toString(36).substring(2, 8);
  const ts = Date.now().toString(36).slice(-4);
  return prefix ? `${prefix}_${ts}${rand}` : `${ts}${rand}`;
}

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDateVN(isoDate?: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('T')[0].split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatMonthYearVN(isoDate?: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('T')[0].split('-');
  if (parts.length !== 3) return isoDate;
  return `${Number(parts[1])}/${parts[0]}`;
}

export function formatVND(amount: number, withSuffix = true): string {
  const rounded = Math.round(amount || 0);
  const formatted = rounded.toLocaleString('vi-VN');
  return withSuffix ? `${formatted} đ` : formatted;
}

export function formatDateTimeVN(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const DIGITS = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];

function readThreeDigits(num: number, showZeroHundreds: boolean): string {
  const hundreds = Math.floor(num / 100);
  const tens = Math.floor((num % 100) / 10);
  const ones = num % 10;
  let result = '';

  if (hundreds > 0 || showZeroHundreds) {
    result += `${DIGITS[hundreds]} trăm`;
  }

  if (tens === 0) {
    if (ones > 0) {
      if (result) result += ' linh';
      result += ` ${DIGITS[ones]}`;
    }
  } else if (tens === 1) {
    result += ' mười';
    if (ones === 5) {
      result += ' lăm';
    } else if (ones > 0) {
      result += ` ${DIGITS[ones]}`;
    }
  } else {
    result += ` ${DIGITS[tens]} mươi`;
    if (ones === 1) {
      result += ' mốt';
    } else if (ones === 4) {
      result += ' tư';
    } else if (ones === 5) {
      result += ' lăm';
    } else if (ones > 0) {
      result += ` ${DIGITS[ones]}`;
    }
  }

  return result.trim();
}

export function numberToVietnameseWords(amount: number): string {
  const rounded = Math.round(amount || 0);
  if (rounded === 0) return 'Không đồng';

  const isNegative = rounded < 0;
  let n = Math.abs(rounded);

  const units = ['', 'nghìn', 'triệu', 'tỷ', 'nghìn tỷ', 'triệu tỷ'];
  const groups: number[] = [];
  while (n > 0) {
    groups.push(n % 1000);
    n = Math.floor(n / 1000);
  }

  const parts: string[] = [];
  for (let i = groups.length - 1; i >= 0; i--) {
    const g = groups[i];
    if (g === 0) continue;
    const showZeroHundreds = i < groups.length - 1;
    const text = readThreeDigits(g, showZeroHundreds);
    const unit = units[i] ? ` ${units[i]}` : '';
    parts.push(`${text}${unit}`);
  }

  const joined = parts.join(' ').replace(/\s+/g, ' ').trim();
  const capitalized = joined.charAt(0).toUpperCase() + joined.slice(1);
  return `${isNegative ? 'Âm ' : ''}${capitalized} đồng`;
}
