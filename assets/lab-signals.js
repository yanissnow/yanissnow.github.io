(() => {
  'use strict';

  const panel = document.querySelector('[data-lab-signals]');
  const stage = panel?.querySelector('.signals-stage');
  const canvas = stage?.querySelector('canvas');
  const context = canvas?.getContext('2d');
  if (!context) return;

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const toggle = panel.querySelector('[data-signal-motion]');
  const hint = panel.querySelector('.signals-hint');
  const tau = 2 * Math.PI;
  const pointer = { x: 0, y: 0 };
  const target = { x: 0, y: 0 };
  const signals = [
    { color: '#ffd0a1', phase: 3.58, tilt: -.33, height: .39 },
    { color: '#97bfff', phase: 5.74, tilt: .51, height: .36 },
    { color: '#92e5d8', phase: .48, tilt: -.6, height: .46 },
  ];
  let seed = 961;
  let width = 1;
  let height = 1;
  let ratio = 1;
  let time = 0;
  let previousFrame = 0;
  let frameId = 0;
  let visible = true;
  let paused = false;
  let activeSignal = -1;
  let backdrop;

  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  const stars = Array.from({ length: 188 }, () => ({
    x: random(), y: random(), phase: random() * tau,
    size: .42 + random() ** 4 * 1.25, depth: .2 + random() * .8,
  }));
  const dust = Array.from({ length: 670 }, () => ({
    angle: random() * tau, distance: 1.03 + random() ** 1.55 * 1.5,
    opacity: .18 + random() * .72, size: .55 + random() ** 3 * 1.6,
    offset: (random() - .5) * .23,
  }));

  function orbitPoint(a, radius, heightRatio, tilt) {
    const x = Math.cos(a) * radius;
    const y = Math.sin(a) * radius * heightRatio;
    const cos = Math.cos(tilt);
    const sin = Math.sin(tilt);
    return [x * cos - y * sin, x * sin + y * cos];
  }

  function glow(x, y, size, color) {
    const gradient = context.createRadialGradient(x, y, 0, x, y, size);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, 'transparent');
    context.fillStyle = gradient;
    context.fillRect(x - size, y - size, size * 2, size * 2);
  }

  function drawDust(radius, front) {
    context.save();
    context.globalCompositeOperation = 'screen';
    for (const particle of dust) {
      const angle = particle.angle + time * .095 / particle.distance ** 1.4;
      if ((Math.sin(angle) > 0) !== front) continue;
      const [x, y] = orbitPoint(angle, radius * particle.distance, .26, -.16);
      const hot = particle.distance < 1.36;
      context.globalAlpha = particle.opacity * (hot ? .65 : .32);
      context.fillStyle = hot ? '#ffdfa7' : '#c47b50';
      context.fillRect(x, y + particle.offset * radius, particle.size, particle.size * .65);
    }
    context.restore();
  }

  function drawLens(radius) {
    context.save();
    context.globalCompositeOperation = 'screen';
    glow(0, -.4 * radius, radius * 1.85, '#b2673c55');
    for (let band = 0; band < 9; band++) {
      const spread = .89 + band * .055;
      const light = context.createLinearGradient(-radius, -radius * .2, radius * .7, -radius);
      light.addColorStop(0, '#82482a08');
      light.addColorStop(.28, '#e68b49b0');
      light.addColorStop(.66, '#ffd6a1d9');
      light.addColorStop(1, '#d8864a0c');
      context.beginPath();
      context.moveTo(-radius * 1.61 * spread, radius * .03);
      context.bezierCurveTo(-radius * .85 * spread, -radius * 1.55 * spread,
        radius * 1.03 * spread, -radius * 1.77 * spread, radius * 1.82 * spread, -radius * .33);
      context.strokeStyle = light;
      context.lineWidth = band % 3 === 0 ? 1.8 : .7;
      context.globalAlpha = .31 + Math.sin(time * .48 + band * .26) * .07;
      context.stroke();
    }
    context.restore();
  }

  function drawHorizon(radius) {
    const edge = context.createRadialGradient(0, 0, radius * .73, 0, 0, radius * 1.38);
    edge.addColorStop(0, '#05060e');
    edge.addColorStop(.31, '#05060e');
    edge.addColorStop(.40, '#24172a');
    edge.addColorStop(.44, '#a6674d');
    edge.addColorStop(.46, '#ffddb2');
    edge.addColorStop(.50, '#db90617d');
    edge.addColorStop(.63, '#a8523722');
    edge.addColorStop(1, 'transparent');
    context.fillStyle = edge;
    context.fillRect(-radius * 1.4, -radius * 1.4, radius * 2.8, radius * 2.8);
  }

  function drawSignals(radius, below) {
    signals.forEach((signal, index) => {
      const distance = radius * (2.21 + index * .14);
      const angle = signal.phase + time * (.086 + index * .017);
      const selected = activeSignal === index;
      if (below) {
        context.save();
        context.setLineDash([3, 5]);
        context.globalAlpha = selected ? .67 : .24;
        context.lineWidth = selected ? 1.2 : .78;
        context.strokeStyle = signal.color;
        context.beginPath();
        context.ellipse(0, 0, distance, distance * signal.height, signal.tilt, 0, tau);
        context.stroke();
        context.restore();
        return;
      }
      const [x, y] = orbitPoint(angle, distance, signal.height, signal.tilt);
      context.save();
      context.globalAlpha = selected ? 1 : .76;
      glow(x, y, selected ? 24 : 13, signal.color + '64');
      context.strokeStyle = signal.color;
      context.lineWidth = selected ? 1.7 : 1;
      context.strokeRect(x - 3.1, y - 3.1, 6.2, 6.2);
      context.fillStyle = '#e9ffff';
      context.fillRect(x - 1, y - 1, 2, 2);
      context.restore();
    });
  }

  function render() {
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.fillStyle = backdrop;
    context.fillRect(0, 0, width, height);
    for (const star of stars) {
      const x = star.x * width - pointer.x * star.depth * 18;
      const y = star.y * height - pointer.y * star.depth * 12;
      context.fillStyle = star.depth > .57 ? '#bbdde8' : '#fff2d1';
      context.globalAlpha = (.36 + Math.sin(star.phase + time * .95) * .18) * star.depth;
      context.fillRect(x, y, star.size, star.size);
    }
    context.globalAlpha = 1;
    const radius = Math.min(width * .167, height * .233);
    context.save();
    context.translate(width * .51 + pointer.x * 19, height * .49 + pointer.y * 12);
    glow(0, 0, radius * 2.9, '#296b8436');
    drawSignals(radius, true);
    drawDust(radius, false);
    drawLens(radius);
    drawHorizon(radius);
    drawDust(radius, true);
    drawSignals(radius, false);
    context.restore();
  }

  function resize() {
    width = Math.max(1, stage.clientWidth);
    height = Math.max(1, stage.clientHeight);
    ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    backdrop = context.createLinearGradient(0, 0, width, height);
    backdrop.addColorStop(0, '#050816');
    backdrop.addColorStop(.57, '#102338');
    backdrop.addColorStop(1, '#050918');
    render();
  }

  function canAnimate() {
    return visible && !document.hidden && !paused && !motion.matches;
  }

  function tick(now) {
    const dt = previousFrame ? Math.min((now - previousFrame) / 1000, .05) : 0;
    previousFrame = now;
    time += dt;
    const ease = 1 - Math.exp(-dt * 7);
    pointer.x += (target.x - pointer.x) * ease;
    pointer.y += (target.y - pointer.y) * ease;
    render();
    frameId = requestAnimationFrame(tick);
  }

  function updateMotion() {
    if (canAnimate() && !frameId) {
      frameId = requestAnimationFrame(tick);
    } else if (!canAnimate() && frameId) {
      cancelAnimationFrame(frameId);
      previousFrame = 0;
      frameId = 0;
    }
    toggle.hidden = motion.matches;
    toggle.textContent = paused ? 'Play motion' : 'Pause motion';
    hint.hidden = paused || motion.matches;
  }

  function pointAt(x, y) {
    target.x = x;
    target.y = y;
    if (!canAnimate()) render();
  }

  stage.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch' || motion.matches || paused) return;
    const bounds = stage.getBoundingClientRect();
    pointAt((event.clientX - bounds.left) / bounds.width * 2 - 1,
      (event.clientY - bounds.top) / bounds.height * 2 - 1);
  }, { passive: true });
  stage.addEventListener('pointerleave', () => pointAt(0, 0));
  panel.querySelectorAll('[data-signal]').forEach((link, index) => {
    const show = () => { activeSignal = index; pointAt(index - 1, .25); };
    const reset = () => { activeSignal = -1; pointAt(0, 0); };
    link.addEventListener('pointerenter', show);
    link.addEventListener('pointerleave', reset);
    link.addEventListener('focus', show);
    link.addEventListener('blur', reset);
  });
  toggle.addEventListener('click', () => { paused = !paused; updateMotion(); });
  motion.addEventListener('change', updateMotion);
  document.addEventListener('visibilitychange', updateMotion);
  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    updateMotion();
  }).observe(stage);
  resize();
  updateMotion();
})();
