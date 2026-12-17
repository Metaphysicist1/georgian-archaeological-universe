"use strict";

// The same record keeps its identity as geography gives way to epoch.
function startJourney({
  rows,
  sky,
  colors,
  T,
  link,
  credits,
  photoURL,
  icon,
  language,
  exit,
}) {
  const view = document.createElement("section");
  view.id = "journey";
  view.tabIndex = -1;
  view.innerHTML = `
    <div class="frame">
      <canvas aria-hidden="true"></canvas>
      <div class="scene-top">
        <div class="mark"><img src="${document.querySelector("#replay img").getAttribute("src")}" alt=""><span></span></div>
        <button class="translate"></button>
        <button class="skip"></button>
      </div>
      <div class="caption" aria-live="polite" aria-atomic="true"></div>
      <div class="scene-foot">
        <button class="next gold"></button>
        <div class="route"></div>
      </div>
    </div>
    <div class="stop"></div><div class="stop"></div><div class="stop"></div><div class="stop"></div>`;
  const behind = document.querySelectorAll(
    "body > header, body > main, body > footer",
  );
  behind.forEach((el) => el.setAttribute("inert", ""));
  document.body.append(view);
  const el = (selector) => view.querySelector(selector);
  const canvas = el("canvas"),
    ctx = canvas.getContext("2d");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const narrow = matchMedia(
    "(max-width:700px) and (orientation:portrait), (max-aspect-ratio:4/5)",
  );
  const focus = rows.find((r) => r.id === "dmanisi");
  const [fx, fy] = sky.merc(focus.lon, focus.lat);
  const field = rows.map((r) => ({
    r,
    map: sky.merc(r.lon, r.lat),
    orbit: sky.orbitPosition(r),
    color: colors[r.epochs[0]],
  }));
  const site = new Image(),
    skull = new Image();
  site.src = photoURL("dmanisi");
  skull.src = "assets/skull-5.webp";
  const [photo, author, license, terms] = credits.dmanisi;
  function imageNotice() {
    const current =
      chapter === 1
        ? site
        : chapter === 2
          ? skull
          : chapter === 0
            ? sky.relief
            : null;
    const caption = el(".caption");
    if (
      current?.complete &&
      !current.naturalWidth &&
      !caption.querySelector(".image-error")
    ) {
      const notice = document.createElement("small");
      notice.className = "image-error";
      notice.textContent = T(
        "Image unavailable. Reload to try again.",
        "სურათი მიუწვდომელია. განაახლეთ გვერდი.",
      );
      caption.append(notice);
    }
  }
  let chapter = -1,
    position = 0,
    frame = 0,
    w = 0,
    h = 0,
    target = 0;
  let pinX = 0,
    pinY = 0,
    sceneX = 0,
    sceneY = 0,
    sceneRadius = 0;
  function captions(n) {
    const chapters = [
      [
        T("Beneath Georgia", "საქართველოს სიღრმეში"),
        T(
          "Follow one point back 1.8 million years.",
          "ერთი წერტილიდან 1,8 მილიონი წლით უკან იმოგზაურეთ.",
        ),
        "",
      ],
      [
        T("Dmanisi", "დმანისი"),
        T(
          "Beneath a medieval town, archaeologists uncovered stone tools and the remains of early humans.",
          "შუა საუკუნეების ნაქალაქარის ქვეშ არქეოლოგებმა ქვის იარაღები და ადრეული ადამიანების ნაშთები აღმოაჩინეს.",
        ),
        link(focus.sources[2].url, "UNESCO") +
          " · " +
          link(photo, author) +
          " · " +
          link(terms, license),
      ],
      [
        T("Skull 5", "თავის ქალა №5"),
        T(
          "About 1.8 million years ago, this individual lived here. The cranium and jaw belong together.",
          "დაახლოებით 1,8 მილიონი წლის წინ ეს ადამიანი აქ ცხოვრობდა. თავის ქალა და ქვედა ყბა ერთ ინდივიდს ეკუთვნის.",
        ),
        link("https://pubmed.ncbi.nlm.nih.gov/24136960/", "D4500 + D2600") +
          " · " +
          link(
            "https://commons.wikimedia.org/wiki/File:Dmanisi_hominin_skull_D4500_and_mandible_D2600._National_Museum_of_Georgia.jpg",
            "Kober · CC0",
          ),
      ],
      [
        T("Through time", "დროში მოგზაურობა"),
        T(
          "Dmanisi sits among the Paleolithic sites. Each color marks a period. Gray means no period was assigned.",
          "დმანისი პალეოლითის ძეგლებს შორისაა. ფერი პერიოდს აღნიშნავს. ნაცრისფერ ჩანაწერებს პერიოდი არ აქვს მინიჭებული.",
        ),
        "",
      ],
    ];
    const [heading, body, source] = chapters[n];
    const label = T(
      ["Georgia", "Dmanisi", "Skull 5", "Universe"],
      ["საქართველო", "დმანისი", "ქალა №5", "სამყარო"],
    );
    const title = T(
      "Georgian Archaeological Universe",
      "საქართველოს არქეოლოგიური სამყარო",
    );
    view.ariaLabel = title;
    el(".mark span").textContent = title;
    el(".translate").textContent = T("ქა", "EN");
    el(".translate").ariaLabel = T("ქართული", "English");
    el(".skip").innerHTML =
      T("Skip to atlas", "ატლასზე გადასვლა") + icon("next");
    if (el(".caption").contains(document.activeElement))
      view.focus({ preventScroll: true });
    el(".caption").innerHTML =
      "<h2>" +
      heading +
      "</h2><p>" +
      body +
      "</p>" +
      (source ? "<small>" + source + "</small>" : "");
    el(".next").innerHTML =
      (n === 3
        ? icon("universe")
        : icon("next").replace(
            "<svg ",
            '<svg style="transform:rotate(90deg)" ',
          )) +
      T(
        ["Scroll to descend", "Reveal the find", "Pull back", "Explore in 3D"],
        ["ჩამოჰყევით", "იხილეთ აღმოჩენა", "დაშორება", "3D სამყაროში გადასვლა"],
      )[n];
    label.forEach((name, i) => {
      let b = el(".route").children[i];
      if (!b) {
        b = document.createElement("button");
        el(".route").append(b);
        b.onclick = () => go(i);
      }
      b.textContent = name;
      if (i === n) b.setAttribute("aria-current", "step");
      else b.removeAttribute("aria-current");
    });
    chapter = n;
    imageNotice();
  }
  function finish(explore) {
    observer.disconnect();
    cancelAnimationFrame(frame);
    motion.removeEventListener("change", schedule);
    sky.relief.removeEventListener("load", schedule);
    sky.relief.removeEventListener("error", imageNotice);
    // Keep only the painted frame for the hand-off. The atlas owns input immediately.
    const transition = explore && !motion.matches && position > 2.93;
    if (transition) {
      view.after(canvas);
      canvas.className = "handoff";
      canvas.inert = true;
      canvas.style.transformOrigin = sceneX + "px " + sceneY + "px";
    }
    view.remove();
    behind.forEach((el) => el.removeAttribute("inert"));
    exit(explore);
    if (transition)
      requestAnimationFrame(() => {
        const camera = sky.camera();
        const alignment =
          "translate(" +
          (camera.x - sceneX) +
          "px," +
          (camera.y - sceneY) +
          "px) scale(" +
          camera.radius / sceneRadius +
          ")";
        canvas
          .animate(
            [
              { transform: "none" },
              { transform: alignment, opacity: 1, offset: 0.77 },
              { transform: alignment, opacity: 0 },
            ],
            { duration: 780, easing: "cubic-bezier(.22,.74,.24,1)" },
          )
          .finished.finally(() => canvas.remove());
      });
  }
  function go(n) {
    if (n > 3) return finish(true);
    view.scrollTo({
      top: (Math.max(0, n) * (view.scrollHeight - view.clientHeight)) / 3,
      behavior: motion.matches ? "instant" : "smooth",
    });
  }
  el(".translate").onclick = () => {
    language();
    captions(chapter);
    schedule();
  };
  el(".skip").onclick = () => finish(false);
  el(".next").onclick = () => go(chapter + 1);
  // A mouse notch is smaller than the browser's snap distance. Advance once
  // per gesture, leaving touch scrolling and browser zoom to the browser.
  let wheelAt = -Infinity,
    distance = 0,
    advanced = false;
  view.addEventListener(
    "wheel",
    (e) => {
      if (e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      e.preventDefault();
      if (e.timeStamp - wheelAt > 180 || distance * e.deltaY < 0) {
        distance = 0;
        advanced = false;
      }
      wheelAt = e.timeStamp;
      distance += e.deltaY * (e.deltaMode === 0 ? 1 : 40);
      if (!advanced && Math.abs(distance) >= 32) {
        advanced = true;
        go(Math.min(3, chapter + Math.sign(distance)));
      }
    },
    { passive: false },
  );
  view.onkeydown = (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    e.stopPropagation();
    if (e.key === "Escape") return finish(false);
    if (e.key === "/") {
      e.preventDefault();
      finish(false);
      document.getElementById("query").focus();
      return;
    }
    if (e.key === " " && e.target !== view) return;
    const dest = {
      Home: 0,
      End: 3,
      ArrowDown: chapter + 1,
      ArrowRight: chapter + 1,
      PageDown: chapter + 1,
      ArrowUp: chapter - 1,
      ArrowLeft: chapter - 1,
      PageUp: chapter - 1,
      " ": chapter + (e.shiftKey ? -1 : 1),
    };
    if (Object.hasOwn(dest, e.key)) {
      e.preventDefault();
      if (!e.repeat) go(dest[e.key]);
    }
  };
  function onPin(e) {
    return Math.hypot(e.clientX - pinX, e.clientY - pinY) < 34;
  }
  canvas.onpointermove = (e) =>
    (canvas.style.cursor = onPin(e) ? "pointer" : "");
  canvas.onclick = (e) => {
    if (onPin(e)) go(chapter + 1);
  };
  const mix = (a, b, t) => a + (b - a) * t;
  function ease(t, a = 0, b = 1) {
    const x = Math.max(0, Math.min(1, (t - a) / (b - a)));
    return x * x * (3 - 2 * x);
  }
  function schedule() {
    if (!frame && view.isConnected) frame = requestAnimationFrame(draw);
  }
  function draw() {
    frame = 0;
    target = Math.max(
      0,
      Math.min(
        3,
        (3 * view.scrollTop) / (view.scrollHeight - view.clientHeight),
      ),
    );
    position = motion.matches
      ? Math.round(target)
      : mix(position, target, 0.24);
    if (Math.abs(target - position) < 0.001) position = target;
    else if (!motion.matches) schedule();
    const p = position,
      n = Math.round(p);
    if (n !== chapter) captions(n);
    const caption = el(".caption");
    caption.style.opacity = String(1 - ease(Math.abs(p - n), 0.23, 0.5));
    caption.style.translate = "0 " + (n - p) * 42 + "px";
    el(".route").style.setProperty("--position", (p / 3) * 100 + "%");
    const mobile = narrow.matches;
    const short = mobile && h <= 730;
    const cx = w * (mobile ? 0.5 : w <= 900 ? 0.69 : 0.66),
      cy = h * (mobile ? (short ? 0.303 : 0.32) : 0.49);
    const flight = ease(p, 0, 0.92),
      find = ease(p, 0.98, 1.98),
      space = ease(p, 2, 3);
    const width = Math.min(
      w * (mobile ? 0.92 : 0.61),
      h * (mobile ? 0.74 : 1.55),
    );
    const scale = (width / 1370) * Math.pow(5, flight);
    const x = cx - mix(sky.center[0], fx, flight) * scale;
    const y = cy - mix(sky.center[1], fy, flight) * scale;
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#060f18";
    ctx.fillRect(0, 0, w, h);
    const radius = Math.min(
      w * (mobile ? 0.437 : 0.295),
      h * (mobile ? (short ? 0.191 : 0.218) : 0.406),
    );
    sceneX = cx;
    sceneY = cy;
    sceneRadius = radius;
    const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, radius * 1.65);
    glow.addColorStop(0, "#19334a");
    glow.addColorStop(1, "#060f18");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
    const land = 1 - ease(p, 0.38, 0.96);
    if (land && sky.relief.naturalWidth) {
      ctx.globalAlpha = land * 0.92;
      ctx.drawImage(sky.relief, x, y, 2560 * scale, 2048 * scale);
    }
    const dig = ease(p, 0.39, 0.94) * (1 - ease(p, 1, 1.77));
    if (dig && site.naturalWidth) {
      const size =
        Math.max(w * (mobile ? 1 : 0.8), h * (mobile ? 1.03 : 1.6)) *
        (0.94 + 0.16 * find + 0.06 * flight);
      ctx.globalAlpha = dig;
      ctx.drawImage(
        site,
        cx - size * 0.5,
        cy - size * 0.33,
        size,
        (size * site.naturalHeight) / site.naturalWidth,
      );
    }
    if (p < 1.78) {
      ctx.globalAlpha = 1;
      ctx.save();
      ctx.translate(cx, cy);
      const rx = mix(width * 0.66, Math.max(w * 0.52, h * 0.9), flight),
        ry = mobile ? h * 0.26 : h * 0.56;
      ctx.scale(rx, ry);
      const shade = ctx.createRadialGradient(0, 0, 0.15, 0, 0, 1.17);
      shade.addColorStop(0, "#060f1800");
      shade.addColorStop(0.61, "#060f1844");
      shade.addColorStop(1, "#060f18");
      ctx.fillStyle = shade;
      ctx.fillRect(-3, -3, 6, 6);
      ctx.restore();
    }
    const fade = mobile
      ? ctx.createLinearGradient(0, 0, 0, h)
      : ctx.createLinearGradient(0, 0, w, 0);
    fade.addColorStop(0, mobile ? "#060f18ed" : "#060f18");
    if (mobile) {
      fade.addColorStop(0.15, "#060f1800");
      fade.addColorStop(short ? 0.41 : 0.46, "#060f1800");
      fade.addColorStop(short ? 0.51 : 0.59, "#060f18");
    } else {
      fade.addColorStop(w <= 900 ? 0.365 : 0.29, "#060f18f5");
      fade.addColorStop(0.535, "#060f1800");
    }
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, w, h);

    if (!mobile && dig) {
      const vignette = ctx.createLinearGradient(0, 0, 0, h);
      vignette.addColorStop(0, "#060f18ee");
      vignette.addColorStop(0.21, "#060f1800");
      vignette.addColorStop(0.72, "#060f1800");
      vignette.addColorStop(1, "#060f18fa");
      ctx.globalAlpha = dig;
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
    }
    const portrait = ease(p, 1.18, 1.93) * (1 - ease(p, 2.03, 2.82));
    if (portrait && skull.naturalWidth) {
      const size =
        (radius *
          (mobile ? 1.57 : 1.71) *
          (0.87 + 0.13 * find - 0.56 * space)) /
        550;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(size, size);
      ctx.translate(-617, -392);
      ctx.clip(outline, "evenodd");
      ctx.globalAlpha = portrait;
      ctx.drawImage(skull, 0, 0);
      ctx.restore();
    }
    const amount = 1 - ease(p, 0.16, 0.76) + ease(p, 1.17, 1.97);
    // Each point leaves its map location, gathers around the specimen, and
    // returns to its own projected position in the interactive universe.
    const arrival = ease(p, 2.08, 3);
    const pull = ease(p, 0.4, 1.7);
    if (amount > 0)
      for (const point of field) {
        const {
          r,
          map,
          orbit: [u, v, depth],
          color,
        } = point;
        const theta = (map[0] + map[1]) * 1.63 + space * 1.3;
        const ring =
          radius * (0.76 + depth * 0.33 + Math.sin(map[0] * 2.1) * 0.21);
        const sx = mix(
          x + map[0] * scale,
          cx + Math.cos(theta) * ring * 0.87,
          pull,
        );
        const sy = mix(y + map[1] * scale, cy + Math.sin(theta) * ring, pull);
        const t = ease(arrival, Math.max(0, (depth - 0.8) * 0.55), 1);
        const px = mix(sx, cx + u * radius * depth, t),
          py = mix(sy, cy + v * radius * depth, t);
        if (r === focus) {
          pinX = px;
          pinY = py;
        }
        if (!amount || px < 0 || px > w || py < 0 || py > h) continue;
        const dot = (r.sources ? 2.45 : mobile ? 0.86 : 1.23) * depth;
        const opacity =
          amount *
          (1 - 0.91 * pull * (1 - space)) *
          (r.precise === false ? 0.4 : 1);
        ctx.fillStyle = color;
        ctx.globalAlpha = opacity * 0.13;
        ctx.beginPath();
        ctx.arc(px, py, dot * 2.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = opacity;
        ctx.beginPath();
        ctx.arc(px, py, dot, 0, Math.PI * 2);
        ctx.fill();
      }
    const mark = 1 - ease(p, 0.38, 0.77) + ease(p, 2.68, 3);
    if (mark) {
      ctx.globalAlpha = mark;
      ctx.fillStyle = p > 2 ? colors.paleo : "#ffda91";
      ctx.strokeStyle = "#ffda91";
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(pinX, pinY, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(pinX, pinY, 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.textAlign = "center";
      ctx.font = "600 15px DM";
      ctx.lineWidth = 5;
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#06121ddd";
      const text = T(focus.name, focus.ka);
      ctx.strokeText(text, pinX, pinY - 21);
      ctx.fillText(text, pinX, pinY - 21);
      if (p > 2.68) {
        ctx.font = "500 " + (mobile ? 12 : 14) + "px DM";
        for (const [name, color, dx, dy] of [
          [T("Bronze Age", "ბრინჯაოს ხანა"), colors.bronze, 0.66, 0.01],
          [T("Medieval", "შუა საუკუნეები"), colors.medieval, -0.67, 0.02],
          [T("Antiquity", "ანტიკურობა"), colors.classical, 0, 0.54],
        ]) {
          ctx.fillStyle = color;
          ctx.strokeText(name, cx + radius * dx, cy + radius * dy);
          ctx.fillText(name, cx + radius * dx, cy + radius * dy);
        }
      }
    } else {
      pinX = cx;
      pinY = cy;
    }
    ctx.globalAlpha = 1;
  }
  // Specimen outline traced against the museum photograph in its original pixels.
  const outline = new Path2D(
    "M416 340 Q426 338 433 313 L439 293 Q438 271 444 243 Q439 209 467 193 Q471 178 502 166 L524 155 Q541 124 584 122 Q618 114 664 132 L700 153 Q732 157 748 170 Q777 180 785 211 L786 239 Q791 245 789 261 L799 297 Q812 287 815 314 L820 340 Q802 368 775 377 L768 399 Q766 433 757 488 L749 554 Q738 597 727 615 Q699 664 621 663 Q558 668 526 625 Q505 592 500 544 L488 497 Q477 452 461 416 Q447 412 442 399 L437 381 Q422 379 416 340 Z M496 406 Q512 416 520 417 L514 453 Z",
  );
  function resize() {
    w = view.clientWidth;
    h = view.clientHeight;
    const d = Math.min(devicePixelRatio, 2);
    canvas.width = w * d;
    canvas.height = h * d;
    ctx.scale(d, d);
    schedule();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(view);
  view.onscroll = schedule;
  for (const image of [sky.relief, site, skull]) {
    image.addEventListener("load", schedule);
    image.addEventListener("error", imageNotice);
  }
  motion.addEventListener("change", schedule);
  document.fonts.ready.then(schedule);
  resize();
  cancelAnimationFrame(frame);
  draw();
  view.focus({ preventScroll: true });
}
