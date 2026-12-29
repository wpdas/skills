// A mascot that looks, blinks, sleeps, thinks and talks. No dependencies, nothing about one mascot or one project: how
// it is drawn is given to it. Copy it into the project and port it to its language and framework.

// ---------------------------------------------------------------- how it moves: numbers only, no browser

/** The face of each mood. */
export const moods = {
  attentive: { open: 1, arc: 0.6, smile: 1, mouthWidth: 0.16, glow: 1 },
  happy: { open: 0, arc: 1, smile: 1.5, mouthWidth: 0.18, glow: 1.18 },
  thinking: { open: 0.82, arc: 0.3, smile: 0.05, mouthWidth: 0.075, glow: 1 },
  talking: { open: 1, arc: 0.6, smile: 1.1, mouthWidth: 0.15, glow: 1.1 },
  asleep: { open: 0, arc: -0.55, smile: 0.45, mouthWidth: 0.07, glow: 0.42 },
};

/** A mood with nothing moving: for who asked for less motion, and for pictures. */
export function stillFrame(mood = 'attentive') {
  const roll = mood === 'asleep' ? 0.17 : mood === 'thinking' ? 0.1 : 0;
  return { time: 3, yaw: 0, pitch: 0, roll, squash: 1, lookX: 0, lookY: 0, lift: 0, ...moods[mood] };
}

const JUMP = 0.62;
const BLINK = 0.17;

/** The numbers of each frame, from a mood and a gaze. `random` can be fixed, for tests. */
export function createMotion(random = Math.random) {
  const frame = { ...stillFrame(), time: 0 };
  const speed = { lookX: 0, lookY: 0, yaw: 0, pitch: 0, roll: 0 };
  let { open, glow } = frame;
  let jumpedAt = -10, blinkedAt = -10, nextBlink = 2, nextWander = 1.5;
  let wandering = { x: 0, y: 0 };

  const spring = (key, to, stiffness, damping, dt) => {
    speed[key] += ((to - frame[key]) * stiffness - speed[key] * damping) * dt;
    frame[key] += speed[key] * dt;
  };
  const gazeOf = (mood, gaze) => {
    if (mood === 'thinking') return { x: 0.55 * Math.sin(frame.time * 1.7), y: 0.85 };
    if (mood === 'asleep') return { x: 0, y: -0.55 };
    return gaze ?? wandering;
  };

  return {
    jump: () => { jumpedAt = frame.time; },
    /** Something is under way that fewer frames a second would show. */
    isBusy: () => frame.time - jumpedAt < 1 || frame.time - blinkedAt < 0.3 || Math.abs(speed.yaw) + Math.abs(speed.pitch) > 0.05,
    step(seconds, mood, gaze = null) {
      const dt = Math.min(Math.max(seconds, 0), 0.04); // a long wait, as a hidden tab, does not throw the springs away
      frame.time += dt;
      const { time } = frame;
      const face = moods[mood];
      if (time > nextWander) {
        wandering = random() < 0.4 ? { x: 0, y: 0 } : { x: random() * 1.3 - 0.65, y: random() * 0.8 - 0.4 };
        nextWander = time + 1.4 + random() * 2.6;
      }
      // The eyes arrive first and the head follows: this is what makes it look alive.
      const { x, y } = gazeOf(mood, gaze);
      spring('lookX', x, 190, 24, dt);
      spring('lookY', y, 190, 24, dt);
      spring('yaw', x * 0.46, 60, 12, dt);
      spring('pitch', -y * 0.36, 60, 12, dt);
      const lean = { attentive: -x * 0.05, talking: -x * 0.05, happy: 0.07 * Math.sin(time * 2.2), thinking: 0.1, asleep: 0.17 };
      spring('roll', lean[mood], 60, 11, dt);

      if (time > nextBlink) { blinkedAt = time; nextBlink = time + 2.2 + random() * 3.8; }
      const blink = (time - blinkedAt) / BLINK;
      open += (face.open - open) * Math.min(1, dt * 13);
      frame.open = open * (blink < 1 ? 0.12 + 0.88 * Math.abs(blink * 2 - 1) : 1);
      const soften = Math.min(1, dt * 9);
      frame.arc += (face.arc - frame.arc) * soften;
      frame.mouthWidth += (face.mouthWidth - frame.mouthWidth) * soften;
      glow += (face.glow - glow) * soften;
      frame.glow = glow * (1 + (mood === 'thinking' ? 0.16 * Math.sin(time * 5) : 0.05 * Math.sin(time * 1.6)));
      const speech = mood === 'talking' ? 0.45 * Math.sin(time * 15) * Math.sin(time * 4.3) : 0;
      frame.smile += (face.smile + speech - frame.smile) * Math.min(1, dt * 18);

      const since = time - jumpedAt;
      const height = since < JUMP ? Math.sin((since / JUMP) * Math.PI) : 0;
      const landing = since > 0.5 && since < 0.78 ? Math.sin(((since - 0.5) / 0.28) * Math.PI) : 0;
      const crouch = since < 0.16 ? Math.sin((since / 0.16) * Math.PI) : 0;
      const breath = 0.012 * Math.sin(time * (mood === 'asleep' ? 1.3 : 2.1));
      frame.squash = 1 + breath + (crouch > 0 ? -0.1 * crouch : landing > 0 ? -0.07 * landing : height * 0.05);
      frame.lift = height * 8.5 - Math.sin(time * 1.6) * (mood === 'asleep' ? 0.5 : 1.2); // per cent of its size
      return frame;
    },
  };
}

