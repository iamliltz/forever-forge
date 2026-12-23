import { Faction, MarketKey, Ruleset } from './types';

export function makeMarketKey(ruleset: Ruleset, faction: Faction): MarketKey {
  return `cn_${ruleset}_${faction}` as MarketKey;
}

export function marketLabelCn(market: MarketKey): string {
  switch (market) {
    case 'cn_pvp_horde':
      return '国服部落 PvP';
    case 'cn_pvp_alliance':
      return '国服联盟 PvP';
    case 'cn_pve_horde':
      return '国服部落 PvE';
    case 'cn_pve_alliance':
      return '国服联盟 PvE';
  }
}

export function formatCopper(copper: number): string {
  if (!Number.isFinite(copper) || copper <= 0) return '—';
  const g = Math.floor(copper / 10000);
  const s = Math.floor((copper % 10000) / 100);
  const c = Math.floor(copper % 100);
  const parts: string[] = [];
  if (g > 0) parts.push(`${g}金`);
  if (s > 0 || (g === 0 && c === 0)) parts.push(`${s}银`);
  if (c > 0) parts.push(`${c}铜`);
  return parts.join(' ');
}

export function formatNowUtc8(): string {
  const now = new Date();
  const utc8 = new Date(now.getTime() + 8 * 3600 * 1000);
  const y = utc8.getUTCFullYear();
  const m = String(utc8.getUTCMonth() + 1).padStart(2, '0');
  const d = String(utc8.getUTCDate()).padStart(2, '0');
  const hh = String(utc8.getUTCHours()).padStart(2, '0');
  const mm = String(utc8.getUTCMinutes()).padStart(2, '0');
  return `${y}-${m}-${d} ${hh}:${mm}`;
}

export function sourceTagClass(type: string): string {
  switch (type) {
    case 'pix':
      return 'tag tag-pix';
    case 'dungeon':
      return 'tag tag-dung';
    case 'quest':
      return 'tag tag-quest';
    case 'av':
      return 'tag tag-av';
    case 't05':
      return 'tag tag-t05';
    case 'boe':
    case 'craft':
      return 'tag tag-boe';
    default:
      return 'tag tag-vendor';
  }
}

export function rankLabelCn(rank: string): string {
  if (rank === 'main') return '主选';
  if (rank === 'alt1') return '备选 1';
  if (rank === 'alt2') return '备选 2';
  return '备选';
}

export function slotShortTag(type: string): string {
  switch (type) {
    case 'pix':
      return '牌';
    case 'dungeon':
      return '本';
    case 'quest':
      return '任';
    case 'av':
      return '奥';
    case 't05':
      return 'T';
    case 'boe':
      return '拍';
    default:
      return '·';
  }
}

export function roleBadgeCn(role: string): string {
  if (role === 'tank') return '坦';
  if (role === 'healer') return '疗';
  return '战';
}

export function obtainedKey(slot: string, itemId: number): string {
  return `${slot}_${itemId}`;
}

export function isEmbeddedIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function qualityClass(q: number): string {
  if (q === 5) return 'q5';
  if (q === 4) return 'q4';
  if (q === 3) return 'q3';
  if (q === 2) return 'q2';
  return 'q1';
}

export const FALLBACK_ICON_DATA_URI =
  "data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 56 56'%3E%3Crect width='56' height='56' rx='6' fill='%230e131c'/%3E%3Crect x='2' y='2' width='52' height='52' rx='5' fill='none' stroke='%23d9a84e' stroke-opacity='0.45' stroke-width='2'/%3E%3Cpath d='M28 15l9 13-9 13-9-13z' fill='%23d9a84e' fill-opacity='0.28' stroke='%23f2ca78' stroke-width='1.8' stroke-linejoin='round'/%3E%3Ccircle cx='28' cy='28' r='3' fill='%23f2ca78'/%3E%3C/svg%3E";

const ICON_FILE_RE = /\/([a-z0-9_-]+\.(?:jpg|jpeg|png|webp))(?:\?.*)?$/i;

export function resolveIconUrl(url?: string): string {
  if (!url) return FALLBACK_ICON_DATA_URI;
  if (url.startsWith('/icons/') || url.startsWith('data:')) return url;
  const match = url.match(ICON_FILE_RE);
  if (match) return `/icons/${match[1].toLowerCase()}`;
  return url;
}

export function handleIconError(e: { currentTarget: HTMLImageElement }): void {
  const img = e.currentTarget;
  img.onerror = null;
  if (img.src !== FALLBACK_ICON_DATA_URI) {
    img.src = FALLBACK_ICON_DATA_URI;
  }
}
