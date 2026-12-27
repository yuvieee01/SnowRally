import type { KeyScheme } from './input.ts';

export type DrivingSettings = { sensitivity: number; scheme: KeyScheme };
export const DEFAULT_DRIVING: DrivingSettings = { sensitivity: 1.25, scheme: 'wasd' };
export function loadDriving(): DrivingSettings {
  try {
    const saved = JSON.parse(localStorage.getItem('snow-rally-driving') ?? '{}');
    return {
      sensitivity: typeof saved.sensitivity === 'number' && Number.isFinite(saved.sensitivity)
        ? Math.max(0.5, Math.min(2, saved.sensitivity)) : DEFAULT_DRIVING.sensitivity,
      scheme: saved.scheme === 'arrows' || saved.scheme === 'wasd' ? saved.scheme : DEFAULT_DRIVING.scheme,
    };
  } catch { return { ...DEFAULT_DRIVING }; }
}
export function saveDriving(settings: DrivingSettings) {
  try { localStorage.setItem('snow-rally-driving', JSON.stringify(settings)); } catch { /* Storage may be unavailable. */ }
}