/** Where to look, from the middle of the mascot to a point of the window. y is up. */
export function gazeTowards(from, to) {
  const dx = to.x - from.x, dy = from.y - to.y, distance = Math.hypot(dx, dy) || 1, amount = Math.min(distance / 260, 1);
  return { x: (dx / distance) * amount, y: (dy / distance) * amount };
}

/** In milliseconds. */
export const sleepsAfter = { leaving: 5_000, idle: 30_000, idleOnTouch: 20_000 };
export function fallsAsleep({ now, lastActivity, leftAt, touch }) {
  if (leftAt !== null && now - leftAt > sleepsAfter.leaving) return true;
  return now - lastActivity > (touch ? sleepsAfter.idleOnTouch : sleepsAfter.idle);
}

// ---------------------------------------------------------------- how it is drawn: one of the two

const UNIFORMS = {
  uTime: 'time', uYaw: 'yaw', uPitch: 'pitch', uRoll: 'roll', uSquash: 'squash', uOpen: 'open', uArc: 'arc',
  uSmile: 'smile', uMouthWidth: 'mouthWidth', uGlow: 'glow',
};

/** From a fragment shader, in three dimensions. Null with no WebGL 2. */
export function shaderRenderer(fragmentShader) {
  return (holder, side) => {
    const canvas = document.createElement('canvas'); // a new one each time: one whose context was let go gives no other
    canvas.width = canvas.height = side;
    canvas.style.cssText = 'display:block;width:100%;height:100%';
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
    if (!gl) return null;
    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 c=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(c*2.-1.,0.,1.);}'],
      [gl.FRAGMENT_SHADER, fragmentShader],
    ]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    const inBackground = gl.getExtension('KHR_parallel_shader_compile') !== null;
    let state = 'building';
    const places = {};
    const place = name => (places[name] ??= gl.getUniformLocation(program, name));
    holder.append(canvas);
    return {
      element: canvas,
      state() {
        if (gl.isContextLost()) state = 'failed';
        if (state !== 'building' || (inBackground && !gl.getProgramParameter(program, 0x91b1))) return state;
        state = gl.getProgramParameter(program, gl.LINK_STATUS) ? 'ready' : 'failed';
        if (state === 'ready') gl.useProgram(program);
        else console.error('mascot:', ...gl.getAttachedShaders(program).map(shader => gl.getShaderInfoLog(shader)), gl.getProgramInfoLog(program));
        return state;
      },
      draw(frame) {
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(place('uRes'), canvas.width, canvas.height);
        gl.uniform2f(place('uLook'), frame.lookX, frame.lookY);
        for (const name in UNIFORMS) gl.uniform1f(place(name), frame[UNIFORMS[name]]);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
      dispose() { gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); },
    };
  };
}

/** From a picture of each mood, `{ attentive, happy, thinking, talking, asleep }`: tilted, not turned. The eyes do not move. */
export function pictureRenderer(pictures) {
  return holder => {
    const stack = document.createElement('span');
    stack.style.cssText = 'display:block;position:relative;width:100%;height:100%';
    const images = Object.fromEntries(Object.entries(pictures).map(([mood, src]) => {
      const image = new Image();
      image.src = src;
      image.alt = '';
      image.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;opacity:0;transition:opacity .18s';
      stack.append(image);
      return [mood, image];
    }));
    holder.append(stack);
    let failed = false;
    images.attentive.addEventListener('error', () => { failed = true; });
    return {
      element: stack,
      state: () => (failed ? 'failed' : images.attentive.complete && images.attentive.naturalWidth ? 'ready' : 'building'),
      draw(frame, mood) {
        const shown = images[mood] ?? images.attentive;
        for (const image of Object.values(images)) image.style.opacity = image === shown ? 1 : 0;
        const degrees = value => `${((value * 180) / Math.PI).toFixed(2)}deg`;
        shown.parentElement.style.transform =
          `perspective(600px) rotateY(${degrees(frame.yaw * 0.6)}) rotateX(${degrees(frame.pitch * 0.6)}) rotate(${degrees(frame.roll)}) scaleY(${frame.squash.toFixed(3)})`;
      },
      dispose: () => stack.remove(),
    };
  };
}

