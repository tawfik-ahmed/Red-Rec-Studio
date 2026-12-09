export function getCurrentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function stripMongoMeta<T extends Record<string, any>>(
  document: T,
): Omit<T, '_id' | '__v'> {
  if (!document) return document;
  const { _id, __v, ...rest } = document;
  return rest;
}
