/**
 * Traffic lights. Stop lines from the map are grouped into junctions; each junction switches between the
 * two road directions that cross there (or, for a lone pedestrian light, between traffic and pedestrians).
 */

const CLUSTER_DIST = 40;
const GREEN = 8;
const YELLOW = 2.5;
const ALL_RED = 1.5;

export class TrafficLights {
  constructor(map) {
    this.time = 0;
    this.junctions = [];
    const stops = map.stops;
    // Group stop lines that are close together (single linkage)
    const parent = stops.map((_, i) => i);
    const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
    for (let i = 0; i < stops.length; i++) {
      for (let j = i + 1; j < stops.length; j++) {
        if (Math.hypot(stops[i].x - stops[j].x, stops[i].y - stops[j].y) < CLUSTER_DIST) parent[find(i)] = find(j);
      }
    }
    const groups = new Map();
    stops.forEach((s, i) => {
      const root = find(i);
      if (!groups.has(root)) groups.set(root, []);
      groups.get(root).push(s);
    });
    let seed = 1;
    for (const members of groups.values()) {
      const ref = members[0];
      for (const s of members) {
        // Same axis as the first stop line (either direction) -> phase 0, crossing it -> phase 1
        const dot = Math.abs(s.dx * ref.dx + s.dy * ref.dy);
        s.phase = dot > Math.SQRT1_2 ? 0 : 1;
      }
      const twoPhase = members.some((s) => s.phase === 1);
      seed = (seed * 16807) % 2147483647;
      const junction = { stops: members, twoPhase, offset: (seed % 1000) / 1000 * 40 };
      for (const s of members) s.junction = junction;
      this.junctions.push(junction);
    }
  }

  update(dt) {
    this.time += dt;
  }

  /** 'green', 'yellow' or 'red' */
  state(stop) {
    const j = stop.junction;
    const slot = GREEN + YELLOW + ALL_RED;
    if (j.twoPhase) {
      const t = (this.time + j.offset) % (slot * 2);
      const active = t < slot ? 0 : 1;
      if (stop.phase !== active) return 'red';
      const tt = t - active * slot;
      return tt < GREEN ? 'green' : tt < GREEN + YELLOW ? 'yellow' : 'red';
    }
    // Lone light (e.g. a pedestrian crossing): mostly green, sometimes red for people crossing
    const t = (this.time + j.offset) % (GREEN + 4 + YELLOW + 6);
    return t < GREEN + 4 ? 'green' : t < GREEN + 4 + YELLOW ? 'yellow' : 'red';
  }

  /** Draws the light poles in view; ctx is in world metres; shown: as in traffic.js */
  draw(ctx, map, view, shown = () => true) {
    for (const s of map.stops) {
      if (s.x < view.minX - 10 || s.x > view.maxX + 10 || s.y < view.minY - 10 || s.y > view.maxY + 10 || !shown(s)) continue;
      const state = this.state(s);
      const color = state === 'green' ? '#3ee05a' : state === 'yellow' ? '#ffc21a' : '#ff3b30';
      ctx.save();
      ctx.transform(s.dx, s.dy, -s.dy, s.dx, s.x, s.y); // u along travel, v to the right
      // Coloured glow on the stop line so it is easy to see what the light says
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = color;
      ctx.fillRect(-1.6, s.from, 1.2, s.to - s.from);
      ctx.globalAlpha = 1;
      // Light housing beside the road, facing the oncoming traffic
      const v = s.to + 0.7;
      ctx.fillStyle = '#1d1f22';
      ctx.fillRect(-1.2, v - 0.5, 2.6, 1.0);
      const lamps = [['red', '#5a1714', 1.0], ['yellow', '#5a4710', 0.1], ['green', '#164d1f', -0.8]];
      for (const [name, dim, u] of lamps) {
        ctx.beginPath();
        ctx.arc(u, v, 0.36, 0, Math.PI * 2);
        ctx.fillStyle = state === name ? color : dim;
        ctx.fill();
      }
      ctx.restore();
    }
  }
}
