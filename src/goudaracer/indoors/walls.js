/**
 * Drawing the walls of a floor (floor.js): the front you look at, with windows and wallpaper, the top, the light that falls in
 * through the windows, and the doors that open when somebody comes near.
 */

import { FACE, wallBox } from './floor.js';
import { roundRect } from '../vehicle.js';

const INK = '#2a2230';
const WINDOW = 1.8; // metres wide
const GAP = 3.1; // a window about every so many metres

const touches = (box, p, more = 0) => box.x0 < p.x + p.w + more && box.x1 > p.x - more && box.y0 < p.y + p.h + more && box.y1 > p.y - more;
const indoors = (room) => !!room && !room.outdoor;

/** The middles of the windows in an outside wall. Behind something on the wall (a school board, say) there is none */
function windowsIn(w, floor) {
  if (w.windows) return w.windows;
  w.windows = [];
  const room = indoors(w.before) ? w.before : w.after;
  const length = w.to - w.from;
  if (w.look !== 'outer' || !indoors(room) || room.windows === false || length < 2.6) return w.windows;
  const n = Math.max(1, Math.floor((length - 0.4) / GAP));
  for (let i = 0; i < n; i++) {
    const c = w.from + ((i + 0.5) * length) / n;
    const taken = w.dir === 'h' && floor.things.some((t) => t.layer === 'wall' && Math.abs(t.y - w.at) < 0.6 && Math.abs(t.x - c) < (t.wide + WINDOW) / 2 + 0.1);
    if (!taken) w.windows.push(c);
  }
  return w.windows;
}

/** Sunlight on the floor, below everything that stands there */
export function paintLight(ctx, floor, p) {
  for (const w of floor.walls) {
    if (w.look !== 'outer' || w.dir === 'slant' || !touches(wallBox(w), p, 5)) continue;
    for (const c of windowsIn(w, floor)) {
      const half = WINDOW / 2 - 0.1;
      let from;
      let to;
      if (w.dir === 'h') {
        const down = indoors(w.after);
        const y = down ? w.at + w.t / 2 + FACE : w.at - w.t / 2;
        const far = down ? 2.2 : -2.6;
        from = [[c - half, y], [c + half, y]];
        to = [[c + half + 0.9, y + far], [c - half + 0.5, y + far]];
      } else {
        const x = indoors(w.after) ? w.at + w.t / 2 : w.at - w.t / 2;
        const far = indoors(w.after) ? 3 : -3;
        from = [[x, c - half], [x, c + half]];
        to = [[x + far, c + half + 0.9], [x + far, c - half + 0.5]];
      }
      const light = ctx.createLinearGradient(...from[0], w.dir === 'h' ? from[0][0] : to[1][0], w.dir === 'h' ? to[1][1] : from[0][1]);
      light.addColorStop(0, 'rgba(255,246,196,0.42)');
      light.addColorStop(1, 'rgba(255,246,196,0)');
      ctx.fillStyle = light;
      ctx.beginPath();
      [...from, ...to].forEach((q, i) => (i ? ctx.lineTo(...q) : ctx.moveTo(...q)));
      ctx.fill();
    }
  }
}

