// Entry point: load the data, then show the title screen.
import { loadGameData } from './engine/validate';
import './styles.css';
import { showTitle } from './ui/title';

const figure = `
<svg class="scene" viewBox="0 0 320 160" role="img" aria-label="A stick figure walking past a bus stop">
  <rect x="0" y="128" width="320" height="32" class="ground" />
  <g class="stop">
    <rect x="250" y="70" width="4" height="58" />
    <rect x="236" y="58" width="32" height="16" rx="3" />
    <text x="252" y="70" text-anchor="middle">BUS</text>
  </g>
  <g class="walker">
    <g class="bob">
      <circle cx="0" cy="62" r="9" />
      <line x1="0" y1="71" x2="0" y2="100" />
      <line class="arm a" x1="0" y1="78" x2="0" y2="96" />
      <line class="arm b" x1="0" y1="78" x2="0" y2="96" />
      <rect x="-9" y="76" width="7" height="13" rx="2" class="pack" />
      <line class="leg a" x1="0" y1="100" x2="0" y2="126" />
      <line class="leg b" x1="0" y1="100" x2="0" y2="126" />
    </g>
  </g>
</svg>`;

const app = document.querySelector<HTMLDivElement>('#app');
if (app) showTitle(app, loadGameData(), figure);
