// The town canvas: a camera that follows the player over the pre-drawn map,
// with a walk animation between tiles. All motion here is cosmetic; game
// time only changes through engine actions.
import type { GameData } from '../../engine/dataTypes';
import { drawFigure } from './figure';
import { drawMap, type TownMap } from './drawMap';
import { type Ambient, drawAmbient, drawHeadlights, makeAmbient, stepAmbient } from './ambient';
import { FLOAT_MS, type Floater, drawDoorHints, drawFloaters, drawNightLights, drawRoute } from './overlays';
import { daylight, drawDaylight, lampHead, lampSpots } from './lighting';
import { drawMarks, type Mark } from './marks';
import type { Point } from '../../engine/dataTypes';

const MIN_TILE = 28;
const MAX_TILE = 36;
/** Largest tile when the map fills a phone screen. */
const FILL_MAX_TILE = 48;
const MIN_HEIGHT = 260;
/** Share of the window height the map may use: more on desktop, less on phones (room for the pad). */
const HEIGHT_SHARE = { wide: 0.75, narrow: 0.55 };
const NARROW = 700;

export class TownView {
  readonly canvas = document.createElement('canvas');
  private map: TownMap | null = null;
  private tile = 32;
  private dpr = 1;
  private width = 0;
  private height = 0;

  // Animated position in tiles; moves from `from` to `to` over `duration`.
  private from = { x: 0, y: 0 };
  private to = { x: 0, y: 0 };
  private startedAt = 0;
  private duration = 0;
  private phase = 0;
  private facing: 'left' | 'right' = 'right';
  private sprinting = false;
  private ride: string | undefined;
  private frame = 0;
  /** Game clock, for the daylight tint. */
  private minute = 6 * 60;
  private readonly lamps: Point[];
  private readonly scratch = document.createElement('canvas');
  private marks: Mark[] = [];
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  private readonly ambient: Ambient;
  private route: Point[] = [];
  private floaters: Floater[] = [];
  private last = performance.now();

  constructor(
    private readonly container: HTMLElement,
    private readonly data: GameData,
    onTap: (x: number, y: number) => void,
  ) {
    this.lamps = lampSpots(data.town).map((p) => lampHead(data.town, p));
    this.ambient = makeAmbient(data.town);
    this.canvas.className = 'town';
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', 'Map of Brickton. Use the arrow keys or the on-screen pad to walk.');
    container.append(this.canvas);
    this.canvas.addEventListener('pointerdown', (e) => {
      const tile = this.tileAt(e.clientX, e.clientY);
      if (tile) onTap(tile.x, tile.y);
    });
    new ResizeObserver(() => this.resize()).observe(container);
    this.resize();
    this.loop();
  }

  /** The tiles still to walk after a tap (empty when not following a route). */
  setRoute(route: Point[]): void {
    if (JSON.stringify(route) === JSON.stringify(this.route)) return;
    this.route = route.map((p) => ({ x: p.x, y: p.y }));
    this.loop();
  }

  /** Floating text over the figure, e.g. "+$40". */
  floatText(text: string, color: string): void {
    this.floaters = [{ text, color, born: performance.now() }, ...this.floaters].slice(0, 4);
    this.loop();
  }

  /** Snap the figure to a tile (new game, passing out). */
  place(x: number, y: number, ride?: string): void {
    this.ride = ride;
    this.from = { x, y };
    this.to = { x, y };
    this.duration = 0;
    this.phase = 0;
    this.draw();
  }

  /** Set the game clock (minutes past midnight) so the light matches it. */
  setTime(minute: number): void {
    if (minute === this.minute) return;
    this.minute = minute;
    this.draw();
  }

  /** Signs over properties (For Sale, yours, mail waiting). */
  setMarks(marks: Mark[]): void {
    if (JSON.stringify(marks) === JSON.stringify(this.marks)) return;
    this.marks = marks;
    this.draw();
  }

  /** Show (or stop showing) a vehicle under the figure. */
  setRide(ride: string | undefined): void {
    if (ride === this.ride) return;
    this.ride = ride;
    this.draw();
  }

  /** Walk the figure to a neighboring tile over `ms`. */
  walkTo(x: number, y: number, ms: number, sprinting: boolean, ride?: string): void {
    this.ride = ride;
    const now = performance.now();
    this.from = this.current(now);
    this.to = { x, y };
    if (x !== this.from.x) this.facing = x > this.from.x ? 'right' : 'left';
    this.sprinting = sprinting;
    this.startedAt = now;
    this.duration = this.reducedMotion ? 0 : ms;
    this.loop();
  }

  private current(now: number): { x: number; y: number } {
    const t = this.duration > 0 ? Math.min(1, (now - this.startedAt) / this.duration) : 1;
    return { x: this.from.x + (this.to.x - this.from.x) * t, y: this.from.y + (this.to.y - this.from.y) * t };
  }

