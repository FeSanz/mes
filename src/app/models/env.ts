import { Capacitor } from '@capacitor/core';

/**
 * ¿Corre en local (ng serve en esta máquina)? Solo ahí se puede elegir «Servidor remoto»;
 * desplegado (Render) o en el celular siempre se usa el servidor remoto. 2026-12-04
 */
export function isLocalDev(host: string = location.hostname, native: boolean = Capacitor.isNativePlatform()): boolean {
  if (native) return false;
  return host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host.endsWith('.localhost');
}