function paintWindow(ctx, x, y, width, height, trim, dark) {
  ctx.fillStyle = INK;
  ctx.fillRect(x - width / 2 - 0.13, y - 0.05, width + 0.26, height + 0.1);
  ctx.fillStyle = trim;
  ctx.fillRect(x - width / 2 - 0.08, y, width + 0.16, height);
  const glass = ctx.createLinearGradient(0, y, 0, y + height);
  glass.addColorStop(0, dark ? '#5d93b3' : '#a5daf3');
  glass.addColorStop(1, dark ? '#86bbd6' : '#e2f5fd');
  ctx.fillStyle = glass;
  const panes = Math.max(2, Math.round(width / 0.7));
  const w = (width - 0.06) / panes;
  for (let i = 0; i < panes; i++) {
    ctx.fillRect(x - width / 2 + 0.06 + i * w, y + 0.08, w - 0.06, height * 0.3);
    ctx.fillRect(x - width / 2 + 0.06 + i * w, y + 0.08 + height * 0.3 + 0.06, w - 0.06, height * 0.7 - 0.22);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.moveTo(x - width * 0.3, y + height - 0.1);
  ctx.lineTo(x - width * 0.12, y + 0.1);
  ctx.lineTo(x - width * 0.02, y + 0.1);
  ctx.lineTo(x - width * 0.2, y + height - 0.1);
  ctx.fill();
  ctx.fillStyle = trim;
  ctx.fillRect(x - width / 2 - 0.16, y + height, width + 0.32, 0.1);
}

function paintBricks(ctx, from, y, length, height, color, p) {
  ctx.fillStyle = color;
  ctx.fillRect(from, y, length, height);
  ctx.strokeStyle = 'rgba(255,235,215,0.28)';
  ctx.lineWidth = 0.025;
  ctx.beginPath();
  const start = Math.max(from, Math.floor(p.x / 0.5) * 0.5 - 0.5);
  const end = Math.min(from + length, p.x + p.w + 0.5);
  for (let j = 0; j * 0.17 < height; j++) {
    ctx.moveTo(start, y + j * 0.17);
    ctx.lineTo(end, y + j * 0.17);
    for (let x = Math.ceil((start - (j % 2) * 0.25) / 0.5) * 0.5 + (j % 2) * 0.25; x < end; x += 0.5) {
      ctx.moveTo(x, y + j * 0.17);
      ctx.lineTo(x, y + Math.min(height, (j + 1) * 0.17));
    }
  }
  ctx.stroke();
}

/** The front of the walls that run from left to right */
export function paintFaces(ctx, floor, p) {
  for (const w of floor.walls) {
    if (w.dir !== 'h' || w.look === 'rail' || !touches({ ...wallBox(w), y1: w.at + FACE + 1.2 }, p)) continue;
    const y = w.at + w.t / 2;
    const from = w.from - (w.startsAtDoor ? 0 : w.t / 2);
    const length = w.to + (w.endsAtDoor ? 0 : w.t / 2) - from;
    const height = w.look === 'low' ? 0.42 : w.look === 'fence' ? 0.62 : FACE;
    // The shadow at its foot
    const shade = ctx.createLinearGradient(0, y + height, 0, y + height + 0.5);
    shade.addColorStop(0, 'rgba(30,15,30,0.26)');
    shade.addColorStop(1, 'rgba(30,15,30,0)');
    ctx.fillStyle = shade;
    ctx.fillRect(from, y + height, length, 0.5);
    if (w.look === 'glass') {
      ctx.fillStyle = 'rgba(178,224,244,0.5)';
      ctx.fillRect(from, y, length, height);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      for (let x = Math.ceil(from / 2.4) * 2.4 + 0.5; x < w.to - 0.5; x += 2.4) {
        ctx.beginPath();
        ctx.moveTo(x, y + height - 0.1);
        ctx.lineTo(x + 0.35, y + 0.1);
        ctx.lineTo(x + 0.6, y + 0.1);
        ctx.lineTo(x + 0.25, y + height - 0.1);
        ctx.fill();
      }
      ctx.fillStyle = floor.frame || '#5b5470';
      ctx.fillRect(from, y + height - 0.1, length, 0.1);
      for (let x = Math.ceil(from / 2.4) * 2.4; x < w.to; x += 2.4) ctx.fillRect(x - 0.04, y, 0.08, height);
      continue;
    }
    if (w.look === 'fence') {
      ctx.strokeStyle = floor.fence || '#7b5a3a';
      ctx.lineWidth = 0.09;
      ctx.beginPath();
      for (let x = Math.ceil(from / 0.32) * 0.32; x < w.to; x += 0.32) ctx.moveTo(x, y - 0.1), ctx.lineTo(x, y + height);
      ctx.moveTo(from, y + height * 0.7);
      ctx.lineTo(w.to, y + height * 0.7);
      ctx.stroke();
      continue;
    }
    const outside = !indoors(w.after);
    if (outside) paintBricks(ctx, from, y, length, height, floor.brick, p);
    else {
      ctx.fillStyle = w.look === 'low' ? floor.counter || '#b98650' : w.after.wall || floor.wallpaper;
      ctx.fillRect(from, y, length, height);
      if (w.after.panel && w.look !== 'low') {
        ctx.fillStyle = w.after.panel;
        ctx.fillRect(from, y + height * 0.5, length, height * 0.5);
        ctx.fillStyle = 'rgba(40,25,20,0.35)';
        ctx.fillRect(from, y + height * 0.5, length, 0.05);
      }
    }
    ctx.fillStyle = 'rgba(30,15,30,0.14)';
    ctx.fillRect(from, y, length, 0.12);
    ctx.fillStyle = outside ? '#8a8078' : w.after.skirting || 'rgba(70,45,35,0.55)';
    ctx.fillRect(from, y + height - 0.1, length, 0.1);
    for (const c of windowsIn(w, floor)) paintWindow(ctx, c, y + 0.14, WINDOW, FACE - 0.36, floor.trim, outside);
    ctx.fillStyle = INK;
    ctx.fillRect(from, y + height - 0.02, length, 0.05);
  }
}

/** The tops of the walls, as if the building was cut open there */
export function paintTops(ctx, floor, p) {
  const near = floor.walls.filter((w) => touches(wallBox(w), p, 0.6));
  const draw = (w, more, color) => {
    if (w.dir === 'slant') {
      ctx.lineWidth = w.t + more * 2;
      ctx.lineCap = 'round';
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.moveTo(w.x0, w.y0);
      ctx.lineTo(w.x1, w.y1);
      ctx.stroke();
      return;
    }
    const b = wallBox(w, more);
    ctx.fillStyle = color;
    ctx.fillRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
  };
  const colors = {
    outer: floor.brickTop || floor.brick, wall: floor.cut || '#cdb8a4', glass: '#c9ecf9', low: floor.counterTop || '#d9a86a',
    rail: '#9aa3ad', fence: floor.fence || '#7b5a3a'
  };
  // First the dark edge of all of them, then the walls themselves, so that the corners join up
  for (const w of near) draw(w, 0.07, INK);
  for (const w of near) draw(w, 0, colors[w.look]);
  for (const w of near) {
    if (w.look === 'outer' && w.dir !== 'slant') {
      const b = wallBox(w, -0.16);
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.fillRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
      const h = w.t / 2;
      for (const c of windowsIn(w, floor)) {
        if (w.dir === 'h' && indoors(w.after)) continue; // seen from the front
        const [x, y, width, height] = w.dir === 'h' ? [c - WINDOW / 2, w.at - h, WINDOW, w.t] : [w.at - h, c - WINDOW / 2, w.t, WINDOW];
        ctx.fillStyle = floor.trim;
        ctx.fillRect(x, y, width, height);
        ctx.fillStyle = '#a5daf3';
        if (w.dir === 'h') ctx.fillRect(x + 0.1, w.at - 0.12, width - 0.2, 0.24);
        else ctx.fillRect(w.at - 0.12, y + 0.1, 0.24, height - 0.2);
      }
    }
    if (w.look === 'rail' && w.dir !== 'slant') {
      ctx.fillStyle = INK;
      for (let u = Math.ceil(w.from); u < w.to; u++) {
        ctx.beginPath();
        ctx.arc(w.dir === 'h' ? u : w.at, w.dir === 'h' ? w.at : u, 0.12, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

/** The floor in a doorway, a little darker */
export function paintDoorways(ctx, floor, p) {
  for (const d of floor.doors) {
    const flat = d.dir === 'h';
    const box = flat ? { x0: d.x - d.w / 2, x1: d.x + d.w / 2, y0: d.y - 0.28, y1: d.y + 0.28 } : { x0: d.x - 0.28, x1: d.x + 0.28, y0: d.y - d.w / 2, y1: d.y + d.w / 2 };
    if (d.kind === 'open' || !touches(box, p)) continue;
    ctx.fillStyle = 'rgba(60,40,40,0.3)';
    ctx.fillRect(box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0);
  }
}

/** A door, as far open as d.open says (0 to 1) */
export function drawDoor(ctx, d) {
  if (d.kind === 'open') return;
  const glass = d.kind === 'glass' || d.kind === 'slide';
  const color = glass ? 'rgba(190,232,248,0.75)' : d.color;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.06;
  const pair = d.kind !== 'door';
  if (d.dir === 'h') {
    const y = d.y + 0.12;
    const left = d.x - d.w / 2;
    ctx.fillStyle = d.frame || '#fff6e4';
    for (const x of [left - 0.1, left + d.w - 0.04]) {
      ctx.fillRect(x, y, 0.14, FACE + 0.02);
      ctx.strokeRect(x, y, 0.14, FACE + 0.02);
    }
    const leaf = (x, w, knob) => {
      if (w < 0.06) return;
      ctx.fillStyle = color;
      ctx.fillRect(x, y + 0.08, w, FACE - 0.08);
      ctx.strokeRect(x, y + 0.08, w, FACE - 0.08);
      if (!glass) {
        ctx.fillStyle = 'rgba(190,232,248,0.9)';
        ctx.fillRect(x + w * 0.22, y + 0.2, w * 0.56, 0.32);
        ctx.strokeRect(x + w * 0.22, y + 0.2, w * 0.56, 0.32);
      }
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath();
      ctx.arc(x + w * knob, y + 0.68, 0.06, 0, Math.PI * 2);
      ctx.fill();
    };
    const wide = (pair ? d.w / 2 : d.w) * (1 - d.open * 0.86);
    leaf(left + 0.04, wide - 0.04, 0.85);
    if (pair) leaf(left + d.w - wide, wide - 0.04, 0.15);
    if (d.locked) {
      ctx.font = '0.6px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🔒', d.x, y + 0.6);
    }
    return;
  }
  const leaf = (y, way) => {
    const w = pair ? d.w / 2 : d.w;
    ctx.save();
    ctx.translate(d.x, y);
    if (d.kind === 'slide') ctx.translate(0, -way * w * d.open * 0.86);
    else ctx.rotate(-way * d.open * 1.35 * (d.swing || 1));
    ctx.fillStyle = color;
    ctx.fillRect(-0.09, way > 0 ? 0 : -w, 0.18, w);
    ctx.strokeRect(-0.09, way > 0 ? 0 : -w, 0.18, w);
    ctx.restore();
  };
  leaf(d.y - d.w / 2, 1);
  if (pair) leaf(d.y + d.w / 2, -1);
}

/** A round-cornered block seen from the south: its top, and `front` metres of its front */
export function block(ctx, x, y, w, h, top, front = 0, frontColor = null, corner = 0.08) {
  roundRect(ctx, x, y, w, h, corner);
  ctx.fillStyle = frontColor || top;
  ctx.fill();
  if (front > 0) {
    if (!frontColor) {
      ctx.fillStyle = 'rgba(40,20,30,0.28)';
      ctx.fill();
    }
    roundRect(ctx, x, y, w, h - front, corner);
    ctx.fillStyle = top;
    ctx.fill();
    ctx.lineWidth = 0.04;
    ctx.strokeStyle = 'rgba(42,34,48,0.7)';
    ctx.stroke();
  }
  roundRect(ctx, x, y, w, h, corner);
  ctx.lineWidth = 0.07;
  ctx.strokeStyle = INK;
  ctx.stroke();
}