  /** One animation loop for walking, traffic and floating text. Stops when nothing moves. */
  private loop(): void {
    if (this.frame) return;
    const tick = (now: number): void => {
      this.frame = 0;
      const moving = now - this.startedAt < this.duration;
      // Ambient-only frames run at about 30fps to save phone batteries.
      if (!moving && this.floaters.length === 0 && now - this.last < 30) {
        this.frame = requestAnimationFrame(tick);
        return;
      }
      const dt = Math.min(0.1, (now - this.last) / 1000);
      this.last = now;
      // Keep the legs going for a moment between steps so held keys look smooth.
      if (moving) this.phase += this.sprinting ? 0.55 : 0.35;
      else this.phase = 0;
      if (!this.reducedMotion) stepAmbient(this.ambient, dt, this.current(now));
      this.floaters = this.floaters.filter((f) => now - f.born < FLOAT_MS);
      this.draw();
      // Ambient life keeps the loop alive; the browser pauses it in background tabs.
      if (moving || this.floaters.length > 0 || !this.reducedMotion) this.frame = requestAnimationFrame(tick);
    };
    this.frame = requestAnimationFrame(tick);
  }

  /** Phones: the map fills the whole screen; the camera follows you. */
  private resizeToFill(width: number, height: number): void {
    const town = this.data.town;
    this.tile = Math.min(FILL_MAX_TILE, Math.max(MIN_TILE, Math.ceil(width / town.width), Math.ceil(height / town.height)));
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.width = Math.min(width, town.width * this.tile);
    this.height = Math.min(height, town.height * this.tile);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.map = drawMap(town, this.data.places, this.tile * this.dpr);
    this.draw();
  }

  private resize(): void {
    const town = this.data.town;
    const width = this.container.clientWidth;
    if (width === 0) return;
    if (this.container.closest('.fullscreen')) return this.resizeToFill(width, this.container.clientHeight);
    const share = width < NARROW ? HEIGHT_SHARE.narrow : HEIGHT_SHARE.wide;
    const maxHeight = Math.max(MIN_HEIGHT, Math.round(window.innerHeight * share));
    // Fit the whole town when there's room; otherwise the camera follows you.
    const fit = Math.min(Math.floor(width / town.width), Math.floor(maxHeight / town.height));
    this.tile = Math.max(MIN_TILE, Math.min(MAX_TILE, fit));
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.width = Math.min(width, town.width * this.tile);
    this.height = Math.min(town.height * this.tile, maxHeight);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.map = drawMap(town, this.data.places, this.tile * this.dpr);
    this.draw();
  }

  /** Pixels covered by overlays at the top and bottom of the canvas (phones). */
  private insets = { top: 0, bottom: 0 };

  setInsets(top: number, bottom: number): void {
    this.insets = { top, bottom };
    this.draw();
  }

  /** Top-left of the camera in CSS pixels, centered on the figure and kept inside the map. */
  private camera(pos: { x: number; y: number }): { x: number; y: number } {
    const town = this.data.town;
    const cx = (pos.x + 0.5) * this.tile - this.width / 2;
    // Center in the part of the screen the overlays (HUD above, pad below) leave visible.
    const { top, bottom } = this.insets;
    const cy = (pos.y + 0.5) * this.tile - (top + (this.height - top - bottom) / 2);
    return {
      x: Math.max(0, Math.min(cx, town.width * this.tile - this.width)),
      y: Math.max(0, Math.min(cy, town.height * this.tile - this.height)),
    };
  }

  private draw(): void {
    const ctx = this.canvas.getContext('2d');
    if (!ctx || !this.map) return;
    const pos = this.current(performance.now());
    const cam = this.camera(pos);
    const d = this.dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.drawImage(this.map.canvas, cam.x * d, cam.y * d, this.canvas.width, this.canvas.height, 0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(d, 0, 0, d, 0, 0);
    const now = performance.now();
    const toScreen = (x: number, y: number): Point => ({ x: x * this.tile - cam.x, y: y * this.tile - cam.y });
    const light = daylight(this.minute);
    drawAmbient(ctx, this.ambient, toScreen, this.tile, light.lamps, now, { x: this.data.town.width, y: this.data.town.height });
    drawRoute(ctx, this.route, toScreen, this.tile, now);
    drawDoorHints(ctx, this.data.town.buildings, this.to, toScreen, this.tile, now);
    drawMarks(ctx, this.marks, toScreen, this.tile);
    drawFigure(ctx, {
      x: (pos.x + 0.5) * this.tile - cam.x,
      y: (pos.y + 0.5) * this.tile - cam.y,
      tile: this.tile,
      phase: this.phase,
      facing: this.facing,
      sprinting: this.sprinting,
      ride: this.ride,
    });
    const tile = this.tile;
    drawDaylight(ctx, this.scratch, light, this.lamps, (p) => ({
      x: (p.x * tile - cam.x) * d,
      y: (p.y * tile - cam.y) * d,
    }), tile * d);
    drawNightLights(ctx, this.map.lights, toScreen, tile, light.lamps);
    drawHeadlights(ctx, this.ambient, toScreen, tile, light.lamps);
    const head = { x: (pos.x + 0.5) * tile - cam.x, y: (pos.y + 0.5) * tile - cam.y };
    drawFloaters(ctx, this.floaters, head, tile, now, this.reducedMotion);
  }

  private tileAt(clientX: number, clientY: number): { x: number; y: number } | null {
    const rect = this.canvas.getBoundingClientRect();
    const cam = this.camera(this.current(performance.now()));
    const x = Math.floor((clientX - rect.left + cam.x) / this.tile);
    const y = Math.floor((clientY - rect.top + cam.y) / this.tile);
    const { width, height } = this.data.town;
    return x >= 0 && y >= 0 && x < width && y < height ? { x, y } : null;
  }
}
