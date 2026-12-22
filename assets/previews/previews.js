/* Animated paper images: one plays at a time, then rests; a click or tap plays that image straight away.
   The drawings and their animations are in assets/img/publication_preview/*.svg. An image cannot react to clicks, so this script
   puts the drawing itself in the page and moves it through the movements listed in its data-moves attribute.
   Without this script (or if anything here fails) the images still loop on their own. No dependencies. */
(function () {
  const images = Array.from(document.querySelectorAll(".publications img.preview")).filter((image) => /\.svg(\?|$)/.test(image.src));
  if (!images.length || !("IntersectionObserver" in window) || !ShadowRoot.prototype.getAnimations) return;

  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  const pause = 1000; /* quiet time between two images */
  const rest = 5000; /* shortest time before the same image plays again by itself */
  const previews = [];

  async function prepare(image) {
    const text = await (await fetch(image.src)).text();
    const svg = new DOMParser().parseFromString(text, "image/svg+xml").documentElement;
    if (!svg.dataset.moves) return null;

    const button = document.createElement("button");
    button.type = "button";
    button.className = image.className;
    button.title = "Click to play";
    button.setAttribute("aria-label", svg.querySelector("title").textContent + ". Click to play.");
    button.style.cssText = "display: block; width: 100%; padding: 0; border: 0; overflow: hidden; cursor: pointer;";
    svg.querySelector("title").remove();
    /* Reduced motion is handled below: nothing plays by itself, and a click shows the next picture without movement */
    svg.querySelectorAll("style[media]").forEach((style) => style.remove());
    svg.removeAttribute("width");
    svg.removeAttribute("height");
    svg.setAttribute("aria-hidden", "true");
    svg.style.cssText = "display: block; width: 100%; height: auto;";

    /* The shadow root keeps the styles and ids of each drawing apart from the page and from the other drawings */
    const holder = document.createElement("span");
    holder.style.display = "block";
    holder.attachShadow({ mode: "open" }).appendChild(document.importNode(svg, true));
    button.appendChild(holder);

    const start = Number(svg.dataset.start);
    const cycle = Number(svg.dataset.cycle);
    const speed = Number(svg.dataset.speed || 1);
    const moves = svg.dataset.moves.split(" ").map((move) => move.split("-").map(Number));
    return { image, button, holder, start, cycle, speed, moves, current: 0, playing: false, visible: false, ended: 0, timer: 0 };
  }

  const animations = (preview) => preview.holder.shadowRoot.getAnimations();

  /* Show the drawing as it is at a moment of its cycle (in seconds) */
  function stopAt(preview, seconds) {
    animations(preview).forEach((animation) => {
      animation.pause();
      animation.currentTime = (seconds - preview.start + preview.cycle) * 1000;
    });
  }

  function play(preview) {
    const interrupted = preview.playing;
    clearTimeout(preview.timer);
    preview.current = (preview.current + 1) % preview.moves.length;
    const [from, to] = preview.moves[preview.current];
    const finish = () => {
      stopAt(preview, to);
      preview.playing = false;
      preview.ended = performance.now();
    };
    if (still.matches) {
      finish();
      return 0;
    }
    preview.playing = true;
    stopAt(preview, from);
    animations(preview).forEach((animation) => {
      animation.playbackRate = preview.speed;
      animation.play();
    });
    /* A movement starts from the picture where the last one ended; only a click in the middle of one needs softening */
    if (interrupted) preview.holder.animate([{ opacity: 0.2 }, { opacity: 1 }], 200);
    const duration = ((to - from) * 1000) / preview.speed;
    preview.timer = setTimeout(finish, duration);
    return duration;
  }

  /* ---------- Taking turns, from the top of the page down ---------- */
  let turn = 0;
  let turnTimer;
  const nextTurn = (delay) => {
    clearTimeout(turnTimer);
    if (!still.matches) turnTimer = setTimeout(takeTurn, delay);
  };

  function takeTurn() {
    const now = performance.now();
    const ready = (preview) => preview.visible && !preview.playing && now - preview.ended > rest;
    const order = previews.map((_, i) => (turn + i) % previews.length);
    const chosen = document.hidden || previews.some((preview) => preview.playing) ? undefined : order.find((i) => ready(previews[i]));
    if (chosen === undefined) return nextTurn(500);
    turn = chosen + 1;
    nextTurn(play(previews[chosen]) + pause);
  }

  Promise.all(images.map((image) => prepare(image).catch(() => null))).then((prepared) => {
    previews.push(...prepared.filter(Boolean));
    const observer = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          previews.find((preview) => preview.button === entry.target).visible = entry.isIntersecting;
        }),
      { threshold: 0.6 }
    );
    previews.forEach((preview, i) => {
      preview.image.replaceWith(preview.button);
      stopAt(preview, preview.moves[0][1]);
      preview.ended = -rest;
      observer.observe(preview.button);
      preview.button.addEventListener("click", () => {
        turn = i + 1;
        nextTurn(play(preview) + pause);
      });
    });
    still.addEventListener("change", () => nextTurn(pause));
    nextTurn(1000);
  });
})();
