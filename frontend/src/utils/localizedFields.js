function containsArabic(value) {
  return /[\u0600-\u06FF]/.test(value || '');
}

export function getLocalizedField({ arabic, english, legacy }, lang) {
  const isArabic = lang === 'ar';
  const candidates = isArabic
    ? [arabic, english, legacy]
    : [english, arabic, legacy];
  const localized = candidates.find(
    (value) => value?.trim() && containsArabic(value) === isArabic
  );
  return localized || candidates.find((value) => value?.trim()) || '';
}

export function splitLegacyField(value) {
  if (!value?.trim()) return { arabic: '', english: '' };
  return containsArabic(value)
    ? { arabic: value, english: '' }
    : { arabic: '', english: value };
}
