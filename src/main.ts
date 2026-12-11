import { bootstrapApplication } from '@angular/platform-browser';
import { RouteReuseStrategy, provideRouter, withPreloading, PreloadAllModules, withNavigationErrorHandler } from '@angular/router';
import { IonicRouteStrategy, provideIonicAngular } from '@ionic/angular/standalone';

//Para PrimeNG
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { providePrimeNG } from 'primeng/config';
import { ConfirmationService, MessageService } from 'primeng/api';

//import 'primeicons/primeicons.css';

//Temas PrimeNG
import Aura from '@primeng/themes/aura';

import { routes } from './app/app.routes';
import { AppComponent } from './app/app.component';
import { provideHttpClient } from '@angular/common/http';
import { LOCALE_ID } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localeEs from '@angular/common/locales/es';
import { register } from 'swiper/element/bundle';
import { registerSensorIcons } from './app/models/sensor-icons';

register();

// Táctil: los globos de las gráficas se quitan al soltar el dedo y al abrir el menú (2026-12-05)
const hideChartTips = () => document.querySelectorAll('.apexcharts-active').forEach(e => {
  if (/apexcharts-(tooltip|xaxistooltip|yaxistooltip|xcrosshairs|ycrosshairs)/.test(String((e as any).className?.baseVal ?? e.className))) e.classList.remove('apexcharts-active');
});
document.addEventListener('touchend', () => setTimeout(hideChartTips, 60), { passive: true });
document.addEventListener('touchcancel', () => setTimeout(hideChartTips, 60), { passive: true });
document.addEventListener('ionWillOpen', hideChartTips);
registerSensorIcons(); // iconos de sensores (Ionicons + propios mes-*) disponibles en toda la app

registerLocaleData(localeEs, 'es');

bootstrapApplication(AppComponent, {
  providers: [
    { provide: RouteReuseStrategy, useClass: IonicRouteStrategy },
    provideIonicAngular(),
    // Pestaña abierta antes de un despliegue: los archivos de cada pantalla cambian de nombre y ya no existen.
    // Si una pantalla no se puede descargar, se recarga esa dirección una vez (2026-12-11).
    provideRouter(routes, withPreloading(PreloadAllModules), withNavigationErrorHandler((e) => {
      const msg = String((e.error as any)?.message || e.error || '');
      if (!/dynamically imported module|Importing a module script failed|ChunkLoadError|Loading chunk/i.test(msg)) return;
      const key = 'chunkReload:' + e.url;
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, '1');
      window.location.assign(e.url);
    })),
    provideHttpClient(),
    provideAnimationsAsync(), //Para PrimeNG
    ConfirmationService,
    MessageService,
    providePrimeNG({//Para PrimeNG
      theme: {
        preset: Aura,
        options: {
          darkModeSelector: '.my-app-dark'
        }
      }
    }),
    { provide: LOCALE_ID, useValue: 'es' }
  ],
});
