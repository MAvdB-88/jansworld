/**
 * The garages of Gouda and around it: the real car companies of the map (places of the kind "garage", see
 * scripts/goudaracer/places.mjs). In front of each one is a spot on the street with a spanner. There, or anywhere
 * close to the garage, you can change your vehicle; what is for sale is in garage.js.
 */

const REACH = 8; // metres from the spot on the street
const REACH_ROOF = 14; // or from the emblem on the roof
const SPOT = 3.6; // radius of the spot

export class GarageStops {
  /** spotFor(place) gives the point on the nearest street: { x, y, dx, dy } */
  constructor(map, spotFor) {
    this.list = map.places.filter((p) => p.kind === 'garage').map((p) => ({
      name: p.name || 'Garage', x: p.x, y: p.y, spot: spotFor(p)
    }));
  }

  /** The garage you are at, or null */
  at(player) {
    return this.list.find((g) => this.far(g, player) < REACH)
      || this.list.find((g) => Math.hypot(g.x - player.x, g.y - player.y) < REACH_ROOF) || null;
  }

  far(g, { x, y }) {
    return Math.hypot(g.spot.x - x, g.spot.y - y);
  }

  nearest(from) {
    let best = null;
    for (const g of this.list) if (!best || this.far(g, from) < this.far(best, from)) best = g;
    return best;
  }

  /** viewAngle is the map's turn, to keep the spanner upright */
  draw(ctx, view, time, viewAngle) {
    for (const { spot } of this.list) {
      const { x, y } = spot;
      if (x < view.minX - 6 || x > view.maxX + 6 || y < view.minY - 6 || y > view.maxY + 6) continue;
      ctx.save();
      ctx.translate(x, y);
      ctx.beginPath();
      ctx.arc(0, 0, SPOT, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 184, 77, 0.45)';
      ctx.fill();
      ctx.rotate(time * 0.4);
      ctx.setLineDash([1.6, 1.23]);
      ctx.lineWidth = 0.45;
      ctx.strokeStyle = '#fff';
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.rotate(-time * 0.4 - viewAngle);
      ctx.font = '3.2px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🔧', 0, -Math.abs(Math.sin(time * 3)) * 0.8);
      ctx.restore();
    }
  }

  /** A spanner for every garage in range; with showWay the nearest one is always there, at the edge */
  drawOnMinimap(ctx, toMini, cx, cy, radius, player, showWay) {
    const near = showWay ? this.nearest(player) : null;
    const edge = radius - 11;
    ctx.font = '11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const g of this.list) {
      let [x, y] = toMini(g.spot.x, g.spot.y);
      const d = Math.hypot(x - cx, y - cy);
      if (d > edge) {
        if (g !== near) continue;
        x = cx + ((x - cx) * edge) / d;
        y = cy + ((y - cy) * edge) / d;
      }
      ctx.beginPath();
      ctx.arc(x, y, 9, 0, Math.PI * 2);
      ctx.fillStyle = '#ffb84d';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#fff';
      ctx.stroke();
      ctx.fillStyle = '#000';
      ctx.fillText('🔧', x, y + 0.5);
    }
  }
}
