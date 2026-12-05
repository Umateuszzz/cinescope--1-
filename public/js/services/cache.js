// Cache com controle de validade: memória (rápido) + LocalStorage (persiste entre recargas).
const PREFIX = 'cs:cache:';
const memory = new Map();

function storageKeys() {
  const keys = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(PREFIX)) keys.push(k);
    }
  } catch { /* storage indisponível */ }
  return keys;
}

export function getCached(key) {
  let entry = memory.get(key);
  if (!entry) {
    try {
      const raw = localStorage.getItem(PREFIX + key);
      if (raw) {
        entry = JSON.parse(raw);
        memory.set(key, entry);
      }
    } catch { /* ignora */ }
  }
  if (!entry) return null;
  if (entry.exp < Date.now()) {
    removeCached(key);
    return null;
  }
  return entry.data;
}

export function setCached(key, data, ttl) {
  const entry = { exp: Date.now() + ttl, data };
  memory.set(key, entry);
  const raw = JSON.stringify(entry);
  try {
    localStorage.setItem(PREFIX + key, raw);
  } catch {
    // Cota cheia: remove expirados e tenta de novo; se ainda falhar, limpa o cache persistido.
    purgeExpired();
    try { localStorage.setItem(PREFIX + key, raw); } catch {
      clearCache({ keepMemory: true });
    }
  }
}

export function removeCached(key) {
  memory.delete(key);
  try { localStorage.removeItem(PREFIX + key); } catch { /* ignora */ }
}

export function purgeExpired() {
  const now = Date.now();
  for (const k of storageKeys()) {
    try {
      const e = JSON.parse(localStorage.getItem(k));
      if (!e || e.exp < now) localStorage.removeItem(k);
    } catch {
      localStorage.removeItem(k);
    }
  }
}

export function clearCache({ keepMemory = false } = {}) {
  if (!keepMemory) memory.clear();
  for (const k of storageKeys()) {
    try { localStorage.removeItem(k); } catch { /* ignora */ }
  }
}
