import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ScadaNode } from './scada-model';
import { NodeState, spinDuration } from './scada-bindings';
import { symbolDef } from './scada-symbols';
import { mixHex } from '../pilot-light';

let seq = 0;

/**
 * Dibujo de un símbolo SCADA (2026-12-04), en coordenadas locales del nodo (0..w, 0..h, sin girar).
 * Estilo ilustrado (2026-12-05): equipos con volumen (pintura, acero y brillos en degradado) y piloto de estado.
 * La pintura de bombas, motores, ventiladores y compresores es el color del nodo; en tanques y valores el color es el del contenido.
 * Se usa como `<g scadaSymbol [node] [state]>` dentro de un `<svg>`.
 */
@Component({
  selector: 'g[scadaSymbol]',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg:defs>
      <svg:linearGradient [attr.id]="id('p')" x1="0" y1="0" x2="0" y2="1">
        <svg:stop offset="0" [attr.stop-color]="mix(paint, '#ffffff', .5)"></svg:stop><svg:stop offset=".32" [attr.stop-color]="paint"></svg:stop><svg:stop offset="1" [attr.stop-color]="mix(paint, '#000000', .5)"></svg:stop>
      </svg:linearGradient>
      <svg:radialGradient [attr.id]="id('pr')" cx=".34" cy=".3" r=".8">
        <svg:stop offset="0" [attr.stop-color]="mix(paint, '#ffffff', .6)"></svg:stop><svg:stop offset=".45" [attr.stop-color]="paint"></svg:stop><svg:stop offset="1" [attr.stop-color]="mix(paint, '#000000', .55)"></svg:stop>
      </svg:radialGradient>
      <svg:linearGradient [attr.id]="id('s')" x1="0" y1="0" x2="0" y2="1">
        <svg:stop offset="0" stop-color="#fbfcfd"></svg:stop><svg:stop offset=".4" stop-color="#b3bac3"></svg:stop><svg:stop offset="1" stop-color="#5d646f"></svg:stop>
      </svg:linearGradient>
      <svg:linearGradient [attr.id]="id('sh')" x1="0" y1="0" x2="1" y2="0">
        <svg:stop offset="0" stop-color="#6f7680"></svg:stop><svg:stop offset=".22" stop-color="#f4f6f8"></svg:stop><svg:stop offset=".55" stop-color="#b9bfc8"></svg:stop><svg:stop offset="1" stop-color="#5d646f"></svg:stop>
      </svg:linearGradient>
      <svg:radialGradient [attr.id]="id('sr')" cx=".34" cy=".3" r=".8">
        <svg:stop offset="0" stop-color="#ffffff"></svg:stop><svg:stop offset=".5" stop-color="#b3bac3"></svg:stop><svg:stop offset="1" stop-color="#555c66"></svg:stop>
      </svg:radialGradient>
      <svg:linearGradient [attr.id]="id('d')" x1="0" y1="0" x2="0" y2="1">
        <svg:stop offset="0" stop-color="#5b6472"></svg:stop><svg:stop offset="1" stop-color="#1b2028"></svg:stop>
      </svg:linearGradient>
      <svg:linearGradient [attr.id]="id('scr')" x1="0" y1="0" x2="0" y2="1">
        <svg:stop offset="0" stop-color="#0a101c"></svg:stop><svg:stop offset="1" stop-color="#14203a"></svg:stop>
      </svg:linearGradient>
      <svg:linearGradient [attr.id]="id('v')" x1="0" y1="0" x2="0" y2="1">
        <svg:stop offset="0" [attr.stop-color]="mix(valveC, '#ffffff', .55)"></svg:stop><svg:stop offset=".4" [attr.stop-color]="valveC"></svg:stop><svg:stop offset="1" [attr.stop-color]="mix(valveC, '#000000', .5)"></svg:stop>
      </svg:linearGradient>
      <svg:radialGradient [attr.id]="id('l')" cx=".36" cy=".3" r=".8">
        <svg:stop offset="0" [attr.stop-color]="mix(ledC, '#ffffff', .65)"></svg:stop><svg:stop offset=".5" [attr.stop-color]="ledC"></svg:stop><svg:stop offset="1" [attr.stop-color]="mix(ledC, '#000000', .5)"></svg:stop>
      </svg:radialGradient>
      <svg:clipPath [attr.id]="clipId">
        <svg:path *ngIf="node.kind === 'silo'; else tankClip" [attr.d]="siloD"></svg:path>
        <ng-template #tankClip><svg:rect x="2" y="8" [attr.width]="node.w - 4" [attr.height]="node.h - 10" [attr.rx]="tankR - 1"></svg:rect></ng-template>
      </svg:clipPath>
    </svg:defs>

    <!-- Piloto de estado: verde en marcha, rojo detenido, gris sin dato -->
    <ng-template #pilot let-x="x" let-y="y">
      <svg:circle [attr.cx]="x" [attr.cy]="y" r="5" fill="#1b2028"></svg:circle>
      <svg:circle [attr.cx]="x" [attr.cy]="y" r="3.6" [attr.fill]="pilotC" [style.filter]="state?.run ? 'drop-shadow(0 0 3px ' + pilotC + ')' : null"></svg:circle>
      <svg:circle [attr.cx]="x - 1.2" [attr.cy]="y - 1.3" r="1.1" fill="#fff" opacity=".75"></svg:circle>
    </ng-template>

    <ng-container [ngSwitch]="node.kind">

      <!-- Tanque de acero: se estira; nivel con oleaje -->
      <ng-container *ngSwitchCase="'tank'">
        <svg:rect class="o" x="1" y="7" [attr.width]="node.w - 2" [attr.height]="node.h - 8" [attr.rx]="tankR" [attr.fill]="url('sh')"></svg:rect>
        <svg:g [attr.clip-path]="url(clipId, true)">
          <svg:g class="sc-liquid" [style.transform]="'translateY(' + liquidY + 'px)'">
            <svg:rect x="0" y="8" [attr.width]="node.w" [attr.height]="node.h" [attr.fill]="accent" opacity=".9"></svg:rect>
            <svg:g class="sc-wave"><svg:path [attr.d]="wave" [attr.fill]="accent" opacity=".9"></svg:path></svg:g>
          </svg:g>
          <svg:rect x="0" y="0" [attr.width]="node.w * 0.1" [attr.height]="node.h" fill="#000" opacity=".16"></svg:rect>
          <svg:rect [attr.x]="node.w * 0.16" y="0" [attr.width]="node.w * 0.11" [attr.height]="node.h" fill="#fff" opacity=".3"></svg:rect>
          <svg:rect [attr.x]="node.w * 0.78" y="0" [attr.width]="node.w * 0.22" [attr.height]="node.h" fill="#000" opacity=".16"></svg:rect>
          <svg:rect x="0" [attr.y]="7 + tankR" [attr.width]="node.w" height="3" fill="#000" opacity=".2"></svg:rect>
          <svg:rect x="0" [attr.y]="node.h - 4 - tankR" [attr.width]="node.w" height="3" fill="#000" opacity=".2"></svg:rect>
        </svg:g>
        <svg:rect class="o" x="1" y="7" [attr.width]="node.w - 2" [attr.height]="node.h - 8" [attr.rx]="tankR" fill="none"></svg:rect>
        <svg:rect class="o" [attr.x]="node.w / 2 - 14" y="1" width="28" height="7" rx="2" [attr.fill]="url('s')"></svg:rect>
        <svg:line *ngFor="let t of ticks" class="sc-tick" [attr.x1]="node.w - 13" [attr.x2]="node.w - 5" [attr.y1]="t" [attr.y2]="t"></svg:line>
        <svg:text *ngIf="state?.level !== null && state?.level !== undefined" class="sc-pct" [attr.x]="node.w / 2" [attr.y]="node.h / 2 + 6">{{ pct }}%</svg:text>
      </ng-container>

      <!-- Tolva / silo: cuerpo recto con cono; nivel de sólidos -->
      <ng-container *ngSwitchCase="'silo'">
        <svg:path class="o" [attr.d]="siloD" [attr.fill]="url('sh')" stroke-linejoin="round"></svg:path>
        <svg:g [attr.clip-path]="url(clipId, true)">
          <svg:rect class="sc-liquid" x="0" y="0" [attr.width]="node.w" [attr.height]="node.h" [attr.fill]="accent" opacity=".9"
            [style.transform]="'translateY(' + siloY + 'px)'"></svg:rect>
          <svg:rect x="0" y="0" [attr.width]="node.w * 0.1" [attr.height]="node.h" fill="#000" opacity=".16"></svg:rect>
          <svg:rect [attr.x]="node.w * 0.16" y="0" [attr.width]="node.w * 0.11" [attr.height]="node.h" fill="#fff" opacity=".3"></svg:rect>
          <svg:rect [attr.x]="node.w * 0.78" y="0" [attr.width]="node.w * 0.22" [attr.height]="node.h" fill="#000" opacity=".16"></svg:rect>
          <svg:rect x="0" [attr.y]="node.h * 0.58 - 2" [attr.width]="node.w" height="3" fill="#000" opacity=".22"></svg:rect>
        </svg:g>
        <svg:path class="o" [attr.d]="siloD" fill="none" stroke-linejoin="round"></svg:path>
        <svg:rect class="o" x="0" y="0" [attr.width]="node.w" height="5" rx="1.5" [attr.fill]="url('s')"></svg:rect>
        <svg:text *ngIf="state?.level !== null && state?.level !== undefined" class="sc-pct" [attr.x]="node.w / 2" [attr.y]="node.h * 0.36">{{ pct }}%</svg:text>
      </ng-container>

      <!-- Ventilador / soplador -->
      <svg:g *ngSwitchCase="'fan'" [attr.transform]="scaleT">
        <svg:rect class="o" x="58" y="29" width="16" height="22" [attr.fill]="url('p')"></svg:rect>
        <svg:rect class="o" x="73" y="25" width="7" height="30" rx="1.5" [attr.fill]="url('s')"></svg:rect>
        <svg:rect class="o" x="5" y="31" width="9" height="18" [attr.fill]="url('p')"></svg:rect>
        <svg:rect class="o" x="0" y="28" width="7" height="24" rx="1.5" [attr.fill]="url('s')"></svg:rect>
        <svg:path d="M24 79 L56 79 L52 70 L28 70 Z" class="o" [attr.fill]="url('d')"></svg:path>
        <svg:circle class="o" cx="40" cy="40" r="32" [attr.fill]="url('pr')"></svg:circle>
        <svg:circle cx="40" cy="40" r="24.5" fill="#141920" stroke="#aab1bb" stroke-width="1.8"></svg:circle>
        <svg:g class="sc-rotor" [class.sc-spin]="state?.run" [style.animation-duration]="spin">
          <svg:circle cx="40" cy="40" r="23" fill="none"></svg:circle>
          <svg:path fill="#cfd5dc" stroke="#4b5563" stroke-width=".7" stroke-linejoin="round" d="M40 40 C36 26 44 16 52 18 C50 28 46 34 40 40 Z M40 40 C54 36 64 44 62 52 C52 50 46 46 40 40 Z M40 40 C44 54 36 64 28 62 C30 52 34 46 40 40 Z M40 40 C26 44 16 36 18 28 C28 30 34 34 40 40 Z"></svg:path>
          <svg:circle class="o" cx="40" cy="40" r="5" [attr.fill]="url('sr')"></svg:circle>
        </svg:g>
        <svg:path d="M15 30 A27 27 0 0 1 34 13" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".4"></svg:path>
        <ng-container *ngTemplateOutlet="pilot; context: { x: 40, y: 11.5 }"></ng-container>
      </svg:g>

      <!-- Banda transportadora: se estira; la banda corre -->
      <ng-container *ngSwitchCase="'conveyor'">
        <svg:rect class="o" [attr.x]="node.h * 0.5 - 3" [attr.y]="node.h * 0.7" width="6" [attr.height]="node.h * 0.3" [attr.fill]="url('sh')"></svg:rect>
        <svg:rect class="o" [attr.x]="node.w - node.h * 0.5 - 3" [attr.y]="node.h * 0.7" width="6" [attr.height]="node.h * 0.3" [attr.fill]="url('sh')"></svg:rect>
        <svg:rect class="o" x="1" [attr.y]="node.h * 0.2" [attr.width]="node.w - 2" [attr.height]="node.h * 0.6" [attr.rx]="node.h * 0.3" [attr.fill]="url('d')"></svg:rect>
        <svg:rect [attr.x]="node.h * 0.3" [attr.y]="node.h * 0.2 + 1.5" [attr.width]="node.w - node.h * 0.6" height="1.6" fill="#fff" opacity=".28"></svg:rect>
        <svg:line class="sc-belt" [class.sc-belt-on]="state?.run" [style.animation-duration]="spin" [attr.stroke]="state?.run ? '#f1f5f9' : '#7b8491'"
          [attr.x1]="node.h * 0.3" [attr.x2]="node.w - node.h * 0.3" [attr.y1]="node.h * 0.2 + 4.5" [attr.y2]="node.h * 0.2 + 4.5"></svg:line>
        <ng-container *ngFor="let x of rollers">
          <svg:circle class="o" [attr.cx]="x" [attr.cy]="node.h / 2" [attr.r]="node.h * 0.17" [attr.fill]="url('sr')"></svg:circle>
          <svg:circle [attr.cx]="x" [attr.cy]="node.h / 2" [attr.r]="node.h * 0.05" fill="#1e2530"></svg:circle>
        </ng-container>
      </ng-container>

      <!-- Unión de tuberías (T / cruz) -->
      <svg:circle *ngSwitchCase="'junction'" class="o" [attr.cx]="node.w / 2" [attr.cy]="node.h / 2" [attr.r]="node.w * 0.36" [attr.fill]="url(node.color ? 'pr' : 'sr')"></svg:circle>

      <!-- Bomba centrífuga: voluta pintada, bridas de acero y rodete que gira -->
      <svg:g *ngSwitchCase="'pump'" [attr.transform]="scaleT">
        <svg:path class="o" d="M22 89 L68 89 L62 77 L28 77 Z" [attr.fill]="url('d')"></svg:path>
        <svg:rect class="o" x="45" y="11" width="38" height="14" [attr.fill]="url('p')"></svg:rect>
        <svg:rect class="o" x="82" y="7" width="8" height="22" rx="1.5" [attr.fill]="url('s')"></svg:rect>
        <svg:rect class="o" x="7" y="45" width="10" height="14" [attr.fill]="url('p')"></svg:rect>
        <svg:rect class="o" x="0" y="41" width="8" height="22" rx="1.5" [attr.fill]="url('s')"></svg:rect>
        <svg:circle class="o" cx="45" cy="52" r="34" [attr.fill]="url('pr')"></svg:circle>
        <svg:path d="M17 42 A30 30 0 0 1 38 23" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".4"></svg:path>
        <svg:circle class="o" cx="45" cy="52" r="20" [attr.fill]="url('sr')"></svg:circle>
        <svg:circle *ngFor="let b of bolts" [attr.cx]="45 + b[0] * 16.5" [attr.cy]="52 + b[1] * 16.5" r="1.5" fill="#3f4651"></svg:circle>
        <svg:circle cx="45" cy="52" r="12.5" fill="#141920"></svg:circle>
        <svg:g class="sc-rotor" [class.sc-spin]="state?.run" [style.animation-duration]="spin">
          <svg:circle cx="45" cy="52" r="12" fill="none"></svg:circle>
          <svg:path fill="none" stroke="#cfd5dc" stroke-width="2.6" stroke-linecap="round" d="M45 52 C46 46 50 42 55 42 M45 52 C51 54 53 59 51 63 M45 52 C39 55 35 53 33 49"></svg:path>
          <svg:circle class="o" cx="45" cy="52" r="3.6" [attr.fill]="url('sr')"></svg:circle>
        </svg:g>
        <ng-container *ngTemplateOutlet="pilot; context: { x: 24, y: 33 }"></ng-container>
      </svg:g>

      <!-- Compresor: cabezal pintado con volante y tanque de acero -->
      <svg:g *ngSwitchCase="'compressor'" [attr.transform]="scaleT">
        <svg:rect class="o" x="7" y="40" width="10" height="10" [attr.fill]="url('s')"></svg:rect>
        <svg:rect class="o" x="0" y="36" width="8" height="18" rx="1.5" [attr.fill]="url('s')"></svg:rect>
        <svg:rect class="o" x="93" y="40" width="10" height="10" [attr.fill]="url('s')"></svg:rect>
        <svg:rect class="o" x="102" y="36" width="8" height="18" rx="1.5" [attr.fill]="url('s')"></svg:rect>
        <svg:rect class="o" x="27" y="83" width="7" height="7" [attr.fill]="url('d')"></svg:rect>
        <svg:rect class="o" x="76" y="83" width="7" height="7" [attr.fill]="url('d')"></svg:rect>
        <svg:rect class="o" x="18" y="60" width="74" height="24" rx="12" [attr.fill]="url('s')"></svg:rect>
        <svg:rect x="33" y="60.5" width="3" height="23" fill="#000" opacity=".16"></svg:rect>
        <svg:rect x="74" y="60.5" width="3" height="23" fill="#000" opacity=".16"></svg:rect>
        <svg:rect x="26" y="63" width="58" height="3" rx="1.5" fill="#fff" opacity=".55"></svg:rect>
        <svg:path class="o" d="M16 22 L94 30 L94 60 L16 68 Z" stroke-linejoin="round" [attr.fill]="url('p')"></svg:path>
        <svg:path d="M19 26 L91 33" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".35"></svg:path>
        <svg:g *ngFor="let x of [70, 78, 86]">
          <svg:line [attr.x1]="x" [attr.x2]="x" y1="33" y2="57" stroke="#000" stroke-width="1.8" opacity=".28"></svg:line>
          <svg:line [attr.x1]="x + 1.4" [attr.x2]="x + 1.4" y1="33" y2="57" stroke="#fff" stroke-width=".8" opacity=".25"></svg:line>
        </svg:g>
        <svg:circle cx="38" cy="45" r="15.5" fill="#141920" stroke="#aab1bb" stroke-width="1.4"></svg:circle>
        <svg:g class="sc-rotor" [class.sc-spin]="state?.run" [style.animation-duration]="spin">
          <svg:circle cx="38" cy="45" r="12" fill="none" stroke="#cfd5dc" stroke-width="2.2"></svg:circle>
          <svg:path fill="none" stroke="#cfd5dc" stroke-width="2.6" stroke-linecap="round" d="M38 45 L38 33 M38 45 L48.4 51 M38 45 L27.6 51"></svg:path>
          <svg:circle class="o" cx="38" cy="45" r="4" [attr.fill]="url('sr')"></svg:circle>
        </svg:g>
        <ng-container *ngTemplateOutlet="pilot; context: { x: 61, y: 37 }"></ng-container>
      </svg:g>

      <!-- Intercambiador de calor: carcasa de acero con mirilla y serpentín; el valor (temperatura) al centro -->
      <ng-container *ngSwitchCase="'exchanger'">
        <svg:rect class="o" [attr.x]="node.w * 0.25 - 6" y="0" width="12" [attr.height]="node.h * 0.2" [attr.fill]="url('sh')"></svg:rect>
        <svg:rect class="o" [attr.x]="node.w * 0.75 - 6" [attr.y]="node.h * 0.8" width="12" [attr.height]="node.h * 0.2" [attr.fill]="url('sh')"></svg:rect>
        <svg:rect class="o" x="1" [attr.y]="node.h * 0.12" [attr.width]="node.w - 2" [attr.height]="node.h * 0.76" [attr.rx]="node.h * 0.38" [attr.fill]="url('s')"></svg:rect>
        <svg:rect [attr.x]="node.h * 0.34" [attr.y]="node.h * 0.13" width="3.5" [attr.height]="node.h * 0.74" fill="#000" opacity=".2"></svg:rect>
        <svg:rect [attr.x]="node.w - node.h * 0.34 - 3.5" [attr.y]="node.h * 0.13" width="3.5" [attr.height]="node.h * 0.74" fill="#000" opacity=".2"></svg:rect>
        <svg:rect [attr.x]="node.h * 0.46" [attr.y]="node.h * 0.26" [attr.width]="node.w - node.h * 0.92" [attr.height]="node.h * 0.48" [attr.rx]="node.h * 0.1"
          [attr.fill]="url('scr')" stroke="#1e2530" stroke-width="1"></svg:rect>
        <svg:path class="sc-coil" [attr.d]="coilD" [attr.stroke]="state?.alarm ? '#ef4444' : accent"></svg:path>
        <svg:rect [attr.x]="node.h * 0.3" [attr.y]="node.h * 0.16" [attr.width]="node.w - node.h * 0.6" [attr.height]="node.h * 0.05" [attr.rx]="node.h * 0.025" fill="#fff" opacity=".6"></svg:rect>
        <svg:text *ngIf="state?.text" class="sc-pct" [attr.x]="node.w / 2" [attr.y]="node.h / 2 + 5" [attr.font-size]="exSize">{{ state?.text }}</svg:text>
      </ng-container>

      <!-- Medidor en línea: instrumento con aro de acero y carátula blanca -->
      <svg:g *ngSwitchCase="'meter'" [attr.transform]="scaleT">
        <svg:rect class="o" x="2" y="26" width="60" height="12" [attr.fill]="url('s')"></svg:rect>
        <svg:rect class="o" x="0" y="22" width="5" height="20" rx="1" [attr.fill]="url('s')"></svg:rect>
        <svg:rect class="o" x="59" y="22" width="5" height="20" rx="1" [attr.fill]="url('s')"></svg:rect>
        <svg:circle cx="32" cy="32" r="27" [attr.fill]="url('sr')" [attr.stroke]="state?.alarm ? '#ef4444' : '#1e2530'" [attr.stroke-width]="state?.alarm ? 2.4 : 1"></svg:circle>
        <svg:circle cx="32" cy="32" r="22.5" fill="#f8fafc" stroke="#7b8491" stroke-width=".8"></svg:circle>
        <svg:circle cx="32" cy="32" r="20" fill="none" [attr.stroke]="state?.alarm ? '#ef4444' : accent" stroke-width="1.8" stroke-dasharray="94 126" stroke-linecap="round" transform="rotate(135 32 32)"></svg:circle>
        <svg:ellipse cx="25" cy="21" rx="9" ry="4" fill="#fff" opacity=".7"></svg:ellipse>
        <svg:text class="sc-meter" x="32" y="36" [attr.font-size]="meterSize" [attr.fill]="state?.alarm ? '#dc2626' : '#111827'">{{ state?.text || '—' }}</svg:text>
      </svg:g>

      <!-- Válvula: cuerpo del color de su estado (abierta / cerrada), bridas y actuador de acero -->
      <svg:g *ngSwitchCase="'valve'" [attr.transform]="scaleT">
        <svg:rect class="o" x="33" y="19" width="4" height="29" [attr.fill]="url('sh')"></svg:rect>
        <svg:rect class="o" x="20" y="6" width="30" height="15" rx="4" [attr.fill]="url('d')"></svg:rect>
        <svg:rect x="23" y="8.5" width="24" height="2.6" rx="1.3" fill="#fff" opacity=".3"></svg:rect>
        <svg:path class="o" [attr.fill]="url('v')" stroke-linejoin="round" d="M5 32 L35 47.6 L5 63 Z M65 32 L35 47.6 L65 63 Z"></svg:path>
        <svg:path d="M9 38 L29 47.5 M61 38 L41 47.5" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".4"></svg:path>
        <svg:rect class="o" x="0" y="28" width="5.5" height="39" rx="1" [attr.fill]="url('s')"></svg:rect>
        <svg:rect class="o" x="64.5" y="28" width="5.5" height="39" rx="1" [attr.fill]="url('s')"></svg:rect>
        <svg:circle class="o" cx="35" cy="47.6" r="5.5" [attr.fill]="url('sr')"></svg:circle>
      </svg:g>

      <!-- Motor eléctrico: carcasa aletada, caja de conexiones, flecha y base -->
      <svg:g *ngSwitchCase="'motor'" [attr.transform]="scaleT">
        <svg:rect class="o" x="30" y="64" width="72" height="8" rx="2" [attr.fill]="url('d')"></svg:rect>
        <svg:circle cx="36" cy="68" r="1.3" fill="#cbd5e1"></svg:circle><svg:circle cx="96" cy="68" r="1.3" fill="#cbd5e1"></svg:circle>
        <svg:rect class="o" x="100" y="35" width="19" height="7" [attr.fill]="url('s')"></svg:rect>
        <svg:rect class="o" x="105" y="31.5" width="6" height="14" rx="1.5" [attr.fill]="url('s')"></svg:rect>
        <svg:rect class="o" x="54" y="3" width="24" height="13" rx="2.5" [attr.fill]="url('p')"></svg:rect>
        <svg:circle cx="66" cy="9.5" r="3.4" fill="#141920" stroke="#aab1bb" stroke-width=".8"></svg:circle>
        <svg:rect class="o" x="26" y="14" width="75" height="50" rx="9" [attr.fill]="url('p')"></svg:rect>
        <svg:g *ngFor="let x of fins">
          <svg:line [attr.x1]="x" [attr.x2]="x" y1="18" y2="60" stroke="#000" stroke-width="1.8" opacity=".25"></svg:line>
          <svg:line [attr.x1]="x + 1.5" [attr.x2]="x + 1.5" y1="18" y2="60" stroke="#fff" stroke-width=".8" opacity=".22"></svg:line>
        </svg:g>
        <svg:rect x="32" y="16.5" width="63" height="3.4" rx="1.7" fill="#fff" opacity=".3"></svg:rect>
        <svg:rect x="60" y="33" width="20" height="12" rx="1" fill="#eef1f4" stroke="#6b717c" stroke-width=".6"></svg:rect>
        <svg:path d="M63 37 H77 M63 40 H74" stroke="#6b717c" stroke-width=".9"></svg:path>
        <svg:circle class="o" cx="18" cy="39" r="17" [attr.fill]="url('pr')"></svg:circle>
        <svg:circle cx="18" cy="39" r="12" fill="#141920" stroke="#aab1bb" stroke-width="1"></svg:circle>
        <svg:g class="sc-rotor" [class.sc-spin]="state?.run" [style.animation-duration]="spin">
          <svg:circle cx="18" cy="39" r="11" fill="none"></svg:circle>
          <svg:path fill="none" stroke="#cfd5dc" stroke-width="2.6" stroke-linecap="round" d="M18 39 L18 29 M18 39 L26.7 44 M18 39 L9.3 44"></svg:path>
          <svg:circle class="o" cx="18" cy="39" r="3.4" [attr.fill]="url('sr')"></svg:circle>
        </svg:g>
        <ng-container *ngTemplateOutlet="pilot; context: { x: 91, y: 25 }"></ng-container>
      </svg:g>

      <!-- Valor: pantalla de instrumento con etiqueta y número -->
      <ng-container *ngSwitchCase="'value'" [ngSwitch]="node.look || ''">
        <!-- Solo número: sin caja, centrado -->
        <svg:text *ngSwitchCase="'plain'" class="sc-big sc-mid" [attr.x]="node.w / 2" [attr.y]="node.h / 2" [attr.font-size]="plainSize"
          [attr.fill]="state?.alarm ? '#ef4444' : accent">{{ state?.text || '—' }}</svg:text>
        <!-- Etiqueta: una línea «nombre  valor» -->
        <ng-container *ngSwitchCase="'chip'">
          <svg:rect x="0.75" y="0.75" [attr.width]="node.w - 1.5" [attr.height]="node.h - 1.5" [attr.rx]="node.h / 2" [attr.fill]="url('d')"
            [attr.stroke]="state?.alarm ? '#ef4444' : '#0d1117'" stroke-width="1.2"></svg:rect>
          <svg:rect x="3" y="3" [attr.width]="node.w - 6" [attr.height]="node.h - 6" [attr.rx]="node.h / 2 - 3" [attr.fill]="url('scr')"></svg:rect>
          <svg:circle [attr.cx]="node.h / 2 + 1" [attr.cy]="node.h / 2" [attr.r]="node.h * 0.15" [attr.fill]="state?.alarm ? '#ef4444' : screenC"></svg:circle>
          <svg:text class="sc-vmid" fill="#9aa7b8" [attr.x]="node.h * 0.9" [attr.y]="node.h / 2" [attr.font-size]="chipSize * 0.78">{{ node.label || 'Valor' }}</svg:text>
          <svg:text class="sc-big sc-vmid sc-end" [attr.x]="node.w - node.h * 0.42" [attr.y]="node.h / 2" [attr.font-size]="chipSize"
            [attr.fill]="state?.alarm ? '#ef4444' : screenC">{{ state?.text || '—' }}</svg:text>
        </ng-container>
        <ng-container *ngSwitchDefault>
          <svg:rect x="0.75" y="0.75" [attr.width]="node.w - 1.5" [attr.height]="node.h - 1.5" rx="9" [attr.fill]="url('d')" stroke="#0d1117" stroke-width="1.2"></svg:rect>
          <svg:rect x="4" y="4" [attr.width]="node.w - 8" [attr.height]="node.h - 8" rx="6" [attr.fill]="url('scr')"></svg:rect>
          <svg:rect x="8" y="12" width="3" [attr.height]="node.h - 24" rx="1.5" [attr.fill]="state?.alarm ? '#ef4444' : screenC"></svg:rect>
          <svg:rect x="6" y="5.5" [attr.width]="node.w - 12" height="2" rx="1" fill="#fff" opacity=".1"></svg:rect>
          <svg:text x="17" y="20" font-size="11" fill="#9aa7b8">{{ node.label || 'Valor' }}</svg:text>
          <svg:text class="sc-big" x="17" [attr.y]="node.h - 13" [attr.font-size]="bigSize" [attr.fill]="state?.alarm ? '#ef4444' : screenC">{{ state?.text || '—' }}</svg:text>
        </ng-container>
      </ng-container>

      <!-- Indicador: lámpara de panel con aro de acero -->
      <svg:g *ngSwitchCase="'led'" [attr.transform]="scaleT">
        <svg:circle class="o" cx="20" cy="20" r="18.5" [attr.fill]="url('sr')"></svg:circle>
        <svg:circle cx="20" cy="20" r="14" fill="#141920"></svg:circle>
        <svg:circle cx="20" cy="20" r="12.2" [attr.fill]="url('l')" [class.sc-blink]="state?.alarm"
          [style.filter]="state?.alarm || state?.run ? 'drop-shadow(0 0 5px ' + ledC + ')' : null"></svg:circle>
        <svg:ellipse cx="16" cy="14.5" rx="4.6" ry="2.8" fill="#fff" opacity=".6"></svg:ellipse>
      </svg:g>

      <!-- Texto libre -->
      <svg:text *ngSwitchCase="'text'" class="sc-label-text" x="0" [attr.y]="node.h / 2" [attr.font-size]="textSize" [style.fill]="node.color || null">{{ node.label || 'Texto' }}</svg:text>
    </ng-container>

    <!-- Alarma: marco rojo que parpadea -->
    <svg:rect *ngIf="state?.alarm && node.kind !== 'value' && node.kind !== 'meter' && node.kind !== 'led' && node.kind !== 'junction'" class="sc-alarm sc-blink"
      x="-5" y="-5" [attr.width]="node.w + 10" [attr.height]="node.h + 10" rx="12"></svg:rect>
  `,
  styles: [`
    :host { color: inherit; }
    .o { stroke: #1e2530; stroke-width: 1; }
    .sc-tick { stroke: #1e2530; stroke-width: 1.2; opacity: .55; }
    .sc-pct { font-size: 15px; font-weight: 700; text-anchor: middle; fill: #fff; stroke: #111827; stroke-width: 3px; paint-order: stroke; stroke-linejoin: round; }
    .sc-liquid { transition: transform .8s ease; }
    .sc-wave { animation: sc-wave 2.4s linear infinite; }
    @keyframes sc-wave { to { transform: translateX(-40px); } }
    .sc-belt { stroke-width: 2.4; stroke-dasharray: 10 8; stroke-linecap: round; }
    .sc-belt-on { animation: sc-belt 1s linear infinite; }
    @keyframes sc-belt { to { stroke-dashoffset: -18; } }
    .sc-rotor { transform-box: fill-box; transform-origin: center; }
    .sc-spin { animation: sc-spin 1s linear infinite; }
    @keyframes sc-spin { to { transform: rotate(360deg); } }
    .sc-big { font-weight: 700; font-variant-numeric: tabular-nums; }
    .sc-mid { text-anchor: middle; dominant-baseline: central; }
    .sc-vmid { dominant-baseline: central; }
    .sc-end { text-anchor: end; }
    .sc-meter { text-anchor: middle; font-weight: 700; font-variant-numeric: tabular-nums; }
    .sc-coil { fill: none; stroke-width: 3; stroke-linejoin: round; stroke-linecap: round; }
    .sc-label-text { fill: currentColor; font-weight: 600; dominant-baseline: middle; }
    .sc-alarm { fill: none; stroke: #ef4444; stroke-width: 2.5; stroke-dasharray: 6 4; }
    .sc-blink { animation: sc-blink 1s ease-in-out infinite; }
    @keyframes sc-blink { 50% { opacity: .25; } }
    @media (prefers-reduced-motion: reduce) { .sc-wave, .sc-spin, .sc-blink, .sc-belt-on { animation: none; } .sc-liquid { transition: none; } }
  `],
  host: { '[style.--sc-accent]': 'accent' },
})
export class ScadaSymbolComponent {
  @Input({ required: true }) node!: ScadaNode;
  @Input() state: NodeState | null = null;

  private readonly uid = 'sc' + ++seq;
  readonly clipId = this.uid + '-clip';
  readonly fins = [38, 46, 54, 62, 70, 78, 86, 94];
  readonly bolts = Array.from({ length: 6 }, (_, i) => [Math.cos((i * Math.PI) / 3), Math.sin((i * Math.PI) / 3)]);

  id(name: string) { return `${this.uid}-${name}`; }
  /** Referencia a un degradado propio (o a un id completo con `raw`). */
  url(name: string, raw = false) { return `url(#${raw ? name : this.id(name)})`; }
  mix(a: string, b: string, t: number) { return mixHex(a, b, t); }
  /** Pintura del equipo: el color del nodo o azul industrial. */
  get paint() { return this.node.color || '#2563a8'; }
  get pilotC() { return this.state?.run === true ? '#22c55e' : this.state?.run === false ? '#ef4444' : '#9ca3af'; }
  get valveC() { const o = this.state?.open; return o === true ? this.accent : o === false ? '#ef4444' : '#9ca3af'; }
  get ledC() { return this.state?.alarm ? '#ef4444' : this.state?.run ? this.accent : '#6b7280'; }
  /** Color del número sobre la pantalla oscura: se aclara para que siempre se lea. */
  get screenC() { return mixHex(this.accent, '#ffffff', 0.3); }

  get def() { return symbolDef(this.node.kind); }
  get accent() { return this.node.color || this.def.color; }
  /** Símbolos que no se estiran: escala uniforme desde su tamaño base. */
  get scaleT() { return `scale(${this.node.w / this.def.w} ${this.node.h / this.def.h})`; }
  get spin() { return spinDuration(this.state?.speed ?? null) + 's'; }

  // tanque
  get tankR() { return Math.min(18, this.node.w * 0.18); }
  get level() { return this.state?.level ?? 0; }
  get pct() { return Math.round(this.level * 100); }
  get liquidY() { return 9 + (1 - this.level) * (this.node.h - 12) - 4; }
  get ticks() { const h = this.node.h; return [0.25, 0.5, 0.75].map(r => Math.round(9 + r * (h - 12))); }
  get wave() {
    let d = 'M-40 4';
    for (let x = -40, i = 0; x < this.node.w + 40; x += 20, i++) d += ` q10 ${i % 2 ? 4 : -4} 20 0`;
    return d + ` V8 H-40 Z`;
  }

  // tolva: recta hasta el 58 % y cono hasta la boca de descarga
  get siloD() {
    const w = this.node.w, h = this.node.h, k = Math.round(h * 0.58), a = Math.round(w * 0.38), b = Math.round(w * 0.62);
    return `M1 1 H${w - 1} V${k} L${b} ${h - 1} H${a} L1 ${k} Z`;
  }
  get siloY() { return 1 + (1 - this.level) * (this.node.h - 2); }
  // banda: rodillos repartidos
  get rollers() {
    const w = this.node.w, r = this.node.h * 0.3, n = Math.max(2, Math.min(9, Math.round(w / 55)));
    return Array.from({ length: n }, (_, i) => Math.round(r + (i * (w - 2 * r)) / (n - 1)));
  }

  // valor / texto
  /** El número cabe en el ancho: ~0.6 em por carácter. */
  get bigSize() {
    const chars = Math.max(4, (this.state?.text || '—').length);
    return Math.max(10, Math.min(this.node.h * 0.42, (this.node.w - 30) / (chars * 0.6), 30));
  }
  /** «Solo número»: lo más grande que quepa. */
  get plainSize() {
    const chars = Math.max(3, (this.state?.text || '—').length);
    return Math.max(10, Math.min(this.node.h * 0.8, (this.node.w - 6) / (chars * 0.6), 96));
  }
  get chipSize() { return Math.max(9, Math.min(this.node.h * 0.48, 22)); }
  // medidor: el texto cabe en la burbuja (base 64)
  get meterSize() { const chars = Math.max(3, (this.state?.text || '—').length); return Math.max(7, Math.min(15, 44 / (chars * 0.6))); }
  // intercambiador: serpentín en zigzag dentro de la carcasa
  get coilD() {
    const w = this.node.w, h = this.node.h, x0 = h * 0.56, x1 = w - h * 0.56, top = h * 0.33, bot = h * 0.67;
    const n = Math.max(4, Math.min(14, Math.round((x1 - x0) / 14))), step = (x1 - x0) / n;
    let d = `M${x0.toFixed(1)} ${(h / 2).toFixed(1)}`;
    for (let i = 0; i < n; i++) d += ` L${(x0 + step * (i + 0.5)).toFixed(1)} ${(i % 2 ? bot : top).toFixed(1)}`;
    return d + ` L${x1.toFixed(1)} ${(h / 2).toFixed(1)}`;
  }
  get exSize() { return Math.max(10, Math.min(this.node.h * 0.26, 18)); }
  get textSize() { return Math.max(10, Math.min(this.node.h * 0.62, 28)); }
}
