---
layout: about
title: About
permalink: /
subtitle: Research Intern, Five AI (Bosch) &nbsp;|&nbsp; Master's in AI, ENSIMAG

profile:
  align: right
  image: prof_pic.jpg
  image_circular: false
  more_info: >
    <p>Five AI (Bosch)</p>
    <p>Cambridge, United Kingdom</p>
    <p><a href="mailto:harsh19423@iiitd.ac.in">harsh19423@iiitd.ac.in</a></p>

selected_papers: false # included in the page body below, so the robot can come after it
social: false # the icons are placed at the top of the page instead

announcements:
  enabled: false

latest_posts:
  enabled: false
---

<div class="social social-top"><div class="contact-icons">{% social_links %}</div></div>

I work on **computer vision and multimodal learning for embodied AI**: controllable generative models of human motion and gesture, and vision-language-action (VLA) models for robots and autonomous driving.

I am a Research Intern at **Five AI (Bosch)** in Cambridge, UK, advised by [Dr. Kemal Oksuz](https://scholar.google.com/citations?user=nWHRjrkAAAAJ) and [Dr. Puneet K. Dokania](https://scholar.google.com/citations?user=WsM7ybkAAAAJ). I develop efficient vision encoders for vision-language models (VLMs), and training strategies that help them learn the features needed for VLA driving tasks.

I completed my Master's in Artificial Intelligence at [ENSIMAG and UFR IM²AG](https://ensimag.grenoble-inp.fr/), with a thesis in the [RobotLearn team](https://team.inria.fr/robotlearn/) at Inria Grenoble, advised by [Dr. Olivier Perrotin](https://scholar.google.com/citations?user=82Az16EAAAAJ) and [Dr. Xavier Alameda-Pineda](https://xavirema.eu/). It led to [EMODY Flow](https://arxiv.org/abs/2609.16011), a model that generates full-body motion from speech and emotion.

Earlier, I was a Software/Firmware Developer at IBM (2023–2025). I hold a B.Tech. in Computer Science (specialisation in Biosciences) from [IIIT Delhi](https://www.iiitd.ac.in/), where I worked on satellite imagery for crop mapping with [Dr. Saket Anand](https://faculty.iiitd.ac.in/~anands/) at the [VISION Lab](https://vision-iiitd.github.io/).

Feel free to reach out via email for research collaborations or opportunities.

## News

<ul class="news-list">
  <li><span class="news-date">Sept 2026</span> <span>Started as a Research Intern at Five AI (Bosch) in Cambridge, UK.</span></li>
  <li><span class="news-date">Sept 2026</span> <span><a href="https://arxiv.org/abs/2609.16011">EMODY Flow</a> is on arXiv. It was accepted as an oral at the JAV-CG workshop, ACM Multimedia 2026.</span></li>
  <li><span class="news-date">Aug 2026</span> <span>Completed my Master's in Artificial Intelligence in Grenoble.</span></li>
  <li><span class="news-date">2025</span> <span>Our paper on <a href="https://ieeexplore.ieee.org/abstract/document/11415937">cross-cultural recipe transformation</a> was published at ICDMW 2025.</span></li>
</ul>

<h2><a href="{{ '/publications/' | relative_url }}" style="color: inherit">Selected Publications</a></h2>

{% include selected_papers.liquid %}

<div class="page-corners">
  <button class="emotion-figure" id="emotion-figure" type="button" title="Click to change the emotion" hidden>
    <canvas role="img" aria-label="Figure made of dots, gesturing in different emotions. Current emotion:"></canvas>
    <span class="emotion-name"></span>
  </button>

  <div class="robot-corner" id="robot-corner" data-src="{{ '/assets/robot/index.html' | relative_url }}">
    <img src="{{ '/assets/robot/still.png' | relative_url }}" alt="Black humanoid robot" loading="lazy" width="275" height="220">
  </div>

  <div class="globe-corner" id="globe-corner" role="img" aria-label="Globe marking India, France and the UK" data-src="{{ '/assets/globe/cobe.min.js' | relative_url }}" hidden>
    <div class="globe-stage">
      <canvas></canvas>
      <svg class="globe-satellite" viewBox="0 0 28 12" width="28" height="12">
        <rect x="0" y="2" width="9" height="8" rx="1" class="panel" />
        <rect x="19" y="2" width="9" height="8" rx="1" class="panel" />
        <path d="M9 6h10" />
        <rect x="11" y="1" width="6" height="10" rx="1.5" class="body" />
      </svg>
    </div>
  </div>
</div>

<script>
  (function () {
    /* Load the 3D robot only when it is scrolled into view, and only on devices with a cursor. */
    var corner = document.getElementById("robot-corner");
    var canHover = window.matchMedia("(hover: hover) and (pointer: fine) and (min-width: 576px)").matches;
    var lessMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var saveData = navigator.connection && navigator.connection.saveData;
    if (!corner || !canHover || lessMotion || saveData || !("IntersectionObserver" in window)) return;

    function loadRobot() {
      var frame = document.createElement("iframe");
      frame.title = "Interactive robot that follows the cursor";
      frame.tabIndex = -1;
      frame.src = corner.dataset.src;
      window.addEventListener("message", function (event) {
        if (event.source === frame.contentWindow && event.data === "robot-ready") corner.classList.add("is-ready");
      });
      /* The frame only sees the cursor when it is over the robot, so pass on movement from the rest of the page.
         Distances are halved because the frame is much smaller than the page. */
      window.addEventListener("pointermove", function (event) {
        if (!corner.classList.contains("is-ready")) return;
        var box = frame.getBoundingClientRect();
        var view = frame.contentWindow;
        var position = {
          clientX: box.width / 2 + (event.clientX - box.left - box.width / 2) / 2,
          clientY: box.height / 2 + (event.clientY - box.top - box.height / 2) / 2,
          bubbles: true,
        };
        view.dispatchEvent(new view.PointerEvent("pointermove", position));
        view.dispatchEvent(new view.MouseEvent("mousemove", position));
      });
      corner.appendChild(frame);
    }

    var observer = new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting) return;
      observer.disconnect();
      loadRobot();
    });
    observer.observe(corner);
  })();
