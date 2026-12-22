/* A small self-driving car in the left margin, moved by scrolling. It follows a planned path (dots), lights up what it can see
   and now and then says what it is doing. Desktop only: phones and small windows have no free margin.
   No dependencies. The car never blocks clicks, and nothing runs while the page is still. */
(function () {
  const allowed = window.matchMedia("(min-width: 1200px) and (prefers-reduced-motion: no-preference)");
  const news = document.querySelector(".news-list");
  const papers = document.querySelectorAll(".bibliography li");
  const robot = document.getElementById("robot-corner");
  if (!news || !papers.length || !robot || !("ResizeObserver" in window)) return;

  const { min, max, abs, floor, random, PI } = Math;
  const mix = (a, b, t) => a + (b - a) * t;
  const clamp = (x, low, high) => min(max(x, low), high);

  const curve = 150; /* distance between the points that shape the path */
  const spacing = 22; /* distance between dots */
  const ahead = 9; /* dots shown in front of the car */
  const startY = 215;

  /* ---------- Elements ---------- */
  const layer = document.createElement("div");
  layer.className = "drive";
  layer.setAttribute("aria-hidden", "true");
  layer.innerHTML =
    '<svg><defs><radialGradient id="drive-beam" gradientUnits="userSpaceOnUse" cx="0" cy="16" r="125">' +
    '<stop offset="0" class="beam-near" /><stop offset="1" class="beam-far" /></radialGradient></defs>' +
    '<path class="beam" d="M-6 17 L-52 122 Q0 150 52 122 L6 17 Z" fill="url(#drive-beam)" /><g class="drive-dots"></g>' +
    '<g class="drive-car"><rect class="shell" x="-10" y="-19" width="20" height="38" rx="6.5" />' +
    '<path class="glass" d="M-7 6 Q0 11 7 6 L6 0 H-6 Z M-6 -10 H6 L7 -14 Q0 -16 -7 -14 Z" />' +
    '<circle class="sensor" cy="-5" r="2.2" /></g></svg><div class="drive-bubble"></div>';
  const svg = layer.querySelector("svg");
  const car = layer.querySelector(".drive-car");
  const beam = layer.querySelector(".beam");
  const bubble = layer.querySelector(".drive-bubble");
  const dots = Array.from({ length: ahead }, () => {
    const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    dot.setAttribute("r", 2.4);
    layer.querySelector(".drive-dots").appendChild(dot);
    return dot;
  });
  document.body.appendChild(layer);

  /* ---------- Path: random on every visit, and planned again at every stop ---------- */
  let width = 0;
  let endY = startY;
  let bends = []; /* sideways positions, from -1 to 1 */
  let plans = [];
  const randomBend = (i) => (i % 2 ? 1 : -1) * mix(0.15, 1, random());

  function pathX(y) {
    const at = max((y - startY) / curve, 0);
    const i = floor(at);
    const t = at - i;
    const [a, b, c, d] = [i - 1, i, i + 1, i + 2].map((n) => bends[clamp(n, 0, bends.length - 1)]);
    const bend = 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    /* Straighten up for parking */
    const parking = clamp((endY - y) / 160, 0, 1);
    return width / 2 + clamp(bend, -1, 1) * min(width / 2 - 28, 58) * parking * parking * (3 - 2 * parking);
  }

  function planAgain() {
    const next = floor((position - startY) / curve) + 3;
    plans = plans.map((bend, i) => (i < next ? bend : randomBend(i)));
  }

  /* ---------- Stops: each comment is shown once, when the car drives past ---------- */
  const stops = [
    { text: "News ahead, slowing down", element: news, before: 130 },
    { text: "Papers on the right, driving slowly", element: papers[min(1, papers.length - 1)], before: 20 },
  ];
  let bubbleTimer;

  function say(text) {
    bubble.textContent = text;
    bubble.classList.add("is-visible");
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => bubble.classList.remove("is-visible"), 2800);
  }

  /* ---------- Layout ---------- */
  const pageTop = (element) => element.getBoundingClientRect().top + window.scrollY;
  const scrollRange = () => document.documentElement.scrollHeight - window.innerHeight;
  let active = false;

  function measure() {
    const margin = news.getBoundingClientRect().left - 16;
    active = allowed.matches && margin >= 125 && scrollRange() > 200;
    layer.classList.toggle("is-active", active);
    if (!active) return;
    width = min(margin, 210);
    endY = max(pageTop(robot) - 45, startY + 300);
    layer.style.left = (margin - width) / 2 + 4 + "px";
    layer.style.width = width + "px";
    svg.setAttribute("width", width);
    svg.setAttribute("height", endY + 60);
    stops.forEach((stop) => (stop.y = pageTop(stop.element) - stop.before));
    while (bends.length < (endY - startY) / curve + 3) {
      bends.push(bends.length ? randomBend(bends.length) : 0);
      plans.push(bends[bends.length - 1]);
    }
    if (position === null) begin();
    wake();
  }

  /* ---------- Driving ---------- */
  let position = null;
  let shownDots = ahead;
  let arrived = false;
  let frame = null;
  let last = 0;

  const goal = () => mix(startY, endY, clamp(window.scrollY / scrollRange(), 0, 1));

  function begin() {
    position = goal();
    if (position < startY + 60) {
      shownDots = 0;
      say("Planning route…");
    }
  }

  function drive(seconds) {
    const target = goal();
    const before = position;
    const slow = stops.some((stop) => position > stop.y && position < stop.y + 120);
    const wanted = (target - position) * (1 - Math.exp(-seconds * (slow ? 2 : 4)));
    position += clamp(wanted, -900 * seconds, 900 * seconds);
    if (abs(target - position) < 0.3) position = target;

    stops.forEach((stop) => {
      /* Skipped when someone jumps far down the page, so that comments do not flash past */
      if (stop.shown || before >= stop.y || position < stop.y || target - position > 350) return;
      stop.shown = true;
      say(stop.text);
      planAgain();
    });

    if (position > endY - 3 && !arrived) {
      arrived = true;
      say("Destination reached");
    }

    shownDots = min(shownDots + seconds * 7, ahead);
    let planning = false;
    bends = bends.map((bend, i) => {
      if (abs(plans[i] - bend) < 0.004) return plans[i];
      planning = true;
      return mix(bend, plans[i], 1 - Math.exp(-seconds * 4));
    });
    return position !== target || planning || shownDots < ahead;
  }

  function draw() {
    const x = pathX(position);
    const angle = (-Math.atan2(pathX(position + 6) - pathX(position - 6), 12) * 180) / PI;
    const place = `translate(${x.toFixed(2)} ${position.toFixed(2)}) rotate(${angle.toFixed(2)})`;
    car.setAttribute("transform", place);
    beam.setAttribute("transform", place);
    /* The light fades out on the way to the parking spot */
    beam.setAttribute("opacity", clamp((endY - position - 20) / 150, 0, 1).toFixed(2));

    /* The dots stay where they are on the road; the car collects them */
    const first = Math.ceil((position + 26) / spacing);
    dots.forEach((dot, i) => {
      const y = (first + i) * spacing;
      const distance = (y - position - 26) / (spacing * ahead);
      dot.setAttribute("cx", pathX(y).toFixed(2));
      dot.setAttribute("cy", y);
      dot.setAttribute("opacity", y > endY || i >= shownDots ? 0 : (0.9 * (1 - distance * 0.85)).toFixed(2));
    });

    const half = bubble.offsetWidth / 2;
    bubble.style.transform = `translate(${clamp(x - half, 0, max(width - 2 * half, 0)).toFixed(1)}px, ${(position - 30).toFixed(1)}px) translateY(-100%)`;
  }

  function tick(now) {
    const moving = drive(min((now - last) / 1000, 0.05));
    last = now;
    draw();
    frame = moving ? requestAnimationFrame(tick) : null;
  }

  function wake() {
    if (!active || frame !== null) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  window.addEventListener("scroll", wake, { passive: true });
  window.addEventListener("resize", measure);
  allowed.addEventListener("change", measure);
  /* Also measures at the start, and when images load or an abstract is opened */
  new ResizeObserver(measure).observe(document.body);
})();
