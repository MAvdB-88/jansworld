/** The front door of a building you can go into (school.js, spinnerij.js), drawn on the map with a bouncing arrow above it. */

import { roundRect } from './vehicle.js';

const REACH = 3.4; // metres from the door mat
const INK = '#2a2230';

export class FrontDoor {
  /** place: { lat, lon, angle }, on the wall; angle is the way you walk out. building: the Interior behind it */
  constructor(map, place, building) {
    this.place = place;
    this.building = building;
    this.told = false; // that you can go in here
    const p = map.project(place.lat, place.lon);
    this.x = p.x;
    this.y = p.y;
    this.angle = place.angle;
    // Where you stand in front of it
    this.step = { x: p.x + Math.cos(this.angle) * 1.7, y: p.y + Math.sin(this.angle) * 1.7 };
  }

  near(player, reach = REACH) {
    return Math.hypot(player.x - this.step.x, player.y - this.step.y) < reach;
  }

  /** viewAngle is the map's turn, to keep the arrow upright */
  draw(ctx, view, time, viewAngle, player) {
    const { x, y } = this;
    if (x < view.minX - 8 || x > view.maxX + 8 || y < view.minY - 8 || y > view.maxY + 8) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.save();
    ctx.rotate(this.angle);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.16;
    // Canopy over the door, and a mat
    ctx.fillStyle = '#7a4a2a';
    ctx.fillRect(0.3, -1, 1.2, 2);
    ctx.strokeRect(0.3, -1, 1.2, 2);
    roundRect(ctx, -0.9, -1.5, 1.4, 3, 0.25);
    ctx.fillStyle = '#ffd23f';
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.rotate(-viewAngle);
    ctx.font = `${player.onFoot ? 2.4 : 3}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🚪', 0, -2.6 - Math.abs(Math.sin(time * 3)) * 0.7);
    ctx.restore();
  }
}
