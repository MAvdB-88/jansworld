/**
 * Athletes seen from the side, for the athletics track (athletics.js). ctx is in metres, with the ground under
 * the athlete at (0, 0), y down, running to the right.
 *
 * A pose is a set of angles in radians. Legs and arms: 0 hangs straight down, positive swings forward; a knee
 * bends the lower leg back, an elbow bends the lower arm forward. lean tips the body forward, and lift is how high
 * the pose itself comes off the ground.
 */

const INK = '#2a2230';
const THIGH = 0.42;
const SHIN = 0.42;
const TORSO = 0.55;
const UPPER = 0.29;
const FORE = 0.27;
const SOLE = 0.07; // from the ankle to the ground

/** You, in the orange shirt of your bike, and the children you compete with */
export const ME = { name: 'Jij', me: true, shirt: '#f28c28', shorts: '#2f7bff', hair: '#6b4226', skin: '#f3c9a5', shoe: '#ffffff' };
export const RIVALS = [
  { name: 'Sem', shirt: '#18a558', shorts: '#1d2b3a', hair: '#e8b04a', skin: '#f7d7bd', shoe: '#ffd23f' },
  { name: 'Noor', shirt: '#b05ce8', shorts: '#2a2230', hair: '#1d1d1d', skin: '#d9a071', shoe: '#ff6fae', longHair: true },
  { name: 'Daan', shirt: '#e8443a', shorts: '#f2f2f2', hair: '#a3522a', skin: '#8d5a3b', shoe: '#46b84f' }
];

// One leg through a stride of two steps: [part of the stride, hip, knee]. At 0 the foot comes down in front, until
// PUSH_OFF it pushes the ground away, then the heel swings up to the bottom and the knee comes up high in front.
const PUSH_OFF = 0.24;
const SPRINT = [[0, 0.5, 0.3], [0.12, 0.2, 0.42], [PUSH_OFF, -0.5, 0.15], [0.38, -0.5, 1.15], [0.54, 0.15, 2.1], [0.68, 1.0, 1.95], [0.79, 1.35, 1.5], [0.9, 1.02, 0.65]];
const JOG = [[0, 0.38, 0.25], [0.12, 0.13, 0.42], [PUSH_OFF, -0.36, 0.2], [0.38, -0.34, 0.95], [0.54, 0.1, 1.5], [0.68, 0.6, 1.3], [0.79, 0.78, 0.95], [0.9, 0.64, 0.45]];

/** A smooth line through the keys, which go round and round; column 1 is the hip, 2 the knee */
function along(keys, u, column) {
  const n = keys.length;
  const key = (i) => {
    const round = Math.floor(i / n);
    const k = keys[i - round * n];
    return [k[0] + round, k[column]];
  };
  let i = n - 1;
  while (keys[i][0] > u) i--;
  const [[t0, v0], [t1, v1], [t2, v2], [t3, v3]] = [key(i - 1), key(i), key(i + 1), key(i + 2)];
  const d = t2 - t1;
  const k = (u - t1) / d;
  const m1 = ((v2 - v0) / (t2 - t0)) * d;
  const m2 = ((v3 - v1) / (t3 - t1)) * d;
  const kk = k * k;
  const kkk = kk * k;
  return (2 * kkk - 3 * kk + 1) * v1 + (kkk - 2 * kk + k) * m1 + (3 * kk - 2 * kkk) * v2 + (kkk - kk) * m2;
}

function runLeg(u, effort) {
  const at = (column) => along(JOG, u, column) * (1 - effort) + along(SPRINT, u, column) * effort;
  return { hip: at(1), knee: Math.max(0, at(2)) };
}

/** How far under the hip the ankle and the toes of a leg are */
function reach({ hip, knee }) {
  const shin = hip - knee;
  const ankle = Math.cos(hip) * THIGH + Math.cos(shin) * SHIN + SOLE;
  return { ankle, toes: ankle - Math.sin(shin) * 0.14 };
}

/** How fast the phase of runPose goes (radians per second) at v m/s: faster means quicker and longer steps */
export const runRate = (v) => (v * Math.PI * 2) / (2.2 + 0.12 * v);

/**
 * Running; phase is how far they are in their stride, effort 0 (jogging) to 1 (sprinting). Between two steps both
 * feet are off the ground: that is what makes it running and not walking. drive (0 to 1) leans into the start.
 */
export function runPose(phase, effort, drive = 0) {
  const u = (((phase / (Math.PI * 2)) % 1) + 1) % 1;
  const leg1 = runLeg(u, effort);
  const leg2 = runLeg((u + 0.5) % 1, effort);
  // The height of the hips: over the foot on the ground, or in an arc from the push-off to the next step
  const step = u % 0.5;
  const under = (leg) => Math.max(...Object.values(reach(leg)));
  let height;
  if (step <= PUSH_OFF) height = under(u < 0.5 ? leg1 : leg2);
  else {
    const k = (step - PUSH_OFF) / (0.5 - PUSH_OFF);
    height = under(runLeg(PUSH_OFF, effort)) * (1 - k) + under(runLeg(0, effort)) * k + (0.2 + 0.2 * effort) * k * (1 - k);
  }
  const lift = Math.max(0, height - Math.max(reach(leg1).ankle, reach(leg2).ankle));
  // The arms go against the legs: the hand up to the chin in front, the elbow high behind
  const swing = Math.cos((u - 0.79) * Math.PI * 2);
  const size = 0.6 + 0.45 * effort;
  return {
    lean: 0.1 + 0.16 * effort + 0.4 * drive,
    hip1: leg1.hip, knee1: leg1.knee, hip2: leg2.hip, knee2: leg2.knee,
    arm1: -0.1 - swing * size, elbow1: 1.65 - 0.35 * swing, arm2: -0.1 + swing * size, elbow2: 1.65 + 0.35 * swing,
    lift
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
  const low = pose.seat ? pose.seat : Math.max(leg1.foot[1], leg2.foot[1]) + SOLE;
  const neck = [Math.sin(pose.lean) * TORSO, -Math.cos(pose.lean) * TORSO];
  const shoulder = [neck[0] * 0.88, neck[1] * 0.88];
  const arm = (a, e) => {
    const elbow = go(shoulder, a, UPPER);
    return { elbow, hand: go(elbow, a + e, FORE) };
  };
  return { leg1, leg2, neck, shoulder, arm1: arm(pose.arm1, pose.elbow1), arm2: arm(pose.arm2, pose.elbow2), y: -low - lift - (pose.lift || 0) };
}

/** Where the front hand is, above the ground under the athlete: { x, y } */
export function handOf(pose, lift = 0) {
  const s = skeleton(pose, lift);
  return { x: s.arm1.hand[0], y: s.arm1.hand[1] + s.y };
}

export function drawAthlete(ctx, look, pose, { lift = 0, happy = false } = {}) {
  const s = skeleton(pose, lift);
  const high = lift + (pose.lift || 0);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath();
  ctx.ellipse(0, 0, Math.max(0.2, 0.42 - high * 0.12), 0.09, 0, 0, Math.PI * 2);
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
