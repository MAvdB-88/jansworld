/**
 * Athletes seen from the side, for the athletics track (athletics.js). ctx is in metres, with the ground under
 * the athlete at (0, 0), y down, running to the right.
 *
 * A pose is a set of angles in radians. Legs and arms: 0 hangs straight down, positive swings forward; a knee
 * bends the lower leg back, an elbow bends the lower arm forward. lean tips the body forward.
 */

const INK = '#2a2230';
const THIGH = 0.42;
const SHIN = 0.42;
const TORSO = 0.55;
const UPPER = 0.29;
const FORE = 0.27;

/** You, in the orange shirt of your bike, and the children you compete with */
export const ME = { name: 'Jij', me: true, shirt: '#f28c28', shorts: '#2f7bff', hair: '#6b4226', skin: '#f3c9a5', shoe: '#ffffff' };
export const RIVALS = [
  { name: 'Sem', shirt: '#18a558', shorts: '#1d2b3a', hair: '#e8b04a', skin: '#f7d7bd', shoe: '#ffd23f' },
  { name: 'Noor', shirt: '#b05ce8', shorts: '#2a2230', hair: '#1d1d1d', skin: '#d9a071', shoe: '#ff6fae', longHair: true },
  { name: 'Daan', shirt: '#e8443a', shorts: '#f2f2f2', hair: '#a3522a', skin: '#8d5a3b', shoe: '#46b84f' }
];

/** Running; phase is how far they are in their stride, effort 0 (jogging) to 1 (sprinting) */
export function runPose(phase, effort) {
  const amp = 0.45 + 0.55 * effort;
  const hip = (p) => 0.15 + 0.95 * amp * Math.sin(p);
  const knee = (p) => 0.25 + 1.45 * amp * Math.max(0, Math.cos(p));
  const other = phase + Math.PI;
  const swing = Math.sin(phase) * 0.95 * amp;
  return {
    lean: 0.08 + 0.16 * effort,
    hip1: hip(phase), knee1: knee(phase), hip2: hip(other), knee2: knee(other),
    arm1: -swing, elbow1: 1.5, arm2: swing, elbow2: 1.5
  };
}

export const POSES = {
  stand: { lean: 0.02, hip1: 0.1, knee1: 0.05, hip2: -0.08, knee2: 0.02, arm1: 0.12, elbow1: 0.25, arm2: -0.12, elbow2: 0.25 },
  // On your marks: hands on the ground
  marks: { lean: 1.25, hip1: 1.55, knee1: 1.9, hip2: 0.75, knee2: 1.95, arm1: 0.1, elbow1: 0, arm2: 0.18, elbow2: 0 },
  set: { lean: 1.4, hip1: 1.35, knee1: 1.5, hip2: 0.25, knee2: 0.75, arm1: 0.02, elbow1: 0, arm2: 0.1, elbow2: 0 },
  // Through the air in the long jump, and with the legs forward to land
  fly: { lean: -0.12, hip1: 0.85, knee1: 1.1, hip2: -0.35, knee2: 1.0, arm1: 2.9, elbow1: 0.2, arm2: 2.4, elbow2: 0.2 },
  reach: { lean: 0.75, hip1: 1.5, knee1: 0.15, hip2: 1.38, knee2: 0.15, arm1: 1.7, elbow1: 0.1, arm2: 1.5, elbow2: 0.1 },
  sit: { lean: 0.35, hip1: 1.75, knee1: 0.75, hip2: 1.65, knee2: 0.7, arm1: 0.6, elbow1: 0.4, arm2: -0.5, elbow2: 0.1, seat: 0.16 },
  // Putting the shot: the ball against the neck, and the push
  hold: { lean: -0.2, hip1: 0.45, knee1: 0.45, hip2: -0.15, knee2: 0.5, arm1: 1.25, elbow1: 2.25, arm2: 1.5, elbow2: 0.1 },
  wind: { lean: -0.5, hip1: 0.75, knee1: 0.75, hip2: 0.0, knee2: 0.95, arm1: 1.05, elbow1: 2.4, arm2: 1.9, elbow2: 0.1 },
  push: { lean: 0.3, hip1: 0.4, knee1: 0.2, hip2: -0.5, knee2: 0.1, arm1: 2.35, elbow1: 0.05, arm2: -0.7, elbow2: 0.8 },
  sad: { lean: 0.35, hip1: 0.1, knee1: 0.1, hip2: -0.08, knee2: 0.05, arm1: 0.35, elbow1: 0.05, arm2: 0.25, elbow2: 0.05 }
};

export function cheerPose(time) {
  const wave = Math.sin(time * 9) * 0.25;
  return { lean: -0.05, hip1: 0.15, knee1: 0.15, hip2: -0.15, knee2: 0.1, arm1: 2.75 + wave, elbow1: 0.2, arm2: 3.5 - wave, elbow2: -0.2 };
}

