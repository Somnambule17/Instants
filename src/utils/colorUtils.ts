import { GlassConfig, DateShape } from '../types/widgetConfig';

export function hexToRgba(hex: string, alpha: number): string {
  if (!hex) return `rgba(255,255,255,${alpha})`;
  if (hex.startsWith('rgba') || hex.startsWith('rgb')) {
    return hex;
  }
  const clean = hex.replace('#', '');
  const expanded =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const r = parseInt(expanded.slice(0, 2), 16) || 0;
  const g = parseInt(expanded.slice(2, 4), 16) || 0;
  const b = parseInt(expanded.slice(4, 6), 16) || 0;
  const a = Math.max(0, Math.min(1, alpha));
  return `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`;
}

export function getShapeRadius(shape: DateShape, customRadius: number): string {
  switch (shape) {
    case 'circle':
      return '9999px';
    case 'square':
      return '0px';
    case 'rect':
      return '4px';
    case 'rounded':
    default:
      return `${customRadius}px`;
  }
}

export function computeGlassBackground(glass: GlassConfig): string {
  const baseAlpha = Math.max(0, Math.min(1, glass.opacity / 100));
  const tintFactor = Math.max(0.2, glass.tintIntensity / 100);
  const effectiveAlpha = baseAlpha * (0.45 + tintFactor * 0.55);

  // Subtle bias depending on glass style
  let startHex = glass.tintColor;
  let endHex = glass.tintColorEnd;

  if (glass.style === 'light' && glass.colorMode === 'solid') {
    startHex = glass.tintColor || '#ffffff';
  } else if (glass.style === 'dark' && glass.colorMode === 'solid') {
    startHex = glass.tintColor || '#0f172a';
  }

  if (glass.colorMode === 'gradient') {
    const a1 = effectiveAlpha;
    const a2 = Math.max(0, Math.min(1, effectiveAlpha * (glass.style === 'dynamic' ? 0.72 : 0.88)));
    return `linear-gradient(${glass.gradientAngle}deg, ${hexToRgba(startHex, a1)} 0%, ${hexToRgba(endHex, a2)} 100%)`;
  }

  return hexToRgba(startHex, effectiveAlpha);
}

export function computeGlassShadow(glass: GlassConfig): string {
  const shadows: string[] = [];

  if (glass.shadowEnabled && glass.shadowIntensity > 0) {
    const rad = (glass.shadowAngle * Math.PI) / 180;
    const dist = 6 + (glass.shadowIntensity / 100) * 14;
    const x = Math.round(Math.cos(rad) * dist);
    const y = Math.round(Math.sin(rad) * dist);
    const alpha = Math.min(0.65, (glass.shadowIntensity / 100) * 0.55);

    if (glass.shadowPosition === 'outer' || glass.shadowPosition === 'both') {
      shadows.push(
        `${x}px ${y}px ${glass.shadowSoftness}px ${glass.shadowSpread}px ${hexToRgba(glass.shadowColor, alpha)}`
      );
    }
    if (glass.shadowPosition === 'inner' || glass.shadowPosition === 'both') {
      shadows.push(
        `inset 0 1px ${Math.max(4, glass.shadowSoftness * 0.4)}px ${hexToRgba('#ffffff', Math.min(0.32, (glass.reflectionIntensity / 100) * 0.32))}`
      );
      shadows.push(
        `inset ${-Math.round(x * 0.4)}px ${-Math.round(y * 0.4)}px ${Math.max(6, glass.shadowSoftness * 0.5)}px ${hexToRgba(glass.shadowColor, alpha * 0.35)}`
      );
    }
  }

  if (glass.borderEnabled && glass.borderStyle === 'glow' && glass.borderGlowIntensity > 0) {
    const gAlpha = (glass.borderGlowIntensity / 100) * 0.65;
    shadows.push(`0 0 ${8 + glass.borderGlowIntensity * 0.25}px ${hexToRgba(glass.borderColor, gAlpha)}`);
  }

  return shadows.length ? shadows.join(', ') : 'none';
}

export function formatTimeDisplay(time: string | undefined, format: '24h' | '12h'): string {
  if (!time) return '';
  if (format === '24h') return time;
  const [hStr, mStr] = time.split(':');
  const h = parseInt(hStr, 10);
  if (Number.isNaN(h)) return time;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr} ${suffix}`;
}

export function getCountdownLabel(dateKey: string, today: Date): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const target = new Date(y, m - 1, d);
  const base = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const diffDays = Math.round((target.getTime() - base.getTime()) / 86400000);
  if (diffDays === 0) return 'Aujourd’hui';
  if (diffDays === 1) return 'Demain';
  if (diffDays > 1) return `Dans ${diffDays} j`;
  if (diffDays === -1) return 'Hier';
  return `Il y a ${Math.abs(diffDays)} j`;
}