// ---------------------------------------------------------------- the mascot in a page

/** Frames a second. At rest and asleep it spends less battery, and some seconds after falling asleep nothing is drawn. */
const PACE = { busy: 60, resting: 30, asleep: 15 };
const DRAWS_ASLEEP_FOR = 12_000;
const TOO_SLOW = { frames: 45, average: 70 };

/**
 * Puts the mascot in `holder`, which has its size and is `position: relative`. `renderer` is one of the two above, `still`
 * the picture shown until it is drawn and where it cannot be, `drawnAt` the largest side it is shown at, in CSS pixels.
 * It only decorates: what `holder` is in (a button) says what it is for.
 */
export function createMascot(holder, { renderer: create, still, drawnAt = 160, mood = 'attentive', restingGaze = null, onLive, onSleep }) {
  holder.setAttribute('aria-hidden', 'true');
  const picture = still ? Object.assign(new Image(), { src: still, alt: '' }) : null;
  if (picture) {
    picture.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
    holder.append(picture);
  }
  const place = document.createElement('span');
  place.style.cssText = 'position:absolute;inset:0;visibility:hidden';
  holder.append(place);
  const snore = Object.assign(document.createElement('span'), { className: 'mascot-snore', hidden: true, innerHTML: '<i>z</i><i>z</i><i>Z</i>' });
  holder.append(snore);

  const drawing = create(place, Math.round(drawnAt * Math.min(devicePixelRatio || 1, 2)));
  const lessMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const touch = matchMedia('(hover: none)').matches;
  const motion = createMotion();
  let request = 0, over = !drawing, live = false, sleeping = false, sleptAt = 0;
  let lastFrame = performance.now(), lastDrawn = 0, lastActivity = lastFrame, leftAt = null, pointer = null;
  let shownMood = mood, slow = { frames: 0, total: 0 };

  const setAsleep = value => {
    if (sleeping === value) return;
    sleeping = value;
    snore.hidden = !value;
    onSleep?.(value);
  };
  const stop = () => { cancelAnimationFrame(request); request = 0; };
  const fail = () => { // the picture takes its place, for good
    over = true;
    stop();
    setAsleep(false);
    place.style.visibility = 'hidden';
    if (picture) picture.hidden = false;
  };
  const run = () => {
    if (request || over) return;
    lastFrame = performance.now();
    request = requestAnimationFrame(tick);
  };
  function tick(now) {
    request = requestAnimationFrame(tick);
    const state = drawing.state();
    if (state === 'building') return;
    if (state === 'failed') return fail();
    const elapsed = now - lastFrame;
    lastFrame = now;
    if (elapsed < 500 && ++slow.frames && (slow.total += elapsed) && slow.frames === TOO_SLOW.frames) {
      if (slow.total / slow.frames > TOO_SLOW.average) return fail();
      slow = { frames: 0, total: 0 };
    }
    if (lessMotion.matches) {
      drawing.draw(stillFrame(mood), mood);
      place.style.transform = '';
      stop();
    } else {
      const sleeps = mood === 'attentive' && fallsAsleep({ now, lastActivity, leftAt, touch });
      if (sleeps !== sleeping) {
        if (sleeps) sleptAt = now; else motion.jump();
        setAsleep(sleeps);
      }
      if (mood !== shownMood) {
        if (mood === 'happy' || mood === 'talking') motion.jump();
        shownMood = mood;
      }
      const busy = mood === 'thinking' || mood === 'talking' || now - lastActivity < 1000 || motion.isBusy();
      if (now - lastDrawn < 1000 / (sleeping ? PACE.asleep : busy ? PACE.busy : PACE.resting) - 8) return;
      const seconds = (now - lastDrawn) / 1000;
      lastDrawn = now;
      let gaze = restingGaze;
      if (pointer && (!touch || now - lastActivity < 2500)) {
        const box = holder.getBoundingClientRect();
        gaze = gazeTowards({ x: box.left + box.width / 2, y: box.top + box.height / 2 }, pointer);
      }
      const felt = sleeping ? 'asleep' : mood;
      const steps = Math.min(Math.ceil(seconds / 0.04), 3);
      let frame;
      for (let step = 0; step < steps; step++) frame = motion.step(seconds / steps, felt, gaze);
      drawing.draw(frame, felt);
      place.style.transform = `translateY(${(-frame.lift).toFixed(2)}%)`;
      if (sleeping && now - sleptAt > DRAWS_ASLEEP_FOR) stop();
    }
    if (!live) {
      live = true;
      place.style.visibility = '';
      if (picture) picture.hidden = true;
      onLive?.();
    }
  }

  const active = () => { lastActivity = performance.now(); leftAt = null; run(); };
  const follow = event => { pointer = { x: event.clientX, y: event.clientY }; active(); };
  const leave = () => { pointer = null; leftAt = performance.now(); };
  const until = new AbortController();
  const on = (target, type, listener, options) => target.addEventListener(type, listener, { signal: until.signal, passive: true, ...options });
  on(window, 'pointermove', follow);
  on(window, 'pointerdown', follow);
  on(window, 'scroll', active, { capture: true });
  on(window, 'keydown', active);
  on(window, 'focus', active);
  on(window, 'blur', leave);
  on(document.documentElement, 'mouseleave', leave);
  on(lessMotion, 'change', run);
  if (drawing) on(drawing.element, 'webglcontextlost', fail);
  run();

  return {
    setMood(next) { mood = next; run(); },
    setRestingGaze(next) { restingGaze = next; run(); },
    jump() { motion.jump(); active(); },
    destroy() { over = true; stop(); until.abort(); drawing?.dispose(); place.remove(); picture?.remove(); snore.remove(); },
  };
}

