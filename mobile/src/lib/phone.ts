/**
 * Kiritilgan yoki qo'yilgan matndan 9 ta raqamni ajratadi.
 * "+998 90 123 45 67" kabi to'liq raqam qo'yilsa (yoki telefon o'zi to'ldirsa) davlat kodi olib tashlanadi.
 */
export function phoneDigits(text: string) {
  const d = text.replace(/\D/g, '');
  return (d.length > 9 && d.startsWith('998') ? d.slice(3) : d).slice(0, 9);
}

/** "90 123 45 67" ko'rinishida formatlash */
export function formatPhone(digits: string) {
  const d = digits.slice(0, 9);
  return [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean).join(' ');
}
