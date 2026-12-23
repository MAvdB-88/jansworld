/**
 * Speed cameras ("flitspalen") along the main roads. Speeding only counts when you drive past one: then it
 * flashes and the police come. The cameras stand in the same places every game. The drone buddy (buddy.js) can put
 * a camera to sleep for a while: then it sees nothing.
 */

import { F, SIDE } from './map.js';
import { hash } from './style.js';

const SPACING = 550; // metres at least between two cameras
const TOLERANCE = 4; // km/h over the limit that still passes
const WARN_DIST = 140; // metres ahead at which the HUD warns for a camera
const FLASH_TIME = 0.6;
const SLEEP_TIME = 60; // seconds a camera sleeps
const DOZING = 5; // seconds of sleep left at which it needs the drone again
const THREAT_DIST = 230; // metres ahead at which the drone goes for a camera ...
const THREAT_NEAR = 90; // ... and to any side, for one around the corner
const SIZE = 1.6; // drawn larger than life, so it stands out

export class SpeedCameras {
  constructor(map) {
    this.map = map;
    this.cameras = [];
    this.flash = 0; // screen flash, counts down
    this.place();
  }

  place() {
    const map = this.map;
    const candidates = map.edges.filter((e) => {
      const r = e.road;
      return r.carOK && r.trafficWeight >= 0.8 && e.len >= 70 && r.limit >= 30 &&
        !(r.flags & (F.ROUNDABOUT | F.BRIDGE | F.TUNNEL));
    });
    // A fixed shuffle, so the cameras are in the same places every time
    candidates.sort((a, b) => hash(a.id, 7) - hash(b.id, 7));
    for (const edge of candidates) {
      const p = map.pointAt(edge, edge.len / 2);
      if (this.cameras.some((c) => Math.hypot(c.x - p.x, c.y - p.y) < SPACING)) continue;
      if (map.stops.some((s) => Math.abs(s.x - p.x) < 40 && Math.abs(s.y - p.y) < 40)) continue;
      const road = edge.road;
      const oneway = road.flags & F.ONEWAY;
      // The pole stands on the right-hand side of the (allowed) direction of travel
      let off = road.width / 2 + 0.9 * SIZE;
      if (road.sides & SIDE.CYCLE_RIGHT) off += 1.6;
      if (road.sides & SIDE.WALK_RIGHT) off += 1.8;
      this.cameras.push({
        x: p.x, y: p.y, dx: p.dx, dy: p.dy, half: road.width / 2, limit: road.limit, oneway, road,
        poleX: p.x - p.dy * off, poleY: p.y + p.dx * off, flash: 0, sleep: 0
      });
    }
  }

  /** The camera the player drove past between prev and now, or null */
  passed(prev, x, y) {
    for (const c of this.cameras) {
      if (Math.abs(c.x - x) > 25 || Math.abs(c.y - y) > 25) continue;
      const before = (prev.x - c.x) * c.dx + (prev.y - c.y) * c.dy;
      const after = (x - c.x) * c.dx + (y - c.y) * c.dy;
      if ((before < 0) === (after < 0)) continue;
      const side = -(x - c.x) * c.dy + (y - c.y) * c.dx;
      if (Math.abs(side) > c.half + 1.5) continue;
      return c;
    }
    return null;
  }

  /** Too fast for this camera? kmh is the player's speed */
  tooFast(camera, kmh) {
    return camera.sleep <= 0 && kmh > camera.limit + TOLERANCE;
  }

  shoot(camera) {
    camera.flash = FLASH_TIME;
    this.flash = FLASH_TIME;
  }

  putToSleep(camera) {
    camera.sleep = SLEEP_TIME;
  }

  /** The nearest camera the player may drive past soon that is not (soundly) asleep, or null */
  threat(player) {
    const c0 = Math.cos(player.angle);
    const s0 = Math.sin(player.angle);
    let best = null;
    let bestD = THREAT_DIST;
    for (const c of this.cameras) {
      if (c.sleep > DOZING) continue;
      const rx = c.x - player.x;
      const ry = c.y - player.y;
      const d = Math.hypot(rx, ry);
      if (d >= bestD || (d > THREAT_NEAR && (rx * c0 + ry * s0) / d < 0.2)) continue;
      best = c;
      bestD = d;
    }
    return best;
  }