/**
 * The mood for where a chat is: `{ isOpen, status }`, with `status` "idle", "waiting" or "answered". It talks for a while once an
 * answer comes. One that failed goes from "waiting" to "idle": there is nothing to tell.
 */
export function chatMood(setMood, talksFor = 4_000) {
  let before = 'idle', timer = 0, isTalking = false, last = { isOpen: false, status: 'idle' };
  const tell = () => setMood(!last.isOpen ? 'attentive' : last.status === 'waiting' ? 'thinking' : isTalking ? 'talking' : 'happy');
  return function update(chat) {
    last = chat;
    if (chat.status !== before) {
      clearTimeout(timer);
      isTalking = before === 'waiting' && chat.status === 'answered';
      if (isTalking) timer = setTimeout(() => { isTalking = false; tell(); }, talksFor);
      before = chat.status;
    }
    tell();
  };
}

/**
 * Keeps `button` (with the mascot in `figure`) at `home`, a reserved place at the top of the page, and in the corner once that
 * is out of sight, or while `setAway(true)`, as with the chat open. `button` gets `data-at="home"` or "corner"; the CSS says where
 * the corner is. Only the change is animated: following the scroll shakes on phones, where it does not wait for scripts.
 */
export function placeMascot(button, figure, home, { hiddenAbove = 40, ready = () => true } = {}) {
  let away = false, inSight = true;
  const measure = () => {
    const box = home.getBoundingClientRect();
    home.dataset.side = box.width;
    if (button.dataset.at === 'home') settle(box);
    return box;
  };
  const settle = box => Object.assign(button.style, { position: 'absolute', left: `${box.left + scrollX}px`, top: `${box.top + scrollY}px` });
  const move = (animated = true) => {
    const at = inSight && !away ? 'home' : 'corner';
    if (button.dataset.at === at) return;
    const from = figure.getBoundingClientRect();
    button.dataset.at = at;
    if (at === 'home') settle(home.getBoundingClientRect());
    else Object.assign(button.style, { position: '', left: '', top: '' });
    if (!animated || !ready() || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const to = figure.getBoundingClientRect();
    const x = from.left + from.width / 2 - to.left - to.width / 2, y = from.top + from.height / 2 - to.top - to.height / 2;
    figure.animate([{ transform: `translate(${x}px, ${y}px) scale(${from.width / to.width})` }, { transform: 'none' }],
      { duration: 750, easing: 'cubic-bezier(0.3, 1.25, 0.5, 1)' });
  };
  // Now, and not when an observer answers: Safari may draw the mascot before that, and it would be born in the corner and
  // fly to the top as the page opens.
  const box = measure();
  inSight = box.top + box.height / 2 > hiddenAbove;
  move(false);
  const sizes = new ResizeObserver(measure);
  sizes.observe(document.body);
  sizes.observe(home);
  const sight = new IntersectionObserver(([entry]) => { inSight = entry.isIntersecting; move(); }, { rootMargin: `-${hiddenAbove}px 0px 0px`, threshold: 0.5 });
  sight.observe(home);
  return {
    setAway(value) { away = value; move(); },
    destroy() { sizes.disconnect(); sight.disconnect(); },
  };
}
