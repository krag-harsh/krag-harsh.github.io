/* Interactive robot in the corner of the home page. Draws one model with plain WebGL: no library, no iframe.
   Model: NEXBOT by @aximoris (CC BY 4.0), re-packed; finish, lights and movement are recreated here. */
(() => {
  "use strict";
  const corner = document.getElementById("robot-corner");
  /* Phones, reduced motion and data saving keep the still image; so does any browser where something below is missing. */
  const suitable = window.matchMedia("(hover: hover) and (pointer: fine) and (min-width: 576px) and (prefers-reduced-motion: no-preference)");
  const saveData = navigator.connection && navigator.connection.saveData;
  if (!corner || !suitable.matches || saveData || !("IntersectionObserver" in window) || !("DecompressionStream" in window)) return;

  const DEG = Math.PI / 180;

  /* ---------- small matrix helpers (column-major 4x4) ---------- */
  const mul = (a, b) => {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++)
      for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  };
  const chain = (...m) => m.reduce(mul);
  const at = (x, y, z, sx = 1, s = 1) => [sx * s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, x, y, z, 1];
  const rotX = (a) => [1, 0, 0, 0, 0, Math.cos(a), Math.sin(a), 0, 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 0, 1];
  const rotY = (a) => [Math.cos(a), 0, -Math.sin(a), 0, 0, 1, 0, 0, Math.sin(a), 0, Math.cos(a), 0, 0, 0, 0, 1];
  const rotZ = (a) => [Math.cos(a), Math.sin(a), 0, 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

  /* ---------- skeleton: where each joint sits on its parent ---------- */
  const BOT = at(-1.347, 70.151, -40.035, 1, 0.8);
  const HIPS = at(1.369, 24.236, 4.707);
  const LEG = [
    [0.95374, 0.03827, -0.2982, 0, 0, 0.99187, 0.12728, 0, 0.30065, -0.12139, 0.94598, 0, 49.1, 2.78, 23.602, 1],
    [-0.94565, 0.04139, -0.32253, 0, 0, 0.99187, 0.12728, 0, -0.32518, -0.12036, 0.93796, 0, -49.1, 2.78, 23.602, 1],
  ];
  const TOP = at(-0.184, 58.947, 2.035);
  const BODY = at(0.184, -111.859, 10.701);
  const NECK = at(0.184, 189.772, 5.252);
  const HEAD = at(0.184, 183.554, 18.622);
  const ARMS = [at(112.738, 26.226, 1.711), at(-112.74, 26.226, 1.711, -1)];
  const SHOULDER = chain(at(-40.588, 98.305, -3.471), rotZ(4.927 * DEG));
  const ARM = at(24.873, 7.426, 2.202);
  const ELBOW = at(20.542, -85.632, 2.657);
  const FORE = at(-4.79, -12.261, 1.36);
  const WRIST = at(-9.435, -91.204, 36.55);
  const HAND = [0.65, -0.586, -1.093, 0, -0.511, -1.251, 0.366, 0, 1.129, -0.229, 0.795, 0, 0, 0, 0, 1];

  /* Camera: position, tilt and lens */
  const CAM = [0, 142.5, 765, -1.75, 0, 30];
  const EYE = CAM.slice(0, 3);
  const VIEW = chain(rotX(CAM[3] * DEG), rotY(-CAM[4] * DEG), at(-EYE[0], -EYE[1], -EYE[2]));
  const lens = (aspect) => {
    const f = 1 / Math.tan((CAM[5] / 2) * DEG), n = 70, r = 3000;
    return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (r + n) / (n - r), -1, 0, 0, (2 * r * n) / (n - r), 0];
  };

  /* Studio lights as seen from the robot: brightness, then the corners of each soft box as [direction, height] in degrees */
  const LAMPS = [
    [0.5, [-152, 24], [-62, 6], [-36, 48], [-136, 46]],
    [0.58, [62, 27], [96, 3], [136, 18], [138, 47], [62, 46]],
    [0.42, [-147, 21], [-176, 8], [-176, -47], [-125, -55], [-93, -55], [-95, -30], [-89, -9]],
    [0.42, [137, 16], [91, -15], [95, -30], [93, -55], [125, -55], [176, -47], [176, 8]],
    [0.55, [116, 62], [142, 49], [172, 54], [178, 70]],
  ];
  const glsl = (...v) => `vec${v.length}(${v.map((x) => x.toFixed(4)).join()})`;
  const lamps = LAMPS.map(([level, ...corners]) => {
    const c = corners.map(([a, e]) => [Math.sin(a * DEG) * Math.cos(e * DEG), Math.sin(e * DEG), Math.cos(a * DEG) * Math.cos(e * DEG)]);
    const edges = c.map((p, i) => {
      const q = c[(i + 1) % c.length];
      const n = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
      const size = Math.hypot(...n);
      return `smoothstep(-w, w, dot(r, ${glsl(...n.map((x) => x / size))}))`;
    });
    return `l += ${level.toFixed(3)} * ${edges.join(" * ")};`;
  }).join("\n");

  const VERT = `
    attribute vec3 p; attribute vec3 n; attribute float m;
    uniform mat4 M, VP; uniform vec4 box;
    varying vec3 P, N, L, LN; varying float K;
    void main() {
      L = p * box.w + box.xyz; LN = n;
      vec4 w = M * vec4(L, 1.);
      P = w.xyz; N = mat3(M) * n; K = m;
      gl_Position = VP * w;
    }`;
  const FRAG = `
    #extension GL_OES_standard_derivatives : enable
    precision highp float;
    uniform vec3 eye; uniform vec3 look; uniform float face;
    varying vec3 P, N, L, LN; varying float K;

    /* Light arriving from direction r; w is how blurred the reflection is */
    float studio(vec3 r, float w, float low) {
      float l = 0.;
      ${lamps}
      l = min(l, .62);
      float y = -r.y + .3 * r.x * r.x;
      return max(l, low * pow(clamp((y - .45 + w * .25) / (.47 + w * .6), 0., 1.), 2.));
    }
    void main() {
      vec3 n = normalize(N), v = normalize(eye - P);
      if (dot(n, v) < -.3) n = -n;
      float c;
      float shell = step(.5, K) * step(K, 1.5);
      /* woven texture of the shell, fading out where it would be finer than a pixel */
      if (shell > .5) {
        vec2 q = vec2(abs(LN.x) > .75 ? L.z : L.x, L.y) * vec2(.37, .6);
        float fade = 1. - smoothstep(.5, 1.6, length(fwidth(q)));
        q.x += .5 * mod(floor(q.y), 2.); vec2 g = fract(q) - .5;
        n = normalize(n + fade * .07 * vec3(g.x, -g.y * 1.4, 0.));
      }
      /* at the outline a normal can point just past the edge: bring it back, or the edge gets speckled */
      n = normalize(n + v * max(.04 - dot(n, v), 0.));
      vec3 r = reflect(-v, n); float edge = .8 * length(fwidth(r));
      /* lamp behind the left shoulder */
      vec3 l = vec3(-595., 579., -393.) - P; l = normalize(l); vec3 h = normalize(l + v);
      float nl = max(dot(n, l), 0.), nv = max(dot(n, v), .05), nh = max(dot(n, h), 0.);
      float rough = shell > .5 ? .5 : K < .5 ? .12 : .3, a2 = rough * rough * rough * rough;
      float d = nh * nh * (a2 - 1.) + 1.;
      float f = .04 + .96 * pow(1. - max(dot(h, v), 0.), 5.);
      float back = 7. * nl * f * a2 / (3.14 * d * d) / (4. * mix(nl, 1., rough * .5) * mix(nv, 1., rough * .5));
      if (K < .5) c = studio(r, max(.06, min(edge, .5)), .54);
      else if (shell > .5) c = .075 * studio(r, .6, .12) + back;
      else if (K < 2.5) c = .1 * studio(r, max(.15, min(edge, .5)), .12) + back;
      else c = .1 * studio(r, max(.2, min(edge, .5)), .3) + back;
      if (face > .5 && LN.z > .3) {
        vec2 q = vec2(abs(L.x - look.x) - 14.5, L.y - 47. - look.y);
        q.y -= .13 * q.x;
        vec2 cell = vec2(2.3, 2.5); float row = floor(q.y / cell.y);
        vec2 g = q - vec2(0., (row + .5) * cell.y); g.x = (fract(q.x / cell.x + .5 * mod(row, 2.) + .5) - .5) * cell.x;
        vec2 o = q / vec2(6.6, max(5.2 * look.z, .6));
        float px = length(fwidth(q)) * .6;
        c = max(c, smoothstep(.5 + px, .5 - px, length(g)) * step(dot(o, o), 1.));
      }
      gl_FragColor = vec4(vec3(pow(clamp(c, 0., 1.), 1. / 2.2)), 1.);
    }`;

  const canvas = document.createElement("canvas");
  let gl;

  /* ---------- model file: gzip, delta-coded vertices and triangles ---------- */
  const unpack = async (url) => {
    const file = await fetch(url);
    if (!file.ok) throw new Error(`${url}: ${file.status}`);
    const raw = await new Response(file.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
    const size = new DataView(raw).getUint32(0, true);
    const parts = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, size)));
    const bytes = new Uint8Array(raw, 4 + size);
    let o = 0;
    const model = {};
    for (const [name, verts, count, x, y, z, scale] of parts) {
      const data = new ArrayBuffer(verts * 10), pos = new Int16Array(data), small = new Int8Array(data);
      for (let k = 0; k < 3; k++) {
        for (let i = 0, a = 0; i < verts; i++) {
          const u = bytes[o + i] | (bytes[o + verts + i] << 8);
          pos[i * 5 + k] = a += (u >> 1) ^ -(u & 1);
        }
        o += verts * 2;
      }
      for (let k = 0; k < 3; k++, o += verts) for (let i = 0, a = 0; i < verts; i++) small[i * 10 + 6 + k] = a += bytes[o + i];
      for (let i = 0; i < verts; i++) small[i * 10 + 9] = bytes[o + i];
      o += verts;
      const index = new Uint16Array(count);
      for (let i = 0, high = 0; i < count; i++) {
        const back = bytes[o + i] | (bytes[o + count + i] << 8);
        index[i] = high - back;
        if (!back) high++;
      }
      o += count * 2;
      const buffer = (type, content) => {
        const b = gl.createBuffer();
        gl.bindBuffer(type, b);
        gl.bufferData(type, content, gl.STATIC_DRAW);
        return b;
      };
      model[name] = { v: buffer(gl.ARRAY_BUFFER, data), i: buffer(gl.ELEMENT_ARRAY_BUFFER, index), count, box: [x, y, z, scale] };
    }
    return model;
  };

  let model;
  const uniforms = {};
  const setup = () => {
    const program = gl.createProgram();
    for (const [type, code] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, code);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    ["p", "n", "m"].forEach((name, i) => gl.bindAttribLocation(program, i, name));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
    gl.useProgram(program);
    ["M", "VP", "box", "eye", "look", "face"].forEach((name) => (uniforms[name] = gl.getUniformLocation(program, name)));
    [0, 1, 2].forEach((i) => gl.enableVertexAttribArray(i));
    gl.enable(gl.DEPTH_TEST);
    return true;
  };
  const part = (name, m) => {
    const g = model[name];
    gl.bindBuffer(gl.ARRAY_BUFFER, g.v);
    gl.vertexAttribPointer(0, 3, gl.SHORT, false, 10, 0);
    gl.vertexAttribPointer(1, 3, gl.BYTE, true, 10, 6);
    gl.vertexAttribPointer(2, 1, gl.BYTE, false, 10, 9);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.i);
    gl.uniformMatrix4fv(uniforms.M, false, m);
    gl.uniform4fv(uniforms.box, g.box);
    gl.uniform1f(uniforms.face, name === "head" ? 1 : 0);
    gl.drawElements(gl.TRIANGLES, g.count, gl.UNSIGNED_SHORT, 0);
  };
  /* Pose, angles in degrees: head [turn, nod], torso turn, both arms [spread, swing, bend, twist, wrist, roll], eyes [x, y, open] */
  const draw = (pose) => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(uniforms.VP, false, mul(lens(canvas.width / canvas.height), VIEW));
    gl.uniform3fv(uniforms.eye, EYE);
    gl.uniform3fv(uniforms.look, pose.eyes);
    const hips = mul(BOT, HIPS);
    part("hips", new Float32Array(hips));
    LEG.forEach((leg) => part("leg", mul(hips, leg)));
    const base = mul(BOT, TOP), top = mul(base, rotY(pose.torso * DEG));
    part("body", mul(top, BODY));
    part("neck", mul(base, NECK));
    part("head", chain(base, HEAD, rotY(pose.head[0] * DEG), rotX(pose.head[1] * DEG)));
    pose.arms.forEach(([spread, swing, bend, twist, wrist, roll], i) => {
      const shoulder = chain(top, ARMS[i], SHOULDER);
      part("shoulder", shoulder);
      const arm = chain(shoulder, ARM, rotZ(spread * DEG), rotX(swing * DEG));
      part("arm", arm);
      const elbow = chain(arm, ELBOW, rotY(twist * DEG));
      part("elbow", elbow);
      const fore = chain(elbow, FORE, rotX(bend * DEG));
      part("fore", fore);
      part("hand", chain(fore, WRIST, rotY(roll * DEG), rotX(wrist * DEG), HAND));
    });
  };
  /* ---------- movement ---------- */
  /* What the arms do on their own: [second, spread, swing, bend, twist, wrist, roll], repeated */
  const LOOP = 21;
  const KEYS = [
    [0, 17, -14, 14, 7, 54, 108],
    [1, 17, -15, 6, 7, 50, 99],
    [2, 17, -10, -24, 6, 48, 82],
    [3.2, 18, 1, -46, -3, 24, 18],
    [4.5, 18, -11, -46, -7, 14, -3],
    [6, 19, -29, -46, -7, 12, -3],
    [7.3, 13, -36, -41, 3, 8, -5],
    [8.7, 0, -34, -34, 16, 5, 5],
    [9.4, 1, -14, -42, 9, 25, 50],
    [10.2, 9, 22, -55, -2, 56, 112],
    [11.4, 22, 26, -51, -2, 66, 112],
    [13, 24, 14, -48, -1, 56, 105],
    [14.2, 23, -3, -57, 12, 57, 86],
    [15.5, 19, -1, -50, 16, 50, 87],
    [17.5, 19, 6, -49, 16, 49, 86],
    [19, 9, -2, -42, 12, 54, 90],
    [20, 6, -8, -24, 6, 54, 98],
  ];
  const armsAt = (seconds) => {
    const t = seconds % LOOP, n = KEYS.length;
    let i = 0;
    while (i < n - 1 && KEYS[i + 1][0] <= t) i++;
    const key = (k) => KEYS[(k + n) % n];
    const time = (k) => key(k)[0] + LOOP * Math.floor(k / n);
    const [t0, t1, t2, t3] = [time(i - 1), time(i), time(i + 1), time(i + 2)];
    const u = (t - t1) / (t2 - t1), u2 = u * u, u3 = u2 * u;
    return [1, 2, 3, 4, 5, 6].map((c) => {
      const [a, b, d, e] = [key(i - 1)[c], key(i)[c], key(i + 1)[c], key(i + 2)[c]];
      const m1 = ((d - a) / (t2 - t0)) * (t2 - t1), m2 = ((e - b) / (t3 - t1)) * (t2 - t1);
      return (2 * u3 - 3 * u2 + 1) * b + (u3 - 2 * u2 + u) * m1 + (3 * u2 - 2 * u3) * d + (u3 - u2) * m2;
    });
  };

  const clamp = (x, low, high) => Math.min(Math.max(x, low), high);
  const REST = [0, 14];
  let cursor = null; /* last known position in the window */
  let head = REST.slice(), torso = 0, clock = 0, last = 0, frame = 0, visible = false;
  let nextBlink = 2.5, nextGlance = 4, glance = [0, 0], gaze = [0, 0];

  const step = (now) => {
    frame = requestAnimationFrame(step);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    clock += dt;

    /* The head turns to the cursor at once, the torso follows slowly */
    let target = REST;
    if (cursor) {
      const box = canvas.getBoundingClientRect();
      const across = cursor[0] - (box.left + box.width / 2), down = cursor[1] - (box.top + box.height * 0.275);
      const far = Math.hypot(box.height * 1.2, down < 0 ? across : 0);
      target = [clamp(Math.atan2(across, box.height * 1.5) / DEG, -62, 62), clamp(Math.atan2(down, far) / DEG, -22, 48)];
    }
    const quick = 1 - Math.exp(-dt / 0.13), slow = 1 - Math.exp(-dt / 0.9);
    head = head.map((x, i) => x + (target[i] - x) * quick);
    torso += (target[0] * 0.36 - torso) * slow;

    /* Eyes: a blink every few seconds, and now and then a short look to the side */
    if (clock > nextBlink + 0.24) nextBlink = clock + 2 + Math.random() * 3.5;
    const open = clock > nextBlink ? Math.abs((clock - nextBlink) / 0.12 - 1) : 1;
    if (clock > nextGlance) {
      const away = glance[0] === 0;
      glance = away ? [Math.random() < 0.5 ? -4 : 4, -2.5] : [0, 0];
      nextGlance = clock + (away ? 0.7 : 3 + Math.random() * 3);
    }
    gaze = gaze.map((x, i) => x + (glance[i] - x) * (1 - Math.exp(-dt / 0.05)));

    const arms = armsAt(clock);
    draw({ head, torso, arms: [arms, arms], eyes: [...gaze, open] });
  };
  const run = () => {
    const on = visible && model && suitable.matches;
    if (on && !frame) {
      last = performance.now();
      frame = requestAnimationFrame(step);
    } else if (!on && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  };
  const fit = () => {
    /* Always double size: the dots of the eyes are too small for ordinary screens otherwise */
    canvas.width = corner.clientWidth * 2;
    canvas.height = corner.clientHeight * 2;
  };

  const start = async () => {
    canvas.setAttribute("aria-hidden", "true");
    /* Placed here as well as in main.scss, so that an old stylesheet in the browser's cache cannot misplace it */
    canvas.style.cssText = "position:absolute;top:0;left:0;width:100%;height:100%";
    gl = canvas.getContext("webgl", { antialias: true, alpha: true });
    if (!gl || !gl.getExtension("OES_standard_derivatives")) return;
    const parts = await unpack(corner.dataset.model);
    if (!setup()) return;
    model = parts;
    fit();
    corner.appendChild(canvas);
    new ResizeObserver(fit).observe(corner);
    window.addEventListener("pointermove", (event) => (cursor = [event.clientX, event.clientY]), { passive: true });
    document.documentElement.addEventListener("pointerleave", () => (cursor = null));
    const stop = () => {
      model = null;
      run();
      canvas.remove();
      corner.classList.remove("is-ready");
    };
    canvas.addEventListener("webglcontextlost", stop);
    suitable.addEventListener("change", () => {
      corner.classList.toggle("is-ready", Boolean(model) && suitable.matches);
      run();
    });
    run();
    requestAnimationFrame(() => requestAnimationFrame(() => corner.classList.add("is-ready")));
  };

  let started = false;
  new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting;
    if (visible && !started) {
      started = true;
      start().catch((error) => console.warn("Robot not started:", error));
    }
    run();
  }).observe(corner);
})();
