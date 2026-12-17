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
      <button class="loupe" hidden></button>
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
  const focus = rows.find((r) => r.id === "vani");
  const [fx, fy] = sky.merc(focus.lon, focus.lat);
  const field = rows.map((r) => ({
    r,
    map: sky.merc(r.lon, r.lat),
    orbit: sky.orbitPosition(r),
    color: colors[r.epochs[0]],
  }));
  const gold = new Image();
  gold.src = photoURL(focus.id);
  const [photo, author, license, terms] = credits[focus.id];
  const catalogue =
    "https://golden-fleece.fitzmuseum.cam.ac.uk/objects/headdress/";
  const lens = el(".loupe");
  function imageNotice() {
    const current =
      chapter === 0 ? sky.relief : chapter === 1 || chapter === 2 ? gold : null;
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
    const credit = link(photo, author) + " · " + link(terms, license);
    const companion = document.getElementById("deck-explorer");
    const chapters = [
      [
        T("Beneath Georgia", "საქართველოს სიღრმეში"),
        T(
          "Follow the gold to Vani, a city of ancient Colchis.",
          "გაჰყევით ოქროს კვალს ვანისკენ, ძველი კოლხეთის ქალაქისკენ.",
        ),
        "",
      ],
      [
        T("Vani", "ვანი"),
        T(
          "In the late 4th century BCE, a Colchian goldsmith shaped a stag into a headdress ornament. Archaeologists found it in Grave 24.",
          "ძვ. წ. IV საუკუნის ბოლოს კოლხმა ოქრომჭედელმა თავსამკაულზე ირემი გამოსახა. არქეოლოგებმა ის 24-ე სამარხში იპოვეს.",
        ),
        link(catalogue, "GNM 1-2005/1") +
          " · " +
          credit +
          (companion
            ? '<br><a href="explorer.html">' +
              T("Explore more finds", "სხვა აღმოჩენები") +
              "</a>"
            : ""),
      ],
      [
        T("Hidden deer", "დამალული ირმები"),
        T(
          "Can you find three smaller deer around the stag? Move the lens or tap the gold to look closer.",
          "იპოვით სამი პატარა ირმის გამოსახულებას დიდი ირმის გარშემო? გადააადგილეთ ლუპა ან შეეხეთ ოქროს.",
        ),
        link(catalogue, T("Museum record", "კატალოგი")) + " · " + credit,
      ],
      [
        T("Through time", "დროში მოგზაურობა"),
        T(
          "Look for Vani in the violet cluster of ancient sites. Each color marks a period. Gray means no period was assigned.",
          "ვანი ანტიკური ხანის ძეგლებს შორის იისფრად ჩანს. ფერი პერიოდს აღნიშნავს. ნაცრისფერ ჩანაწერებს პერიოდი არ აქვს მინიჭებული.",
        ),
        "",
      ],
    ];
    const [heading, body, source] = chapters[n];
    const label = T(
      ["Georgia", "Vani", "Goldwork", "Universe"],
      ["საქართველო", "ვანი", "ოქრომჭედლობა", "სამყარო"],
    );
    lens.ariaLabel = T(
      "Magnifier. Use arrow keys to inspect the gold. Press Enter to center.",
      "ლუპა. გადაადგილებისთვის გამოიყენეთ ისრები. ცენტრში დასაბრუნებლად დააჭირეთ Enter-ს.",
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
        ["Scroll to Vani", "Look closer", "Pull back", "Explore in 3D"],
        ["ჩამოჰყევით", "დააკვირდით", "დაშორება", "3D სამყაროში გადასვლა"],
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
  // Lens coordinates are fractions of the displayed photograph, independent of DPR.
  let lensX = 0.48,
    lensY = 0.39,
    box = null;
  function moveLens(x, y) {
    lensX = Math.min(0.91, Math.max(0.09, x));
    lensY = Math.min(0.91, Math.max(0.09, y));
    schedule();
  }
  function inspect(e) {
    if (!box || chapter !== 2) return false;
    const x = (e.clientX - box.left) / box.width,
      y = (e.clientY - box.top) / box.height;
    if (e.currentTarget !== lens && (x < 0 || x > 1 || y < 0 || y > 1))
      return false;
    moveLens(x, y);
    return true;
  }
  lens.onkeydown = (e) => {
    const step = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    }[e.key];
    if (!step) return;
    e.preventDefault();
    e.stopPropagation();
    moveLens(lensX + 0.055 * step[0], lensY + 0.055 * step[1]);
  };
  lens.onclick = (e) => {
    if (!e.detail) moveLens(0.48, 0.39);
  };
  lens.onpointerdown = (e) => {
    lens.setPointerCapture(e.pointerId);
    inspect(e);
  };
  lens.onpointermove = inspect;
  canvas.onpointermove = (e) => {
    canvas.style.cursor =
      e.pointerType === "mouse" && inspect(e)
        ? "crosshair"
        : onPin(e)
          ? "pointer"
          : "";
  };
  canvas.onclick = (e) => {
    if (chapter === 2) inspect(e);
    else if (onPin(e)) go(chapter + 1);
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

    const reveal = ease(p, 0.4, 0.98) * (1 - ease(p, 2.06, 2.83));
    if (reveal && gold.naturalWidth) {
      // The gold occupies the middle two thirds of the original museum view.
      const size =
        radius * (1.59 + 0.14 * find) * (0.7 + 0.3 * flight - 0.47 * space);
      const left = cx - size / 2,
        top = cy - size / 2;
      box = { left, top, width: size, height: size };
      ctx.save();
      ctx.globalAlpha = reveal;
      ctx.translate(left, top);
      ctx.scale(size / 700, size / 700);
      ctx.translate(-145, -3);
      ctx.clip(outline);
      ctx.drawImage(gold, 0, 0, 940, 705);
      ctx.restore();
    } else box = null;
    const magnification = ease(p, 1.14, 1.94) * (1 - ease(p, 2.02, 2.5));
    const lensVisible = Boolean(box && n === 2 && magnification);
    if (!lensVisible && document.activeElement === lens) {
      view.focus({ preventScroll: true });
    }
    lens.hidden = !lensVisible;
    if (!lens.hidden) {
      const size = box.width;
      const r = size * 0.178;
      const lx = box.left + size * lensX,
        ly = box.top + size * lensY;
      Object.assign(lens.style, {
        left: lx + "px",
        top: ly + "px",
        width: 2 * r + "px",
        height: 2 * r + "px",
        opacity: magnification,
      });
      ctx.save();
      ctx.globalAlpha = magnification;
      ctx.beginPath();
      ctx.arc(lx, ly, r, 0, Math.PI * 2);
      ctx.clip();
      const zoom = 1 + 1.6 * magnification;
      const k = (size / 700) * zoom;
      ctx.drawImage(
        gold,
        lx - (145 + 700 * lensX) * k,
        ly - (3 + 700 * lensY) * k,
        940 * k,
        705 * k,
      );
      ctx.restore();
    }
    const amount = 1 - ease(p, 0.16, 0.76) + ease(p, 1.17, 1.97);
    // Each point leaves its map location, gathers around the ornament, and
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
      ctx.fillStyle = p > 2 ? colors.classical : "#ffda91";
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
          [T("Paleolithic", "პალეოლითი"), colors.paleo, 0, -0.54],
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
  // Trace the edges of the ornament in the 940 × 705 composition.
  const outline = new Path2D(
    "M181 97 L188 70 206 57 231 48 256 26 265 50 284 54 299 71 Q324 58 338 85 Q350 70 372 80 Q403 66 416 106 L436 145 456 68 Q477 42 492 76 L489 146 504 147 519 70 Q536 54 543 83 L544 149 568 119 Q570 69 608 72 L627 84 Q647 60 666 84 L707 45 716 25 743 49 Q784 47 804 95 L785 109 788 134 815 145 785 563 766 622 730 635 240 637 223 622 205 411 177 151 202 118 Z",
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
  for (const image of [sky.relief, gold]) {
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
