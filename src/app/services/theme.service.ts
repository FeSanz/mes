import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { ApiService } from './api.service';
import { Capacitor } from '@capacitor/core';
import { EdgeToEdge } from '@capawesome/capacitor-android-edge-to-edge-support';
import { StatusBar, Style } from '@capacitor/status-bar';

/**
 * Tema general de la app (2026-12-04): plantilla de colores + modo claro/oscuro, por usuario.
 * Se aplica con variables CSS en <body> (menú, barras, fondos, tarjetas, color principal de Ionic y PrimeNG)
 * y se guarda en localStorage y en el servidor (`PUT /preferences`, mes_users.preferences) para seguir al usuario.
 * El modo usa las clases de siempre: body.dark (Ionic) y html.my-app-dark (PrimeNG).
 */
export type ThemeMode = 'light' | 'dark';
/** Tableros: 'own' = cada tablero con su estilo; 'theme' = todos con los colores del tema general. */
export type DashThemePref = 'own' | 'theme';

export interface ThemePalette {
  primary: string;
  /** Fondo de Ionic (contenido, modales). */
  bg: string;
  /** Fondo de página (ion-color-back). */
  back: string;
  card: string;
  menu: string;
  toolbar: string;
}
export interface AppTheme { id: string; label: string; light?: ThemePalette; dark?: ThemePalette; }

export const APP_THEMES: AppTheme[] = [
  { id: 'clasico', label: 'Clásico' }, // colores de siempre (sin cambios)
  {
    id: 'oceano', label: 'Océano',
    light: { primary: '#0284c7', bg: '#ffffff', back: '#eef6fb', card: '#ffffff', menu: '#f6fafd', toolbar: '#ffffff' },
    dark: { primary: '#38bdf8', bg: '#0b1520', back: '#0f1c2a', card: '#142536', menu: '#0d1924', toolbar: '#0f1c2a' },
  },
  {
    id: 'esmeralda', label: 'Esmeralda',
    light: { primary: '#059669', bg: '#ffffff', back: '#eef7f2', card: '#ffffff', menu: '#f6fbf8', toolbar: '#ffffff' },
    dark: { primary: '#34d399', bg: '#0a1512', back: '#0e1d18', card: '#13271f', menu: '#0c1814', toolbar: '#0e1d18' },
  },
  {
    id: 'indigo', label: 'Índigo',
    light: { primary: '#4f46e5', bg: '#ffffff', back: '#f1f2fa', card: '#ffffff', menu: '#f8f8fe', toolbar: '#ffffff' },
    dark: { primary: '#818cf8', bg: '#0d0e1c', back: '#121327', card: '#1a1c36', menu: '#101125', toolbar: '#121327' },
  },
  {
    id: 'grafito', label: 'Grafito',
    light: { primary: '#334155', bg: '#ffffff', back: '#f1f2f4', card: '#ffffff', menu: '#f8f9fa', toolbar: '#ffffff' },
    dark: { primary: '#94a3b8', bg: '#0b0c0e', back: '#111214', card: '#1a1c1f', menu: '#0f1012', toolbar: '#111214' },
  },
  {
    id: 'atardecer', label: 'Atardecer',
    light: { primary: '#ea580c', bg: '#ffffff', back: '#faf3ee', card: '#ffffff', menu: '#fdf9f6', toolbar: '#ffffff' },
    dark: { primary: '#fb923c', bg: '#170f0b', back: '#1e140f', card: '#2a1c15', menu: '#1a110c', toolbar: '#1e140f' },
  },
];

// ------------------------------------------------------------------ utilidades de color (sin Angular; ver theme.service.spec.ts)
export function hexRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const toHex = (c: number[]) => '#' + c.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
/** Mezcla con otro color (`t` = 0..1 hacia `to`). */
export function mix(hex: string, to: string, t: number): string {
  const a = hexRgb(hex), b = hexRgb(to);
  return toHex(a.map((v, i) => v + (b[i] - v) * t));
}
function luminance(hex: string): number {
  return hexRgb(hex).map(v => { const c = v / 255; return c <= .03928 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4); })
    .reduce((s, c, i) => s + c * [.2126, .7152, .0722][i], 0);
}
/** Texto sobre el color: blanco si llega a 3:1 (botones y etiquetas en negrita); si no, casi negro. */
export function contrastText(hex: string): string {
  return 1.05 / (luminance(hex) + .05) >= 3 ? '#ffffff' : '#0b1220';
}

/** Variables CSS de una paleta (vacío = tema Clásico: se quitan y quedan las de variables.scss). */
export function themeVars(p: ThemePalette | undefined): Record<string, string> {
  if (!p) return {};
  const rgb = (h: string) => hexRgb(h).join(', ');
  const ct = contrastText(p.primary);
  return {
    '--ion-color-primary': p.primary, '--ion-color-primary-rgb': rgb(p.primary),
    '--ion-color-primary-contrast': ct, '--ion-color-primary-contrast-rgb': rgb(ct),
    '--ion-color-primary-shade': mix(p.primary, '#000000', .12), '--ion-color-primary-tint': mix(p.primary, '#ffffff', .1),
    '--ion-background-color': p.bg, '--ion-background-color-rgb': rgb(p.bg),
    '--ion-color-back': p.back, '--ion-color-back-rgb': rgb(p.back),
    '--ion-color-card': p.card, '--ion-color-card-rgb': rgb(p.card),
    '--ion-color-menu-content': p.menu, '--ion-color-menu-content-rgb': rgb(p.menu),
    '--ion-toolbar-background': p.toolbar,
    // Menú lateral: encabezado y elemento elegido (app.component.scss)
    '--menu-accent': p.primary, '--menu-accent-rgb': rgb(p.primary), '--menu-accent-shade': mix(p.primary, '#000000', .2),
    // PrimeNG (botones, tablas, selects)
    '--p-primary-color': p.primary, '--p-primary-contrast-color': ct,
    '--p-primary-hover-color': mix(p.primary, '#000000', .1), '--p-primary-active-color': mix(p.primary, '#000000', .18),
  };
}
const ALL_VARS = Object.keys(themeVars(APP_THEMES[1].light));

