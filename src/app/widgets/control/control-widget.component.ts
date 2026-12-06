import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, EventEmitter, Input, OnInit, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonIcon, IonSpinner } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { lockClosedOutline, checkmarkCircleOutline, timeOutline, alertCircleOutline, powerOutline, paperPlaneOutline } from 'ionicons/icons';
import { WidgetShellComponent } from '../widget-shell/widget-shell.component';
import { RealtimeService } from 'src/app/services/realtime.service';
import { DashboardDataService } from 'src/app/services/dashboard-data.service';
import { ApiService } from 'src/app/services/api.service';
import { AlertsService } from 'src/app/services/alerts.service';
import { PermissionsService } from 'src/app/services/permissions.service';
import {
  CONFIRM_TIMEOUT_MS, ControlConfig, SendState, canOperate, confirms, isOn, nextSwitchValue, percent, readControl, snap, INPUT_LIMIT } from './control-logic';

/**
 * Widgets de control: Interruptor (switch), Botón (button) y Deslizador (slider).
 * Muestran el estado real (última lectura del sensor, en vivo) y envían comandos por POST /control/command;
 * el servidor valida permisos y valor, publica por MQTT y registra quién lo hizo.
 * El equipo "confirma" publicando su nuevo estado como lectura: aquí se espera hasta 10 s.
 */