</script>

<script defer src="{{ '/assets/previews/previews.js' | relative_url }}?v={{ site.time | date: '%s' }}"></script>
<script defer src="{{ '/assets/figure/figure.js' | relative_url }}?v={{ site.time | date: '%s' }}"></script>
<script defer src="{{ '/assets/drive/drive.js' | relative_url }}?v={{ site.time | date: '%s' }}"></script>

<script>
  (function () {
    /* Small globe marking places that are part of my story, with a satellite in orbit.
       It loads when scrolled near, and is drawn only while it is on screen. */
    var corner = document.getElementById("globe-corner");
    var test = document.createElement("canvas");
    if (!corner || !("IntersectionObserver" in window) || !(test.getContext("webgl2") || test.getContext("webgl"))) return;
    corner.hidden = false;

    var root = document.documentElement;
    var canvas = corner.querySelector("canvas");
    var satellite = corner.querySelector(".globe-satellite");
    var still = window.matchMedia("(prefers-reduced-motion: reduce)");
    /* latitude, longitude */
    var places = [
      [10.9, 79.4] /* Cauvery Delta, India (SICKLE) */,
      [28.61, 77.21] /* Delhi, India */,
      [22.57, 88.36] /* Kolkata, India */,
      [45.19, 5.72] /* Grenoble, France */,
      [52.2, 0.12] /* Cambridge, UK */,
    ];
    var facing = Math.PI * 1.5 - (42 * Math.PI) / 180; /* rotation that shows all the places: longitude 42 at the front */
    var turnSeconds = 70;
    var orbitSeconds = 16;
    var globe, frame, last, visible;
    var time = 0;

    function colors() {
      var dark = root.dataset.theme === "dark";
      return {
        dark: dark ? 1 : 0,
        baseColor: dark ? [0.5, 0.56, 0.64] : [1, 1, 1],
        glowColor: dark ? [0.16, 0.17, 0.19] : [0.93, 0.94, 0.96],
        markerColor: dark ? [0.455, 0.702, 0.933] : [0.122, 0.373, 0.651],
      };
    }

    function draw() {
      /* Start a little before the places reach the front */
      globe.update({ phi: facing + (still.matches ? 0 : (time / turnSeconds) * 2 * Math.PI - 0.3) });

      /* Tilted circular orbit; the satellite goes under the canvas on the far side */
      var angle = (time / orbitSeconds) * 2 * Math.PI + 0.5;
      var across = Math.cos(angle);
      var depth = Math.sin(angle);
      var radius = canvas.clientWidth * 0.5;
      var tilt = -0.5;
      var rise = depth * 0.35;
      var x = radius * (across * Math.cos(tilt) - rise * Math.sin(tilt));
      var y = radius * (across * Math.sin(tilt) + rise * Math.cos(tilt));
      satellite.style.transform = "translate(-50%, -50%) translate(" + x + "px, " + y + "px) rotate(" + tilt + "rad) scale(" + (0.85 + 0.15 * depth) + ")";
      satellite.style.zIndex = depth > 0 ? 2 : 0;
    }

    function tick(now) {
      time += Math.min((now - last) / 1000, 0.1);
      last = now;
      draw();
      frame = requestAnimationFrame(tick);
    }

    function run() {
      cancelAnimationFrame(frame);
      if (!globe) return;
      if (!visible || still.matches) return draw();
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }

    function load() {
      import(corner.dataset.src)
        .then(function (cobe) {
          var options = {
            devicePixelRatio: 3 /* smooths the dots at this small size */,
            width: canvas.clientWidth,
            height: canvas.clientHeight,
            phi: facing,
            theta: 0.42,
            diffuse: 1.2,
            mapSamples: 20000,
            mapBrightness: 9,
            markerElevation: 0,
            markers: places.map(function (place) {
              return { location: place, size: 0.1 };
            }),
          };
          globe = cobe.default(canvas, Object.assign(options, colors()));
          new MutationObserver(function () {
            globe.update(colors());
          }).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
          still.addEventListener("change", run);
          corner.classList.add("is-ready");
          run();
        })
        .catch(function () {
          corner.hidden = true;
        });
    }

    var requested = false;
    new IntersectionObserver(function (entries) {
      visible = entries[entries.length - 1].isIntersecting;
      if (visible && !requested) {
        requested = true;
        load();
      }
      run();
    }).observe(corner);
  })();
</script>
