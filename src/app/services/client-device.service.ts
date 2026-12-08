import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { Device } from '@capacitor/device';
import { App } from '@capacitor/app';
import { ApiService } from './api.service';

const OS_NAMES: Record<string, string> = { windows: 'Windows', mac: 'macOS', ios: 'iOS', android: 'Android' };

/** Navegador a partir del user agent (solo para mostrarlo: «Chrome 131», «Safari 18»…). */
export function browserOf(ua: string): string {
  const m = (re: RegExp) => ua.match(re)?.[1]?.split('.')[0];
  const edge = m(/Edg\/([\d.]+)/); if (edge) return 'Edge ' + edge;
  const opera = m(/OPR\/([\d.]+)/); if (opera) return 'Opera ' + opera;
  const ff = m(/Firefox\/([\d.]+)/); if (ff) return 'Firefox ' + ff;
  const chrome = m(/Chrome\/([\d.]+)/); if (chrome) return 'Chrome ' + chrome;
  const safari = /Safari\//.test(ua) ? m(/Version\/([\d.]+)/) : undefined; if (safari) return 'Safari ' + safari;
  return '';
}

/**
 * Equipo desde el que se usa la app (2026-12-07, auditoría de usuarios): se manda a `POST /session/device`
 * al entrar y una vez al abrir la app con sesión. Web: una clave al azar guardada en este navegador.
 */
@Injectable({ providedIn: 'root' })
export class ClientDeviceService {
  private sent = false;
  constructor(private api: ApiService) { }

  async report(login = false) {
    if (this.sent && !login) return;
    this.sent = true;
    try {
      const native = Capacitor.isNativePlatform();
      const info = await Device.getInfo();
      let key = '';
      if (native) key = (await Device.getId()).identifier;
      if (!key) {
        key = localStorage.getItem('deviceKey') || '';
        if (!key) { key = 'w-' + (crypto.randomUUID?.() || Math.random().toString(36).slice(2) + Date.now().toString(36)); localStorage.setItem('deviceKey', key); }
      }
      let appVersion = '';
      if (native) { try { appVersion = (await App.getInfo()).version; } catch { /* sin plugin */ } }
      const platform = native ? Capacitor.getPlatform() : 'web';
      await this.api.PostRequestRenderQuiet('session/device', {
        key, platform, login,
        model: native ? info.model : '', manufacturer: native ? info.manufacturer : '',
        os: native ? [info.operatingSystem === 'ios' ? 'iOS' : 'Android', info.osVersion].filter(Boolean).join(' ') : (OS_NAMES[info.operatingSystem] || ''),
        appVersion, browser: native ? '' : browserOf(navigator.userAgent),
      });
    } catch { /* la auditoría nunca estorba al usuario */ }
  }
}
