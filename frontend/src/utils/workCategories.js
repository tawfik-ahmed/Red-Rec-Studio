export function responsibilityFields(value = '') {
  return /[\u0600-\u06FF]/.test(value)
    ? { responsibilities_ar: value, responsibilities_en: '' }
    : { responsibilities_ar: '', responsibilities_en: value };
}
