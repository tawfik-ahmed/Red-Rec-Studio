function containsArabic(value) {
  return /[\u0600-\u06FF]/.test(value || '');
}

export function getLocalizedField({ arabic, english, legacy }, lang) {
  const selected = lang === 'ar' ? arabic : english;
  if (selected?.trim()) return selected;
  if (!legacy?.trim()) return '';
  return containsArabic(legacy) === (lang === 'ar') ? legacy : '';
}

export function splitLegacyField(value) {
  if (!value?.trim()) return { arabic: '', english: '' };
  return containsArabic(value)
    ? { arabic: value, english: '' }
    : { arabic: '', english: value };
}
