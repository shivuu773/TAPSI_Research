const rawMode = import.meta.env.VITE_DATA_MODE;

export const DATA_MODE: 'demo' | 'api' = rawMode === 'api' ? 'api' : 'demo';

export const API_URL: string =
  import.meta.env.VITE_API_URL || 'http://localhost:8000';

export const DISCLAIMER =
  'Rule-based risk score for research use; not a prediction of real safety incidents.';

export const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export const COLORS = {
  safe: '#2B6CB0',
  unsafe: '#D97706',
  navy: '#1F4E79',
} as const;