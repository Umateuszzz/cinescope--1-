import { IMG_BASE } from '../config.js';
import { getPrefs } from '../services/storage.js';

export const PLACEHOLDER = {
  poster: '/assets/no-poster.svg',
  profile: '/assets/no-profile.svg',
};

export function imgUrl(path, size, fallback = PLACEHOLDER.poster) {
  return path ? `${IMG_BASE}/${size}${path}` : fallback;
}

export function year(date) {
  return date ? String(date).slice(0, 4) : '';
}

export function formatDate(date) {
  if (!date) return '—';
  const d = new Date(`${date}T00:00:00`);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(getPrefs().language, { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDateTime(ts) {
  return new Date(ts).toLocaleString(getPrefs().language, { dateStyle: 'short', timeStyle: 'short' });
}

export function runtime(min) {
  if (!min) return '—';
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `${h}h ${String(m).padStart(2, '0')}min` : `${m}min`;
}

/** Nota formatada, ou null quando não há votos (não inventamos nota). */
export function rating(avg, count) {
  if (typeof avg !== 'number' || (count === 0) || (avg === 0 && !count)) return null;
  return avg.toFixed(1);
}

export function money(value) {
  if (!value) return '—';
  return new Intl.NumberFormat(getPrefs().language, {
    style: 'currency', currency: 'USD', maximumFractionDigits: 0,
  }).format(value);
}

export function number(value) {
  if (typeof value !== 'number') return '—';
  return new Intl.NumberFormat(getPrefs().language, { maximumFractionDigits: 1 }).format(value);
}
