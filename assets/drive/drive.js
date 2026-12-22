/* A small self-driving car in the left margin, moved by scrolling. It follows a planned path (dots), lights up what it can see
   and now and then says what it is doing. Desktop only: phones and small windows have no free margin.
   No dependencies. The car never blocks clicks, and nothing runs while the page is still.
   The styles are in this file, not in main.scss, so that an old stylesheet in the browser's cache cannot break the layout. */
(function () {
  const allowed = window.matchMedia("(min-width: 1200px) and (prefers-reduced-motion: no-preference)");
  const news = document.querySelector(".news-list");
  const papers = document.querySelectorAll(".bibliography li");
  const robot = document.getElementById("robot-corner");
  if (!news || !papers.length || !robot || !("ResizeObserver" in window)) return;

  const { min, max, abs, sin, exp, random, PI } = Math;
  const mix = (a, b, t) => a + (b - a) * t;
  const clamp = (x, low, high) => min(max(x, low), high);
  const smooth = (t) => t * t * (3 - 2 * t);

  const spacing = 22; /* distance between dots */
  const ahead = 9; /* dots shown in front of the car */
  const startY = 215;
  const maxLag = 40; /* how far the car may fall behind the scroll position, so that it never leaves the screen */

  /* ---------- Elements ---------- */
  const style = document.createElement("style");
  style.textContent = `
    .drive { --drive-light: #f0a91b; position: fixed; top: 0; z-index: 0; display: none; height: 100vh; overflow: hidden; pointer-events: none; }
    html[data-theme="dark"] .drive { --drive-light: #ffe3a0; }
    .drive.is-active { display: block; }
    .drive svg { display: block; width: 100%; height: 100%; overflow: visible; }
    .drive .dots, .drive .sensor { fill: var(--global-theme-color); }
    .drive .shell { fill: var(--global-bg-color); stroke: var(--global-text-color); stroke-width: 1.3; opacity: 0.85; }
    .drive .glass { fill: var(--global-text-color); opacity: 0.35; }
    .drive stop { stop-color: var(--drive-light); }
    .drive .bubble {
      position: absolute; top: 0; left: 0; right: 0; width: max-content; max-width: 134px; margin: 0 auto; padding: 0.3rem 0.6rem;
      border: 1px solid var(--global-divider-color); border-radius: 0.7rem;
      background: var(--global-bg-color); color: var(--global-text-color);
      font-size: 0.75rem; line-height: 1.3; text-align: center; text-wrap: balance; opacity: 0; transition: opacity 0.4s ease;
    }
    .drive .bubble.is-visible { opacity: 1; }
    @media print { .drive.is-active { display: none; } }`;
  document.head.appendChild(style);

  const layer = document.createElement("div");
  layer.className = "drive";
  layer.setAttribute("aria-hidden", "true");
  layer.innerHTML =
    '<svg><defs><radialGradient id="drive-beam" gradientUnits="userSpaceOnUse" cx="0" cy="16" r="125">' +
    '<stop offset="0" stop-opacity="0.32" /><stop offset="1" stop-opacity="0" /></radialGradient></defs>' +
    '<path class="beam" d="M-6 17 L-52 122 Q0 150 52 122 L6 17 Z" fill="url(#drive-beam)" /><g class="dots"></g>' +
    '<g class="car"><rect class="shell" x="-10" y="-19" width="20" height="38" rx="6.5" />' +
    '<path class="glass" d="M-7 6 Q0 11 7 6 L6 0 H-6 Z M-6 -10 H6 L7 -14 Q0 -16 -7 -14 Z" />' +
    '<circle class="sensor" cy="-5" r="2.2" /></g></svg><div class="bubble"></div>';
  const car = layer.querySelector(".car");
  const beam = layer.querySelector(".beam");
  const bubble = layer.querySelector(".bubble");
  const dots = Array.from({ length: ahead }, () => {
    const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    dot.setAttribute("r", 2.4);
    layer.querySelector(".dots").appendChild(dot);
    return dot;
  });
  document.body.appendChild(layer);

  /* ---------- Path ----------
     Like driving on a road: straight stretches of random length, with a gentle move to the side now and then.
     Positions are from -1 to 1 across the margin; y is the distance down the page. */
  let width = 0;
  let endY = startY;
  let route = [{ y: startY, x: 0 }];
  let plan = null; /* a new route that the current one is turning into */
  let planned = 0;
  let nextPlan = startY + mix(250, 500, random());
  const wobble = [random() * 6, random() * 6, mix(70, 110, random()), mix(170, 260, random())];

  function extend(points, until) {
    while (points[points.length - 1].y < until) {
      const from = points[points.length - 1];
      const straight = random() < 0.25;
      const y = from.y + (straight ? mix(40, 130, random()) : mix(110, 270, random()));
      /* A move to the side is never sharp: at most as far as its length allows */
      const reach = (y - from.y) / 140;
      const x = straight ? from.x : clamp(mix(-1, 1, random()), from.x - reach, from.x + reach);
      points.push({ y, x });
    }
    return points;
  }

  function along(points, y) {
    let i = 1;
    while (i < points.length - 1 && points[i].y < y) i++;
    const [a, b] = [points[i - 1], points[i]];
    return b ? mix(a.x, b.x, smooth(clamp((y - a.y) / (b.y - a.y), 0, 1))) : a.x;
  }

  function pathX(y) {
    const x = plan ? mix(along(route, y), along(plan, y), smooth(planned)) : along(route, y);
    const drift = 2 * sin(y / wobble[2] + wobble[0]) + 3 * sin(y / wobble[3] + wobble[1]);
    const parking = smooth(clamp((endY - y) / 200, 0, 1));
    return width / 2 + (x * min(width / 2 - 26, 58) + drift) * parking;
  }

  /* Keep the route up to a little in front of the car, and choose a new one after that */
  function planAgain() {
    if (plan) return;
    const y = position + 110;
    const kept = route.filter((point) => point.y < y);
    plan = extend([...kept, { y, x: along(route, y) }], endY + 300);
    planned = 0;
    nextPlan = position + mix(250, 550, random());
  }

  /* ---------- Comments: each is shown once, when the car drives past at reading speed ---------- */
  const stops = [
    { text: "News ahead, slowing down", element: news, before: 130 },
    { text: "Papers on the right, driving slowly", element: papers[min(1, papers.length - 1)], before: 20 },
  ];
  let bubbleTimer;

  function say(text) {
    bubble.textContent = text;
    bubble.classList.add("is-visible");
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => bubble.classList.remove("is-visible"), 3000);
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
    stops.forEach((stop) => (stop.y = pageTop(stop.element) - stop.before));
    extend(route, endY + 300);
    if (plan) extend(plan, endY + 300);
    if (position === null) begin();
    wake();
  }

  /* ---------- Driving ---------- */
  let position = null;
  let angle = 0;
  let bubbleY = null;
  let shownDots = ahead;
  let arrived = false;
  let frame = null;
  let last = 0;
  let lastScroll = 0;
  let speed = 0; /* of scrolling, in pixels per second, smoothed */

  const goal = () => mix(startY, endY, clamp(window.scrollY / scrollRange(), 0, 1));
  const heading = () => (-Math.atan2(pathX(position + 14) - pathX(position - 14), 28) * 180) / PI;

  function begin() {
    position = goal();
    angle = heading();
    lastScroll = window.scrollY;
    if (position < startY + 60) {
      shownDots = 0;
      say("Planning route…");
    }
  }

  function drive(seconds) {
    const target = goal();
    const before = position;
    speed = mix(speed, abs(window.scrollY - lastScroll) / seconds, 1 - exp(-seconds * 8));
    lastScroll = window.scrollY;

    /* Follow the scroll position smoothly, but never far behind it */
    position = clamp(mix(position, target, 1 - exp(-seconds * 5)), target - maxLag, target + maxLag);
    if (abs(target - position) < 0.2) position = target;

    stops.forEach((stop) => {
      if (stop.shown || before >= stop.y || position < stop.y || speed > 1500) return;
      stop.shown = true;
      say(stop.text);
    });
    if (!arrived && position > endY - 3 && speed < 200) {
      arrived = true;
      say("Destination reached");
    }
    if (arrived && position < endY - 60 && bubble.textContent === "Destination reached") bubble.classList.remove("is-visible");

    /* Only at reading speed, so that the car does not reach the new part while it is still changing */
    if (position > nextPlan && position < endY - 300 && speed < 250) planAgain();
    if (plan) {
      planned += seconds / 0.7;
      if (planned >= 1) {
        route = plan;
        plan = null;
      }
    }

    shownDots = min(shownDots + seconds * 7, ahead);
    const wanted = heading();
    angle = mix(angle, wanted, 1 - exp(-seconds * 9));
    return position !== target || speed > 1 || plan || shownDots < ahead || abs(angle - wanted) > 0.1;
  }

  /* The layer is fixed to the window, so positions down the page are turned into positions on the screen here */
  function draw(seconds) {
    const top = position - window.scrollY;
    const place = `translate(${pathX(position).toFixed(2)} ${top.toFixed(2)}) rotate(${angle.toFixed(2)})`;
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
      dot.setAttribute("cy", (y - window.scrollY).toFixed(2));
      dot.setAttribute("opacity", y > endY || i >= shownDots ? 0 : (0.9 * (1 - distance * 0.85)).toFixed(2));
    });

    /* The bubble stays in the middle of the margin and follows the car's height slowly, so that it is easy to read */
    const above = goal() - window.scrollY - 34;
    bubbleY = bubbleY === null || !bubble.classList.contains("is-visible") ? above : mix(bubbleY, above, 1 - exp(-seconds * 4));
    bubble.style.transform = `translateY(${bubbleY.toFixed(1)}px) translateY(-100%)`;
    return abs(bubbleY - above) > 0.3;
  }

  function tick(now) {
    const seconds = clamp((now - last) / 1000, 0.001, 0.05);
    last = now;
    const moving = drive(seconds);
    const settling = draw(seconds);
    frame = moving || settling ? requestAnimationFrame(tick) : null;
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