@Component({
  selector: 'app-control-widget',
  standalone: true,
  imports: [CommonModule, IonIcon, IonSpinner, WidgetShellComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-widget-shell [title]="data['name']" [color]="data['color']" [borderFlag]="data['borderFlag']"
      [loading]="loading" [error]="error" [empty]="!loading && !sensor" emptyText="Elige un sensor"
      [footer]="lastTime ? 'Estado: ' + (lastTime | date: 'hh:mm:ss a dd/MM') : null"
      [showActions]="!preview" (edit)="edit.emit()" (duplicate)="duplicate.emit(data['dashboard_id'])"
      (remove)="remove.emit(data['dashboard_id'])">
      <div class="ctl" [style.--ctl]="accent" [class.locked]="!allowed">
        <div class="ctl-name">{{ sensor?.sensor_name }}</div>

        <!-- Interruptor -->
        <ng-container *ngIf="cfg.type === 'switch'">
          <button type="button" class="ctl-switch" role="switch" [attr.aria-checked]="on === true"
            [class.on]="on === true" [class.unknown]="on === null" [disabled]="busy || !allowed"
            (click)="toggle()" [attr.aria-label]="data['name'] || 'Interruptor'">
            <span class="ctl-knob"><ion-icon name="power-outline"></ion-icon></span>
          </button>
          <div class="ctl-state" [class.on]="on === true">
            {{ on === null ? 'Sin lectura' : on ? (data['onLabel'] || 'Encendido') : (data['offLabel'] || 'Apagado') }}
          </div>
        </ng-container>

        <!-- Botón -->
        <ng-container *ngIf="cfg.type === 'button'">
          <button type="button" class="ctl-push" [disabled]="busy || !allowed" (click)="press()"
            [class.sent]="state === 'confirmed' || state === 'waiting'">
            <ion-icon name="paper-plane-outline"></ion-icon>
            <span>{{ data['buttonLabel'] || 'Enviar' }}</span>
          </button>
          <div class="ctl-reading" *ngIf="reading !== null">
            Valor actual: <b>{{ reading | number: '1.0-3' }}</b> <span *ngIf="sensor?.uom">{{ sensor.uom }}</span>
          </div>
        </ng-container>

        <!-- Deslizador -->
        <ng-container *ngIf="cfg.type === 'slider'">
          <div class="ctl-big">
            {{ (dragValue ?? reading) === null ? '—' : ((dragValue ?? reading) | number: '1.0-3') }}
            <small *ngIf="sensor?.uom">{{ sensor.uom }}</small>
          </div>
          <div class="ctl-slider">
            <input type="range" [min]="cfg.min" [max]="cfg.max" [step]="cfg.step || 'any'" [disabled]="busy || !allowed"
              [value]="dragValue ?? reading ?? cfg.min" [style.--pct]="pct + '%'"
              (input)="onDrag($any($event.target).value)" (change)="release($any($event.target).value)"
              [attr.aria-label]="data['name'] || 'Deslizador'">
            <div class="ctl-scale"><span>{{ cfg.min }}</span><span>{{ cfg.max }}</span></div>
          </div>
        </ng-container>

        <!-- Entrada de valor: se escribe el número y se envía (consigna, conteo, parámetro del equipo) -->
        <ng-container *ngIf="cfg.type === 'input'">
          <form class="ctl-input" (submit)="$event.preventDefault(); submitInput()">
            <div class="ctl-field">
              <input type="number" inputmode="decimal" [step]="cfg.step || 'any'" [disabled]="busy || !allowed" [value]="typed"
                (input)="typed = $any($event.target).value" [placeholder]="data['placeholder'] || 'Valor'"
                [attr.aria-label]="data['name'] || 'Valor a enviar'">
              <span *ngIf="sensor?.uom">{{ sensor.uom }}</span>
            </div>
            <button type="submit" class="ctl-send" [disabled]="busy || !allowed || typed === ''">
              <ion-icon name="paper-plane-outline"></ion-icon>{{ data['buttonLabel'] || 'Enviar' }}
            </button>
          </form>
          <div class="ctl-reading">
            <ng-container *ngIf="reading !== null">Actual: <b>{{ reading | number: '1.0-3' }}</b> <span *ngIf="sensor?.uom">{{ sensor.uom }}</span></ng-container>
            <ng-container *ngIf="hasLimits"> · {{ limitsText }}</ng-container>
          </div>
        </ng-container>

        <div class="ctl-status" [ngClass]="state" *ngIf="state !== 'idle' || !allowed">
          <ng-container [ngSwitch]="allowed ? state : 'locked'">
            <span *ngSwitchCase="'locked'"><ion-icon name="lock-closed-outline"></ion-icon> Solo lectura</span>
            <span *ngSwitchCase="'sending'"><ion-spinner name="dots"></ion-spinner> Enviando…</span>
            <span *ngSwitchCase="'waiting'"><ion-icon name="time-outline"></ion-icon> Esperando al equipo…</span>
            <span *ngSwitchCase="'confirmed'"><ion-icon name="checkmark-circle-outline"></ion-icon> Confirmado</span>
            <span *ngSwitchCase="'timeout'"><ion-icon name="alert-circle-outline"></ion-icon> Enviado, sin confirmación</span>
            <span *ngSwitchCase="'error'"><ion-icon name="alert-circle-outline"></ion-icon> {{ message || 'No se pudo enviar' }}</span>
          </ng-container>
        </div>
      </div>
    </app-widget-shell>
  `,
  styles: [`
    :host { display: block; height: 100%; }
    .ctl { --ctl: #22c55e; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; width: 100%; padding: 4px 0; }
    .ctl-name { color: var(--ion-color-medium); font-size: 13px; font-weight: 600; text-align: center; }

    /* Interruptor */
    .ctl-switch { position: relative; width: 112px; height: 56px; border-radius: 999px; border: 0; cursor: pointer; padding: 0;
      background: rgba(127, 127, 127, .28); box-shadow: inset 0 2px 6px rgba(0, 0, 0, .3); transition: background .25s ease; }
    .ctl-switch.on { background: var(--ctl); box-shadow: inset 0 2px 6px rgba(0, 0, 0, .25), 0 0 18px color-mix(in srgb, var(--ctl) 45%, transparent); }
    .ctl-switch.unknown { background: repeating-linear-gradient(45deg, rgba(127,127,127,.22) 0 8px, rgba(127,127,127,.32) 8px 16px); }
    .ctl-knob { position: absolute; top: 5px; left: 5px; width: 46px; height: 46px; border-radius: 50%;
      background: linear-gradient(180deg, #ffffff, #dfe3ea); box-shadow: 0 2px 6px rgba(0, 0, 0, .35);
      display: flex; align-items: center; justify-content: center; color: #9aa0a6; font-size: 20px; transition: transform .25s ease, color .25s ease; }
    .ctl-switch.on .ctl-knob { transform: translateX(56px); color: var(--ctl); }
    .ctl-state { font-size: 18px; font-weight: 700; color: var(--ion-color-medium); }
    .ctl-state.on { color: var(--ctl); }

    /* Botón */
    .ctl-push { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px;
      width: 116px; height: 116px; border-radius: 50%; border: 0; cursor: pointer; color: #fff; font-weight: 700; font-size: 15px;
      background: radial-gradient(circle at 50% 35%, color-mix(in srgb, var(--ctl) 70%, #fff), var(--ctl) 60%, color-mix(in srgb, var(--ctl) 70%, #000));
      box-shadow: 0 6px 0 color-mix(in srgb, var(--ctl) 55%, #000), 0 10px 18px rgba(0, 0, 0, .35); transition: transform .08s ease, box-shadow .08s ease; }
    .ctl-push ion-icon { font-size: 26px; }
    .ctl-push:active:not(:disabled) { transform: translateY(5px); box-shadow: 0 1px 0 color-mix(in srgb, var(--ctl) 55%, #000), 0 4px 8px rgba(0, 0, 0, .3); }
    .ctl-push.sent { outline: 3px solid color-mix(in srgb, var(--ctl) 40%, transparent); outline-offset: 4px; }
    .ctl-reading { font-size: 13px; color: var(--ion-color-medium); }

    /* Deslizador */
    .ctl-big { font-size: clamp(28px, 5vw, 44px); font-weight: 700; line-height: 1; }
    .ctl-big small { font-size: .45em; color: var(--ion-color-medium); margin-left: 4px; }
    .ctl-slider { width: min(100%, 360px); }
    .ctl-slider input { width: 100%; appearance: none; -webkit-appearance: none; height: 10px; border-radius: 999px; outline: none; cursor: pointer;
      background: linear-gradient(90deg, var(--ctl) var(--pct, 0%), rgba(127, 127, 127, .28) var(--pct, 0%)); }
    .ctl-slider input::-webkit-slider-thumb { -webkit-appearance: none; width: 26px; height: 26px; border-radius: 50%;
      background: #fff; border: 3px solid var(--ctl); box-shadow: 0 2px 6px rgba(0, 0, 0, .35); }
    .ctl-slider input::-moz-range-thumb { width: 22px; height: 22px; border-radius: 50%; background: #fff; border: 3px solid var(--ctl); }
    .ctl-scale { display: flex; justify-content: space-between; font-size: 12px; color: var(--ion-color-medium); margin-top: 4px; }

    /* Entrada de valor */
    .ctl-input { display: flex; align-items: stretch; gap: 8px; width: min(100%, 340px); }
    .ctl-field { flex: 1 1 0; min-width: 0; display: flex; align-items: center; gap: 6px; padding: 0 10px; border-radius: 10px;
      border: 1.5px solid color-mix(in srgb, currentColor 22%, transparent); background: color-mix(in srgb, currentColor 5%, transparent); }
    .ctl-field:focus-within { border-color: var(--ctl); }
    .ctl-field input { flex: 1 1 0; min-width: 0; height: 42px; border: 0; outline: 0; background: transparent; color: inherit;
      font: inherit; font-size: 20px; font-weight: 700; font-variant-numeric: tabular-nums; }
    .ctl-field input:focus-visible { outline: 0; }
    .ctl-field span { font-size: 13px; color: var(--ion-color-medium); }
    .ctl-send { display: inline-flex; align-items: center; gap: 6px; padding: 0 14px; border: 0; border-radius: 10px; cursor: pointer;
      background: var(--ctl); color: #fff; font: inherit; font-weight: 700; font-size: 14px; }

    button:disabled, input:disabled { cursor: not-allowed; opacity: .55; }
    .ctl.locked button:disabled, .ctl.locked input:disabled { opacity: .7; }
    button:focus-visible, input:focus-visible { outline: 2px solid var(--ion-color-primary); outline-offset: 3px; }

    .ctl-status { display: flex; align-items: center; font-size: 12.5px; font-weight: 600; padding: 3px 10px; border-radius: 999px;
      background: rgba(127, 127, 127, .14); color: var(--ion-color-medium); }
    .ctl-status span { display: inline-flex; align-items: center; gap: 5px; }
    .ctl-status ion-spinner { width: 16px; height: 16px; }
    .ctl-status.confirmed { color: var(--ion-color-success); background: color-mix(in srgb, var(--ion-color-success) 14%, transparent); }
    .ctl-status.timeout { color: var(--ion-color-warning-shade, #c58a00); background: color-mix(in srgb, var(--ion-color-warning) 16%, transparent); }
    .ctl-status.error { color: var(--ion-color-danger); background: color-mix(in srgb, var(--ion-color-danger) 14%, transparent); }
    @media (prefers-reduced-motion: reduce) { .ctl-switch, .ctl-knob, .ctl-push { transition: none; } }
  `],
})
export class ControlWidgetComponent implements OnInit {
  @Input() data: Record<string, any> = {};
  /** Modo vista previa (editor): no envía comandos. */
  @Input() preview = false;
  @Output() remove = new EventEmitter<number>();
  @Output() duplicate = new EventEmitter<number>();
  @Output() edit = new EventEmitter<void>();

  private rt = inject(RealtimeService).scope(inject(DestroyRef));
  private dataSvc = inject(DashboardDataService);
  private api = inject(ApiService);
  private alerts = inject(AlertsService);
  private permissions = inject(PermissionsService);
  private cdr = inject(ChangeDetectorRef);
  private destroyRef = inject(DestroyRef);

  cfg: ControlConfig = readControl({});
  loading = true;
  error: string | null = null;
  reading: number | null = null;
  lastTime: string | null = null;
  dragValue: number | null = null;
  state: SendState = 'idle';
  message = '';
  private sent: number | null = null;
  private timer: any = null;
  private clearTimer: any = null;

  constructor() {
    addIcons({ lockClosedOutline, checkmarkCircleOutline, timeOutline, alertCircleOutline, powerOutline, paperPlaneOutline });
    this.destroyRef.onDestroy(() => { clearTimeout(this.timer); clearTimeout(this.clearTimer); });
  }

  get sensor(): any { return this.data?.['sensors']?.[0]; }
  get accent(): string { return this.data?.['activeColor'] || this.sensor?.color || '#22c55e'; }
  get on(): boolean | null { return isOn(this.reading, this.cfg); }
  get pct(): number { return percent(this.dragValue ?? this.reading, this.cfg); }
  get allowed(): boolean {
    const level = this.permissions.hasRole() ? this.permissions.permissions.control : null;
    return !this.preview && canOperate(this.permissions.user?.Role, this.cfg, level);
  }
  get busy(): boolean { return this.state === 'sending'; }

  ngOnInit() {
    this.cfg = readControl(this.data);
    this.load();
  }

  private async load() {
    const id = this.sensor?.sensor_id;
    if (id === undefined || id === null || id === '') { this.loading = false; this.cdr.markForCheck(); return; }
    try {
      const latest = await this.dataSvc.latestOne(id);
      const row = latest?.items?.data?.[0];
      if (row) { this.reading = Number(row.value); this.lastTime = row.time; }
    } catch {
      this.error = 'No se pudo leer el estado';
    }
    this.loading = false;
    this.cdr.markForCheck();

    this.rt.clear();
    this.rt.sensor(id, (msg) => {
      this.reading = Number(msg.data.value);
      this.lastTime = msg.data.time;
      if (this.state === 'waiting' && this.sent !== null && confirms(this.reading, this.sent)) this.finish('confirmed');
      this.cdr.markForCheck();
    });
  }

  /** Entrada de valor: lo que el operador lleva escrito. */
  typed = '';
  get hasLimits(): boolean { return this.cfg.min > -INPUT_LIMIT || this.cfg.max < INPUT_LIMIT; }
  get limitsText(): string {
    const lo = this.cfg.min > -INPUT_LIMIT, hi = this.cfg.max < INPUT_LIMIT;
    return lo && hi ? `de ${this.cfg.min} a ${this.cfg.max}` : lo ? `mínimo ${this.cfg.min}` : `máximo ${this.cfg.max}`;
  }
  async submitInput() {
    const v = Number(String(this.typed).replace(',', '.'));
    if (this.typed === '' || !Number.isFinite(v)) { this.message = 'Escribe un número'; this.finish('error'); return; }
    if (v < this.cfg.min || v > this.cfg.max) { this.message = 'Fuera de rango: ' + this.limitsText; this.finish('error'); return; }
    if (await this.send(v)) { this.typed = ''; this.cdr.markForCheck(); }
  }

  toggle() { this.send(nextSwitchValue(this.reading, this.cfg)); }
  press() { this.send(this.cfg.sendValue); }

  onDrag(v: any) {
    this.dragValue = snap(Number(v), this.cfg);
    this.cdr.markForCheck();
  }

  async release(v: any) {
    const value = snap(Number(v), this.cfg);
    this.dragValue = value;
    const ok = await this.send(value);
    if (!ok) this.dragValue = null;
    this.cdr.markForCheck();
  }

  private describe(value: number): string {
    const name = this.data?.['name'] || this.sensor?.sensor_name || 'el equipo';
    if (this.cfg.type === 'switch') {
      const label = value === this.cfg.onValue ? (this.data?.['onLabel'] || 'Encender') : (this.data?.['offLabel'] || 'Apagar');
      return `${label}: ${name}`;
    }
    const uom = this.sensor?.uom ? ' ' + this.sensor.uom : '';
    return `Enviar ${value}${uom} a ${name}`;
  }

  private async send(value: number): Promise<boolean> {
    if (!this.allowed || this.busy) return false;
    if (this.cfg.confirm && !(await this.alerts.ShowAlert(this.describe(value) + '. ¿Continuar?', 'Confirmar comando', 'Cancelar', 'Enviar'))) {
      return false;
    }
    clearTimeout(this.timer); clearTimeout(this.clearTimer);
    this.state = 'sending';
    this.message = '';
    this.cdr.markForCheck();

    const r = await this.api.PostRequestRenderQuiet('control/command', { widget_id: this.data?.['dashboard_id'], value });
    if (!r || r.status >= 300 || r.data?.errorsExistFlag) {
      this.message = r?.data?.message || 'Sin conexión con el servidor';
      this.finish('error');
      return false;
    }
    this.sent = value;
    if (this.reading !== null && confirms(this.reading, value) && this.cfg.type === 'button') {
      // El botón manda siempre el mismo valor: no hay cambio que esperar
      this.finish('confirmed');
      return true;
    }
    this.state = 'waiting';
    this.cdr.markForCheck();
    this.timer = setTimeout(() => this.finish('timeout'), CONFIRM_TIMEOUT_MS);
    return true;
  }

  private finish(state: SendState) {
    clearTimeout(this.timer);
    this.state = state;
    if (state === 'confirmed') this.dragValue = null;
    this.cdr.markForCheck();
    // El aviso se quita solo (el error queda un poco más)
    this.clearTimer = setTimeout(() => { this.state = 'idle'; this.cdr.markForCheck(); }, state === 'error' ? 6000 : 4000);
  }
}
