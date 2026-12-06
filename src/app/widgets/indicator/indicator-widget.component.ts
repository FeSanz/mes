import {
  ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, EventEmitter, Input, NgZone, OnDestroy, OnInit, Output, inject,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { WidgetShellComponent } from '../widget-shell/widget-shell.component';
import { RealtimeService } from 'src/app/services/realtime.service';
import { DashboardDataService } from 'src/app/services/dashboard-data.service';
import { mixHex } from '../pilot-light';
import {
  IndicatorConfig, arcPath, colorFor, formatValue, gaugeAngle, niceTicks, polar, ratio, readIndicator, shortNumber, staleText,
  trendOf, zoneSegments, ZONE_COLORS,
} from './indicator-logic';
import { WidgetTip, WidgetTipDirective, tipTime } from '../widget-tip.directive';

/**
 * Indicadores: Gauge (arco, aguja o carátula), Termómetro, Nivel (tanque) y Barra.
 * Lo usan los tipos `indicator`, `gauge`, `thermo`, `watertank` y `progressbar` (mismos parámetros guardados).
 * Todo en SVG con colores como atributos (la captura PNG/PDF sale igual) y escalado con viewBox: cabe en la celda sin scroll.
 * El valor se anima al cambiar, destella con cada lectura nueva, muestra tendencia y se atenúa si la lectura es vieja.
 */
@Component({
  selector: 'app-indicator-widget',
  standalone: true,
  imports: [CommonModule, WidgetShellComponent, WidgetTipDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-widget-shell [title]="data['name']" [color]="data['color']" [borderFlag]="data['borderFlag']"
      [loading]="loading" [error]="error" [empty]="!loading && value === null" emptyText="Sin lecturas del sensor"
      [footer]="lastTime ? 'Última actualización: ' + (lastTime | date: 'hh:mm a dd/MM/yyyy') : null"
      [showActions]="!preview" (edit)="edit.emit()" (duplicate)="duplicate.emit(data['dashboard_id'])"
      (remove)="remove.emit(data['dashboard_id'])">
      <div class="ix" [appWidgetTip]="tip" [class.stale]="!!stale" [class.flash]="flash" [class.still]="!cfg.animate" [ngSwitch]="cfg.kind"
        [attr.aria-label]="(cfg.sensorName || data['name'] || '') + ': ' + text + ' ' + cfg.uom">

        <!-- ===================== Gauge: carátula realista ===================== -->
        <svg *ngIf="cfg.kind === 'arc' && cfg.gaugeStyle === 'dial'" class="ix-svg" viewBox="0 0 200 200"
          preserveAspectRatio="xMidYMid meet">
          <defs>
            <linearGradient [attr.id]="id('bezel')" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stop-color="#f3f4f6"></stop><stop offset=".45" stop-color="#9ca3af"></stop>
              <stop offset=".6" stop-color="#4b5563"></stop><stop offset="1" stop-color="#d1d5db"></stop>
            </linearGradient>
            <linearGradient [attr.id]="id('bevel')" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stop-color="#374151"></stop><stop offset="1" stop-color="#e5e7eb"></stop>
            </linearGradient>
            <radialGradient [attr.id]="id('face')" cx="50%" cy="40%" r="65%">
              <stop offset="0" stop-color="#ffffff"></stop><stop offset=".8" stop-color="#eef0f3"></stop><stop offset="1" stop-color="#c9cdd3"></stop>
            </radialGradient>
            <linearGradient [attr.id]="id('glare')" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stop-color="#fff" stop-opacity=".55"></stop><stop offset="1" stop-color="#fff" stop-opacity="0"></stop>
            </linearGradient>
            <radialGradient [attr.id]="id('hub')" cx="40%" cy="35%" r="70%">
              <stop offset="0" stop-color="#f9fafb"></stop><stop offset="1" stop-color="#4b5563"></stop>
            </radialGradient>
          </defs>
          <ellipse cx="100" cy="196" rx="70" ry="4" fill="#000" fill-opacity=".25"></ellipse>
          <circle cx="100" cy="100" r="96" [attr.fill]="url('bezel')" stroke="#1f2937" stroke-width="1"></circle>
          <circle cx="100" cy="100" r="89" [attr.fill]="url('bevel')"></circle>
          <circle cx="100" cy="100" r="85" [attr.fill]="url('face')"></circle>
          <!-- banda de color: zonas o degradado -->
          <path *ngFor="let b of dialBand" [attr.d]="b.d" [attr.stroke]="b.color" stroke-width="7" fill="none"></path>
          <g stroke="#374151" stroke-linecap="round">
            <line *ngFor="let t of minorTicks" [attr.x1]="t[0]" [attr.y1]="t[1]" [attr.x2]="t[2]" [attr.y2]="t[3]" stroke-width="1"></line>
            <line *ngFor="let t of majorTicks(84, 72)" [attr.x1]="t.x1" [attr.y1]="t.y1" [attr.x2]="t.x2" [attr.y2]="t.y2" stroke-width="2.2"></line>
          </g>
          <text *ngFor="let t of majorTicks(84, 72)" [attr.x]="t.lx" [attr.y]="t.ly" text-anchor="middle" dominant-baseline="middle"
            font-size="10.5" font-weight="700" fill="#1f2937" font-family="Arial, sans-serif">{{ t.label }}</text>
          <text x="100" y="138" text-anchor="middle" font-size="9.5" font-weight="700" fill="#6b7280" font-family="Arial, sans-serif">{{ cfg.sensorName }}</text>
          <!-- lectura digital -->
          <rect x="58" y="146" width="84" height="22" rx="4" fill="#0b1220" stroke="#4b5563" stroke-width="1"></rect>
          <text x="100" y="161.5" text-anchor="middle" font-size="13" font-weight="700" [attr.fill]="valueColor" class="ix-val"
            font-family="Consolas, 'Courier New', monospace">{{ text }}<tspan font-size="9" dx="3" fill="#9ca3af">{{ cfg.uom }}</tspan><tspan
            *ngIf="trendGlyph" font-size="9" dx="3">{{ trendGlyph }}</tspan></text>
          <!-- aguja con sombra -->
          <g [attr.transform]="'translate(2.5 3.5) rotate(' + angle + ' 100 100)'" fill="#000" fill-opacity=".22">
            <path d="M97 112 L99 26 L101 26 L103 112 Z"></path>
          </g>
          <g [attr.transform]="'rotate(' + angle + ' 100 100)'"><g class="ix-needle" style="transform-origin: 100px 100px">
            <path d="M96.5 114 L99.2 24 L100.8 24 L103.5 114 Z" fill="#dc2626"></path>
            <path d="M99.2 24 L100 18 L100.8 24 Z" fill="#dc2626"></path>
          </g></g>
          <circle cx="100" cy="100" r="9" [attr.fill]="url('hub')" stroke="#1f2937" stroke-width=".8"></circle>
          <circle cx="100" cy="100" r="3.5" fill="#1f2937"></circle>
          <path d="M28 82 A73 73 0 0 1 160 46 A86 60 0 0 0 28 82 Z" [attr.fill]="url('glare')" opacity=".55"></path>
        </svg>

        <!-- ===================== Gauge: arco / aguja ===================== -->
        <svg *ngIf="cfg.kind === 'arc' && cfg.gaugeStyle !== 'dial'" class="ix-svg" viewBox="0 0 200 156"
          preserveAspectRatio="xMidYMid meet">
          <g class="ix-body">
          <path [attr.d]="arc(-120, 120, 70)" fill="none" class="ix-track" stroke-width="14" stroke-linecap="round"></path>
          <path [attr.d]="arc(-120, angle, 70)" fill="none" [attr.stroke]="valueColor" stroke-width="24" stroke-opacity=".16" stroke-linecap="round"></path>
          <path [attr.d]="arc(-120, angle, 70)" fill="none" [attr.stroke]="valueColor" stroke-width="14" stroke-linecap="round"></path>
          <path [attr.d]="arc(-120, angle, 70)" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="3" stroke-linecap="round"
            transform="translate(0 -3)"></path>
          </g>
          <path *ngFor="let z of zones" [attr.d]="arc(ang(z.from), ang(z.to), 56)" [attr.stroke]="z.color" stroke-width="4" fill="none"></path>
          <g class="ix-ticks">
            <line *ngFor="let t of majorTicks(80, 86)" [attr.x1]="t.x1" [attr.y1]="t.y1" [attr.x2]="t.x2" [attr.y2]="t.y2" stroke-width="1.6"></line>
          </g>
          <text *ngFor="let t of majorTicks(80, 86, 95)" [attr.x]="t.lx" [attr.y]="t.ly" text-anchor="middle" dominant-baseline="middle"
            class="ix-scale" font-size="9">{{ t.label }}</text>
          <!-- meta -->
          <g *ngIf="cfg.target !== null" [attr.transform]="'rotate(' + ang(targetRatio) + ' 100 92)'">
            <line x1="100" y1="12" x2="100" y2="34" class="ix-target" stroke-width="2.5"></line>
          </g>
          <ng-container *ngIf="cfg.gaugeStyle === 'needle'; else arcText">
            <g [attr.transform]="'rotate(' + angle + ' 100 92)'"><g class="ix-needle" style="transform-origin: 100px 92px">
              <path d="M96 96 L99.3 30 L100.7 30 L104 96 Z" [attr.fill]="valueColor"></path>
              <path d="M98 96 L99.6 30 L100 30 L100 96 Z" fill="#fff" fill-opacity=".35"></path>
            </g></g>
            <circle cx="100" cy="92" r="8" class="ix-hub"></circle>
            <circle cx="100" cy="92" r="3" [attr.fill]="valueColor"></circle>
            <text x="100" y="128" text-anchor="middle" class="ix-val" font-size="22" font-weight="800" [attr.fill]="valueColor">{{ text
              }}<tspan class="ix-uom" font-size="11" font-weight="600" dx="3">{{ cfg.uom }}</tspan><tspan *ngIf="trendGlyph" font-size="11" dx="4">{{ trendGlyph }}</tspan></text>
          </ng-container>
          <ng-template #arcText>
            <text x="100" y="99" text-anchor="middle" class="ix-val" font-size="30" font-weight="800" [attr.fill]="valueColor">{{ text
              }}<tspan *ngIf="trendGlyph" font-size="13" dx="4">{{ trendGlyph }}</tspan></text>
            <text x="100" y="118" text-anchor="middle" class="ix-uom" font-size="12" font-weight="600">{{ cfg.uom }}</text>
          </ng-template>
          <text x="100" y="150" text-anchor="middle" class="ix-name" font-size="10">{{ cfg.sensorName }}</text>
        </svg>

        <!-- ===================== Termómetro plano (plantilla) ===================== -->
        <svg *ngIf="cfg.kind === 'thermo' && cfg.look === 'flat'" class="ix-svg" viewBox="0 0 200 200" preserveAspectRatio="xMidYMid meet">
          <g class="ix-body">
          <rect x="44" y="18" width="22" height="164" rx="11" class="ix-flat-track"></rect>
          <rect x="44" [attr.y]="flatY(r) - 11" width="22" [attr.height]="182 - flatY(r) + 11" rx="11" [attr.fill]="valueColor"></rect>
          </g>
          <!-- banda de colores (escala o zonas) -->
          <rect *ngFor="let z of zones" x="36" [attr.y]="flatY(z.to)" width="4" [attr.height]="flatY(z.from) - flatY(z.to) + .3" [attr.fill]="z.color"></rect>
          <g class="ix-ticks">
            <line *ngFor="let t of ticks" x1="72" [attr.y1]="flatY(pos(t))" x2="80" [attr.y2]="flatY(pos(t))" stroke-width="1.6"></line>
          </g>
          <text *ngFor="let t of ticks" x="84" [attr.y]="flatY(pos(t)) + 3.5" class="ix-scale" font-size="10">{{ short(t) }}</text>
          <g *ngFor="let l of limits">
            <line x1="38" [attr.y1]="flatY(l.r)" x2="72" [attr.y2]="flatY(l.r)" [attr.stroke]="l.color" stroke-width="1.8" stroke-dasharray="4 3"></line>
          </g>
          <text x="150" y="98" text-anchor="middle" class="ix-val" font-size="32" font-weight="800" [attr.fill]="valueColor">{{ text }}</text>
          <text x="150" y="120" text-anchor="middle" class="ix-uom" font-size="13" font-weight="600">{{ cfg.uom }}<tspan *ngIf="trendGlyph"
            dx="4" [attr.fill]="valueColor">{{ trendGlyph }}</tspan></text>
          <text x="150" y="140" text-anchor="middle" class="ix-name" font-size="9.5">{{ cfg.sensorName }}</text>
        </svg>

        <!-- ===================== Termómetro ===================== -->
        <svg *ngIf="cfg.kind === 'thermo' && cfg.look !== 'flat'" class="ix-svg" viewBox="0 0 200 200" preserveAspectRatio="xMidYMid meet">
          <defs>
            <linearGradient [attr.id]="id('glass')" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stop-color="#ffffff" stop-opacity=".1"></stop><stop offset=".35" stop-color="#ffffff" stop-opacity=".28"></stop>
              <stop offset="1" stop-color="#ffffff" stop-opacity=".06"></stop>
            </linearGradient>
            <linearGradient [attr.id]="id('liq')" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" [attr.stop-color]="shade(.35)"></stop><stop offset=".45" [attr.stop-color]="tint(.35)"></stop>
              <stop offset="1" [attr.stop-color]="shade(.3)"></stop>
            </linearGradient>
          </defs>
          <!-- tubo y bulbo de vidrio -->
          <g class="ix-body">
          <path d="M54 151.03 V26 A14 14 0 0 1 82 26 V151.03 A22 22 0 1 1 54 151.03 Z" [attr.fill]="url('glass')"
            class="ix-glass-stroke" stroke-width="1.5"></path>
          <path [attr.d]="thermoLiquid(22)" class="ix-channel"></path>
          <!-- líquido: columna y bulbo en una sola pieza -->
          <path [attr.d]="thermoLiquid(thermoY(r))" [attr.fill]="url('liq')"></path>
          <path d="M58 26 V146" stroke="#fff" stroke-opacity=".35" stroke-width="2.4" stroke-linecap="round" fill="none"></path>
          <path d="M57 164 A12 12 0 0 1 64 156" stroke="#fff" stroke-opacity=".45" stroke-width="2.4" stroke-linecap="round" fill="none"></path>
          </g>
          <!-- banda de colores (escala o zonas) -->
          <rect *ngFor="let z of zones" x="46" [attr.y]="thermoY(z.to)" width="4" [attr.height]="thermoY(z.from) - thermoY(z.to) + .3" [attr.fill]="z.color"></rect>
          <!-- escala -->
          <g class="ix-ticks">
            <line *ngFor="let t of ticks" x1="86" [attr.y1]="thermoY(pos(t))" x2="95" [attr.y2]="thermoY(pos(t))" stroke-width="1.6"></line>
            <line *ngFor="let t of midTicks" x1="86" [attr.y1]="thermoY(pos(t))" x2="91" [attr.y2]="thermoY(pos(t))" stroke-width="1"></line>
          </g>
          <text *ngFor="let t of ticks" x="99" [attr.y]="thermoY(pos(t)) + 3.5" class="ix-scale" font-size="10">{{ short(t) }}</text>
          <!-- límites -->
          <g *ngFor="let l of limits">
            <line x1="48" [attr.y1]="thermoY(l.r)" x2="88" [attr.y2]="thermoY(l.r)" [attr.stroke]="l.color" stroke-width="1.8" stroke-dasharray="4 3"></line>
            <text x="46" [attr.y]="thermoY(l.r) + 3" text-anchor="end" font-size="8.5" font-weight="700" [attr.fill]="l.color">{{ short(l.v) }}</text>
          </g>
          <!-- valor -->
          <text x="158" y="92" text-anchor="middle" class="ix-val" font-size="25" font-weight="800" [attr.fill]="valueColor">{{ text }}</text>
          <text x="158" y="112" text-anchor="middle" class="ix-uom" font-size="12" font-weight="600">{{ cfg.uom }}<tspan *ngIf="trendGlyph"
            dx="4" [attr.fill]="valueColor">{{ trendGlyph }}</tspan></text>
          <text x="158" y="130" text-anchor="middle" class="ix-name" font-size="9.5">{{ cfg.sensorName }}</text>
        </svg>

        <!-- ===================== Nivel plano (plantilla) ===================== -->
        <svg *ngIf="cfg.kind === 'tank' && cfg.look === 'flat'" class="ix-svg" viewBox="0 0 200 200" preserveAspectRatio="xMidYMid meet">
          <defs><clipPath [attr.id]="id('box')"><rect x="24" y="18" width="80" height="164" rx="12"></rect></clipPath></defs>
          <g class="ix-body">
          <rect x="24" y="18" width="80" height="164" rx="12" class="ix-flat-track"></rect>
          <g [attr.clip-path]="url('box')">
            <rect x="24" [attr.y]="flatY(r)" width="80" [attr.height]="182 - flatY(r)" [attr.fill]="valueColor" fill-opacity=".9"></rect>
            <path *ngIf="r > 0" class="ix-wave" [attr.d]="waveAt(flatY(r), 12, 130)" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="2"></path>
          </g>
          </g>
          <g *ngFor="let l of limits">
            <line x1="24" [attr.y1]="flatY(l.r)" x2="104" [attr.y2]="flatY(l.r)" [attr.stroke]="l.color" stroke-width="1.8" stroke-dasharray="5 3"></line>
          </g>
          <text x="64" y="106" text-anchor="middle" class="ix-val" [class.ix-on-liquid]="r > .5" [class.ix-off-liquid]="r <= .5" font-size="20" font-weight="800">{{ (r * 100) | number: '1.0-0' }}%</text>
          <text x="154" y="96" text-anchor="middle" class="ix-val" font-size="26" font-weight="800" [attr.fill]="valueColor">{{ text }}</text>
          <text x="154" y="116" text-anchor="middle" class="ix-uom" font-size="12" font-weight="600">{{ cfg.uom }}<tspan *ngIf="trendGlyph"
            dx="4" [attr.fill]="valueColor">{{ trendGlyph }}</tspan></text>
          <text x="154" y="134" text-anchor="middle" class="ix-name" font-size="9.5">{{ cfg.sensorName }}</text>
        </svg>

        <!-- ===================== Nivel circular (plantilla) ===================== -->
        <svg *ngIf="cfg.kind === 'tank' && cfg.look === 'round'" class="ix-svg" viewBox="0 0 200 200" preserveAspectRatio="xMidYMid meet">
          <defs><clipPath [attr.id]="id('ball')"><circle cx="100" cy="92" r="70"></circle></clipPath></defs>
          <g class="ix-body">
          <circle cx="100" cy="92" r="70" class="ix-flat-track"></circle>
          <g [attr.clip-path]="url('ball')">
            <path [attr.d]="waveAt(roundY(r), 10, 210) + ' V170 H10 Z'" class="ix-wave" [attr.fill]="valueColor" fill-opacity=".9"></path>
          </g>
          <circle cx="100" cy="92" r="76" fill="none" [attr.stroke]="valueColor" stroke-width="3" stroke-opacity=".7"></circle>
          </g>
          <text x="100" y="94" text-anchor="middle" class="ix-val" [class.ix-on-liquid]="r > .45" [class.ix-off-liquid]="r <= .45" font-size="30" font-weight="800">{{ (r * 100) | number: '1.0-0' }}%</text>
          <text x="100" y="116" text-anchor="middle" [class.ix-on-liquid]="r > .35" [class.ix-off-liquid]="r <= .35" font-size="12" font-weight="700">{{ text }} {{ cfg.uom }}<tspan
            *ngIf="trendGlyph" dx="4">{{ trendGlyph }}</tspan></text>
          <text x="100" y="190" text-anchor="middle" class="ix-name" font-size="10">{{ cfg.sensorName }}</text>
        </svg>

        <!-- ===================== Nivel: esfera 3D (plantilla) ===================== -->
        <svg *ngIf="cfg.kind === 'tank' && cfg.look === 'sphere'" class="ix-svg" viewBox="0 0 200 200" preserveAspectRatio="xMidYMid meet">
          <defs>
            <clipPath [attr.id]="id('sph')"><circle cx="100" cy="88" r="68"></circle></clipPath>
            <radialGradient [attr.id]="id('sliq')" cx="38%" cy="35%" r="75%">
              <stop offset="0" [attr.stop-color]="tint(.35)"></stop><stop offset=".6" [attr.stop-color]="valueColor"></stop>
              <stop offset="1" [attr.stop-color]="shade(.45)"></stop>
            </radialGradient>
            <radialGradient [attr.id]="id('sglass')" cx="35%" cy="30%" r="80%">
              <stop offset="0" stop-color="#ffffff" stop-opacity=".22"></stop><stop offset=".7" stop-color="#94a3b8" stop-opacity=".1"></stop>
              <stop offset="1" stop-color="#0f172a" stop-opacity=".35"></stop>
            </radialGradient>
            <linearGradient [attr.id]="id('sstand')" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stop-color="#4b5563"></stop><stop offset=".5" stop-color="#d1d5db"></stop><stop offset="1" stop-color="#374151"></stop>
            </linearGradient>
          </defs>
          <g class="ix-body">
          <ellipse cx="100" cy="186" rx="52" ry="6" fill="#000" fill-opacity=".28"></ellipse>
          <path d="M76 150 L70 182 H130 L124 150 Z" [attr.fill]="url('sstand')"></path>
          <rect x="64" y="178" width="72" height="8" rx="3" fill="#374151"></rect>
          <circle cx="100" cy="88" r="68" [attr.fill]="url('sglass')"></circle>
          <g [attr.clip-path]="url('sph')">
            <rect x="30" [attr.y]="sphere.y" width="140" [attr.height]="160 - sphere.y" [attr.fill]="url('sliq')"></rect>
            <ellipse *ngIf="r > 0 && r < 1" cx="100" [attr.cy]="sphere.y" [attr.rx]="sphere.rx" [attr.ry]="sphere.rx * .16" [attr.fill]="tint(.45)" fill-opacity=".9"></ellipse>
            <g *ngIf="r > .08" class="ix-bubbles" [attr.fill]="tint(.7)" fill-opacity=".55">
              <circle cx="82" cy="146" r="2.2"></circle><circle cx="108" cy="150" r="1.6"></circle><circle cx="120" cy="144" r="2"></circle>
            </g>
          </g>
          <circle cx="100" cy="88" r="68" fill="none" class="ix-glass-stroke" stroke-width="2"></circle>
          <ellipse cx="76" cy="56" rx="22" ry="13" fill="#fff" fill-opacity=".28" transform="rotate(-30 76 56)"></ellipse>
          <ellipse cx="128" cy="128" rx="10" ry="5" fill="#fff" fill-opacity=".1" transform="rotate(-30 128 128)"></ellipse>
          </g>
          <text x="100" y="92" text-anchor="middle" class="ix-val" [class.ix-on-liquid]="r > .45" [class.ix-off-liquid]="r <= .45" font-size="28" font-weight="800">{{ (r * 100) | number: '1.0-0' }}%</text>
          <text x="100" y="112" text-anchor="middle" [class.ix-on-liquid]="r > .32" [class.ix-off-liquid]="r <= .32" font-size="12" font-weight="700">{{ text }} {{ cfg.uom }}<tspan
            *ngIf="trendGlyph" dx="4">{{ trendGlyph }}</tspan></text>
        </svg>

        <!-- ===================== Nivel (tanque) ===================== -->
        <svg *ngIf="cfg.kind === 'tank' && !cfg.look" class="ix-svg" viewBox="0 0 200 200" preserveAspectRatio="xMidYMid meet">
          <defs>
            <linearGradient [attr.id]="id('liq')" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" [attr.stop-color]="shade(.4)"></stop><stop offset=".4" [attr.stop-color]="tint(.25)"></stop>
              <stop offset="1" [attr.stop-color]="shade(.35)"></stop>
            </linearGradient>
            <linearGradient [attr.id]="id('wall')" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stop-color="#0f172a" stop-opacity=".55"></stop><stop offset=".5" stop-color="#334155" stop-opacity=".35"></stop>
              <stop offset="1" stop-color="#0f172a" stop-opacity=".55"></stop>
            </linearGradient>
            <linearGradient [attr.id]="id('steel')" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stop-color="#eef0f3"></stop><stop offset=".5" stop-color="#9ca3af"></stop><stop offset="1" stop-color="#4b5563"></stop>
            </linearGradient>
            <clipPath [attr.id]="id('body')"><path d="M26 30 V176 A50 10 0 0 0 126 176 V30 Z"></path></clipPath>
            <clipPath [attr.id]="id('surf')"><ellipse cx="76" [attr.cy]="tankY" rx="50" ry="9"></ellipse></clipPath>
          </defs>
          <g class="ix-body">
          <ellipse cx="76" cy="190" rx="58" ry="6" fill="#000" fill-opacity=".3"></ellipse>
          <rect x="34" y="180" width="84" height="8" rx="2" fill="#1f2937"></rect>
          <!-- pared trasera -->
          <path d="M26 30 V176 A50 10 0 0 0 126 176 V30 Z" [attr.fill]="url('wall')"></path>
          <!-- líquido con superficie y burbujas -->
          <g [attr.clip-path]="url('body')">
            <rect x="26" [attr.y]="tankY" width="100" [attr.height]="190 - tankY" [attr.fill]="url('liq')"></rect>
            <g *ngIf="r > .08" class="ix-bubbles" [attr.fill]="tint(.6)" fill-opacity=".55">
              <circle cx="50" cy="172" r="2.2"></circle><circle cx="84" cy="176" r="1.6"></circle><circle cx="106" cy="170" r="2"></circle>
            </g>
          </g>
          <ellipse *ngIf="r > 0" cx="76" [attr.cy]="tankY" rx="50" ry="9" [attr.fill]="tint(.3)"></ellipse>
          <g *ngIf="r > 0" [attr.clip-path]="url('surf')">
            <path class="ix-wave" [attr.d]="wavePath" fill="none" [attr.stroke]="tint(.65)" stroke-width="1.6" stroke-opacity=".8"></path>
          </g>
          <!-- límites -->
          <g *ngFor="let l of limits">
            <line x1="26" [attr.y1]="tankLevelY(l.r)" x2="126" [attr.y2]="tankLevelY(l.r)" [attr.stroke]="l.color" stroke-width="1.8" stroke-dasharray="5 3"></line>
          </g>
          <!-- vidrio frontal y tapas -->
          <path d="M26 30 V176 A50 10 0 0 0 126 176 V30" fill="none" class="ix-glass-stroke" stroke-width="2"></path>
          <rect x="34" y="40" width="7" height="128" rx="3.5" fill="#fff" fill-opacity=".14"></rect>
          <rect x="112" y="40" width="4" height="128" rx="2" fill="#fff" fill-opacity=".08"></rect>
          <ellipse cx="76" cy="30" rx="50" ry="10" [attr.fill]="url('steel')" stroke="#1f2937" stroke-width=".8"></ellipse>
          <ellipse cx="76" cy="28" rx="40" ry="6.5" fill="#fff" fill-opacity=".2"></ellipse>
          <rect x="68" y="12" width="16" height="12" rx="2" [attr.fill]="url('steel')"></rect>
          </g>
          <!-- escala -->
          <g class="ix-ticks">
            <line *ngFor="let t of ticks" x1="132" [attr.y1]="tankLevelY(pos(t))" x2="141" [attr.y2]="tankLevelY(pos(t))" stroke-width="1.6"></line>
          </g>
          <text *ngFor="let t of ticks" x="145" [attr.y]="tankLevelY(pos(t)) + 3.5" class="ix-scale" font-size="10">{{ short(t) }}</text>
          <!-- valor sobre el líquido -->
          <text x="76" y="104" text-anchor="middle" class="ix-val ix-on-liquid" font-size="21" font-weight="800" fill="#fff">{{ text }}</text>
          <text x="76" y="120" text-anchor="middle" class="ix-on-liquid" font-size="11" font-weight="700" fill="#fff">{{ cfg.uom }}<tspan
            *ngIf="cfg.showPercent" dx="4">· {{ (r * 100) | number: '1.0-0' }} %</tspan><tspan *ngIf="trendGlyph" dx="4">{{ trendGlyph }}</tspan></text>
        </svg>

        <!-- ===================== Barra ===================== -->
        <div *ngSwitchCase="'bar'" class="ix-bar" [class.vertical]="cfg.orientation === 'vertical'">
          <div class="ix-bar-head">
            <div class="ix-bar-val ix-val" [style.color]="valueColor">{{ text }}<small>{{ cfg.uom }}</small>
              <span *ngIf="trendGlyph" class="ix-trend">{{ trendGlyph }}</span></div>
            <div class="ix-bar-pct">{{ (r * 100) | number: '1.0-0' }} %</div>
          </div>
          <div class="ix-bar-body">
            <div class="ix-bar-track">
              <div class="ix-bar-zones" *ngIf="zones.length">
                <span *ngFor="let z of zones" [style.flex]="z.to - z.from" [style.background]="z.color"></span>
              </div>
              <div class="ix-bar-fill" [style.--ix-pos.%]="r * 100"
                [style.background]="'linear-gradient(' + (cfg.orientation === 'vertical' ? '0deg' : '90deg') + ', ' + shade(.25) + ', ' + tint(.2) + ')'"></div>
              <div *ngIf="cfg.target !== null" class="ix-bar-target" [style.--ix-pos.%]="targetRatio * 100">
                <span>Meta {{ short(cfg.target!) }}</span>
              </div>
            </div>
            <div class="ix-bar-scale"><span>{{ short(cfg.min) }}</span><span>{{ short(cfg.max) }}</span></div>
          </div>
          <div class="ix-bar-name">{{ cfg.sensorName }}</div>
        </div>

        <div class="ix-stale-badge" *ngIf="stale">{{ stale }}</div>
      </div>
    </app-widget-shell>
  `,
  styles: [`
    :host { display: block; height: 100%; }
    /* El contenedor manda: el dibujo nunca agranda la celda (en pantallas grandes o al redimensionar). */
    .ix { position: relative; flex: 1 1 0; width: 100%; min-height: 110px; overflow: hidden; container-type: size;
      display: flex; align-items: center; justify-content: center; }
    .ix > * { transition: opacity .3s, filter .3s; }
    .ix-svg { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
    .ix-track { stroke: var(--wa-muted, #9aa0a6); stroke-opacity: .22; }
    .ix-ticks line { stroke: var(--wa-muted, #9aa0a6); stroke-opacity: .8; }
    .ix-scale { fill: var(--wa-muted, var(--ion-color-medium, #9aa0a6)); font-family: inherit; font-weight: 600; }
    .ix-uom, .ix-name { fill: var(--wa-muted, var(--ion-color-medium, #9aa0a6)); font-family: inherit; }
    .ix-val { font-family: inherit; font-variant-numeric: tabular-nums; }
    .ix-target { stroke: var(--ion-text-color, #fff); }
    .ix-hub { fill: var(--ion-background-color, #111); stroke: var(--wa-muted, #9aa0a6); stroke-width: 2; }
    .ix-glass-stroke { stroke: #cbd5e1; stroke-opacity: .55; }
    .ix-channel { fill: #0f172a; fill-opacity: .45; }
    .ix-on-liquid { fill: #fff; }
    .ix-off-liquid { fill: var(--wa-text, var(--ion-text-color, #1f2328)); }
    .ix-flat-track { fill: color-mix(in srgb, var(--wa-muted, #9aa0a6) 20%, transparent); }
    .ix-on-liquid { paint-order: stroke; stroke: #0b1220; stroke-opacity: .55; stroke-width: 3px; stroke-linejoin: round; }

    .ix-wave { transform-box: view-box; animation: ix-wave 2.4s linear infinite; }
    @keyframes ix-wave { to { transform: translateX(-24px); } }
    .ix-bubbles circle { transform-box: view-box; animation: ix-bub 3.2s ease-in infinite; }
    .ix-bubbles circle:nth-child(2) { animation-delay: 1.1s; }
    .ix-bubbles circle:nth-child(3) { animation-delay: 2.1s; }
    @keyframes ix-bub { 0% { transform: translateY(0); opacity: 0; } 15% { opacity: 1; } 100% { transform: translateY(-110px); opacity: 0; } }

    .ix.flash .ix-val { animation: ix-flash .8s ease-out; }
    @keyframes ix-flash { 0% { filter: brightness(1.8) drop-shadow(0 0 6px currentColor); } 100% { filter: none; } }
    .ix.stale > :not(.ix-stale-badge) { opacity: .5; filter: grayscale(.6); }
    .ix-stale-badge { position: absolute; top: 2px; left: 50%; transform: translateX(-50%); white-space: nowrap; font-size: 11px; font-weight: 700;
      padding: 2px 8px; border-radius: 999px; background: rgba(245, 158, 11, .18); color: #f59e0b; border: 1px solid rgba(245, 158, 11, .5); }
    .ix.still .ix-wave, .ix.still .ix-bubbles circle, .ix.still .ix-val { animation: none !important; }
    .ix.still .ix-bar-fill { transition: none !important; }
    @media (prefers-reduced-motion: reduce) { .ix-wave, .ix-bubbles circle, .ix.flash .ix-val { animation: none; } }

    /* Barra */
    .ix-bar { width: 100%; height: 100%; display: flex; flex-direction: column; justify-content: center; gap: 8px; padding: 4px 6px; }
    .ix-bar-head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
    .ix-bar-val { font-size: clamp(18px, 16cqmin, 34px); font-weight: 800; line-height: 1; white-space: nowrap; }
    .ix-bar-val small { font-size: .45em; font-weight: 600; margin-left: 4px; color: var(--wa-muted, var(--ion-color-medium)); }
    .ix-trend { font-size: .45em; margin-left: 4px; }
    .ix-bar-pct { font-size: 14px; font-weight: 700; color: var(--wa-muted, var(--ion-color-medium)); }
    .ix-bar-track { position: relative; height: 24px; border-radius: 12px; background: rgba(148, 163, 184, .18);
      box-shadow: inset 0 2px 4px rgba(0, 0, 0, .35); }
    .ix-bar-fill { position: absolute; left: 0; top: 0; bottom: 0; width: var(--ix-pos); border-radius: 12px; min-width: 12px;
      box-shadow: 0 0 12px rgba(0, 0, 0, .25), inset 0 -3px 6px rgba(0, 0, 0, .25), inset 0 3px 4px rgba(255, 255, 255, .35);
      transition: width .1s linear; }
    .ix-bar-zones { position: absolute; left: 0; right: 0; bottom: -7px; height: 3px; display: flex; border-radius: 2px; overflow: hidden; }
    .ix-bar-target { position: absolute; top: -6px; bottom: -6px; left: var(--ix-pos); width: 3px; margin-left: -1.5px; border-radius: 2px;
      background: var(--ion-text-color, #fff); box-shadow: 0 0 4px rgba(0, 0, 0, .6); }
    .ix-bar-target span { position: absolute; top: -18px; left: 50%; transform: translateX(-50%); font-size: 10px; font-weight: 700;
      white-space: nowrap; color: var(--ion-text-color, #fff); }
    .ix-bar-scale { display: flex; justify-content: space-between; font-size: 11px; font-weight: 600; color: var(--wa-muted, var(--ion-color-medium));
      margin-top: 8px; }
    .ix-bar-name { text-align: center; font-size: 12px; color: var(--wa-muted, var(--ion-color-medium)); }
    .ix-bar.vertical { flex-direction: row; align-items: stretch; }
    .ix-bar.vertical .ix-bar-head { flex-direction: column; justify-content: center; align-items: flex-start; order: 2; }
    .ix-bar.vertical .ix-bar-body { display: flex; flex-direction: row; gap: 8px; order: 1; padding: 22px 0 6px; }
    .ix-bar.vertical .ix-bar-track { width: 26px; height: 100%; }
    .ix-bar.vertical .ix-bar-fill { top: auto; right: 0; width: auto; height: var(--ix-pos); min-height: 12px; min-width: 0; transition: height .1s linear; }
    .ix-bar.vertical .ix-bar-zones { left: auto; top: 0; bottom: 0; right: -7px; width: 3px; height: auto; flex-direction: column-reverse; }
    .ix-bar.vertical .ix-bar-target { top: auto; left: -6px; right: -6px; bottom: var(--ix-pos); width: auto; height: 3px; margin: 0 0 -1.5px; }
    .ix-bar.vertical .ix-bar-target span { top: 50%; left: 40px; transform: translateY(-50%); }
    .ix-bar.vertical .ix-bar-scale { flex-direction: column-reverse; margin-top: 0; }
    .ix-bar.vertical .ix-bar-name { display: none; }
  `],
})
export class IndicatorWidgetComponent implements OnInit, OnDestroy {
  @Input() data: Record<string, any> = {};
  @Input() preview = false;
  @Output() remove = new EventEmitter<number>();
  @Output() duplicate = new EventEmitter<number>();
  @Output() edit = new EventEmitter<void>();

  private rt = inject(RealtimeService).scope(inject(DestroyRef));
  private dataSvc = inject(DashboardDataService);
  private cdr = inject(ChangeDetectorRef);
  private zone = inject(NgZone);
  private static seq = 0;
  private readonly uid = 'ix' + (++IndicatorWidgetComponent.seq);

  cfg: IndicatorConfig = readIndicator({});
  loading = true;
  error: string | null = null;
  /** Última lectura real. */
  value: number | null = null;
  /** Valor mostrado (se anima hacia `value`). */
  shown: number | null = null;
  private prev: number | null = null;
  lastTime: string | null = null;
  flash = false;
  stale: string | null = null;

  /** Geometría y textos derivados de `shown` (se recalculan en `refresh`). */
  r = 0;
  angle = -120;
  text = '—';
  valueColor = '#9aa0a6';
  trendGlyph = '';
  tankY = 176;
  wavePath = '';
  ticks: number[] = [];
  midTicks: number[] = [];
  minorTicks: number[][] = [];
  dialBand: { d: string; color: string }[] = [];
  zones: { from: number; to: number; color: string }[] = [];
  limits: { r: number; v: number; color: string }[] = [];
  targetRatio = 0;

  private raf = 0;
  private flashTimer: any = null;
  private staleTimer: any = null;
  private trend: 'up' | 'down' | 'flat' | null = null;
  private tickCache = new Map<string, any[]>();

  ngOnInit() {
    this.cfg = readIndicator(this.data || {});
    this.buildScale();
    this.refresh();
    this.load();
    if (this.cfg.staleMin) {
      this.zone.runOutsideAngular(() => {
        this.staleTimer = setInterval(() => this.updateStale(true), 30000);
      });
    }
  }

  ngOnDestroy() {
    cancelAnimationFrame(this.raf);
    clearTimeout(this.flashTimer);
    clearInterval(this.staleTimer);
  }

  /** Globo al pasar el puntero: valor, rango, porcentaje del rango y hora de la lectura. */
  get tip(): WidgetTip | null {
    if (this.value === null) return null;
    const c = this.cfg;
    return {
      title: c.sensorName || this.data?.['name'], color: this.valueColor,
      rows: [
        ['Valor', this.text + (c.uom ? ' ' + c.uom : '')],
        ['Rango', shortNumber(c.min) + ' – ' + shortNumber(c.max) + (c.uom ? ' ' + c.uom : '')],
        ['Del rango', Math.round(this.r * 100) + ' %'],
        ['Lectura', tipTime(this.lastTime)],
        this.stale ? ['Aviso', this.stale] : null,
      ],
    };
  }

  // ---------------------------------------------------------------- helpers de plantilla
  id(name: string) { return `${this.uid}-${name}`; }
  url(name: string) { return `url(#${this.id(name)})`; }
  arc(a1: number, a2: number, radius: number) { return arcPath(100, 92, radius, a1, a2); }
  ang(r: number) { return gaugeAngle(r); }
  pos(v: number) { return ratio(v, this.cfg); }
  short(v: number) { return shortNumber(v); }
  tint(t: number) { return mixHex(this.valueColor, '#ffffff', t); }
  shade(t: number) { return mixHex(this.valueColor, '#000000', t); }
  thermoY(r: number) { return 162 - r * 138; }
  /** Columna + bulbo como un solo trazo (sin uniones visibles); `top` = nivel del líquido. */
  thermoLiquid(top: number) {
    const y = Math.min(top, 147.17);
    return `M62 153.17 V${y + 6} A6 6 0 0 1 74 ${y + 6} V153.17 A16 16 0 1 1 62 153.17 Z`;
  }
  tankLevelY(r: number) { return 176 - r * 140; }
  flatY(r: number) { return 182 - r * 164; }
  roundY(r: number) { return 162 - r * 140; }
  /** Esfera: altura del líquido y medio ancho de su superficie (para la elipse). */
  get sphere() {
    const y = 156 - this.r * 136, dy = y - 88;
    return { y, rx: Math.sqrt(Math.max(0, 68 * 68 - dy * dy)) };
  }
  /** Onda horizontal a la altura `y`, de `x0` a `x1` (se desplaza con la animación CSS). */
  waveAt(y: number, x0: number, x1: number) {
    let d = `M${x0} ${y}`;
    for (let x = x0, i = 0; x < x1; x += 12, i++) d += ` q6 ${i % 2 ? 3 : -3} 12 0`;
    return d;
  }

  /** Marcas principales del gauge: línea de `r1` a `r2` y etiqueta en `rl` (por defecto, hacia dentro). */
  majorTicks(r1: number, r2: number, rl?: number) {
    const key = `${r1}-${r2}-${rl}`;
    let out = this.tickCache.get(key);
    if (!out) {
      const cy = this.cfg.gaugeStyle === 'dial' ? 100 : 92;
      const lr = rl ?? (r2 < r1 ? r2 - 12 : r2 + 10);
      out = this.ticks.map(t => {
        const a = gaugeAngle(ratio(t, this.cfg));
        const [x1, y1] = polar(100, cy, r1, a);
        const [x2, y2] = polar(100, cy, r2, a);
        const [lx, ly] = polar(100, cy, lr, a);
        return { x1, y1, x2, y2, lx, ly, label: shortNumber(t) };
      });
      this.tickCache.set(key, out);
    }
    return out;
  }

  // ---------------------------------------------------------------- datos
  private async load() {
    const sensorId = this.data?.['sensors']?.[0]?.sensor_id;
    if (sensorId === undefined || sensorId === null || sensorId === '') {
      this.loading = false;
      this.cdr.markForCheck();
      return;
    }
    try {
      const latest = await this.dataSvc.latestOne(sensorId);
      const row = latest?.items?.data?.[0];
      if (row) this.setValue(Number(row.value), row.time, false);
    } catch {
      this.error = 'No se pudieron cargar los datos';
    }
    this.loading = false;
    this.cdr.markForCheck();

    this.rt.clear();
    this.rt.sensor(sensorId, (msg: any) => {
      this.setValue(Number(msg?.data?.value), msg?.data?.time, true);
    });
  }

  private setValue(v: number, time: any, live: boolean) {
    if (!Number.isFinite(v)) return;
    this.prev = this.value;
    this.value = v;
    this.lastTime = time ?? this.lastTime;
    this.trend = this.cfg.showTrend ? trendOf(this.prev, v, this.cfg) : null;
    this.updateStale(false);
    if (live && this.cfg.animate) {
      this.flash = false;
      this.cdr.detectChanges();
      this.flash = true;
      clearTimeout(this.flashTimer);
      this.flashTimer = setTimeout(() => { this.flash = false; this.cdr.markForCheck(); }, 800);
    }
    this.animateTo(v);
  }

  private updateStale(check: boolean) {
    const s = staleText(this.lastTime, Date.now(), this.cfg.staleMin);
    if (s === this.stale) return;
    this.stale = s;
    if (check) this.zone.run(() => this.cdr.markForCheck());
  }

  /** Anima el valor mostrado hacia `target` (600 ms; inmediato con "reducir movimiento" o en la primera lectura). */
  private animateTo(target: number) {
    cancelAnimationFrame(this.raf);
    const from = this.shown;
    const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (from === null || reduce || this.preview || !this.cfg.animate) {
      this.shown = target;
      this.refresh();
      this.cdr.markForCheck();
      return;
    }
    const t0 = performance.now();
    const dur = 600;
    this.zone.runOutsideAngular(() => {
      const step = (now: number) => {
        const k = Math.min(1, (now - t0) / dur);
        const e = 1 - Math.pow(1 - k, 3);
        this.shown = from + (target - from) * e;
        this.refresh();
        this.cdr.detectChanges();
        if (k < 1) this.raf = requestAnimationFrame(step);
      };
      this.raf = requestAnimationFrame(step);
    });
  }

  /** Escala fija (marcas, zonas, límites, banda de la carátula): depende solo de la configuración. */
  private buildScale() {
    const c = this.cfg;
    this.ticks = niceTicks(c.min, c.max, 5);
    this.midTicks = this.ticks.slice(0, -1).map((t, i) => (t + this.ticks[i + 1]) / 2);
    this.zones = zoneSegments(c);
    this.limits = [
      ...(c.low !== null ? [{ r: ratio(c.low, c), v: c.low, color: ZONE_COLORS.low }] : []),
      ...(c.high !== null ? [{ r: ratio(c.high, c), v: c.high, color: ZONE_COLORS.high }] : []),
    ];
    this.targetRatio = c.target !== null ? ratio(c.target, c) : 0;
    if (c.kind === 'arc' && c.gaugeStyle === 'dial') {
      const minor: number[][] = [];
      for (let i = 0; i <= 40; i++) {
        const a = gaugeAngle(i / 40);
        const [x1, y1] = polar(100, 100, 84, a);
        const [x2, y2] = polar(100, 100, 79, a);
        minor.push([x1, y1, x2, y2]);
      }
      this.minorTicks = minor;
      const band = this.zones.length
        ? this.zones.map(z => ({ d: arcPath(100, 100, 66, gaugeAngle(z.from), gaugeAngle(z.to)), color: z.color }))
        : Array.from({ length: 24 }, (_, i) => ({
          d: arcPath(100, 100, 66, gaugeAngle(i / 24), gaugeAngle((i + 1) / 24) + 0.4),
          color: colorFor(c.min + ((i + 0.5) / 24) * (c.max - c.min), c),
        }));
      this.dialBand = band;
    }
  }

  /** Recalcula lo que depende del valor mostrado. */
  private refresh() {
    const c = this.cfg;
    const v = this.shown;
    this.r = ratio(v, c);
    this.angle = gaugeAngle(this.r);
    this.text = formatValue(v, c.decimals);
    this.valueColor = v === null ? '#9aa0a6' : colorFor(this.value ?? v, c);
    this.trendGlyph = this.trend === 'up' ? '▲' : this.trend === 'down' ? '▼' : '';
    this.tankY = this.tankLevelY(this.r);
    // Onda de la superficie: dos periodos de 24 px que se desplazan (animación CSS).
    const y = this.tankY;
    let d = `M14 ${y}`;
    for (let x = 14; x < 150; x += 12) d += ` q6 ${x % 24 === 14 ? -3 : 3} 12 0`;
    this.wavePath = d;
  }
}
