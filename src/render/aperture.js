// Camera aperture: six blades inside a ring, slowly spinning with CSS.
import { svgDoc } from './text.js';
import { APERTURE, THEMES } from './theme.js';

const SIZE = 88;
// The design is drawn on a 100-unit grid; scale it to the intrinsic size.
const k = SIZE / 100;
const n = (v) => +(v * k).toFixed(2);
const CENTER = n(50);
const BLADE = [[50, 50], [50, 6], [88, 28]].map(([x, y]) => `${n(x)},${n(y)}`).join(' ');

function render(theme) {
  const c = THEMES[theme];
  const style = [
    `.spin{transform-box:view-box;transform-origin:${CENTER}px ${CENTER}px;animation:spin 12s linear infinite}`,
    '@keyframes spin{to{transform:rotate(360deg)}}',
    '@media (prefers-reduced-motion: reduce){.spin{animation:none}}',
  ].join('');
  const blades = [0, 60, 120, 180, 240, 300].map((deg, i) => {
    const fill = i % 2 === 0 ? APERTURE.blade : APERTURE.bladeShade;
    return `<polygon points="${BLADE}" fill="${fill}" transform="rotate(${deg} ${CENTER} ${CENTER})"/>`;
  }).join('');
  const ring = `<circle cx="${CENTER}" cy="${CENTER}" r="${n(46)}" fill="none" stroke="${c.ring}" stroke-width="${n(4)}"/>`;
  return svgDoc({
    width: SIZE,
    height: SIZE,
    title: 'Camera aperture',
    style,
    body: `<g class="spin">${blades}</g>${ring}`,
  });
}

export function renderAperture() {
  return { light: render('light'), dark: render('dark') };
}
