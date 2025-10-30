const baseUrl = import.meta.env.BASE_URL ?? '/';
const normalizedBase = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;

export const READONLY_MODE = import.meta.env.VITE_EVALUATOR_READONLY === 'true';
console.log('READONLY_MODE', READONLY_MODE);
export const STATIC_API_BASE = `${normalizedBase}/api-data`;

export const BOOK_READER_BASE =
  import.meta.env.VITE_BOOK_READER_BASE ?? 'https://bookgenius.net/reader?book=Conrad-Secret-Agent';
