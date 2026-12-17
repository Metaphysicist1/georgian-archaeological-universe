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
      <div class="terrain" aria-hidden="true">
        <video muted loop playsinline preload="none"></video>
      </div>
      <canvas aria-hidden="true"></canvas>
      <canvas class="dust" aria-hidden="true"></canvas>
      <button class="loupe" hidden></button>
      <div class="scene-top">
        <div class="mark"><img src="${document.querySelector("#replay img").getAttribute("src")}" alt=""><span></span></div>
        <button class="motion"></button>
        <button class="translate"></button>
        <button class="skip"></button>
      </div>
      <div class="caption" aria-live="polite" aria-atomic="true"></div>
      <div class="scene-foot">
        <button class="return"></button>
        <button class="next"></button>
        <button class="locate"></button>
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
  const flight = flightBackground(el, motion, icon, T);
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
    const current = chapter === 2 ? sky.relief : chapter < 2 ? gold : null;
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
    const chapters = [
      [
        T("Ancient Colchis · Georgia", "ძველი კოლხეთი · საქართველო"),
        T("The gold <em>of Vani</em>", "ვანის ოქრო"),
        "",
        "",
      ],
      [
        T("Vani · Late 4th century BCE", "ვანი · ძვ. წ. IV საუკუნის ბოლო"),
        T("Hidden deer", "დამალული ირმები"),
        T(
          "A goldsmith shaped this stag for a headdress. Move the lens to find the three smaller deer.",
          "ოქრომჭედელმა თავსამკაულზე ირემი გამოსახა. ლუპით მოძებნეთ სამი პატარა ირემი.",
        ),
        link(catalogue, "GNM 1-2005/1") + " · " + credit,
      ],
      [
        T("Imereti · Georgia", "იმერეთი · საქართველო"),
        T("Vani", "ვანი"),
        T(
          "Archaeologists found the ornament in Grave 24 at Vani. The ring marks the site. Each light is an archaeological record.",
          "თავსამკაული ვანის 24-ე სამარხში იპოვეს. რგოლი ძეგლს აღნიშნავს, თითოეული ნათება კი არქეოლოგიურ ჩანაწერს.",
        ),
        link(catalogue, T("Grave 24", "სამარხი 24")) +
          " · " +
          link(focus.sources[0].url, "UNESCO"),
      ],
      [
        T(
          "Georgia · Archaeological sites",
          "საქართველო · არქეოლოგიური ძეგლები",
        ),
        T("Through time", "დროში მოგზაურობა"),
        T(
          "Each light now sits with sites from its period. Vani is in violet. Gray marks records without a period.",
          "ძეგლები პერიოდების მიხედვით დაჯგუფდა. ვანი იისფერია. ნაცრისფერ ჩანაწერებს პერიოდი არ აქვს მინიჭებული.",
        ),
        "",
      ],
    ];
    const [eyebrow, heading, body, source] = chapters[n];
    lens.ariaLabel = T(
      "Magnifier. Use arrow keys to inspect the gold. Press Enter to center.",
      "ლუპა. გადაადგილებისთვის გამოიყენეთ ისრები. ცენტრში დასაბრუნებლად დააჭირეთ Enter-ს.",
    );
    const title = T(
      "Georgian Archaeological Universe",
      "საქართველოს არქეოლოგიური სამყარო",
    );
    view.ariaLabel = title;
    el(".mark span").textContent = T("Georgian Atlas", "საქართველოს ატლასი");
    flight.label();
    el(".translate").textContent = T("ქა", "EN");
    el(".translate").ariaLabel = T("ქართული", "English");
    el(".skip").innerHTML = T("Atlas", "ატლასი") + icon("next");
    if (el(".caption").contains(document.activeElement))
      view.focus({ preventScroll: true });
    view.dataset.scene = n;
    el(".caption").innerHTML =
      '<div class="eyebrow">' +
      eyebrow +
      "</div><h2>" +
      heading +
      "</h2>" +
      (body ? "<p>" + body + "</p>" : "") +
      (source ? "<small>" + source + "</small>" : "");
    const previous = el(".return"),
      locate = el(".locate");
    if (document.activeElement === (n === 0 ? previous : locate))
      view.focus({ preventScroll: true });
    previous.hidden = n === 0;
    previous.innerHTML =
      icon("prev") +
      T(["", "Flight", "Gold", "Vani"], ["", "ფრენა", "ოქრო", "ვანი"])[n];
    locate.hidden = n !== 0;
    locate.innerHTML = icon("map") + T("Locate Vani", "ვანი რუკაზე");
    el(".next").innerHTML =
      T(
        [
          "Inspect the stag",
          "Locate Vani",
          "Follow the lights",
          "Explore in 3D",
        ],
        ["დააკვირდით ირემს", "ვანი რუკაზე", "გაჰყევით სინათლეს", "3D სამყარო"],
      )[n] + '<span aria-hidden="true"></span>';
    chapter = n;
    imageNotice();
  }
  function finish(explore) {
    flight.destroy();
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
  el(".return").onclick = () => go(chapter - 1);
  el(".locate").onclick = () => go(2);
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
    if (chapter === 0 && box)
      return (
        Math.hypot(e.clientX - sceneX, e.clientY - sceneY) < box.width * 0.72
      );
    return chapter >= 2 && Math.hypot(e.clientX - pinX, e.clientY - pinY) < 34;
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
    if (!box || chapter !== 1) return false;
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
    if (chapter === 1) inspect(e);
    else if (chapter === 2 && onPin(e)) go(1);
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

    const mobile = narrow.matches;
    const short = mobile && h <= 730;
    const cx = w * (mobile ? 0.5 : w <= 900 ? 0.69 : 0.66),
      cy = h * (mobile ? (short ? 0.303 : 0.32) : 0.49);
    const inspectGold = ease(p, 0, 1),
      locate = ease(p, 1, 2),
      space = ease(p, 2, 3);
    const width = Math.min(w * (mobile ? 1 : 0.65), h * (mobile ? 0.85 : 1.65));
    const scale = (width / 1370) * Math.pow(4, 1 - locate);
    const x = cx - mix(fx, sky.center[0], locate) * scale;
    const y = cy - mix(fy, sky.center[1], locate) * scale;
    ctx.clearRect(0, 0, w, h);
    const radius = Math.min(
      w * (mobile ? 0.437 : 0.295),
      h * (mobile ? (short ? 0.191 : 0.218) : 0.406),
    );
    sceneX = cx;
    sceneY = cy;
    sceneRadius = radius;
    const lights = [];
    const land = ease(p, 1.16, 1.97) * (1 - space);
    ctx.globalAlpha = 1;
    ctx.fillStyle =
      "rgba(4,13,22," + (0.12 + 0.45 * inspectGold + 0.38 * space) + ")";
    ctx.fillRect(0, 0, w, h);
    if (land && sky.relief.naturalWidth) {
      ctx.globalAlpha = land * 0.8;
      ctx.drawImage(sky.relief, x, y, 2560 * scale, 2048 * scale);
      ctx.globalAlpha = 1;
    }
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius * 1.6);
    glow.addColorStop(0, "#ffbd4c39");
    glow.addColorStop(0.52, "#e29c3e21");
    glow.addColorStop(1, "#b0742600");
    ctx.globalAlpha = 1 - locate;
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
    const fade = mobile
      ? ctx.createLinearGradient(0, 0, 0, h)
      : ctx.createLinearGradient(0, 0, w, 0);
    fade.addColorStop(0, mobile ? "#030c17ce" : "#03101acc");
    if (mobile) {
      fade.addColorStop(0.15, "#060f1800");
      fade.addColorStop(short ? 0.41 : 0.46, "#060f1800");
      fade.addColorStop(short ? 0.53 : 0.64, "#030c17c9");
      fade.addColorStop(1, "#040b10f7");
    } else {
      fade.addColorStop(w <= 900 ? 0.365 : 0.29, "#04101b99");
      fade.addColorStop(0.535, "#060f1800");
    }
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, w, h);

    const reveal = 1 - ease(p, 1.06, 1.72);
    if (reveal && gold.naturalWidth) {
      const size = radius * (1.24 + 0.49 * inspectGold) * (1 - locate * 0.92);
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
    const magnification = ease(p, 0.22, 0.98) * (1 - ease(p, 1.02, 1.6));
    const lensVisible = Boolean(box && n === 1 && magnification);
    if (!lensVisible && document.activeElement === lens) {
      view.focus({ preventScroll: true });
    }
    lens.hidden = !lensVisible;
    if (!lens.hidden) {
      const size = box.width;
      const r = size * 0.195;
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
      ctx.shadowBlur = 18;
      ctx.shadowColor = "#000c";
      ctx.fillStyle = "#15140f";
      ctx.beginPath();
      ctx.arc(lx, ly, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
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
    // A decorative orbit converges on the magnifier, then on the projected site.
    const arrival = ease(p, 2, 3);
    const pull = 1 - locate;
    const amount = ease(p, 1.1, 1.94);
    const ringX = mix(cx, cx + (lensX - 0.5) * radius * 1.73, inspectGold);
    const ringY = mix(cy, cy + (lensY - 0.5) * radius * 1.73, inspectGold);
    const ringSize = mix(radius * 0.79, radius * 0.337, inspectGold);
    drawOrbit(
      ctx,
      mix(ringX, x + fx * scale, locate),
      mix(ringY, y + fy * scale, locate),
      mix(ringSize, 21, locate),
      1 - space,
      p,
    );
    const palette = new Map();
    if (amount > 0)
      for (const [i, point] of field.entries()) {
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
        if (!palette.has(color)) {
          const tint = ease(p, 2, 2.83);
          const rgb = [255, 215, 139].map((c, j) =>
            Math.round(
              mix(c, parseInt(color.slice(1 + j * 2, 3 + j * 2), 16), tint),
            ),
          );
          palette.set(color, "rgb(" + rgb.join(",") + ")");
        }
        ctx.fillStyle = palette.get(color);
        if (i % 37 === 0) lights.push([px, py, ctx.fillStyle]);
        ctx.globalAlpha = opacity * 0.13;
        ctx.beginPath();
        ctx.arc(px, py, dot * 2.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = opacity;
        ctx.beginPath();
        ctx.arc(px, py, dot, 0, Math.PI * 2);
        ctx.fill();
      }
    flight.setCamera(cx, cy, radius, p, lights);
    const mark = ease(p, 1.68, 2);
    if (mark) {
      ctx.globalAlpha = mark;
      ctx.fillStyle = palette.get(colors.classical);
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
      ctx.strokeText(text, pinX, pinY - 31);
      ctx.fillText(text, pinX, pinY - 31);
      // Keep the selected object at its actual site as the lens contracts.
      if (gold.naturalWidth && p < 2.5) {
        ctx.save();
        ctx.globalAlpha = mark * (1 - ease(p, 2, 2.5));
        ctx.fillStyle = "#0a131a";
        ctx.beginPath();
        ctx.arc(pinX, pinY, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.translate(pinX - 15, pinY - 15);
        ctx.scale(30 / 700, 30 / 700);
        ctx.translate(-145, -3);
        ctx.clip(outline);
        ctx.drawImage(gold, 0, 0, 940, 705);
        ctx.restore();
      }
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

// Fine divisions on the orbit reuse the same center as the lens and site marker.
function drawOrbit(ctx, x, y, r, alpha, p) {
  if (!alpha || !r) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = "#ffe2a1";
  ctx.fillStyle = "#ffdda3";
  ctx.lineWidth = 0.85;
  for (const [scale, opacity] of [
    [1, 0.8],
    [1.086, 0.26],
    [1.31, 0.16],
  ]) {
    ctx.globalAlpha = alpha * opacity;
    ctx.beginPath();
    ctx.arc(0, 0, r * scale, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.rotate(p * 1.57);
  ctx.globalAlpha = alpha * Math.max(0, 1 - p);
  for (let i = 0; i < 180; i++) {
    ctx.rotate(Math.PI / 90);
    ctx.fillRect(
      -0.45,
      r * 1.086,
      i % 15 === 0 ? 1.4 : 0.9,
      i % 15 === 0 ? 8 : 2,
    );
  }
  ctx.rotate(Math.PI / 4);
  const a = (r * 1.086) / Math.sqrt(2);
  ctx.shadowBlur = 14;
  ctx.shadowColor = "#ffc955";
  ctx.fillRect(-a - 4, -a - 4, 8, 8);
  ctx.restore();
}

// Keep the video decoder and a light particle layer independent of the registry.
// Only camera movement or lens input needs to repaint thousands of records.
function flightBackground(el, motion, icon, T) {
  const film = el("video"),
    button = el(".motion"),
    dust = el(".dust"),
    ctx = dust.getContext("2d");
  const frame = el(".frame");

  film.src = "cinema/flight.mp4";
  film.muted = true;
  const motes = Array.from({ length: 260 }, (_, i) => ({
    angle: i * 2.39996,
    radius: 0.75 + 0.35 * Math.sin(i * 1.57) * Math.sin(i * 0.62),
    speed: 0.04 + (0.06 * (i % 13)) / 13,
  }));
  let x = 0,
    y = 0,
    r = 0,
    p = 0,
    raf = 0,
    previous = 0,
    time = 0,
    mx = 0,
    my = 0,
    dx = 0,
    dy = 0,
    lights = [],
    paused = motion.matches;
  function paint() {
    const w = dust.width,
      h = dust.height;
    ctx.clearRect(0, 0, w, h);
    // Only highlight points already projected from the records.
    ctx.globalCompositeOperation = "lighter";
    if (p > 1.8)
      lights.forEach(([px, py, color], i) => {
        const power =
          Math.pow(0.5 + 0.5 * Math.sin(i * 81.3 + time * 1.6), 7) *
          Math.min(1, (p - 1.8) * 5);
        if (power < 0.04) return;
        ctx.fillStyle = color;
        ctx.globalAlpha = power * 0.18;
        ctx.beginPath();
        ctx.arc(px, py, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = power * 0.83;
        ctx.fillRect(px - 1.4, py - 1.4, 2.8, 2.8);
      });
    const strength = Math.max(0, 1 - p);
    if (!strength) return;
    ctx.fillStyle = "#ffe4ac";

    for (const [i, m] of motes.entries()) {
      const a = m.angle + time * m.speed;
      const spread = i % 4 === 0 ? 2.85 : 1;
      const distance = r * m.radius * spread;
      const px = x + Math.cos(a) * distance + dx * spread * 9;
      const py = y + Math.sin(a) * distance + dy * spread * 9;
      const light = 0.5 + 0.46 * Math.sin(i * 19 + time * 0.94);
      const size = i % 19 === 0 ? 2.1 : 0.35 + light;
      ctx.globalAlpha = light * strength;
      ctx.beginPath();
      ctx.arc(px, py, size, 0, Math.PI * 2);
      ctx.fill();
      if (i % 19 === 0) {
        ctx.fillRect(px - 7, py - 0.4, 14, 0.8);
        ctx.fillRect(px - 0.4, py - 7, 0.8, 14);
      }
    }
    // A tilted orbit passes behind the photograph and comes forward at the rim.
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.43 + dy * 0.06);
    ctx.strokeStyle = "#ffd891";
    ctx.lineWidth = 0.8;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.globalAlpha = strength * (0.42 - i * 0.12);
      ctx.ellipse(
        0,
        0,
        r * (1.46 + i * 0.06),
        r * (0.39 + i * 0.035),
        dx * 0.05,
        -1.18,
        Math.PI + 1.18,
      );
      ctx.stroke();
    }
    ctx.restore();
  }
  function tick(now) {
    if (now - previous > 30) {
      time += Math.min(0.06, (now - previous) / 1000);
      previous = now;
      dx += (mx - dx) * 0.07;
      dy += (my - dy) * 0.07;
      film.style.transform =
        "translate(" +
        -dx * 1.3 +
        "%," +
        -dy * 1.3 +
        "%) scale(" +
        (1.05 + p * 0.14) +
        ")";
      // Dissolve through the poster on either side of the flight's cut.
      if (film.duration && !film.paused) {
        const edge = Math.min(
          film.currentTime,
          film.duration - film.currentTime,
        );
        film.style.opacity = Math.min(1, edge / 1.1);
      }
      if (p < 1 || p > 1.8) paint();
    }
    raf = requestAnimationFrame(tick);
  }
  frame.onpointermove = (e) => {
    if (e.pointerType === "mouse") {
      mx = (e.clientX / innerWidth - 0.5) * 2;
      my = (e.clientY / innerHeight - 0.5) * 2;
    }
  };
  function label() {
    button.innerHTML = icon(paused ? "play" : "pause");
    button.title = button.ariaLabel = paused
      ? T("Play motion", "მოძრაობის ჩართვა")
      : T("Pause motion", "მოძრაობის შეჩერება");
  }
  function sync() {
    cancelAnimationFrame(raf);
    label();
    if (paused || document.hidden) {
      film.pause();
      return;
    }
    raf = requestAnimationFrame(tick);
    film.play().catch((error) => {
      if (!film.isConnected || paused || document.hidden) return;
      film.style.opacity = 0;
      if (error.name === "NotAllowedError") {
        paused = true;
        cancelAnimationFrame(raf);
        label();
      }
    });
  }
  film.onerror = () => {
    film.style.opacity = 0;
  };
  function preference() {
    paused = motion.matches;
    sync();
  }
  button.onclick = () => {
    paused = !paused;
    sync();
  };
  document.addEventListener("visibilitychange", sync);
  motion.addEventListener("change", preference);
  sync();
  return {
    label,
    setCamera(cx, cy, radius, position, highlights) {
      lights = highlights;
      x = cx;
      y = cy;
      r = radius;
      p = position;
      if (
        dust.width !== frame.clientWidth ||
        dust.height !== frame.clientHeight
      ) {
        dust.width = frame.clientWidth;
        dust.height = frame.clientHeight;
      }
      paint();
    },
    destroy() {
      document.removeEventListener("visibilitychange", sync);
      motion.removeEventListener("change", preference);
      cancelAnimationFrame(raf);
      film.pause();
      film.removeAttribute("src");
      film.load();
    },
  };
}
