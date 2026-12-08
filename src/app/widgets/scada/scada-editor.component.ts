import { NgxColorsModule } from 'ngx-colors';
import {
  AfterViewInit, ChangeDetectionStrategy, ChangeDetectorRef, Component, ElementRef, EventEmitter, HostListener, Input, OnInit, Output, ViewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  addOutline, arrowRedoOutline, arrowUndoOutline, beakerOutline, clipboardOutline, closeOutline, cogOutline, contractOutline, copyOutline,
  gitCommitOutline, gridOutline, layersOutline, pauseOutline, playOutline, radioButtonOnOutline, refreshOutline, removeOutline,
  scanOutline, speedometerOutline, syncOutline, textOutline, trashOutline, swapHorizontalOutline, flaskOutline,
  funnelOutline, apertureOutline, reorderTwoOutline, gitMergeOutline, swapVerticalOutline, ellipseOutline,
} from 'ionicons/icons';
import {
  LINK_STYLES, Pt, ScadaLink, ScadaModel, ScadaNode, nextId, nodeBox, normalizeScada, pasteNodes, portPos, removeNodes, routeOrtho, pathD, snap,
} from './scada-model';
import { PROP_LABELS, SCADA_SYMBOLS, ScadaProp, ScadaSymbolDef, VALUE_LOOKS, symbolDef } from './scada-symbols';
import { computeStates } from './scada-bindings';
import { ScadaDiagramComponent } from './scada-diagram.component';
import { PIPE_MATERIALS, SCADA_OBJECTS, SCADA_THEMES, ScadaObjectTemplate, scadaTheme, themeVars } from './scada-themes';

/** Portapapeles compartido entre aperturas del editor (copiar en un widget, pegar en otro). */
let clipboard: { nodes: ScadaNode[]; links: ScadaLink[] } | null = null;

type Drag =
  | { kind: 'move'; start: Pt; orig: Map<string, Pt>; snap: string; moved: boolean }
  | { kind: 'resize'; id: string; start: Pt; w: number; h: number; snap: string; moved: boolean }
  | { kind: 'link'; from: [string, string]; at: Pt; over: string | null }
  | { kind: 'pan'; last: Pt; moved: boolean; additive: boolean }
  | { kind: 'marquee'; start: Pt; at: Pt };

/**
 * Editor visual del SCADA (2026-12-04): paleta, lienzo con zoom/arrastre, tuberías entre puertos,
 * imán a cuadrícula, deshacer/rehacer, copiar/pegar y panel de propiedades y ligas a sensores.
 */
