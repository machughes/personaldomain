(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))n(e);new MutationObserver(e=>{for(let t of e)if(t.type===`childList`)for(let e of t.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&n(e)}).observe(document,{childList:!0,subtree:!0});function t(e){let t={};return e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t}function n(e){if(e.ep)return;e.ep=!0;let n=t(e);fetch(e.href,n)}})();var e=`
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
</svg>`,t=document.querySelector(`#app`);t&&(t.innerHTML=`
    <main class="title">
      <h1>Stick It Out</h1>
      <p class="tagline">Step off the bus with $50 and a backpack. Work, train, hustle, and get rich.</p>
      ${e}
      <p class="soon">Coming soon. The town of Brickton is still being built.</p>
      <p class="back"><a href="../">← Back to mccaslinhughes.com</a></p>
    </main>`);