/** From one pose to another; k from 0 to 1 */
export function mixPose(a, b, k) {
  const t = Math.max(0, Math.min(1, k));
  const out = {};
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) out[key] = (a[key] || 0) * (1 - t) + (b[key] || 0) * t;
  return out;
}

const go = ([x, y], angle, length) => [x + Math.sin(angle) * length, y + Math.cos(angle) * length];

function stroke(ctx, points, width, color) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const p of points.slice(1)) ctx.lineTo(...p);
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function limb(ctx, points, width, color) {
  stroke(ctx, points, width + 0.07, INK);
  stroke(ctx, points, width, color);
}

/** Where everything is for a pose; lift is the height of the lowest foot above the ground */
function skeleton(pose, lift) {
  const leg = (hip, knee) => {
    const k = go([0, 0], hip, THIGH);
    return { knee: k, foot: go(k, hip - knee, SHIN), shin: hip - knee };
  };
  const leg1 = leg(pose.hip1, pose.knee1);
  const leg2 = leg(pose.hip2, pose.knee2);
  const low = pose.seat ? pose.seat : Math.max(leg1.foot[1], leg2.foot[1]) + 0.07;
  const neck = [Math.sin(pose.lean) * TORSO, -Math.cos(pose.lean) * TORSO];
  const shoulder = [neck[0] * 0.88, neck[1] * 0.88];
  const arm = (a, e) => {
    const elbow = go(shoulder, a, UPPER);
    return { elbow, hand: go(elbow, a + e, FORE) };
  };
  return { leg1, leg2, neck, shoulder, arm1: arm(pose.arm1, pose.elbow1), arm2: arm(pose.arm2, pose.elbow2), y: -low - lift };
}

/** Where the front hand is, above the ground under the athlete: { x, y } */
export function handOf(pose, lift = 0) {
  const s = skeleton(pose, lift);
  return { x: s.arm1.hand[0], y: s.arm1.hand[1] + s.y };
}

export function drawAthlete(ctx, look, pose, { lift = 0, happy = false } = {}) {
  const s = skeleton(pose, lift);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath();
  ctx.ellipse(0, 0, Math.max(0.2, 0.42 - lift * 0.12), 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(0, s.y);

  const drawLeg = ({ knee, foot, shin }) => {
    limb(ctx, [[0, 0], knee, foot], 0.13, look.skin);
    limb(ctx, [[0, 0], [knee[0] * 0.6, knee[1] * 0.6]], 0.19, look.shorts);
    ctx.save();
    ctx.translate(...foot);
    ctx.rotate(-shin);
    ctx.beginPath();
    ctx.ellipse(0.07, 0.01, 0.15, 0.075, 0, 0, Math.PI * 2);
    ctx.fillStyle = look.shoe;
    ctx.fill();
    ctx.lineWidth = 0.035;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.restore();
  };
  const drawArm = ({ elbow, hand }) => {
    limb(ctx, [s.shoulder, elbow, hand], 0.1, look.skin);
    limb(ctx, [s.shoulder, [(s.shoulder[0] + elbow[0]) / 2, (s.shoulder[1] + elbow[1]) / 2]], 0.13, look.shirt);
  };

  drawArm(s.arm2);
  drawLeg(s.leg2);
  limb(ctx, [[0, 0], s.neck], 0.27, look.shirt);
  drawLeg(s.leg1);

  // Head
  const tilt = pose.lean * 0.45;
  ctx.save();
  ctx.translate(s.neck[0] + Math.sin(tilt) * 0.24 + 0.02, s.neck[1] - Math.cos(tilt) * 0.24);
  ctx.rotate(tilt);
  ctx.lineWidth = 0.035;
  ctx.strokeStyle = INK;
  if (look.longHair) {
    ctx.beginPath();
    ctx.ellipse(-0.27, 0.08, 0.11, 0.22, 0.5, 0, Math.PI * 2);
    ctx.fillStyle = look.hair;
    ctx.fill();
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 0.25, 0, Math.PI * 2);
  ctx.fillStyle = look.skin;
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-0.02, -0.02, 0.265, Math.PI * 0.72, Math.PI * 1.88);
  ctx.quadraticCurveTo(0.02, -0.1, -0.2, 0.18);
  ctx.closePath();
  ctx.fillStyle = look.hair;
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(0.13, 0, 0.03, 0.045, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  if (happy) ctx.arc(0.11, 0.08, 0.07, 0.1, Math.PI * 0.9);
  else {
    ctx.moveTo(0.08, 0.13);
    ctx.lineTo(0.18, 0.12);
  }
  ctx.stroke();
  ctx.restore();

  drawArm(s.arm1);
  ctx.restore();
}
