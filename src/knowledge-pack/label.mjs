export const normalizeLabel = (text) => String(text).normalize('NFKC').trim().replace(/\s+/gu, ' ').toLowerCase();
