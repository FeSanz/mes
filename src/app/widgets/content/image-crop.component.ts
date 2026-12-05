import { ChangeDetectionStrategy, ChangeDetectorRef, Component, ElementRef, EventEmitter, Input, OnDestroy, OnInit, Output, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CropRect } from 'src/app/services/assets.service';

type Handle = 'move' | 'nw' | 'ne' | 'sw' | 'se';

/**
 * Recorte antes de subir una imagen (2026-12-04). Arranca con la imagen completa:
 * "Subir" sin mover nada solo la reduce de peso. Proporción libre, 16:9, 4:3 o 1:1.
 */
@Component({
  selector: 'app-image-crop',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="ic">
      <header class="ic-bar">
        <strong>Recortar imagen</strong>
        <span class="ic-info" *ngIf="nat.w">{{ nat.w }} × {{ nat.h }} px · {{ sizeText }}</span>
      </header>
      <div class="ic-stage" #stage>
        <div class="ic-box" *ngIf="src" [style.width.px]="disp.w" [style.height.px]="disp.h">
          <img [src]="src" alt="" draggable="false" (load)="onLoad($event)">
          <div class="ic-crop" [style.left.px]="r.x" [style.top.px]="r.y" [style.width.px]="r.w" [style.height.px]="r.h"
            (pointerdown)="down($event, 'move')">
            <i class="ic-grid"></i>
            <b *ngFor="let h of handles" [class]="'ic-h ' + h" (pointerdown)="down($event, h)"></b>
          </div>
        </div>
      </div>
      <footer class="ic-foot">
        <div class="ic-aspects">
          <button type="button" *ngFor="let a of aspects" [class.on]="aspect === a.v" (click)="setAspect(a.v)">{{ a.l }}</button>
        </div>
        <span class="ic-out">{{ outW }} × {{ outH }} px</span>
        <div class="ic-actions">
          <button type="button" class="ic-btn" (click)="cancel.emit()">Cancelar</button>
          <button type="button" class="ic-btn" (click)="reset()">Completa</button>
          <button type="button" class="ic-btn primary" (click)="ok()" [disabled]="!nat.w">Subir</button>
        </div>
      </footer>
    </div>
  `,
  styles: [`
    :host { display: block; height: 100%; }
    .ic { display: flex; flex-direction: column; height: 100%; background: var(--ion-background-color, #fff); color: var(--ion-text-color, #111); font-size: 13px; }
    .ic-bar { display: flex; align-items: baseline; gap: 10px; padding: 12px 16px; border-bottom: 1px solid rgba(var(--ion-text-color-rgb, 0, 0, 0), .1); }
    .ic-bar strong { font-size: 15px; }
    .ic-info { color: var(--ion-color-medium); }
    .ic-stage { position: relative; flex: 1; min-height: 0; display: flex; align-items: center; justify-content: center; padding: 16px;
      background: rgba(var(--ion-text-color-rgb, 0, 0, 0), .05); overflow: hidden; }
    .ic-box { position: relative; user-select: none; touch-action: none; }
    .ic-box img { display: block; width: 100%; height: 100%; pointer-events: none; }
    .ic-crop { position: absolute; box-shadow: 0 0 0 9999px rgba(0, 0, 0, .5); outline: 2px solid #fff; cursor: move; touch-action: none; }
    .ic-grid { position: absolute; inset: 0; pointer-events: none;
      background: linear-gradient(90deg, transparent calc(33.3% - .5px), rgba(255,255,255,.45) 33.3%, transparent calc(33.3% + .5px), transparent calc(66.6% - .5px), rgba(255,255,255,.45) 66.6%, transparent calc(66.6% + .5px)),
                  linear-gradient(0deg, transparent calc(33.3% - .5px), rgba(255,255,255,.45) 33.3%, transparent calc(33.3% + .5px), transparent calc(66.6% - .5px), rgba(255,255,255,.45) 66.6%, transparent calc(66.6% + .5px)); }
    .ic-h { position: absolute; width: 16px; height: 16px; background: #fff; border-radius: 4px; box-shadow: 0 1px 4px rgba(0,0,0,.4); }
    .ic-h.nw { left: -8px; top: -8px; cursor: nwse-resize; } .ic-h.se { right: -8px; bottom: -8px; cursor: nwse-resize; }
    .ic-h.ne { right: -8px; top: -8px; cursor: nesw-resize; } .ic-h.sw { left: -8px; bottom: -8px; cursor: nesw-resize; }
    .ic-foot { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; padding: 10px 16px; border-top: 1px solid rgba(var(--ion-text-color-rgb, 0, 0, 0), .1); }
    .ic-aspects { display: flex; gap: 4px; }
    .ic-aspects button { height: 30px; padding: 0 10px; border-radius: 8px; border: 1px solid rgba(var(--ion-text-color-rgb, 0, 0, 0), .15);
      background: transparent; color: inherit; font: inherit; cursor: pointer; }
    .ic-aspects button.on { border-color: var(--ion-color-primary); color: var(--ion-color-primary); font-weight: 600; }
    .ic-out { color: var(--ion-color-medium); font-variant-numeric: tabular-nums; }
    .ic-actions { margin-left: auto; display: flex; gap: 8px; }
    .ic-btn { height: 34px; padding: 0 14px; border-radius: 9px; border: 1px solid rgba(var(--ion-text-color-rgb, 0, 0, 0), .15);
      background: transparent; color: inherit; font: inherit; font-weight: 600; cursor: pointer; }
    .ic-btn.primary { background: var(--ion-color-primary); border-color: var(--ion-color-primary); color: var(--ion-color-primary-contrast, #fff); }
    .ic-btn:disabled { opacity: .4; }
  `],
})
export class ImageCropComponent implements OnInit, OnDestroy {
  @Input({ required: true }) file!: File;
  @Output() done = new EventEmitter<CropRect | null>();
  @Output() cancel = new EventEmitter<void>();
  @ViewChild('stage', { static: true }) stage!: ElementRef<HTMLDivElement>;

  readonly handles: Handle[] = ['nw', 'ne', 'sw', 'se'];
  readonly aspects = [{ v: 0, l: 'Libre' }, { v: 16 / 9, l: '16:9' }, { v: 4 / 3, l: '4:3' }, { v: 1, l: '1:1' }];
  src: string | null = null;
  nat = { w: 0, h: 0 };
  disp = { w: 0, h: 0 };
  /** Recorte en px de pantalla (relativo a la imagen mostrada). */
  r = { x: 0, y: 0, w: 0, h: 0 };
  aspect = 0;
  private ro?: ResizeObserver;

  constructor(private cdr: ChangeDetectorRef) { }

  get sizeText() {
    const kb = this.file.size / 1024;
    return kb > 1024 ? (kb / 1024).toFixed(1) + ' MB' : Math.round(kb) + ' KB';
  }
  private get k() { return this.disp.w ? this.nat.w / this.disp.w : 1; }
  get outW() { return Math.round(this.r.w * this.k); }
  get outH() { return Math.round(this.r.h * this.k); }

  ngOnInit() {
    this.src = URL.createObjectURL(this.file);
    this.ro = new ResizeObserver(() => this.layout());
    this.ro.observe(this.stage.nativeElement);
  }
  ngOnDestroy() {
    this.ro?.disconnect();
    if (this.src) URL.revokeObjectURL(this.src);
  }

  onLoad(e: Event) {
    const img = e.target as HTMLImageElement;
    this.nat = { w: img.naturalWidth, h: img.naturalHeight };
    this.layout(true);
  }

  /** Imagen al tamaño del área (contain); el recorte se reescala con ella. */
  private layout(reset = false) {
    if (!this.nat.w) { this.disp = { w: 1, h: 1 }; this.cdr.markForCheck(); return; }
    const el = this.stage.nativeElement;
    const aw = Math.max(50, el.clientWidth - 32), ah = Math.max(50, el.clientHeight - 32);
    const s = Math.min(aw / this.nat.w, ah / this.nat.h, 1);
    const old = this.disp.w, w = Math.round(this.nat.w * s), h = Math.round(this.nat.h * s);
    this.disp = { w, h };
    if (reset || !old) this.r = { x: 0, y: 0, w, h };
    else {
      const f = w / old;
      this.r = { x: this.r.x * f, y: this.r.y * f, w: this.r.w * f, h: this.r.h * f };
    }
    this.cdr.markForCheck();
  }

  reset() { this.aspect = 0; this.r = { x: 0, y: 0, w: this.disp.w, h: this.disp.h }; }

  setAspect(a: number) {
    this.aspect = a;
    if (!a) return;
    const { w: W, h: H } = this.disp;
    let w = W, h = w / a;
    if (h > H) { h = H; w = h * a; }
    this.r = { x: (W - w) / 2, y: (H - h) / 2, w, h };
  }

  down(e: PointerEvent, h: Handle) {
    e.preventDefault();
    e.stopPropagation();
    const el = e.target as HTMLElement;
    el.setPointerCapture?.(e.pointerId);
    const start = { x: e.clientX, y: e.clientY }, o = { ...this.r };
    const { w: W, h: H } = this.disp, min = 24, a = this.aspect;
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - start.x, dy = ev.clientY - start.y;
      if (h === 'move') {
        this.r = { ...o, x: Math.max(0, Math.min(W - o.w, o.x + dx)), y: Math.max(0, Math.min(H - o.h, o.y + dy)) };
      } else {
        // esquina fija = la opuesta
        const fx = h.includes('w') ? o.x + o.w : o.x, fy = h.includes('n') ? o.y + o.h : o.y;
        let px = (h.includes('w') ? o.x : o.x + o.w) + dx, py = (h.includes('n') ? o.y : o.y + o.h) + dy;
        px = Math.max(0, Math.min(W, px)); py = Math.max(0, Math.min(H, py));
        let w = Math.max(min, Math.abs(px - fx)), hh = Math.max(min, Math.abs(py - fy));
        if (a) {
          if (w / hh > a) w = hh * a; else hh = w / a;
          const maxW = h.includes('w') ? fx : W - fx, maxH = h.includes('n') ? fy : H - fy;
          if (w > maxW) { w = maxW; hh = w / a; }
          if (hh > maxH) { hh = maxH; w = hh * a; }
        } else {
          w = Math.min(w, h.includes('w') ? fx : W - fx);
          hh = Math.min(hh, h.includes('n') ? fy : H - fy);
        }
        this.r = { x: h.includes('w') ? fx - w : fx, y: h.includes('n') ? fy - hh : fy, w, h: hh };
      }
      this.cdr.detectChanges();
    };
    const up = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  }

  ok() {
    const k = this.k;
    const full = this.r.x < 1 && this.r.y < 1 && Math.abs(this.r.w - this.disp.w) < 1 && Math.abs(this.r.h - this.disp.h) < 1;
    this.done.emit(full ? null : { x: Math.round(this.r.x * k), y: Math.round(this.r.y * k), w: Math.round(this.r.w * k), h: Math.round(this.r.h * k) });
  }
}
