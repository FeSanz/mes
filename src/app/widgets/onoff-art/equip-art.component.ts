import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PilotColors, mixHex, pilotColors } from '../pilot-light';

/** Iconos del On/Off que tienen dibujo "Equipo realista" (mismos `value` que `ONOFF_ICONS`). */
export const EQUIP_ART_KINDS = ['power', 'motor', 'pump', 'fan', 'bulb', 'valve', 'conveyor', 'heater', 'tank', 'alarm', 'door', 'plug', 'check', 'indicator'];

/**
 * Equipos "realistas" del On/Off (estilo `real`): dibujo a color con volumen y sombra.
 * El equipo siempre se ve igual; al encender solo cambia la parte "viva" de cada uno:
 *  - power: el botón luminoso · motor/pump: piloto + acoplamiento girando · fan: aspas girando + piloto
 *  - bulb: foco y haz de luz · valve: actuador con piloto + flujo en la mirilla · conveyor: cajas y rodillos avanzan + piloto
 *  - heater: resistencias al rojo + piloto · tank (compresor): volante girando, manómetro sube + piloto
 *  - alarm: torreta encendida con reflector girando · door: luz sobre la puerta · plug: piloto de la toma
 *  - check: segmento de la torre de señalización · indicator: lámpara de panel (domo con medio tono).
 * Viewbox común 200×140. `body` = pintura del equipo; `light` = color de la luz (el "color encendido" del widget).
 * Colores como atributos SVG (no variables CSS) para que la captura PNG/PDF salga igual.
 */
