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

<div class="robot-panel" id="robot-panel" data-src="{{ '/assets/robot/index.html' | relative_url }}">
  <img src="{{ '/assets/robot/still.png' | relative_url }}" alt="Black humanoid robot" loading="lazy" width="500" height="400">
</div>
<p class="robot-credit">Robot based on <a href="https://community.spline.design/file/615b9422-9985-43f6-8593-d7d7bc3b0be1">NEXBOT</a> by @aximoris (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>), modified and made with Spline.</p>

<script>
  (function () {
    /* Load the 3D robot only when it is scrolled into view, and only on devices with a cursor. */
    var panel = document.getElementById("robot-panel");
    var canHover = window.matchMedia("(hover: hover) and (pointer: fine) and (min-width: 576px)").matches;
    var lessMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var saveData = navigator.connection && navigator.connection.saveData;
    if (!panel || !canHover || lessMotion || saveData || !("IntersectionObserver" in window)) return;

    function loadRobot() {
      var frame = document.createElement("iframe");
      frame.title = "Interactive robot that follows the cursor";
      frame.tabIndex = -1;
      frame.src = panel.dataset.src;
      window.addEventListener("message", function (event) {
        if (event.source === frame.contentWindow && event.data === "robot-ready") panel.classList.add("is-ready");
      });
      /* The frame only sees the cursor when it is over the robot, so pass on movement from the rest of the page. */
      window.addEventListener("pointermove", function (event) {
        if (!panel.classList.contains("is-ready")) return;
        var box = frame.getBoundingClientRect();
        var view = frame.contentWindow;
        var position = { clientX: event.clientX - box.left, clientY: event.clientY - box.top, bubbles: true };
        view.dispatchEvent(new view.PointerEvent("pointermove", position));
        view.dispatchEvent(new view.MouseEvent("mousemove", position));
      });
      panel.appendChild(frame);
    }

    var observer = new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting) return;
      observer.disconnect();
      loadRobot();
    });
    observer.observe(panel);
  })();
</script>
