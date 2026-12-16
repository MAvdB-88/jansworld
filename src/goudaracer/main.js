/**
 * GoudaRacer placeholder: a cheese car on an endless road. Drag a finger (or use the arrow keys) to
 * steer. The real game will replace this.
 */

const canvas = document.getElementById('track');
const ctx = canvas.getContext('2d');

let width = 0;
let height = 0;

function resize() {
  const dpr = window.devicePixelRatio || 1;
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

const SPEED = 420; // pixels per second the road scrolls
const STEER_SPEED = 700; // pixels per second the car moves sideways

const car = { x: width / 2, tilt: 0 };
let targetX = null; // where the finger is, or null
const keys = { left: false, right: false };
let distance = 0;

function road() {
  const w = Math.min(width * 0.8, 520);
  return { left: (width - w) / 2, width: w };
}

// Steering with a finger or mouse: the car drives towards the pointer
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  targetX = e.clientX;
});
canvas.addEventListener('pointermove', (e) => {
  if (targetX !== null) targetX = e.clientX;
});
const release = () => { targetX = null; };
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);

window.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft') keys.left = true;
  if (e.key === 'ArrowRight') keys.right = true;
});
window.addEventListener('keyup', (e) => {
  if (e.key === 'ArrowLeft') keys.left = false;
  if (e.key === 'ArrowRight') keys.right = false;
});

function update(dt) {
  distance += SPEED * dt;

  let dir = 0;
  if (keys.left) dir -= 1;
  if (keys.right) dir += 1;
  if (dir === 0 && targetX !== null) {
    const diff = targetX - car.x;
    if (Math.abs(diff) > 4) dir = Math.sign(diff) * Math.min(1, Math.abs(diff) / 60);
  }
  car.x += dir * STEER_SPEED * dt;
  car.tilt += (dir * 0.25 - car.tilt) * Math.min(1, dt * 10);

  const r = road();
  const half = carSize().w / 2;
  car.x = Math.max(r.left + half, Math.min(r.left + r.width - half, car.x));
}

function carSize() {
  const w = Math.min(road().width * 0.22, 90);
  return { w, h: w * 1.6 };
}

function drawRoad() {
  const r = road();
  ctx.fillStyle = '#3a8f3a';
  ctx.fillRect(0, 0, width, height);

  // Cheese wedges along the roadside, scrolling past
  const spacing = 220;
  const offset = distance % spacing;
  ctx.font = '40px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let y = -spacing + offset; y < height + spacing; y += spacing) {
    ctx.fillText('🧀', r.left / 2, y);
    ctx.fillText('🌷', r.left + r.width + r.left / 2, y + spacing / 2);
  }

  ctx.fillStyle = '#555c66';
  ctx.fillRect(r.left, 0, r.width, height);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(r.left, 0, 6, height);
  ctx.fillRect(r.left + r.width - 6, 0, 6, height);

  // Dashed centre line
  const dash = 60;
  const gap = 50;
  const dashOffset = distance % (dash + gap);
  ctx.fillStyle = '#f7e8a0';
  for (let y = -dash - gap + dashOffset; y < height; y += dash + gap) {
    ctx.fillRect(width / 2 - 4, y, 8, dash);
  }
}

function roundedRect(x, y, w, h, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawCar() {
  const { w, h } = carSize();
  const y = height - h - Math.max(40, height * 0.08);

  ctx.save();
  ctx.translate(car.x, y + h / 2);
  ctx.rotate(car.tilt);

  // Wheels
  ctx.fillStyle = '#222222';
  const wheelW = w * 0.2;
  const wheelH = h * 0.22;
  for (const [wx, wy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    ctx.fillRect(wx * (w / 2 + wheelW * 0.1) - wheelW / 2, wy * h * 0.3 - wheelH / 2, wheelW, wheelH);
  }

  // Cheese body with holes
  roundedRect(-w / 2, -h / 2, w, h, w * 0.3);
  ctx.fillStyle = '#f7c948';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#c98a1a';
  ctx.stroke();

  ctx.fillStyle = '#d9a62e';
  for (const [hx, hy, hr] of [[-0.2, -0.25, 0.12], [0.22, -0.05, 0.09], [-0.1, 0.25, 0.1], [0.2, 0.32, 0.06]]) {
    ctx.beginPath();
    ctx.arc(hx * w, hy * h, hr * w, 0, Math.PI * 2);
    ctx.fill();
  }

  // Windscreen
  ctx.fillStyle = 'rgba(80, 140, 200, 0.85)';
  roundedRect(-w * 0.3, -h * 0.42, w * 0.6, h * 0.14, 6);
  ctx.fill();

  ctx.restore();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  drawRoad();
  drawCar();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