@Component({
  selector: 'app-equip-art',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 200 140" class="ea" [class.on]="on" [class.pulse]="pulse && on" [class.still]="!animate" role="img" aria-hidden="true">
      <defs>
        <linearGradient [attr.id]="id('motor')" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" [attr.stop-color]="tone(.5, '#fff')"></stop>
          <stop offset=".3" [attr.stop-color]="body"></stop>
          <stop offset=".75" [attr.stop-color]="tone(.35)"></stop>
          <stop offset="1" [attr.stop-color]="tone(.62)"></stop>
        </linearGradient>
        <linearGradient [attr.id]="id('motorH')" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" [attr.stop-color]="tone(.55)"></stop>
          <stop offset=".3" [attr.stop-color]="tone(.35, '#fff')"></stop>
          <stop offset=".65" [attr.stop-color]="body"></stop>
          <stop offset="1" [attr.stop-color]="tone(.6)"></stop>
        </linearGradient>
        <linearGradient [attr.id]="id('cap')" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" [attr.stop-color]="tone(.25, '#fff')"></stop>
          <stop offset=".5" [attr.stop-color]="tone(.2)"></stop>
          <stop offset="1" [attr.stop-color]="tone(.7)"></stop>
        </linearGradient>
        <linearGradient [attr.id]="id('steel')" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#eef0f3"></stop><stop offset=".45" stop-color="#a3a9b3"></stop>
          <stop offset=".7" stop-color="#6b717c"></stop><stop offset="1" stop-color="#b8bdc5"></stop>
        </linearGradient>
        <linearGradient [attr.id]="id('steelH')" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#6b717c"></stop><stop offset=".35" stop-color="#e6e9ed"></stop>
          <stop offset=".7" stop-color="#9aa0aa"></stop><stop offset="1" stop-color="#5d636e"></stop>
        </linearGradient>
        <radialGradient [attr.id]="id('cast')" cx="40%" cy="32%" r="75%">
          <stop offset="0" stop-color="#d5d9de"></stop><stop offset=".55" stop-color="#868d98"></stop>
          <stop offset="1" stop-color="#3f444d"></stop>
        </radialGradient>
        <linearGradient [attr.id]="id('base')" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#5a606b"></stop><stop offset=".25" stop-color="#3a3f48"></stop>
          <stop offset="1" stop-color="#1f2329"></stop>
        </linearGradient>
        <radialGradient [attr.id]="id('lens')" cx="45%" cy="38%" r="65%">
          <stop offset="0" [attr.stop-color]="led.core"></stop>
          <stop offset=".55" [attr.stop-color]="led.mid"></stop>
          <stop offset="1" [attr.stop-color]="led.edge"></stop>
        </radialGradient>
        <radialGradient [attr.id]="id('glow')" cx="50%" cy="50%" r="50%">
          <stop offset="30%" [attr.stop-color]="light" stop-opacity=".75"></stop>
          <stop offset="100%" [attr.stop-color]="light" stop-opacity="0"></stop>
        </radialGradient>
        <radialGradient [attr.id]="id('shadow')" cx="50%" cy="50%" r="50%">
          <stop offset="0" stop-color="#000" stop-opacity=".45"></stop><stop offset="1" stop-color="#000" stop-opacity="0"></stop>
        </radialGradient>
        <linearGradient [attr.id]="id('beam')" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" [attr.stop-color]="light" stop-opacity=".55"></stop>
          <stop offset="1" [attr.stop-color]="light" stop-opacity="0"></stop>
        </linearGradient>
        <radialGradient [attr.id]="id('glass')" cx="40%" cy="35%" r="70%">
          <stop offset="0" stop-color="#9aa0a8"></stop><stop offset="1" stop-color="#3a3f48"></stop>
        </radialGradient>
        <radialGradient [attr.id]="id('face')" cx="45%" cy="40%" r="65%">
          <stop offset="0" stop-color="#ffffff"></stop><stop offset="1" stop-color="#c9cdd3"></stop>
        </radialGradient>
        <linearGradient [attr.id]="id('box')" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#d9a466"></stop><stop offset=".3" stop-color="#c58b4a"></stop>
          <stop offset="1" stop-color="#8f5f2c"></stop>
        </linearGradient>
        <radialGradient *ngFor="let s of segs; let i = index" [attr.id]="id('seg' + i)" cx="45%" cy="40%" r="70%">
          <stop offset="0" [attr.stop-color]="s.core"></stop>
          <stop offset=".55" [attr.stop-color]="s.mid"></stop>
          <stop offset="1" [attr.stop-color]="s.edge"></stop>
        </radialGradient>
        <clipPath [attr.id]="id('cpl')"><rect x="119" y="63" width="11" height="24" rx="2"></rect></clipPath>
        <clipPath [attr.id]="id('belt')"><rect x="20" y="20" width="160" height="51"></rect></clipPath>
        <clipPath [attr.id]="id('sight')"><rect x="150" y="83" width="34" height="10" rx="2"></rect></clipPath>
        <clipPath [attr.id]="id('hazard')"><rect x="50" y="122" width="100" height="6"></rect></clipPath>
      </defs>

      <!-- Piloto reutilizable: bisel metálico, lente del color de la luz y resplandor al encender -->
      <ng-template #ledT let-x="x" let-y="y" let-r="r">
        <svg:circle *ngIf="led.glow" class="ea-glow" [attr.cx]="x" [attr.cy]="y" [attr.r]="r * 4.5" [attr.fill]="url('glow')"></svg:circle>
        <svg:circle [attr.cx]="x" [attr.cy]="y" [attr.r]="r * 1.43" [attr.fill]="url('steel')" stroke="#2a2e35" stroke-width=".7"></svg:circle>
        <svg:circle [attr.cx]="x" [attr.cy]="y" [attr.r]="r * 1.15" fill="#12151b"></svg:circle>
        <svg:circle [attr.cx]="x" [attr.cy]="y" [attr.r]="r" [attr.fill]="url('lens')"></svg:circle>
        <svg:ellipse [attr.cx]="x - r * .32" [attr.cy]="y - r * .4" [attr.rx]="r * .48" [attr.ry]="r * .29" fill="#fff" [attr.fill-opacity]="on ? .8 : .3"></svg:ellipse>
      </ng-template>

      <!-- Sombra en el piso -->
      <ng-template #shadowT let-cx="cx" let-rx="rx">
        <svg:ellipse [attr.cx]="cx" cy="128" [attr.rx]="rx" ry="8" [attr.fill]="url('shadow')"></svg:ellipse>
      </ng-template>

      <!-- Motor eléctrico (lado izquierdo de la bomba; también el equipo "motor") -->
      <ng-template #motorT>
        <svg:g [attr.fill]="tone(.55)"><svg:path d="M32 98h14l3 12H29z"></svg:path><svg:path d="M88 98h14l3 12H85z"></svg:path></svg:g>
        <svg:rect x="11" y="52" width="20" height="46" rx="9" [attr.fill]="url('cap')"></svg:rect>
        <svg:g stroke="#000" stroke-opacity=".35" stroke-width="1.6" stroke-linecap="round">
          <svg:line *ngFor="let y of [59, 65, 71, 77, 83, 89]" x1="15" [attr.y1]="y" x2="27" [attr.y2]="y"></svg:line>
        </svg:g>
        <svg:rect x="25" y="45" width="88" height="60" rx="11" [attr.fill]="url('motor')"></svg:rect>
        <svg:g stroke-linecap="round">
          <svg:line *ngFor="let x of fins" [attr.x1]="x" y1="49" [attr.x2]="x" y2="101" [attr.stroke]="tone(.45)" stroke-width="2.2" stroke-opacity=".55"></svg:line>
          <svg:line *ngFor="let x of fins" [attr.x1]="x + 1.6" y1="49" [attr.x2]="x + 1.6" y2="101" stroke="#fff" stroke-width=".9" stroke-opacity=".18"></svg:line>
        </svg:g>
        <svg:rect x="25" y="45" width="88" height="60" rx="11" fill="none" [attr.stroke]="tone(.7)" stroke-width="1"></svg:rect>
        <svg:rect x="38" y="70" width="24" height="15" rx="1.5" fill="#e3e6ea" stroke="#6b717c" stroke-width=".6"></svg:rect>
        <svg:g stroke="#6b717c" stroke-width=".8">
          <svg:line x1="41" y1="74" x2="58" y2="74"></svg:line><svg:line x1="41" y1="77.5" x2="55" y2="77.5"></svg:line><svg:line x1="41" y1="81" x2="57" y2="81"></svg:line>
        </svg:g>
        <svg:rect x="110" y="52" width="9" height="46" rx="3.5" [attr.fill]="url('cap')"></svg:rect>
        <svg:path d="M56 45v-3h34v3z" [attr.fill]="tone(.5)"></svg:path>
        <svg:rect x="53" y="20" width="40" height="23" rx="3.5" [attr.fill]="url('motor')" [attr.stroke]="tone(.7)" stroke-width=".8"></svg:rect>
        <svg:rect x="54.5" y="21.2" width="37" height="2.2" rx="1" fill="#fff" fill-opacity=".25"></svg:rect>
        <svg:rect x="89" y="27" width="6" height="8" rx="1.2" fill="#2b2f36"></svg:rect>
        <ng-container *ngTemplateOutlet="ledT; context: { x: 73, y: 31.5, r: 6.3 }"></ng-container>
        <svg:rect x="117" y="71" width="16" height="8" [attr.fill]="url('steel')"></svg:rect>
        <svg:rect x="119" y="63" width="11" height="24" rx="2" [attr.fill]="url('steelH')" stroke="#3b4048" stroke-width=".6"></svg:rect>
        <svg:g [attr.clip-path]="url('cpl')">
          <svg:g class="ea-marks" fill="#2b2f36" fill-opacity=".55">
            <svg:rect *ngFor="let y of [57, 64, 71, 78, 85, 92]" x="119" [attr.y]="y" width="11" height="2.2"></svg:rect>
          </svg:g>
        </svg:g>
        <svg:line x1="124.5" y1="63" x2="124.5" y2="87" stroke="#1f2329" stroke-width=".8" stroke-opacity=".6"></svg:line>
      </ng-template>

      <ng-container [ngSwitch]="kind">

        <!-- ===== Bomba centrífuga ===== -->
        <g *ngSwitchCase="'pump'">
          <ng-container *ngTemplateOutlet="shadowT; context: { cx: 100, rx: 96 }"></ng-container>
          <rect x="10" y="110" width="180" height="14" rx="2" [attr.fill]="url('base')"></rect>
          <rect x="10" y="110" width="180" height="2.5" rx="1" fill="#8a909a" fill-opacity=".7"></rect>
          <g fill="#c4c8ce" stroke="#2a2e35" stroke-width=".6">
            <circle cx="20" cy="117" r="2.2"></circle><circle cx="180" cy="117" r="2.2"></circle><circle cx="100" cy="117" r="2.2"></circle>
          </g>
          <path d="M134 96h44l4 14h-52z" fill="#4a505a"></path>
          <path d="M134 96h44l1 3h-46z" fill="#7d838d"></path>
          <ng-container *ngTemplateOutlet="motorT"></ng-container>
          <path d="M130 62h10v26h-10z" [attr.fill]="url('steel')"></path>
          <rect x="162" y="22" width="18" height="30" [attr.fill]="url('steelH')"></rect>
          <rect x="157" y="15" width="28" height="8" rx="1.5" [attr.fill]="url('steel')" stroke="#3b4048" stroke-width=".6"></rect>
          <g fill="#2b2f36"><circle cx="161.5" cy="19" r="1.4"></circle><circle cx="180.5" cy="19" r="1.4"></circle></g>
          <circle cx="158" cy="75" r="33" [attr.fill]="url('cast')" stroke="#2f343c" stroke-width="1"></circle>
          <circle cx="158" cy="75" r="24" fill="none" stroke="#2f343c" stroke-opacity=".5" stroke-width="1.4"></circle>
          <g fill="#d7dbe0" stroke="#2f343c" stroke-width=".5">
            <circle *ngFor="let b of bolts" [attr.cx]="b[0]" [attr.cy]="b[1]" r="1.7"></circle>
          </g>
          <circle cx="158" cy="75" r="14" [attr.fill]="url('steel')" stroke="#2f343c" stroke-width=".8"></circle>
          <circle cx="158" cy="75" r="9" fill="#14171c"></circle>
          <path d="M151 70a9 9 0 0 1 9-4" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="1.4" stroke-linecap="round"></path>
          <path d="M134 62a28 28 0 0 1 22-18" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="2.5" stroke-linecap="round"></path>
        </g>

        <!-- ===== Motor ===== -->
        <g *ngSwitchCase="'motor'">
          <ng-container *ngTemplateOutlet="shadowT; context: { cx: 100, rx: 80 }"></ng-container>
          <rect x="30" y="110" width="140" height="14" rx="2" [attr.fill]="url('base')"></rect>
          <rect x="30" y="110" width="140" height="2.5" rx="1" fill="#8a909a" fill-opacity=".7"></rect>
          <g fill="#c4c8ce" stroke="#2a2e35" stroke-width=".6"><circle cx="40" cy="117" r="2.2"></circle><circle cx="160" cy="117" r="2.2"></circle></g>
          <g transform="translate(26 0)"><ng-container *ngTemplateOutlet="motorT"></ng-container></g>
          <rect x="159" y="72" width="16" height="6" rx="1" [attr.fill]="url('steel')"></rect>
          <rect x="166" y="72" width="5" height="2" fill="#2b2f36"></rect>
        </g>

        <!-- ===== Ventilador axial (de frente) ===== -->
        <g *ngSwitchCase="'fan'">
          <ng-container *ngTemplateOutlet="shadowT; context: { cx: 100, rx: 60 }"></ng-container>
          <path d="M70 108h60l6 16H64z" [attr.fill]="url('base')"></path>
          <rect x="48" y="8" width="104" height="104" rx="12" [attr.fill]="url('motor')" [attr.stroke]="tone(.7)" stroke-width="1"></rect>
          <rect x="50" y="10" width="100" height="3" rx="1.5" fill="#fff" fill-opacity=".2"></rect>
          <circle cx="100" cy="60" r="45" [attr.fill]="tone(.75)"></circle>
          <circle cx="100" cy="60" r="43" fill="#14171c"></circle>
          <g class="ea-spin ea-spin-fast" style="transform-origin: 100px 60px">
            <path *ngFor="let a of [0, 72, 144, 216, 288]" [attr.transform]="'rotate(' + a + ' 100 60)'"
              d="M100 60C93 46 95 27 108 19C121 27 116 47 100 60z" [attr.fill]="url('steel')" stroke="#3b4048" stroke-width=".6"></path>
          </g>
          <circle cx="100" cy="60" r="10" [attr.fill]="url('cast')" stroke="#2f343c" stroke-width=".8"></circle>
          <circle cx="97" cy="57" r="3" fill="#fff" fill-opacity=".35"></circle>
          <g fill="none" stroke="#d7dbe0" stroke-opacity=".55" stroke-width="1.3">
            <circle cx="100" cy="60" r="18"></circle><circle cx="100" cy="60" r="29"></circle><circle cx="100" cy="60" r="40"></circle>
            <line x1="60" y1="60" x2="140" y2="60"></line><line x1="100" y1="20" x2="100" y2="100"></line>
          </g>
          <g fill="#c4c8ce" stroke="#2a2e35" stroke-width=".6">
            <circle cx="57" cy="17" r="2.4"></circle><circle cx="143" cy="103" r="2.4"></circle><circle cx="57" cy="103" r="2.4"></circle>
          </g>
          <ng-container *ngTemplateOutlet="ledT; context: { x: 141, y: 19, r: 5 }"></ng-container>
        </g>

        <!-- ===== Luz (lámpara industrial colgante) ===== -->
        <g *ngSwitchCase="'bulb'">
          <path *ngIf="on" class="ea-glow" d="M62 66L14 136H186L138 66z" [attr.fill]="url('beam')"></path>
          <ellipse *ngIf="on" class="ea-glow" cx="100" cy="132" rx="70" ry="6" [attr.fill]="light" fill-opacity=".25"></ellipse>
          <ellipse *ngIf="!on" cx="100" cy="132" rx="40" ry="5" [attr.fill]="url('shadow')"></ellipse>
          <line x1="100" y1="0" x2="100" y2="16" stroke="#1f2329" stroke-width="2.5"></line>
          <rect x="92" y="14" width="16" height="12" rx="2" [attr.fill]="url('steelH')"></rect>
          <path d="M58 66C58 40 76 25 100 25S142 40 142 66z" [attr.fill]="url('motor')" [attr.stroke]="tone(.7)" stroke-width="1"></path>
          <path d="M70 52C74 40 84 32 98 30" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="3" stroke-linecap="round"></path>
          <ellipse cx="100" cy="66" rx="42" ry="7" [attr.fill]="tone(.7)"></ellipse>
          <ellipse cx="100" cy="66" rx="38" ry="5" [attr.fill]="on ? tone(.6, '#fff') : '#1f2329'"></ellipse>
          <circle *ngIf="on" class="ea-glow" cx="100" cy="72" r="34" [attr.fill]="url('glow')"></circle>
          <circle cx="100" cy="72" r="13" [attr.fill]="on ? url('lens') : url('glass')" stroke="#2f343c" stroke-opacity=".4" stroke-width=".6"></circle>
          <ellipse cx="96" cy="68" rx="4" ry="2.6" fill="#fff" [attr.fill-opacity]="on ? .85 : .35"></ellipse>
        </g>

        <!-- ===== Válvula con actuador ===== -->
        <g *ngSwitchCase="'valve'">
          <ng-container *ngTemplateOutlet="shadowT; context: { cx: 100, rx: 92 }"></ng-container>
          <rect x="8" y="76" width="184" height="24" [attr.fill]="url('steel')"></rect>
          <rect x="52" y="70" width="9" height="36" rx="1.5" [attr.fill]="url('steel')" stroke="#3b4048" stroke-width=".6"></rect>
          <rect x="139" y="70" width="9" height="36" rx="1.5" [attr.fill]="url('steel')" stroke="#3b4048" stroke-width=".6"></rect>
          <g fill="#2b2f36"><circle cx="56.5" cy="74" r="1.3"></circle><circle cx="56.5" cy="102" r="1.3"></circle>
            <circle cx="143.5" cy="74" r="1.3"></circle><circle cx="143.5" cy="102" r="1.3"></circle></g>
          <ellipse cx="100" cy="88" rx="38" ry="24" [attr.fill]="url('cast')" stroke="#2f343c" stroke-width="1"></ellipse>
          <path d="M72 78a30 18 0 0 1 24-12" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="2.4" stroke-linecap="round"></path>
          <rect x="94" y="50" width="12" height="16" [attr.fill]="url('steelH')"></rect>
          <rect x="86" y="62" width="28" height="5" rx="1" [attr.fill]="url('steel')"></rect>
          <rect x="62" y="14" width="76" height="38" rx="6" [attr.fill]="url('motor')" [attr.stroke]="tone(.7)" stroke-width="1"></rect>
          <rect x="64" y="16" width="72" height="3" rx="1.5" fill="#fff" fill-opacity=".25"></rect>
          <rect x="70" y="26" width="30" height="16" rx="1.5" fill="#e3e6ea" stroke="#6b717c" stroke-width=".6"></rect>
          <g stroke="#6b717c" stroke-width=".8"><line x1="73" y1="31" x2="96" y2="31"></line><line x1="73" y1="35" x2="92" y2="35"></line><line x1="73" y1="39" x2="95" y2="39"></line></g>
          <ng-container *ngTemplateOutlet="ledT; context: { x: 120, y: 33, r: 6 }"></ng-container>
          <!-- mirilla de flujo -->
          <rect x="148" y="81" width="38" height="14" rx="3" [attr.fill]="url('steel')" stroke="#3b4048" stroke-width=".6"></rect>
          <rect x="150" y="83" width="34" height="10" rx="2" fill="#14171c"></rect>
          <g [attr.clip-path]="url('sight')">
            <g *ngIf="on" class="ea-flow">
              <rect x="150" y="83" width="34" height="10" [attr.fill]="light" fill-opacity=".35"></rect>
              <path *ngFor="let x of [126, 138, 150, 162, 174, 186]" [attr.d]="'M' + x + ' 85l6 3-6 3'" fill="none" [attr.stroke]="led.core" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"></path>
            </g>
          </g>
          <rect x="151" y="84" width="32" height="2" rx="1" fill="#fff" fill-opacity=".25"></rect>
        </g>

        <!-- ===== Banda transportadora ===== -->
        <g *ngSwitchCase="'conveyor'">
          <ng-container *ngTemplateOutlet="shadowT; context: { cx: 100, rx: 92 }"></ng-container>
          <g [attr.fill]="tone(.5)">
            <rect x="34" y="88" width="7" height="36"></rect><rect x="159" y="88" width="7" height="36"></rect>
            <rect x="96" y="88" width="7" height="36"></rect>
          </g>
          <rect x="30" y="120" width="140" height="4" rx="1" fill="#2b2f36"></rect>
          <rect x="12" y="70" width="176" height="14" rx="7" fill="#23272e"></rect>
          <g [attr.clip-path]="url('belt')">
            <g class="ea-slide">
              <g *ngFor="let x of [-44, 12, 68, 124, 180]">
                <rect [attr.x]="x" y="46" width="34" height="24" rx="1.5" [attr.fill]="url('box')" stroke="#6e4720" stroke-width=".7"></rect>
                <rect [attr.x]="x + 13" y="46" width="8" height="24" fill="#e8d3a8" fill-opacity=".75"></rect>
                <rect [attr.x]="x" y="46" width="34" height="3" fill="#fff" fill-opacity=".18"></rect>
              </g>
            </g>
          </g>
          <g *ngFor="let c of [20, 180]">
            <circle [attr.cx]="c" cy="77" r="8" [attr.fill]="url('steel')" stroke="#3b4048" stroke-width=".6"></circle>
            <g class="ea-spin" [style.transform-origin]="c + 'px 77px'" stroke="#3b4048" stroke-width="1.3">
              <line [attr.x1]="c - 6" y1="77" [attr.x2]="c + 6" y2="77"></line><line [attr.x1]="c" y1="71" [attr.x2]="c" y2="83"></line>
            </g>
          </g>
          <rect x="12" y="80" width="176" height="11" rx="2" [attr.fill]="url('motor')" [attr.stroke]="tone(.7)" stroke-width=".8"></rect>
          <rect x="14" y="81" width="172" height="2" rx="1" fill="#fff" fill-opacity=".25"></rect>
          <rect x="136" y="94" width="34" height="18" rx="4" [attr.fill]="url('motor')" [attr.stroke]="tone(.7)" stroke-width=".8"></rect>
          <g [attr.stroke]="tone(.45)" stroke-width="1.6" stroke-opacity=".6">
            <line x1="142" y1="97" x2="142" y2="109"></line><line x1="147" y1="97" x2="147" y2="109"></line><line x1="152" y1="97" x2="152" y2="109"></line>
          </g>
          <ng-container *ngTemplateOutlet="ledT; context: { x: 162, y: 103, r: 4.2 }"></ng-container>
        </g>

        <!-- ===== Calefactor / horno ===== -->
        <g *ngSwitchCase="'heater'">
          <ng-container *ngTemplateOutlet="shadowT; context: { cx: 100, rx: 70 }"></ng-container>
          <g [attr.fill]="tone(.55)"><rect x="48" y="114" width="12" height="10" rx="1"></rect><rect x="140" y="114" width="12" height="10" rx="1"></rect></g>
          <rect x="38" y="10" width="124" height="106" rx="7" [attr.fill]="url('motor')" [attr.stroke]="tone(.7)" stroke-width="1"></rect>
          <rect x="40" y="12" width="120" height="3" rx="1.5" fill="#fff" fill-opacity=".22"></rect>
          <rect x="52" y="22" width="96" height="62" rx="4" [attr.fill]="url('steel')"></rect>
          <rect x="55" y="25" width="90" height="56" rx="3" fill="#14171c"></rect>
          <rect *ngIf="on" class="ea-glow" x="55" y="25" width="90" height="56" rx="3" [attr.fill]="light" fill-opacity=".18"></rect>
          <g fill="none" stroke-linecap="round">
            <path *ngFor="let d of coils" [attr.d]="d" [attr.stroke]="on ? light : 'transparent'" stroke-width="7" stroke-opacity=".35" class="ea-glow"></path>
            <path *ngFor="let d of coils" [attr.d]="d" [attr.stroke]="on ? led.core : '#4a505a'" stroke-width="2.6"></path>
          </g>
          <path d="M58 30h30" stroke="#fff" stroke-opacity=".12" stroke-width="3" stroke-linecap="round"></path>
          <rect x="52" y="90" width="96" height="20" rx="3" [attr.fill]="tone(.55)"></rect>
          <ng-container *ngTemplateOutlet="ledT; context: { x: 66, y: 100, r: 4.6 }"></ng-container>
          <circle cx="132" cy="100" r="7" [attr.fill]="url('steel')" stroke="#2a2e35" stroke-width=".6"></circle>
          <line x1="132" y1="100" x2="132" y2="94.5" stroke="#2a2e35" stroke-width="1.6" stroke-linecap="round"></line>
          <g [attr.stroke]="tone(.8)" stroke-width="1.6" stroke-linecap="round">
            <line x1="84" y1="96" x2="116" y2="96"></line><line x1="84" y1="100" x2="116" y2="100"></line><line x1="84" y1="104" x2="116" y2="104"></line>
          </g>
        </g>

        <!-- ===== Compresor (tanque, cabezal, volante y manómetro) ===== -->
        <g *ngSwitchCase="'tank'">
          <ng-container *ngTemplateOutlet="shadowT; context: { cx: 100, rx: 90 }"></ng-container>
          <g [attr.fill]="tone(.55)"><path d="M40 104h14l3 20H37z"></path><path d="M146 104h14l3 20h-20z"></path></g>
          <rect x="16" y="66" width="168" height="46" rx="23" [attr.fill]="url('motor')" [attr.stroke]="tone(.7)" stroke-width="1"></rect>
          <path d="M34 72h120" stroke="#fff" stroke-opacity=".3" stroke-width="3" stroke-linecap="round"></path>
          <rect x="36" y="38" width="40" height="28" rx="3" [attr.fill]="url('cast')" stroke="#2f343c" stroke-width=".8"></rect>
          <g stroke="#2f343c" stroke-opacity=".55" stroke-width="1.5">
            <line *ngFor="let y of [43, 48, 53, 58]" x1="38" [attr.y1]="y" x2="74" [attr.y2]="y"></line>
          </g>
          <rect x="44" y="30" width="24" height="8" rx="2" [attr.fill]="url('steel')"></rect>
          <circle cx="98" cy="48" r="18" [attr.fill]="url('steel')" stroke="#3b4048" stroke-width=".8"></circle>
          <circle cx="98" cy="48" r="13" fill="#2b2f36"></circle>
          <g class="ea-spin" style="transform-origin: 98px 48px" [attr.stroke]="'#c4c8ce'" stroke-width="2.4" stroke-linecap="round">
            <line x1="98" y1="36" x2="98" y2="60"></line><line x1="86" y1="48" x2="110" y2="48"></line>
            <line x1="89.5" y1="39.5" x2="106.5" y2="56.5"></line>
          </g>
          <circle cx="98" cy="48" r="4" [attr.fill]="url('steel')"></circle>
          <rect x="122" y="40" width="34" height="26" rx="5" [attr.fill]="url('motor')" [attr.stroke]="tone(.7)" stroke-width=".8"></rect>
          <g [attr.stroke]="tone(.45)" stroke-width="1.6" stroke-opacity=".6">
            <line x1="128" y1="44" x2="128" y2="62"></line><line x1="133" y1="44" x2="133" y2="62"></line><line x1="138" y1="44" x2="138" y2="62"></line>
          </g>
          <ng-container *ngTemplateOutlet="ledT; context: { x: 147, y: 53, r: 4.4 }"></ng-container>
          <!-- manómetro -->
          <rect x="167" y="54" width="4" height="14" [attr.fill]="url('steelH')"></rect>
          <circle cx="169" cy="44" r="12" [attr.fill]="url('steel')" stroke="#2a2e35" stroke-width=".7"></circle>
          <circle cx="169" cy="44" r="9.5" [attr.fill]="url('face')"></circle>
          <path d="M162.5 49.5A8.5 8.5 0 1 1 175.5 49.5" fill="none" stroke="#9aa0aa" stroke-width="1"></path>
          <path d="M173 47a6 6 0 0 0 2.5-4" fill="none" stroke="#ef4444" stroke-width="1.6"></path>
          <line class="ea-needle" x1="169" y1="44" x2="169" y2="36.5" stroke="#1f2329" stroke-width="1.4" stroke-linecap="round" style="transform-origin: 169px 44px"></line>
          <circle cx="169" cy="44" r="1.6" fill="#1f2329"></circle>
        </g>

        <!-- ===== Alarma (torreta con reflector giratorio) ===== -->
        <g *ngSwitchCase="'alarm'">
          <ng-container *ngTemplateOutlet="shadowT; context: { cx: 100, rx: 46 }"></ng-container>
          <g *ngIf="on" class="ea-flash" [attr.stroke]="light" stroke-width="3" stroke-linecap="round">
            <line x1="62" y1="40" x2="44" y2="32"></line><line x1="58" y1="62" x2="38" y2="62"></line><line x1="62" y1="84" x2="44" y2="92"></line>
            <line x1="138" y1="40" x2="156" y2="32"></line><line x1="142" y1="62" x2="162" y2="62"></line><line x1="138" y1="84" x2="156" y2="92"></line>
          </g>
          <circle *ngIf="on" class="ea-glow" cx="100" cy="62" r="54" [attr.fill]="url('glow')"></circle>
          <path d="M70 118h60l-4-10H74z" [attr.fill]="url('base')"></path>
          <rect x="74" y="92" width="52" height="18" rx="3" [attr.fill]="url('motorH')" [attr.stroke]="tone(.7)" stroke-width=".8"></rect>
          <path d="M78 94V54C78 32 86 20 100 20S122 32 122 54V94z" [attr.fill]="url('lens')" stroke="#2f343c" stroke-opacity=".5" stroke-width="1"></path>
          <rect class="ea-sweep" x="92" y="40" width="16" height="50" rx="2" [attr.fill]="on ? '#ffffff' : '#000000'" [attr.fill-opacity]="on ? .55 : .25"
            style="transform-origin: 100px 65px"></rect>
          <path d="M84 86V54C84 38 89 28 97 25" fill="none" stroke="#fff" [attr.stroke-opacity]="on ? .7 : .3" stroke-width="3" stroke-linecap="round"></path>
          <rect x="74" y="90" width="52" height="5" rx="1.5" [attr.fill]="url('steel')"></rect>
          <rect x="96" y="14" width="8" height="7" rx="2" [attr.fill]="url('steel')"></rect>
        </g>

        <!-- ===== Puerta industrial con luz de estado ===== -->
        <g *ngSwitchCase="'door'">
          <rect x="30" y="10" width="140" height="112" fill="#2b2f36" rx="2"></rect>
          <rect x="30" y="10" width="140" height="112" fill="none" stroke="#3b4048" stroke-width="1"></rect>
          <rect x="48" y="34" width="104" height="88" [attr.fill]="url('steel')"></rect>
          <rect x="54" y="40" width="92" height="82" [attr.fill]="url('motorH')"></rect>
          <g>
            <line *ngFor="let y of [50, 60, 70, 80, 90, 100, 110]" x1="54" [attr.y1]="y" x2="146" [attr.y2]="y" [attr.stroke]="tone(.55)" stroke-width="1.6"></line>
            <line *ngFor="let y of [51.5, 61.5, 71.5, 81.5, 91.5, 101.5, 111.5]" x1="54" [attr.y1]="y" x2="146" [attr.y2]="y" stroke="#fff" stroke-opacity=".18" stroke-width=".8"></line>
          </g>
          <rect x="88" y="114" width="24" height="4" rx="2" [attr.fill]="url('steel')"></rect>
          <rect x="50" y="122" width="100" height="6" fill="#1f2329"></rect>
          <g [attr.clip-path]="url('hazard')" fill="#f5c518">
            <path *ngFor="let x of hazard" [attr.d]="'M' + x + ' 128l6-6h6l-6 6z'"></path>
          </g>
          <circle *ngIf="led.glow" class="ea-glow" cx="100" cy="20" r="44" [attr.fill]="url('glow')"></circle>
          <rect x="80" y="20" width="40" height="11" rx="2" [attr.fill]="url('steel')" stroke="#2a2e35" stroke-width=".6"></rect>
          <path d="M84 21a16 16 0 0 1 32 0z" [attr.fill]="url('lens')" stroke="#2f343c" stroke-opacity=".5" stroke-width=".8"></path>
          <path d="M89 18a11 11 0 0 1 8-8" fill="none" stroke="#fff" [attr.stroke-opacity]="on ? .8 : .3" stroke-width="2.4" stroke-linecap="round"></path>
        </g>

        <!-- ===== Toma industrial con clavija ===== -->
        <g *ngSwitchCase="'plug'">
          <path d="M100 80C100 104 100 116 100 136" fill="none" stroke="#1f2329" stroke-width="9" stroke-linecap="round"></path>
          <path d="M98 84V132" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width="2"></path>
          <rect x="58" y="12" width="84" height="92" rx="9" [attr.fill]="url('motor')" [attr.stroke]="tone(.7)" stroke-width="1"></rect>
          <rect x="60" y="14" width="80" height="3" rx="1.5" fill="#fff" fill-opacity=".25"></rect>
          <g fill="#c4c8ce" stroke="#2a2e35" stroke-width=".6">
            <circle cx="66" cy="20" r="2"></circle><circle cx="134" cy="96" r="2"></circle><circle cx="66" cy="96" r="2"></circle>
          </g>
          <circle cx="100" cy="56" r="25" [attr.fill]="tone(.6)"></circle>
          <circle cx="100" cy="56" r="21" [attr.fill]="url('steel')" stroke="#3b4048" stroke-width=".6"></circle>
          <circle cx="100" cy="56" r="17" fill="#2b2f36"></circle>
          <g stroke="#3b4048" stroke-width="2" stroke-linecap="round">
            <line *ngFor="let a of [0, 45, 90, 135, 180, 225, 270, 315]" [attr.transform]="'rotate(' + a + ' 100 56)'" x1="100" y1="41" x2="100" y2="45"></line>
          </g>
          <circle cx="100" cy="56" r="9" [attr.fill]="url('cast')"></circle>
          <path d="M88 48a14 14 0 0 1 10-6" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="2" stroke-linecap="round"></path>
          <rect x="74" y="86" width="40" height="10" rx="1.5" fill="#e3e6ea" stroke="#6b717c" stroke-width=".6"></rect>
          <g stroke="#6b717c" stroke-width=".8"><line x1="77" y1="90" x2="104" y2="90"></line><line x1="77" y1="93" x2="98" y2="93"></line></g>
          <ng-container *ngTemplateOutlet="ledT; context: { x: 127, y: 90, r: 6 }"></ng-container>
        </g>

        <!-- ===== Estado (torre de señalización) ===== -->
        <g *ngSwitchCase="'check'">
          <ng-container *ngTemplateOutlet="shadowT; context: { cx: 100, rx: 40 }"></ng-container>
          <circle *ngIf="on" class="ea-glow" cx="100" cy="80" r="44" [attr.fill]="url('glow')"></circle>
          <rect x="66" y="114" width="68" height="10" rx="2" [attr.fill]="url('motor')" [attr.stroke]="tone(.7)" stroke-width=".8"></rect>
          <rect x="94" y="94" width="12" height="21" [attr.fill]="url('steelH')"></rect>
          <path d="M76 16a24 7 0 0 1 48 0v4H76z" [attr.fill]="url('steel')"></path>
          <g *ngFor="let s of segs; let i = index">
            <rect x="77" [attr.y]="20 + i * 24" width="46" height="21" [attr.fill]="url('seg' + i)"></rect>
            <rect x="81" [attr.y]="22 + i * 24" width="6" height="17" rx="3" fill="#fff" [attr.fill-opacity]="i === 2 && on ? .6 : .18"></rect>
            <rect x="76" [attr.y]="41 + i * 24" width="48" height="3" [attr.fill]="url('steel')"></rect>
          </g>
          <rect x="76" y="89" width="48" height="6" rx="1" [attr.fill]="url('steel')"></rect>
        </g>

        <!-- ===== Indicador (lámpara de panel: domo de color con medio tono) ===== -->
        <g *ngSwitchCase="'indicator'">
          <ng-container *ngTemplateOutlet="shadowT; context: { cx: 100, rx: 56 }"></ng-container>
          <rect x="46" y="8" width="108" height="110" rx="12" [attr.fill]="url('motor')" [attr.stroke]="tone(.7)" stroke-width="1"></rect>
          <rect x="48" y="10" width="104" height="3" rx="1.5" fill="#fff" fill-opacity=".22"></rect>
          <g fill="#c4c8ce" stroke="#2a2e35" stroke-width=".6">
            <circle cx="55" cy="17" r="2.2"></circle><circle cx="145" cy="17" r="2.2"></circle>
            <circle cx="55" cy="109" r="2.2"></circle><circle cx="145" cy="109" r="2.2"></circle>
          </g>
          <circle *ngIf="led.glow" class="ea-glow" cx="100" cy="63" r="66" [attr.fill]="url('glow')"></circle>
          <circle cx="100" cy="63" r="45" [attr.fill]="url('steel')" stroke="#2a2e35" stroke-width=".8"></circle>
          <circle cx="100" cy="63" r="40" fill="#12151b"></circle>
          <circle cx="100" cy="63" r="37" [attr.fill]="url('lens')"></circle>
          <clipPath [attr.id]="id('dome')"><circle cx="100" cy="63" r="37"></circle></clipPath>
          <path d="M40 30 L150 140 L40 140 Z" fill="#fff" [attr.fill-opacity]="on ? .2 : .08" [attr.clip-path]="url('dome')"></path>
          <ellipse cx="88" cy="46" rx="15" ry="8" fill="#fff" [attr.fill-opacity]="on ? .55 : .2" transform="rotate(-25 88 46)"></ellipse>
        </g>

        <!-- ===== Encendido (estación con botón luminoso) ===== -->
        <g *ngSwitchDefault>
          <ng-container *ngTemplateOutlet="shadowT; context: { cx: 100, rx: 56 }"></ng-container>
          <rect x="94" y="110" width="12" height="16" [attr.fill]="url('steelH')"></rect>
          <rect x="52" y="12" width="96" height="100" rx="9" [attr.fill]="url('motor')" [attr.stroke]="tone(.7)" stroke-width="1"></rect>
          <rect x="54" y="14" width="92" height="3" rx="1.5" fill="#fff" fill-opacity=".25"></rect>
          <g fill="#c4c8ce" stroke="#2a2e35" stroke-width=".6">
            <circle cx="60" cy="20" r="2"></circle><circle cx="140" cy="20" r="2"></circle><circle cx="60" cy="104" r="2"></circle><circle cx="140" cy="104" r="2"></circle>
          </g>
          <circle *ngIf="led.glow" class="ea-glow" cx="100" cy="54" r="46" [attr.fill]="url('glow')"></circle>
          <circle cx="100" cy="54" r="27" [attr.fill]="url('steel')" stroke="#2a2e35" stroke-width=".8"></circle>
          <circle cx="100" cy="54" r="22" fill="#12151b"></circle>
          <circle cx="100" cy="54" r="19" [attr.fill]="url('lens')"></circle>
          <ellipse cx="94" cy="46" rx="8" ry="4.5" fill="#fff" [attr.fill-opacity]="on ? .7 : .25"></ellipse>
          <g fill="none" stroke="#fff" [attr.stroke-opacity]="on ? .85 : .35" stroke-width="2.6" stroke-linecap="round">
            <path d="M100 45v9"></path><path d="M93.5 48.5a9 9 0 1 0 13 0"></path>
          </g>
          <rect x="74" y="88" width="52" height="14" rx="1.5" fill="#e3e6ea" stroke="#6b717c" stroke-width=".6"></rect>
          <text x="100" y="98.5" text-anchor="middle" font-family="Arial, sans-serif" font-size="8.5" font-weight="700" fill="#1f2937" letter-spacing=".8">MARCHA</text>
        </g>
      </ng-container>
    </svg>
  `,
  styles: [`
    :host { display: block; }
    .ea { width: 100%; height: 100%; display: block; overflow: visible; }
    .ea-spin { transform-box: view-box; }
    .ea.on .ea-spin { animation: ea-rot 1.2s linear infinite; }
    .ea.on .ea-spin-fast { animation-duration: .5s; }
    .ea-marks { transform-box: view-box; }
    .ea.on .ea-marks { animation: ea-turn .45s linear infinite; }
    .ea.on .ea-slide { animation: ea-slide 2s linear infinite; }
    .ea.on .ea-flow { animation: ea-flow .6s linear infinite; }
    .ea-needle { transform-box: view-box; transform: rotate(-120deg); transition: transform .9s cubic-bezier(.3, 1.4, .5, 1); }
    .ea.on .ea-needle { transform: rotate(35deg); }
    .ea-sweep { transform-box: view-box; }
    .ea.on .ea-sweep { animation: ea-sweep 1s linear infinite; }
    .ea.on .ea-flash { animation: ea-flash 1s ease-in-out infinite; }
    .ea.pulse .ea-glow { animation: ea-pulse 2.2s ease-in-out infinite; }
    @keyframes ea-rot { to { transform: rotate(360deg); } }
    @keyframes ea-turn { to { transform: translateY(7px); } }
    @keyframes ea-slide { to { transform: translateX(56px); } }
    @keyframes ea-flow { to { transform: translateX(12px); } }
    @keyframes ea-sweep { 0%, 100% { transform: scaleX(1); } 50% { transform: scaleX(.08); } }
    @keyframes ea-flash { 50% { opacity: .2; } }
    @keyframes ea-pulse { 50% { opacity: .45; } }
    .ea.still, .ea.still * { animation: none !important; }
    @media (prefers-reduced-motion: reduce) {
      .ea.on .ea-spin, .ea.on .ea-marks, .ea.on .ea-slide, .ea.on .ea-flow, .ea.on .ea-sweep, .ea.on .ea-flash, .ea.pulse .ea-glow { animation: none; }
    }
  `],
})
export class EquipArtComponent {
  /** Equipo a dibujar (valor de `ONOFF_ICONS`); desconocido = estación con botón luminoso. */
  @Input() kind = 'power';
  /** Encendido: se ilumina / mueve la parte "viva" del equipo. */
  @Input() on = false;
  /** Color de la luz (el "color encendido" del widget). */
  @Input() light = '#22c55e';
  /** Color del piloto con el equipo apagado; null = piloto sin luz (el gris de siempre). */
  @Input() offLight: string | null = null;
  /** Pintura del equipo. */
  @Input() body = '#1f5fa8';
  @Input() pulse = false;
  /** false = equipo quieto (sin giros, flujo ni pulso). */
  @Input() animate = true;

  private static seq = 0;
  private readonly uid = 'ea' + (++EquipArtComponent.seq);

  readonly fins = [34, 41, 48, 55, 62, 69, 76, 83, 92, 99, 106];
  readonly bolts = Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    return [+(158 + 28.5 * Math.cos(a)).toFixed(2), +(75 + 28.5 * Math.sin(a)).toFixed(2)];
  });
  /** Resistencias del calefactor (serpentín de 9 ondas). */
  readonly coils = [38, 53, 68].map(y => `M64 ${y}q4-6 8 0` + 't8 0'.repeat(8));
  readonly hazard = Array.from({ length: 10 }, (_, i) => 44 + i * 12);

  get led(): PilotColors {
    // Apagado con color propio (p. ej. rojo de paro): el piloto queda encendido en ese color, sin resplandor
    if (!this.on && this.offLight) return { ...pilotColors(this.offLight, true), glow: null };
    return pilotColors(this.light, this.on);
  }
  /** Torre de señalización: rojo y ámbar fijos (apagados); el tercero es la luz del widget y se enciende. */
  get segs(): PilotColors[] {
    return ['#ef4444', '#f59e0b', this.light].map((c, i) => pilotColors(c, this.on && i === 2));
  }

  id(name: string) { return `${this.uid}-${name}`; }
  url(name: string) { return `url(#${this.id(name)})`; }
  /** Pintura del equipo oscurecida (o aclarada con `to = '#fff'`). */
  tone(t: number, to = '#000') { return mixHex(this.body, to, t); }
}