export interface ThemeState { theme: string; mode: ThemeMode; dashboards: DashThemePref; }

@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly themes = APP_THEMES;
  readonly state$ = new BehaviorSubject<ThemeState>(this.readLocal());
  private saveTimer: any = null;
  /** Último cambio hecho en este equipo (un tema asignado por un Master no lo pisa mientras se guarda). */
  private changedAt = 0;
  recentlyChanged(): boolean { return Date.now() - this.changedAt < 10_000; }

  constructor(private api: ApiService) { }

  get state(): ThemeState { return this.state$.value; }
  get isDark(): boolean { return this.state.mode === 'dark'; }
  get followOnDashboards(): boolean { return this.state.dashboards === 'theme'; }

  /** Lo guardado en este equipo (o el modo del sistema la primera vez). */
  private readLocal(): ThemeState {
    const m = localStorage.getItem('theme');
    const mode: ThemeMode = m === null ? (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : (m === 'true' ? 'dark' : 'light');
    const theme = APP_THEMES.some(t => t.id === localStorage.getItem('appTheme')) ? String(localStorage.getItem('appTheme')) : 'clasico';
    const dashboards: DashThemePref = localStorage.getItem('dashTheme') === 'theme' ? 'theme' : 'own';
    return { theme, mode, dashboards };
  }

  /** Aplica el estado actual (al arrancar la app). */
  init() { this.apply(this.state); }

  /** Preferencias del servidor (login / userData.Preferences): ganan sobre las del equipo. */
  applyPreferences(p: any) {
    if (!p || typeof p !== 'object') return;
    const s = this.state;
    this.set({
      theme: APP_THEMES.some(t => t.id === p.theme) ? p.theme : s.theme,
      mode: p.mode === 'dark' || p.mode === 'light' ? p.mode : s.mode,
      dashboards: p.dashboards === 'theme' || p.dashboards === 'own' ? p.dashboards : s.dashboards,
    }, false);
  }

  toggleMode() { this.set({ ...this.state, mode: this.isDark ? 'light' : 'dark' }); }
  setMode(mode: ThemeMode) { this.set({ ...this.state, mode }); }
  setTheme(theme: string) { this.set({ ...this.state, theme }); }
  setDashboards(dashboards: DashThemePref) { this.set({ ...this.state, dashboards }); }

  private set(s: ThemeState, save = true) {
    localStorage.setItem('theme', String(s.mode === 'dark'));
    localStorage.setItem('appTheme', s.theme);
    localStorage.setItem('dashTheme', s.dashboards);
    this.apply(s);
    this.state$.next(s);
    if (save) { this.changedAt = Date.now(); this.saveSoon(s); }
  }

  private apply(s: ThemeState) {
    const dark = s.mode === 'dark';
    document.body.classList.toggle('dark', dark);
    document.documentElement.classList.toggle('my-app-dark', dark);
    document.body.dataset['appTheme'] = s.theme;
    const t = APP_THEMES.find(x => x.id === s.theme);
    const vars = themeVars(dark ? t?.dark : t?.light);
    for (const k of ALL_VARS) {
      if (vars[k]) document.body.style.setProperty(k, vars[k]);
      else document.body.style.removeProperty(k);
    }
    this.syncSystemBars();
  }

  /**
   * App móvil: la barra de estado y la de navegación toman el color de la barra de la pantalla
   * (sin color propio), con iconos oscuros en claro y claros en oscuro.
   */
  async syncSystemBars() {
    if (!Capacitor.isNativePlatform()) return;
    const dark = this.isDark;
    try {
      const cs = getComputedStyle(document.body);
      let color = (cs.getPropertyValue('--ion-toolbar-background') || cs.getPropertyValue('--ion-background-color') || '').trim();
      if (!/^#[0-9a-f]{6}$/i.test(color)) color = dark ? '#121212' : '#ffffff';
      await EdgeToEdge.setBackgroundColor({ color });
      await StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light });
    } catch { /* sin plugin (web) */ }
  }

  /** Guarda en el servidor (agrupa cambios seguidos). Sin sesión o sin backend nuevo: solo queda local. */
  private saveSoon(s: ThemeState) {
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(async () => {
      if (localStorage.getItem('isLogged') !== 'true' || !localStorage.getItem('tk')) return;
      await this.api.PutRequestRenderQuiet('preferences', { preferences: s });
      try {
        const u = JSON.parse(localStorage.getItem('userData') || '{}');
        localStorage.setItem('userData', JSON.stringify({ ...u, Preferences: s }));
      } catch { /* sin userData */ }
    }, 600);
  }
}
