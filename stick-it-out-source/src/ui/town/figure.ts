// The player's stick figure, drawn on the town canvas.

export interface FigurePose {
  /** Center of the tile the figure stands on, in canvas pixels. */
  x: number;
  y: number;
  /** Tile size in pixels; the figure scales with it. */
  tile: number;
  /** Walk cycle position in radians; 0 is standing. */
  phase: number;
  facing: 'left' | 'right';
  sprinting: boolean;
}

const INK = '#1d1d1f';
const PACK = '#e0592a';

export function drawFigure(ctx: CanvasRenderingContext2D, pose: FigurePose): void {
  const s = pose.tile / 32;
  const swing = Math.sin(pose.phase) * (pose.sprinting ? 0.75 : 0.5);
  const bob = Math.abs(Math.sin(pose.phase)) * 1.5 * s;
  const lean = pose.sprinting ? (pose.facing === 'right' ? 3 : -3) * s : 0;
  const back = pose.facing === 'right' ? -1 : 1;

  const footY = pose.y + 12 * s;
  const hipY = footY - 11 * s - bob;
  const neckY = hipY - 11 * s;
  const headY = neckY - 5.5 * s;
  const x = pose.x;

  // Shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
  ctx.beginPath();
  ctx.ellipse(x, footY + 1.5 * s, 7 * s, 2.2 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.5, 2.6 * s);
  ctx.lineCap = 'round';

  // Backpack behind the body
  ctx.fillStyle = PACK;
  roundRect(ctx, x + lean + back * 5 * s - 2.5 * s, neckY + 2 * s, 5 * s, 7 * s, 1.5 * s);

  ctx.beginPath();
  limb(ctx, x, hipY, 11 * s, swing); // legs
  limb(ctx, x, hipY, 11 * s, -swing);
  ctx.moveTo(x, hipY);
  ctx.lineTo(x + lean, neckY); // body
  limb(ctx, x + lean, neckY + 2 * s, 9 * s, -swing * 0.9); // arms
  limb(ctx, x + lean, neckY + 2 * s, 9 * s, swing * 0.9);
  ctx.stroke();

  ctx.fillStyle = '#fbf8f1';
  ctx.beginPath();
  ctx.arc(x + lean, headY, 5 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function limb(ctx: CanvasRenderingContext2D, x: number, y: number, length: number, angle: number): void {
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.sin(angle) * length, y + Math.cos(angle) * length);
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}
