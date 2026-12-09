"use client";

export function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private mode / quota */
  }
}

export function setCookie(name: string, value: string, days = 365) {
  try {
    const max = days * 86400;
    document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${max}; samesite=lax`;
  } catch {
    /* ignore */
  }
}

export function getCookie(name: string) {
  try {
    const m = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
    return m ? decodeURIComponent(m[1]) : "";
  } catch {
    return "";
  }
}
