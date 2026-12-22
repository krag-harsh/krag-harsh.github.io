/* Emotion figure: a body made of dots that gestures in different emotions.
   To change emotion the dots scatter into random noise, then travel in straight lines from the noise to the new pose,
   which is the idea behind flow matching. The gestures are animated by hand here; they are not output of EMODY Flow.
   No dependencies. Units are metres: x to the side, y up, z towards the viewer. */
(function () {
  const root = document.getElementById("emotion-figure");
  if (!root || !("IntersectionObserver" in window)) return;

  const canvas = root.querySelector("canvas");
  const context = canvas.getContext("2d");
  const label = root.querySelector(".emotion-name");
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  const { sin, cos, PI, max, min, abs, sqrt } = Math;

  /* ---------- Small vector helpers ---------- */
  const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
  const sub = (a, b) => add(a, b, -1);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = (a) => add([0, 0, 0], a, 1 / (sqrt(dot(a, a)) || 1));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => {
    const x = min(max(t, 0), 1);
    return x * x * (3 - 2 * x);
  };

  /* ---------- Emotions: each returns the body's controls at time t (seconds) ----------
     Hands and feet are target positions for the left (side = -1) and right (side = 1) limbs. */
  const emotions = {
    neutral: (t) => ({
      turn: 0.35 + 0.08 * sin(t * 0.7),
      hips: [0.02 * sin(t * 0.9), -0.015, 0],
      lean: 0.03,
      tilt: 0.02 * sin(t * 0.9),
      nod: 0.05 + 0.05 * sin(t * 1.8),
      hand: (side) => [side * (0.24 + 0.05 * sin(t * 1.5 + side)), 1.08 + 0.08 * sin(t * 1.7 + side * 1.3), 0.3 + 0.05 * sin(t * 1.3 + side)],
      foot: (side) => [side * 0.12, 0, 0],
    }),
    happy: (t) => {
      const hop = 0.09 * max(0, sin(t * 5.2));
      const dip = 0.05 * max(0, -sin(t * 5.2));
      return {
        turn: 0.15 + 0.25 * sin(t * 1.3),
        hips: [0.04 * sin(t * 2.6), hop - dip - 0.02, 0],
        lean: -0.08,
        tilt: 0.09 * sin(t * 2.6),
        nod: -0.15,
        hand: (side) => [side * (0.5 + 0.09 * sin(t * 5.2 + side)), 1.7 + 0.08 * sin(t * 5.2) + hop, 0.12],
        foot: (side) => [side * 0.15, hop, 0],
      };
    },
    sad: (t) => {
      const wipe = smooth(sin(t * 0.8 - 0.6) * 1.6);
      return {
        turn: 0.85 + 0.05 * sin(t * 0.5),
        hips: [0.015 * sin(t * 0.7), -0.045, -0.03],
        lean: 0.34 + 0.03 * sin(t * 1.1),
        tilt: 0.02 * sin(t * 0.7),
        nod: 0.62 + 0.06 * sin(t * 1.1),
        shrug: -0.03,
        hand: (side) => {
          const hanging = [side * 0.18, 0.72, 0.2 + 0.03 * sin(t * 0.7)];
          return side < 0 ? hanging : [mix(hanging[0], 0.05, wipe), mix(hanging[1], 1.45, wipe), mix(hanging[2], 0.42, wipe)];
        },
        foot: (side) => [side * 0.09, 0, side * 0.03],
      };
    },
    angry: (t) => {
      const strike = (side) => Math.pow(0.5 + 0.5 * sin(t * 4.4 + (side > 0 ? 0 : PI * 0.8)), 3);
      return {
        turn: 0.55 + 0.1 * sin(t * 2.2),
        hips: [0.03 * sin(t * 2.2), -0.07, 0.03],
        lean: 0.2 + 0.05 * sin(t * 4.4),
        tilt: 0.04 * sin(t * 2.2),
        nod: 0.05 + 0.1 * sin(t * 4.4),
        shrug: 0.03,
        hand: (side) => [side * 0.3, 1.0 + 0.5 * strike(side), 0.42 - 0.1 * strike(side)],
        foot: (side) => [side * 0.24, 0, side * 0.1],
      };
    },
    surprised: (t) => {
      const jolt = Math.exp(-2.2 * (t % 3.2));
      const shake = 0.012 * sin(t * 19) * (0.3 + jolt);
      return {
        turn: 0.3 + 0.05 * sin(t * 0.9),
        hips: [shake, -0.06 - 0.05 * jolt, -0.06 - 0.05 * jolt],
        lean: -0.16 - 0.12 * jolt,
        tilt: 0,
        nod: -0.12 - 0.1 * jolt,
        shrug: 0.05,
        hand: (side) => [side * (0.27 + 0.18 * jolt) + shake, 1.48 + 0.14 * jolt, 0.16 + 0.06 * jolt],
        foot: (side) => [side * 0.13, 0, side * 0.12],
      };
    },
  };
  const names = Object.keys(emotions);

  /* ---------- Skeleton ---------- */
  /* Middle joint of a two-part limb (elbow or knee), bending towards `bend`; also returns the reachable end point */
  function limb(start, target, upper, lower, bend) {
    const reach = sub(target, start);
    const length = min(max(sqrt(dot(reach, reach)), 0.05), (upper + lower) * 0.995);
    const along = unit(reach);
    const out = unit(add(bend, along, -dot(bend, along)));
    const a = (upper * upper - lower * lower + length * length) / (2 * length);
    const height = sqrt(max(upper * upper - a * a, 0));
    return [add(add(start, along, a), out, height), add(start, along, length)];
  }

  function skeleton(pose) {
    const hips = add([0, 0.93, 0], pose.hips);
    const up = unit([sin(pose.tilt), cos(pose.lean), sin(pose.lean)]);
    const across = unit([cos(pose.tilt), -sin(pose.tilt), 0]);
    const front = cross(across, up);
    const neck = add(hips, up, 0.53);
    const nod = pose.lean + pose.nod;
    const headUp = unit([sin(pose.tilt * 1.6), cos(nod), sin(nod)]);
    const body = { hips, up, across, front, neck, head: add(neck, headUp, 0.17), headUp, sides: [] };

    [-1, 1].forEach((side) => {
      const shoulder = add(add(hips, up, 0.47 + (pose.shrug || 0)), across, side * 0.19);
      const [elbow, wrist] = limb(shoulder, pose.hand(side), 0.28, 0.25, [side * 0.7, -0.6, -0.5]);
      const fingers = add(wrist, unit(sub(wrist, elbow)), 0.13);
      const hip = add(hips, across, side * 0.09);
      const foot = pose.foot(side);
      const [knee, ankle] = limb(hip, add(foot, [0, 0.08, 0]), 0.44, 0.43, [side * 0.15, 0, 1]);
      body.sides.push({ shoulder, elbow, wrist, fingers, hip, knee, ankle, toes: add(ankle, [side * 0.05, -0.05, 0.17]) });
    });
    return body;
  }

  /* ---------- Dots: each knows which body part it sits on ---------- */
  const golden = PI * (3 - sqrt(5));
  const dots = [];
  const scatter = (count, make) => {
    for (let i = 0; i < count; i++) dots.push(make((i + 0.5) / count, i * golden));
  };
  /* Dots on a tube between two joints, getting narrower from r0 to r1 */
  const tube = (count, side, from, to, r0, r1, accent) =>
    scatter(count, (t, angle) => ({
      accent,
      place: (body) => {
        const a = body.sides[side][from];
        const axis = sub(body.sides[side][to], a);
        const u = unit(cross(axis, [0.31, 0.12, 0.94]));
        const v = unit(cross(axis, u));
        const r = mix(r0, r1, t);
        return add(add(add(a, axis, t), u, r * cos(angle)), v, r * sin(angle));
      },
    }));

  scatter(56, (t, angle) => {
    const y = 1 - 2 * t;
    const r = sqrt(1 - y * y);
    return {
      place: (body) => {
        const p = add(add(body.head, body.headUp, y * 0.125), body.across, r * cos(angle) * 0.092);
        return add(p, cross(body.across, body.headUp), r * sin(angle) * 0.1);
      },
    };
  });
  scatter(130, (t, angle) => {
    let width = mix(0.145, 0.12, smooth(t / 0.35)); /* hips to waist, */
    if (t > 0.35) width = mix(0.12, 0.17, smooth((t - 0.35) / 0.45)); /* waist to chest, */
    if (t > 0.8) width = mix(0.17, 0.06, (t - 0.8) / 0.2); /* chest to neck */
    return {
      place: (body) => add(add(add(body.hips, body.up, mix(-0.05, 0.52, t)), body.across, width * cos(angle)), body.front, width * 0.62 * sin(angle)),
    };
  });
  [0, 1].forEach((side) => {
    tube(34, side, "shoulder", "elbow", 0.05, 0.038);
    tube(28, side, "elbow", "wrist", 0.038, 0.026);
    tube(18, side, "wrist", "fingers", 0.036, 0.026, true);
    tube(52, side, "hip", "knee", 0.08, 0.052);
    tube(42, side, "knee", "ankle", 0.052, 0.032);
    tube(14, side, "ankle", "toes", 0.034, 0.03);
  });

  /* Positions of all dots for an emotion at time t, turned a little to the side so that leaning is visible */
  function targets(name, t) {
    const pose = emotions[name](t);
    const body = skeleton(pose);
    const c = cos(pose.turn);
    const s = sin(pose.turn);
    return dots.map((d) => {
      const [x, y, z] = d.place(body);
      return [x * c + z * s, y, z * c - x * s];
    });
  }

  /* ---------- Noise and flow ---------- */
  const gaussian = () => sqrt(-2 * Math.log(1 - Math.random())) * cos(2 * PI * Math.random());
  const noise = () => dots.map(() => [min(max(gaussian() * 0.42, -1.15), 1.15), min(max(1 + gaussian() * 0.4, 0.05), 1.95), gaussian() * 0.2]);
  const blend = (from, to, t) => from.map((p, i) => [mix(p[0], to[i][0], t), mix(p[1], to[i][1], t), mix(p[2], to[i][2], t)]);

  const scatterSeconds = 0.8;
  const flowSeconds = 1.5;
  const holdSeconds = 6;
  let current = names[0];
  let points = noise();
  let start = points;
  let cloud = points;
  let since = scatterSeconds - 0.4; /* the first figure forms straight from noise, shown for a moment */
  let time = 0;

  function show(name) {
    current = name;
    start = points;
    cloud = noise();
    since = 0;
    label.textContent = name;
  }

  const next = () => show(names[(names.indexOf(current) + 1) % names.length]);

  function step(seconds) {
    time += seconds;
    since += seconds;
    if (since > scatterSeconds + flowSeconds + holdSeconds) next();
    if (since < scatterSeconds) points = blend(start, cloud, smooth(since / scatterSeconds));
    else {
      const goal = targets(current, time);
      const t = (since - scatterSeconds) / flowSeconds;
      points = t < 1 ? blend(cloud, goal, smooth(t)) : goal;
    }
  }

  /* ---------- Drawing ---------- */
  let colors = [];
  function readColors() {
    const style = getComputedStyle(document.documentElement);
    colors = ["--global-text-color", "--global-theme-color"].map((name) => style.getPropertyValue(name).trim());
  }

  function draw() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const ratio = min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    }
    const scale = height / 2.12;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    /* Dots at the back of the body are fainter and smaller */
    const middle = points.reduce((sum, p) => sum + p[2], 0) / points.length;
    points.forEach(([x, y, z], i) => {
      const near = min(max(0.6 + (z - middle) * 2, 0), 1);
      context.globalAlpha = mix(0.3, 0.95, near);
      context.fillStyle = colors[dots[i].accent ? 1 : 0];
      context.beginPath();
      context.arc(width / 2 + x * scale, height - (y + 0.04) * scale, scale * mix(0.0065, 0.0105, near), 0, 2 * PI);
      context.fill();
    });
  }

  /* ---------- Running: only while on screen ---------- */
  let frame;
  let last;
  let visible = false;
  let begun = false; /* the first figure waits until most of it is on screen, so that it is seen forming */

  function tick(now) {
    if (begun) step(min((now - last) / 1000, 0.1));
    last = now;
    draw();
    frame = requestAnimationFrame(tick);
  }

  function run() {
    cancelAnimationFrame(frame);
    if (still.matches) {
      points = targets(current, 1.3);
      return draw();
    }
    if (!visible) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  root.addEventListener("click", () => {
    next();
    if (still.matches) run();
  });

  label.textContent = current;
  root.hidden = false;
  readColors();
  new MutationObserver(() => {
    readColors();
    draw();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  still.addEventListener("change", run);
  window.addEventListener("resize", draw);
  new IntersectionObserver(
    (entries) => {
      const entry = entries[entries.length - 1];
      visible = entry.isIntersecting;
      begun = begun || entry.intersectionRatio >= 0.7;
      run();
    },
    { threshold: [0, 0.7] }
  ).observe(root);
})();
