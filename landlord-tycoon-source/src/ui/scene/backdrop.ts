// The world around a building: sky, sun, clouds, ground, a tree, and season particles.
// Season looks are pure CSS (see styles.css, ".scene.<season>"); this file only draws shapes.
import { svg } from './svg';

export const VIEW = { width: 360, height: 220, groundY: 178 };

function sun(): SVGGElement {
  const rays = svg('g', { class: 'sun-rays' });
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    rays.append(
      svg('line', {
        x1: 312 + Math.cos(angle) * 26,
        y1: 42 + Math.sin(angle) * 26,
        x2: 312 + Math.cos(angle) * 34,
        y2: 42 + Math.sin(angle) * 34,
      }),
    );
  }
  return svg('g', { class: 'sun' }, rays, svg('circle', { class: 'sun-disc', cx: 312, cy: 42, r: 18 }));
}

function cloud(x: number, y: number, scale: number, className: string): SVGGElement {
  return svg(
    'g',
    { class: `cloud ${className}`, transform: `translate(${x} ${y}) scale(${scale})` },
    svg('ellipse', { cx: 0, cy: 0, rx: 22, ry: 10 }),
    svg('ellipse', { cx: 16, cy: -6, rx: 16, ry: 11 }),
    svg('ellipse', { cx: 32, cy: 0, rx: 18, ry: 9 }),
  );
}

function tree(x: number): SVGGElement {
  const base = VIEW.groundY;
  const foliage = svg(
    'g',
    { class: 'foliage' },
    svg('circle', { cx: x, cy: base - 70, r: 26 }),
    svg('circle', { cx: x - 18, cy: base - 52, r: 20 }),
    svg('circle', { cx: x + 18, cy: base - 52, r: 20 }),
  );
  const blossoms = svg('g', { class: 'blossoms' });
  const spots = [[-14, -72], [8, -82], [20, -60], [-24, -50], [0, -58], [14, -46], [-8, -44], [26, -74]];
  for (const [dx, dy] of spots) blossoms.append(svg('circle', { cx: x + dx!, cy: base + dy!, r: 3 }));
  const branches = svg(
    'g',
    { class: 'branches' },
    svg('path', { d: `M${x} ${base - 40} L${x - 22} ${base - 70}` }),
    svg('path', { d: `M${x} ${base - 48} L${x + 20} ${base - 78}` }),
    svg('path', { d: `M${x} ${base - 56} L${x + 2} ${base - 92}` }),
  );
  const snow = svg(
    'g',
    { class: 'tree-snow' },
    svg('ellipse', { cx: x - 21, cy: base - 70, rx: 6, ry: 2 }),
    svg('ellipse', { cx: x + 19, cy: base - 78, rx: 6, ry: 2 }),
    svg('ellipse', { cx: x + 2, cy: base - 92, rx: 5, ry: 2 }),
  );
  return svg(
    'g',
    { class: 'tree' },
    svg('rect', { class: 'trunk', x: x - 5, y: base - 45, width: 10, height: 45, rx: 2 }),
    branches,
    foliage,
    blossoms,
    snow,
  );
}

/** Falling things for every season; CSS shows only the current season's kind. */
function particles(): SVGGElement {
  const group = svg('g', { class: 'particles', 'aria-hidden': 'true' });
  const kinds: [string, (x: number) => SVGElement][] = [
    ['petal', (x) => svg('ellipse', { cx: x, cy: 0, rx: 3, ry: 1.6 })],
    ['leaf', (x) => svg('path', { d: `M${x} 0 q4 -4 8 0 q-4 4 -8 0z` })],
    ['flake', (x) => svg('circle', { cx: x, cy: 0, r: 2 })],
  ];
  for (const [kind, shape] of kinds) {
    for (let i = 0; i < 14; i++) {
      const x = (i * 53 + kind.length * 17) % VIEW.width;
      const el = shape(x);
      el.setAttribute('class', `particle ${kind}`);
      el.setAttribute(
        'style',
        `animation-delay:-${((i * 0.83) % 7).toFixed(2)}s;animation-duration:${(6 + (i % 4) * 1.3).toFixed(1)}s;--drift:${(i % 2 ? 1 : -1) * (12 + (i % 5) * 6)}px`,
      );
      group.append(el);
    }
  }
  return group;
}

function bird(): SVGGElement {
  return svg(
    'g',
    { class: 'bird' },
    svg('path', { d: 'M0 0 q5 -6 10 0 q5 -6 10 0' }),
  );
}

/** Everything behind the building. */
export function backdropBehind(): SVGGElement {
  return svg(
    'g',
    { class: 'backdrop' },
    svg('rect', { class: 'sky', x: 0, y: 0, width: VIEW.width, height: VIEW.height }),
    sun(),
    svg('g', { class: 'drift drift-a' }, cloud(40, 36, 1, 'cloud-a')),
    svg('g', { class: 'drift drift-b' }, cloud(190, 24, 0.8, 'cloud-b')),
    bird(),
    svg('rect', { class: 'ground', x: 0, y: VIEW.groundY, width: VIEW.width, height: VIEW.height - VIEW.groundY }),
    svg('rect', { class: 'path', x: 0, y: VIEW.groundY + 18, width: VIEW.width, height: 8 }),
    tree(46),
  );
}

/** Everything in front of the building. */
export function backdropFront(): SVGGElement {
  return particles();
}