@Component({
  selector: 'app-scada-editor',
  standalone: true,
  imports: [CommonModule, FormsModule, IonIcon, ScadaDiagramComponent, NgxColorsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './scada-editor.component.html',
  styleUrls: ['./scada-editor.component.scss'],
})
export class ScadaEditorComponent implements OnInit, AfterViewInit {
  @Input() value: any = null;
  @Input() machines: any[] = [];
  @Input() title = '';
  @Output() apply = new EventEmitter<ScadaModel>();
  @Output() close = new EventEmitter<void>();
  @ViewChild('stage', { static: true }) stage!: ElementRef<HTMLDivElement>;

  readonly symbols = SCADA_SYMBOLS;
  readonly objects = SCADA_OBJECTS;
  readonly themes = SCADA_THEMES;
  readonly propLabels = PROP_LABELS;
  readonly uid = 'sce' + Math.random().toString(36).slice(2, 7);

  m: ScadaModel = normalizeScada(null);
  sel = new Set<string>();
  view = { s: 1, tx: 0, ty: 0 };
  snapOn = true;
  animate = true;
  drag: Drag | null = null;
  past: string[] = [];
  future: string[] = [];
  dirty = false;
  sensorOptions: { id: string; label: string }[] = [];
  states = computeStates(this.m, {}, true);
  private editSnap: string | null = null;
  private pasteCount = 0;

  constructor(private cdr: ChangeDetectorRef, private host: ElementRef<HTMLElement>) {
    addIcons({
      addOutline, arrowRedoOutline, arrowUndoOutline, beakerOutline, clipboardOutline, closeOutline, cogOutline, contractOutline, copyOutline,
      gitCommitOutline, gridOutline, layersOutline, pauseOutline, playOutline, radioButtonOnOutline, refreshOutline, removeOutline,
      scanOutline, speedometerOutline, syncOutline, textOutline, trashOutline, swapHorizontalOutline, flaskOutline,
      funnelOutline, apertureOutline, reorderTwoOutline, gitMergeOutline, swapVerticalOutline, ellipseOutline,
    });
  }

  ngOnInit() {
    this.m = normalizeScada(this.value);
    this.refreshStates();
    this.sensorOptions = [];
    for (const mc of this.machines || []) {
      for (const s of mc.sensors || []) {
        this.sensorOptions.push({ id: String(s.sensor_id), label: `${mc.machine_name || 'Máquina'} · ${s.sensor_name || s.sensor_id}` });
      }
    }
  }

  ngAfterViewInit() { setTimeout(() => this.fit(), 60); }

  // ------------------------------------------------------------------ estado
  private json() { return JSON.stringify(this.m); }
  private set(m: ScadaModel) {
    this.m = m;
    this.dirty = true;
    this.refreshStates();
    this.cdr.markForCheck();
  }
  private refreshStates() {
    this.states = computeStates(this.m, {}, this.animate);
    this.themeVars = themeVars(this.m.theme);
    this.themeBg = scadaTheme(this.m.theme).bg;
  }
  themeVars: Record<string, string> = {};
  themeBg: string | null = null;
  get portR() { return 6 / Math.max(this.view.s, 0.6); }
  /** Guarda el estado actual en el historial y aplica el cambio. */
  private change(fn: (m: ScadaModel) => ScadaModel) {
    this.past.push(this.json());
    if (this.past.length > 100) this.past.shift();
    this.future = [];
    this.set(fn(this.m));
  }
  private pushSnap(snapJson: string) {
    if (snapJson === this.json()) return;
    this.past.push(snapJson);
    if (this.past.length > 100) this.past.shift();
    this.future = [];
  }
  undo() {
    const prev = this.past.pop();
    if (!prev) return;
    this.future.push(this.json());
    this.set(normalizeScada(prev));
    this.pruneSel();
  }
  redo() {
    const next = this.future.pop();
    if (!next) return;
    this.past.push(this.json());
    this.set(normalizeScada(next));
    this.pruneSel();
  }
  private pruneSel() {
    const ids = new Set([...this.m.nodes.map(n => n.id), ...this.m.links.map(l => l.id)]);
    this.sel = new Set([...this.sel].filter(id => ids.has(id)));
  }

  private patchNodes(ids: Set<string>, fn: (n: ScadaNode) => Partial<ScadaNode>): ScadaModel {
    return { ...this.m, nodes: this.m.nodes.map(n => (ids.has(n.id) ? { ...n, ...fn(n) } : n)) };
  }

  // ------------------------------------------------------------------ selección
  get selNodes() { return this.m.nodes.filter(n => this.sel.has(n.id)); }
  get selLinks() { return this.m.links.filter(l => this.sel.has(l.id)); }
  get node(): ScadaNode | null { return this.sel.size === 1 ? this.m.nodes.find(n => this.sel.has(n.id)) || null : null; }
  get link(): ScadaLink | null { return this.sel.size === 1 ? this.m.links.find(l => this.sel.has(l.id)) || null : null; }
  get nodeDef(): ScadaSymbolDef | null { return this.node ? symbolDef(this.node.kind) : null; }
  box(n: ScadaNode) { return nodeBox(n); }
  isSel(id: string) { return this.sel.has(id); }
  select(ids: string[], additive = false) {
    if (!additive) this.sel = new Set(ids);
    else { const s = new Set(this.sel); ids.forEach(id => (s.has(id) ? s.delete(id) : s.add(id))); this.sel = s; }
    this.cdr.markForCheck();
  }

  // ------------------------------------------------------------------ vista
  fit() {
    const r = this.stage.nativeElement.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const s = Math.min((r.width - 48) / this.m.view.w, (r.height - 48) / this.m.view.h, 2);
    this.view = { s, tx: (r.width - this.m.view.w * s) / 2, ty: (r.height - this.m.view.h * s) / 2 };
    this.cdr.markForCheck();
  }
  zoom(f: number, px?: number, py?: number) {
    const r = this.stage.nativeElement.getBoundingClientRect();
    const cx = px ?? r.width / 2, cy = py ?? r.height / 2;
    const s = Math.min(4, Math.max(0.15, this.view.s * f));
    const k = s / this.view.s;
    this.view = { s, tx: cx - (cx - this.view.tx) * k, ty: cy - (cy - this.view.ty) * k };
    this.cdr.markForCheck();
  }
  get viewT() { return `translate(${this.view.tx} ${this.view.ty}) scale(${this.view.s})`; }
  private toModel(clientX: number, clientY: number): Pt {
    const r = this.stage.nativeElement.getBoundingClientRect();
    return [(clientX - r.left - this.view.tx) / this.view.s, (clientY - r.top - this.view.ty) / this.view.s];
  }
  private center(): Pt {
    const r = this.stage.nativeElement.getBoundingClientRect();
    return this.toModel(r.left + r.width / 2, r.top + r.height / 2);
  }

  onWheel(e: WheelEvent) {
    e.preventDefault();
    const r = this.stage.nativeElement.getBoundingClientRect();
    this.zoom(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top);
  }

  // ------------------------------------------------------------------ paleta
  addNode(kind: string, at?: Pt) {
    const def = symbolDef(kind);
    const [cx, cy] = at || this.center();
    const g = this.m.view.grid;
    const id = nextId(this.m, def.prefix);
    const n: ScadaNode = {
      id, kind: def.kind, w: def.w, h: def.h, rot: 0, label: def.label,
      x: Math.max(0, Math.min(this.m.view.w - def.w, snap(cx - def.w / 2, g, this.snapOn))),
      y: Math.max(0, Math.min(this.m.view.h - def.h, snap(cy - def.h / 2, g, this.snapOn))),
    };
    this.change(m => ({ ...m, nodes: [...m.nodes, n] }));
    this.select([id]);
  }
  /** Inserta una plantilla de objetos centrada en la vista (o en `at`). */
  addObject(t: ScadaObjectTemplate, at?: Pt) {
    const boxes = t.nodes.map(nodeBox);
    const x0 = Math.min(...boxes.map(b => b.x)), y0 = Math.min(...boxes.map(b => b.y));
    const w = Math.max(...boxes.map(b => b.x + b.w)) - x0, h = Math.max(...boxes.map(b => b.y + b.h)) - y0;
    const [cx, cy] = at || this.center();
    const g = this.m.view.grid;
    let nx = Math.max(0, Math.min(this.m.view.w - w, cx - w / 2)), ny = Math.max(0, Math.min(this.m.view.h - h, cy - h / 2));
    // Sin soltar en un punto y encima de lo dibujado: va debajo del contenido (el lienzo crece si hace falta).
    const used = this.m.nodes.map(nodeBox);
    const hits = (x: number, y: number) => used.some(b => x < b.x + b.w + 20 && x + w + 20 > b.x && y < b.y + b.h + 30 && y + h + 30 > b.y);
    if (!at && used.length && hits(nx, ny)) {
      nx = Math.max(0, Math.min(...used.map(b => b.x)));
      ny = Math.max(...used.map(b => b.y + b.h)) + 50;
    }
    const dx = snap(nx, g, this.snapOn) - x0, dy = snap(ny, g, this.snapOn) - y0;
    const res = pasteNodes(this.m, t.nodes, t.links, dx, dy);
    const needH = snap(ny + h + 50, g), needW = snap(nx + w + 40, g);
    if (needH > res.model.view.h || needW > res.model.view.w) {
      res.model.view = { ...res.model.view, h: Math.min(4000, Math.max(res.model.view.h, needH)), w: Math.min(4000, Math.max(res.model.view.w, needW)) };
    }
    this.change(() => res.model);
    this.select(res.added);
    setTimeout(() => this.fit());
  }
  onObjectDrag(e: DragEvent, id: string) {
    e.dataTransfer?.setData('text/scada-object', id);
    if (e.dataTransfer) e.dataTransfer.effectAllowed = 'copy';
  }
  setTheme(id: string) {
    if ((this.m.theme || '') === id) return;
    this.change(m => {
      const out = { ...m };
      if (id) out.theme = id; else delete out.theme;
      return out;
    });
  }
  onPaletteDrag(e: DragEvent, kind: string) {
    e.dataTransfer?.setData('text/scada-kind', kind);
    if (e.dataTransfer) e.dataTransfer.effectAllowed = 'copy';
  }
  onDragOver(e: DragEvent) {
    const t = e.dataTransfer?.types;
    if (t && (t.includes('text/scada-kind') || t.includes('text/scada-object'))) { e.preventDefault(); e.dataTransfer!.dropEffect = 'copy'; }
  }
  onDrop(e: DragEvent) {
    const obj = this.objects.find(o => o.id === e.dataTransfer?.getData('text/scada-object'));
    if (obj) { e.preventDefault(); this.addObject(obj, this.toModel(e.clientX, e.clientY)); return; }
    const kind = e.dataTransfer?.getData('text/scada-kind');
    if (!kind) return;
    e.preventDefault();
    this.addNode(kind, this.toModel(e.clientX, e.clientY));
  }

  // ------------------------------------------------------------------ puertos
  ports(n: ScadaNode) {
    return symbolDef(n.kind).ports.map(p => ({ key: n.id + '|' + p.id, pos: portPos(n, p.id)!.p }));
  }
  get rubber(): string | null {
    const d = this.drag;
    if (!d || d.kind !== 'link') return null;
    const a = this.m.nodes.find(n => n.id === d.from[0]);
    const pa = a && portPos(a, d.from[1]);
    if (!pa) return null;
    const tgt = d.over ? this.portAt(d.over) : null;
    const pts = tgt ? routeOrtho(pa.p, pa.dir, tgt.p, tgt.dir) : [pa.p, d.at];
    return pathD(pts, 10);
  }
  private portAt(key: string) {
    const [nid, pid] = key.split('|');
    const n = this.m.nodes.find(x => x.id === nid);
    return n ? portPos(n, pid) : null;
  }
  get marquee() {
    const d = this.drag;
    if (!d || d.kind !== 'marquee') return null;
    return { x: Math.min(d.start[0], d.at[0]), y: Math.min(d.start[1], d.at[1]), w: Math.abs(d.at[0] - d.start[0]), h: Math.abs(d.at[1] - d.start[1]) };
  }

  // ------------------------------------------------------------------ puntero
  onDown(e: PointerEvent) {
    if (e.button === 2) return;
    const t = e.target as Element;
    const p = this.toModel(e.clientX, e.clientY);
    const additive = e.shiftKey || e.ctrlKey || e.metaKey;
    this.stage.nativeElement.setPointerCapture(e.pointerId);

    const port = t.closest('[data-port]')?.getAttribute('data-port');
    if (port && e.button === 0) {
      const [nid, pid] = port.split('|');
      this.drag = { kind: 'link', from: [nid, pid], at: p, over: null };
      return;
    }
    const handle = t.closest('[data-handle]')?.getAttribute('data-handle');
    if (handle && e.button === 0) {
      const n = this.m.nodes.find(x => x.id === handle)!;
      this.drag = { kind: 'resize', id: n.id, start: p, w: n.w, h: n.h, snap: this.json(), moved: false };
      return;
    }
    const nid = t.closest('[data-hit]')?.getAttribute('data-hit');
    if (nid && e.button === 0) {
      if (additive) this.select([nid], true);
      else if (!this.sel.has(nid)) this.select([nid]);
      const orig = new Map<string, Pt>(this.selNodes.map(n => [n.id, [n.x, n.y] as Pt]));
      this.drag = { kind: 'move', start: p, orig, snap: this.json(), moved: false };
      return;
    }
    const lid = t.closest('[data-link]')?.getAttribute('data-link');
    if (lid && e.button === 0) { this.select([lid], additive); return; }
    // fondo: con Shift, selección por área; si no, mover la vista
    if (e.shiftKey && e.button === 0) this.drag = { kind: 'marquee', start: p, at: p };
    else this.drag = { kind: 'pan', last: [e.clientX, e.clientY], moved: false, additive };
  }

  onMove(e: PointerEvent) {
    const d = this.drag;
    if (!d) return;
    const p = this.toModel(e.clientX, e.clientY);
    const g = this.m.view.grid;
    switch (d.kind) {
      case 'move': {
        // el primer nodo cae en la cuadrícula; los demás se mueven igual
        const [ox, oy] = d.orig.values().next().value as Pt;
        const dx = snap(ox + p[0] - d.start[0], g, this.snapOn) - ox, dy = snap(oy + p[1] - d.start[1], g, this.snapOn) - oy;
        if (!d.moved && Math.hypot(p[0] - d.start[0], p[1] - d.start[1]) * this.view.s < 3) return;
        d.moved = true;
        this.set(this.patchNodes(new Set(d.orig.keys()), n => ({ x: d.orig.get(n.id)![0] + dx, y: d.orig.get(n.id)![1] + dy })));
        break;
      }
      case 'resize': {
        const n = this.m.nodes.find(x => x.id === d.id);
        if (!n) return;
        let dx = p[0] - d.start[0], dy = p[1] - d.start[1];
        if (n.rot === 90 || n.rot === 270) [dx, dy] = [dy, dx];
        const def = symbolDef(n.kind);
        let w: number, h: number;
        if (def.stretch) {
          w = Math.max(20, snap(d.w + dx, g, this.snapOn));
          h = Math.max(20, snap(d.h + dy, g, this.snapOn));
        } else {
          const k = Math.max(0.3, Math.max((d.w + dx) / d.w, (d.h + dy) / d.h));
          w = Math.max(20, snap(d.w * k, g, this.snapOn));
          h = Math.round((w * d.h) / d.w);
        }
        d.moved = true;
        this.set(this.patchNodes(new Set([n.id]), () => ({ w, h })));
        break;
      }
      case 'link': {
        d.at = p;
        const el = document.elementFromPoint(e.clientX, e.clientY);
        const key = el?.closest('[data-port]')?.getAttribute('data-port') || null;
        d.over = key && key.split('|')[0] !== d.from[0] ? key : null;
        this.cdr.markForCheck();
        break;
      }
      case 'pan': {
        const mx = e.clientX - d.last[0], my = e.clientY - d.last[1];
        if (!d.moved && Math.hypot(mx, my) < 3) return;
        d.moved = true;
        d.last = [e.clientX, e.clientY];
        this.view = { ...this.view, tx: this.view.tx + mx, ty: this.view.ty + my };
        this.cdr.markForCheck();
        break;
      }
      case 'marquee':
        d.at = p;
        this.cdr.markForCheck();
        break;
    }
  }

  onUp(_e: PointerEvent) {
    const d = this.drag;
    this.drag = null;
    if (!d) return;
    if ((d.kind === 'move' || d.kind === 'resize') && d.moved) this.pushSnap(d.snap);
    if (d.kind === 'link' && d.over) {
      const [nid, pid] = d.over.split('|');
      const dup = this.m.links.some(l =>
        (l.from[0] === d.from[0] && l.from[1] === d.from[1] && l.to[0] === nid && l.to[1] === pid) ||
        (l.to[0] === d.from[0] && l.to[1] === d.from[1] && l.from[0] === nid && l.from[1] === pid));
      if (!dup) {
        const id = nextId(this.m, 'l');
        this.change(m => ({ ...m, links: [...m.links, { id, from: d.from, to: [nid, pid], always: true }] }));
        this.select([id]);
      }
    }
    if (d.kind === 'marquee') {
      const r = this.marqueeOf(d);
      const ids = this.m.nodes.filter(n => {
        const b = nodeBox(n);
        return b.x < r.x + r.w && b.x + b.w > r.x && b.y < r.y + r.h && b.y + b.h > r.y;
      }).map(n => n.id);
      this.select(ids, true);
    }
    if (d.kind === 'pan' && !d.moved && !d.additive) this.select([]);
    this.cdr.markForCheck();
  }
  private marqueeOf(d: { start: Pt; at: Pt }) {
    return { x: Math.min(d.start[0], d.at[0]), y: Math.min(d.start[1], d.at[1]), w: Math.abs(d.at[0] - d.start[0]), h: Math.abs(d.at[1] - d.start[1]) };
  }

  // ------------------------------------------------------------------ acciones
  remove() {
    if (!this.sel.size) return;
    const ids = new Set(this.sel);
    this.change(m => removeNodes(m, ids));
    this.select([]);
  }
  rotate() {
    const ids = new Set(this.selNodes.map(n => n.id));
    if (!ids.size) return;
    this.change(() => this.patchNodes(ids, n => ({ rot: (n.rot + 90) % 360 })));
  }
  /** Espejo horizontal: cambia de lado los puertos (y el dibujo si no es simétrico). */
  flip() {
    const ids = new Set(this.selNodes.map(n => n.id));
    if (!ids.size) return;
    this.change(() => this.patchNodes(ids, n => ({ flip: n.flip ? undefined : true })));
  }
  readonly linkStyles = LINK_STYLES;
  readonly valueLooks = VALUE_LOOKS;
  readonly pipeMaterials = PIPE_MATERIALS;
  isMaterial(l: ScadaLink, t: { color?: string; width: number }) { return (l.color || '') === (t.color || '') && (l.width || 10) === t.width; }
  /** Material de tubería: color y grosor en un solo paso (se deshace junto). */
  setMaterial(t: { color?: string; width: number }) {
    const l = this.link;
    if (!l) return;
    this.beginEdit();
    this.set({ ...this.m, links: this.m.links.map(x => (x.id === l.id ? { ...x, color: t.color, width: t.width } : x)) });
    this.endEdit();
  }
  copy() {
    const nodes = this.selNodes;
    if (!nodes.length) return;
    const ids = new Set(nodes.map(n => n.id));
    clipboard = {
      nodes: JSON.parse(JSON.stringify(nodes)),
      links: JSON.parse(JSON.stringify(this.m.links.filter(l => ids.has(l.from[0]) && ids.has(l.to[0])))),
    };
    this.pasteCount = 0;
    this.cdr.markForCheck();
  }
  get canPaste() { return !!clipboard?.nodes.length; }
  paste() {
    if (!clipboard) return;
    const off = 20 * ++this.pasteCount;
    const res = pasteNodes(this.m, clipboard.nodes, clipboard.links, off, off);
    this.change(() => res.model);
    this.select(res.added);
  }
  duplicate() { this.copy(); this.paste(); }
  nudge(dx: number, dy: number) {
    const ids = new Set(this.selNodes.map(n => n.id));
    if (!ids.size) return;
    this.change(() => this.patchNodes(ids, n => ({ x: n.x + dx, y: n.y + dy })));
  }
  toggleSnap() { this.snapOn = !this.snapOn; }
  toggleAnimate() { this.animate = !this.animate; this.refreshStates(); }

  /** Ajusta el lienzo a lo dibujado (margen de 40) y recorre los nodos. */
  fitCanvas() {
    if (!this.m.nodes.length) return;
    const boxes = this.m.nodes.map(nodeBox);
    const x0 = Math.min(...boxes.map(b => b.x)) - 40, y0 = Math.min(...boxes.map(b => b.y)) - 40;
    const x1 = Math.max(...boxes.map(b => b.x + b.w)) + 40, y1 = Math.max(...boxes.map(b => b.y + b.h)) + 50;
    const g = this.m.view.grid, dx = -snap(x0, g), dy = -snap(y0, g);
    this.change(m => ({
      ...m,
      view: { ...m.view, w: Math.max(200, snap(x1 - x0, g)), h: Math.max(120, snap(y1 - y0, g)) },
      nodes: m.nodes.map(n => ({ ...n, x: n.x + dx, y: n.y + dy })),
    }));
    setTimeout(() => this.fit());
  }

  // ------------------------------------------------------------------ propiedades
  /** Al enfocar un campo: guarda el estado para deshacer todo lo escrito en un paso. */
  beginEdit() { this.editSnap = this.json(); }
  endEdit() { if (this.editSnap) this.pushSnap(this.editSnap); this.editSnap = null; }

  setNode(key: keyof ScadaNode, value: any) {
    const n = this.node;
    if (!n) return;
    let v = value;
    if (['x', 'y', 'w', 'h'].includes(key as string)) v = Number(value) || 0;
    if (key === 'w' || key === 'h') v = Math.max(10, v);
    const patch: any = { [key]: v };
    const def = symbolDef(n.kind);
    if (!def.stretch && (key === 'w' || key === 'h')) {
      if (key === 'w') patch.h = Math.round((v * n.h) / n.w); else patch.w = Math.round((v * n.w) / n.h);
    }
    if (key === 'rot') patch.rot = Number(value) || 0;
    this.set(this.patchNodes(new Set([n.id]), () => patch));
  }
  /** Cambio inmediato con su paso en el historial (selects, color). */
  setNodeNow(key: keyof ScadaNode, value: any) { this.beginEdit(); this.setNode(key, value); this.endEdit(); }

  bindOf(prop: ScadaProp): any { return (this.node?.bind as any)?.[prop] || {}; }
  setBind(prop: ScadaProp, key: string, value: any) {
    const n = this.node;
    if (!n) return;
    const bind: any = { ...(n.bind || {}) };
    const cur = { ...(bind[prop] || {}) };
    if (key === 'sensor_id') {
      if (value === '' || value === null) delete bind[prop];
      else bind[prop] = { ...cur, sensor_id: isNaN(Number(value)) ? value : Number(value) };
    } else if (bind[prop]) {
      if (value === '' || value === null || value === undefined) delete cur[key];
      else cur[key] = key === 'unit' ? String(value) : Number(value);
      bind[prop] = cur;
    }
    this.set(this.patchNodes(new Set([n.id]), () => ({ bind })));
  }
  setBindNow(prop: ScadaProp, key: string, value: any) { this.beginEdit(); this.setBind(prop, key, value); this.endEdit(); }

  setLink(key: keyof ScadaLink, value: any) {
    const l = this.link;
    if (!l) return;
    const patch: any = { [key]: key === 'width' ? Math.max(4, Math.min(30, Number(value) || 10)) : value };
    this.set({ ...this.m, links: this.m.links.map(x => (x.id === l.id ? { ...x, ...patch } : x)) });
  }
  setLinkNow(key: keyof ScadaLink, value: any) { this.beginEdit(); this.setLink(key, value); this.endEdit(); }
  flowOf(): any { return this.link?.bind?.flow || {}; }
  setFlow(key: string, value: any) {
    const l = this.link;
    if (!l) return;
    let bind: any = { ...(l.bind || {}) };
    if (key === 'sensor_id') {
      if (value === '' || value === null) delete bind.flow;
      else bind.flow = { ...(bind.flow || {}), sensor_id: isNaN(Number(value)) ? value : Number(value) };
    } else if (bind.flow) {
      const f = { ...bind.flow };
      if (value === '' || value === null) delete f[key]; else f[key] = Number(value);
      bind.flow = f;
    }
    if (!Object.keys(bind).length) bind = undefined;
    this.set({ ...this.m, links: this.m.links.map(x => (x.id === l.id ? { ...x, bind } : x)) });
  }
  setFlowNow(key: string, value: any) { this.beginEdit(); this.setFlow(key, value); this.endEdit(); }

  setView(key: 'w' | 'h' | 'grid', value: any) {
    const v = Number(value) || 0;
    const lim = key === 'grid' ? [2, 100] : key === 'w' ? [200, 4000] : [120, 4000];
    this.set({ ...this.m, view: { ...this.m.view, [key]: Math.max(lim[0], Math.min(lim[1], v)) } });
  }

  nodeName(id: string) { const n = this.m.nodes.find(x => x.id === id); return n?.label || n?.id || id; }
  /** Opciones del sensor ligado aunque no esté en el catálogo de la organización. */
  optionsWith(id: any) {
    const sid = id === undefined || id === null ? '' : String(id);
    if (!sid || this.sensorOptions.some(o => o.id === sid)) return this.sensorOptions;
    return [{ id: sid, label: 'Sensor ' + sid }, ...this.sensorOptions];
  }
  str(v: any) { return v === undefined || v === null ? '' : String(v); }

  // ------------------------------------------------------------------ guardar
  save() { this.dirty = false; this.apply.emit(normalizeScada(this.m)); }
  cancel() {
    if (this.dirty && !window.confirm('¿Descartar los cambios del diagrama?')) return;
    this.dirty = false;
    this.close.emit();
  }

  // ------------------------------------------------------------------ teclado
  @HostListener('document:keydown', ['$event'])
  onKey(e: KeyboardEvent) {
    const t = e.target as HTMLElement | null;
    if (t && (t.closest('input, select, textarea, [contenteditable]') || !this.host.nativeElement.isConnected)) return;
    const mod = e.ctrlKey || e.metaKey;
    const k = e.key.toLowerCase();
    const g = e.shiftKey ? this.m.view.grid : 1;
    let handled = true;
    if (mod && k === 'z' && !e.shiftKey) this.undo();
    else if (mod && (k === 'y' || (k === 'z' && e.shiftKey))) this.redo();
    else if (mod && k === 'c') this.copy();
    else if (mod && k === 'v') this.paste();
    else if (mod && k === 'd') this.duplicate();
    else if (mod && k === 'a') this.select(this.m.nodes.map(n => n.id));
    else if (k === 'delete' || k === 'backspace') this.remove();
    else if (!mod && k === 'r') this.rotate();
    else if (!mod && k === 'f') this.flip();
    else if (k === 'arrowleft') this.nudge(-g, 0);
    else if (k === 'arrowright') this.nudge(g, 0);
    else if (k === 'arrowup') this.nudge(0, -g);
    else if (k === 'arrowdown') this.nudge(0, g);
    else if (!mod && (k === '+' || k === '=')) this.zoom(1.25);
    else if (!mod && k === '-') this.zoom(0.8);
    else if (!mod && k === '0') this.fit();
    else handled = false;
    if (handled) { e.preventDefault(); this.cdr.markForCheck(); }
  }

  byId(_: number, x: { id: string }) { return x.id; }
  byKey(_: number, x: { key: string }) { return x.key; }
}