  /** Is there a camera not far ahead of the player? 'awake', 'asleep' or null */
  ahead(player) {
    const c0 = Math.cos(player.angle);
    const s0 = Math.sin(player.angle);
    const near = this.cameras.filter((c) => {
      const rx = c.x - player.x;
      const ry = c.y - player.y;
      const d = Math.hypot(rx, ry);
      return d < WARN_DIST && d > 3 && (rx * c0 + ry * s0) / d > 0.6;
    });
    if (!near.length) return null;
    return near.some((c) => c.sleep <= 0) ? 'awake' : 'asleep';
  }

  update(dt) {
    this.flash = Math.max(0, this.flash - dt);
    for (const c of this.cameras) {
      if (c.flash > 0) c.flash = Math.max(0, c.flash - dt);
      if (c.sleep > 0) c.sleep = Math.max(0, c.sleep - dt);
    }
  }

  /** The cameras in view; ctx is in world metres, viewAngle keeps a sleeping one's z's upright */
  draw(ctx, view, viewAngle = 0) {
    for (const c of this.cameras) {
      if (c.poleX < view.minX - 10 || c.poleX > view.maxX + 10 || c.poleY < view.minY - 10 || c.poleY > view.maxY + 10) continue;
      ctx.save();
      ctx.transform(c.dx, c.dy, -c.dy, c.dx, c.poleX, c.poleY); // u along the road, v to the right
      ctx.scale(SIZE, SIZE);
      // Shadow, grey box on its pole, with black-and-yellow stripes
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(-0.6, -0.35, 1.5, 1.1);
      ctx.fillStyle = '#2a2230';
      ctx.fillRect(-0.85, -0.6, 1.7, 1.2);
      ctx.fillStyle = c.sleep > 0 ? '#6d7f99' : '#8f969e';
      ctx.fillRect(-0.75, -0.5, 1.5, 1.0);
      ctx.fillStyle = '#ffd21a';
      for (let u = -0.7; u < 0.7; u += 0.5) ctx.fillRect(u, -0.5, 0.25, 0.25);
      // Lenses facing the traffic (both ways on a two-way road)
      ctx.fillStyle = '#16141a';
      for (const u of c.oneway ? [-0.75] : [-0.75, 0.75]) {
        ctx.beginPath();
        if (c.sleep > 0) ctx.rect(u - 0.28, 0.1, 0.56, 0.12); // eyes shut
        else ctx.arc(u, 0.15, 0.28, 0, Math.PI * 2);
        ctx.fill();
      }
      // Speed limit sign next to it
      ctx.translate(0, 1.45);
      ctx.beginPath();
      ctx.arc(0, 0, 0.75, 0, Math.PI * 2);
      ctx.fillStyle = '#d8231c';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, 0.55, 0, Math.PI * 2);
      ctx.fillStyle = '#fff';
      ctx.fill();
      ctx.rotate(Math.PI / 2); // the number reads upright for a driver going in the direction of the road
      ctx.scale(0.03, 0.03);
      ctx.fillStyle = '#111';
      ctx.font = '900 22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(c.limit), 0, 1);
      ctx.restore();
      if (c.sleep > 0) {
        ctx.save();
        ctx.translate(c.poleX, c.poleY);
        ctx.rotate(-viewAngle);
        ctx.font = '2.6px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('💤', 1.4, -2.4 - Math.sin(c.sleep * 2.5) * 0.4);
        ctx.restore();
      }
      if (c.flash > 0) {
        const k = c.flash / FLASH_TIME;
        ctx.beginPath();
        ctx.arc(c.poleX, c.poleY, 2 + (1 - k) * 10, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,255,255,${0.85 * k})`;
        ctx.fill();
      }
    }
  }

  /** White flash over the whole screen just after a photo; ctx is in CSS pixels */
  drawScreenFlash(ctx, width, height) {
    if (this.flash <= 0) return;
    ctx.fillStyle = `rgba(255,255,255,${0.7 * (this.flash / FLASH_TIME)})`;
    ctx.fillRect(0, 0, width, height);
  }
}
