/* The map and orbit view share a screen-space picking pass. */
function createSky(host, canvas, labels, tip, choose, T, title, colors) {
  const ctx = canvas.getContext("2d"),
    relief = new Image();
  relief.onload = schedule;
  relief.src = "assets/relief.webp";
  /** @returns {[number,number]} */
  const merc = (lon, lat) => [
    (lon / 360 + 0.5) * 65536 - 154 * 256,
    (0.5 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / (2 * Math.PI)) *
      65536 -
      91 * 256,
  ];
  const center = merc(43.36, 42.28);
  let rows = [],
    active,
    mode,
    period,
    zoom = 1,
    dx = 0,
    dy = 0,
    yaw = 0,
    pitch = 0,
    frame,
    points = [],
    drag,
    cameraRadius,
    cx,
    cy;
  const phases = Object.keys(colors);
  const mobile = () => matchMedia("(max-width:760px)").matches;
  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function reset() {
    zoom = 1;
    dx = dy = yaw = pitch = 0;
    schedule();
  }
  function display(list, selected, view, epoch) {
    if (mode !== view || period !== epoch) reset();
    rows = list;
    mode = view;
    period = epoch;
    active = selected;
    host.hidden = view === "index";
    tip.hidden = true;
    schedule();
  }
  function hash(s) {
    let h = 0;
    for (const c of s) h = (Math.imul(h, 31) + c.codePointAt(0)) | 0;
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function star(
    r,
    epoch,
    clustered = period === "all",
    rotation = yaw,
    tilt = pitch,
  ) {
    const n = phases.indexOf(epoch),
      theta = (n * Math.PI) / 4 - 1.6;
    const seed = hash("site-" + r.id + "-index"),
      phi = hash(r.id + "angle") * 6.28,
      angle = hash(r.region + "region") * 6.28;
    const radius = 0.035 + (clustered ? 0.27 : 0.64) * Math.sqrt(seed);
    const x =
      Number(clustered) * 0.66 * Math.cos(theta) +
      Math.cos(angle) * 0.095 +
      Math.cos(phi) * radius;
    const y =
      Number(clustered) * 0.53 * Math.sin(theta) +
      Math.sin(angle) * 0.085 +
      Math.sin(phi) * radius;
    const z =
      (hash(r.type + "kind") - 0.5) * 0.49 + (hash(r.id + "star") - 0.5) * 0.24;
    const u = x * Math.cos(rotation) - z * Math.sin(rotation),
      v = x * Math.sin(rotation) + z * Math.cos(rotation);
    const depth = v * Math.cos(tilt) + y * Math.sin(tilt);
    return [u, y * Math.cos(tilt) - v * Math.sin(tilt), 2.7 / (2.7 - depth)];
  }
  function draw() {
    frame = null;
    if (host.hidden || !mode) return;
    const w = host.clientWidth,
      h = host.clientHeight,
      d = Math.min(2, window.devicePixelRatio || 1);
    if (!w || !h) return;
    const small = mobile() && innerHeight > 600,
      panel = active ? document.querySelector("aside") : null;
    const right = w - (!small && panel ? panel.offsetWidth + 28 : 0);
    const bottom = h - (small && panel ? panel.offsetHeight : 0);
    const top = small ? 78 : 60;
    cx = right / 2;
    cy = (top + bottom) / 2;
    canvas.width = w * d;
    canvas.height = h * d;
    ctx.scale(d, d);
    ctx.fillStyle = "#07141d";
    ctx.fillRect(0, 0, w, h);
    const orbit = mode === "universe";
    const scale =
      Math.min(
        (right - (small ? 12 : 40)) / 1370,
        Math.max(145, bottom - top - 45) / 700,
      ) * zoom;
    const radius =
      Math.min(right * 0.445, Math.max(100, bottom - top) * 0.49) * zoom;
    cameraRadius = radius;
    const xy = ([x, y]) => [
      cx + dx + (x - center[0]) * scale,
      cy + dy + (y - center[1]) * scale,
    ];
    if (!orbit) {
      const [x, y] = xy([0, 0]);
      if (relief.naturalWidth) {
        ctx.drawImage(relief, x, y, 2560 * scale, 2048 * scale);
        ctx.fillStyle = "#06152142";
        ctx.fillRect(0, 0, w, h);
      }
      ctx.strokeStyle = "#b9daef0c";
      ctx.lineWidth = 1;
      for (let i = 35; i <= 52; i++) {
        const [u, v] = xy(merc(i, i));
        ctx.beginPath();
        ctx.moveTo(u, 0);
        ctx.lineTo(u, h);
        ctx.moveTo(0, v);
        ctx.lineTo(w, v);
        ctx.stroke();
      }
      ctx.textAlign = "center";
      for (const [lon, lat, en, ka] of [
        [40.44, 42.05, "Black Sea", "შავი ზღვა"],
        [44.05, 43.48, "R U S S I A", "რუსეთი"],
        [41.8, 40.92, "T Ü R K İ Y E", "თურქეთი"],
        [44.45, 40.86, "A R M E N I A", "სომხეთი"],
        [46.4, 41, "A Z E R B A I J A N", "აზერბაიჯანი"],
      ]) {
        const [u, v] = xy(merc(lon, lat));
        if (small && en !== "Black Sea") continue;
        ctx.fillStyle = "#c2d4d47d";
        ctx.font =
          en === "Black Sea"
            ? small
              ? "italic 13px Garamond"
              : "italic 22px Garamond"
            : "11px DM";
        ctx.fillText(T(en, ka), u, v);
      }
    } else {
      const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, w * 0.63);
      g.addColorStop(0, "#14283a");
      g.addColorStop(1, "#040a12");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    const shade = ctx.createRadialGradient(
      cx,
      cy,
      right * 0.27,
      cx,
      cy,
      Math.max(right * 0.68, h * 0.7),
    );
    shade.addColorStop(0, "#040b1100");
    shade.addColorStop(1, "#040c15ad");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, w, h);
    points = rows
      .map((r) => {
        const epoch = period === "all" ? r.epochs[0] : period;
        const [u, v, f] = orbit ? star(r, epoch) : [0, 0, 1];
        const [x, y] = orbit
          ? [cx + dx + u * radius * f, cy + dy + v * radius * f]
          : xy(merc(r.lon, r.lat));
        return { x, y, f, r, color: colors[epoch] };
      })
      .filter((p) => p.x > -20 && p.x < w + 20 && p.y > -20 && p.y < h + 20);
    const focused = points.find((p) => p.r === active);
    if (orbit && focused) {
      const peers = points.filter(
        (p) =>
          p.r !== active &&
          p.r.region === active.region &&
          p.r.epochs.some(
            (e) =>
              active.epochs.includes(e) &&
              e !== "unknown" &&
              (period === "all" || period === e),
          ),
      );
      ctx.lineWidth = 0.85;
      ctx.strokeStyle = "#ffe1a959";
      ctx.beginPath();
      for (const p of peers) {
        ctx.moveTo(focused.x, focused.y);
        ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    }
    ctx.save();
    ctx.globalCompositeOperation = orbit ? "lighter" : "source-over";
    for (const { x, y, r, f, color } of points) {
      const size =
        (r.sources ? 3 : orbit ? 1.45 : small ? 1.02 : 1.55) *
        f *
        Math.min(1.7, zoom ** 0.32);
      ctx.fillStyle = color;
      ctx.globalAlpha = r.precise === false ? 0.38 : 0.84;
      ctx.beginPath();
      ctx.arc(x, y, size, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = orbit ? 0.055 : 0.1;
      ctx.beginPath();
      ctx.arc(x, y, size * 2.7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    const priority = [
      "vardzia",
      "vani",
      "dmanisi",
      "chazhashi",
      "gremi",
      "uplistsikhe",
      "gonio",
      "nokalakevi",
      "david-gareji",
      "dzudzuana",
      "grakliani",
      "gelati",
      "samtavro",
    ];
    const rank = (p) =>
      p.r === active
        ? -2
        : priority.includes(p.r.id)
          ? priority.indexOf(p.r.id)
          : 99;
    const named = points
      .filter((p) => p.r.sources || p.r === active)
      .sort((a, b) => rank(a) - rank(b));
    const boxes = [],
      fragment = document.createDocumentFragment();
    for (const { x, y, r, color } of named) {
      if (x < 8 || x > right - 8 || y > bottom - 6 || y < 18) continue;
      const name = title(r),
        half = Math.min(140, Math.max(36, name.length * 4.6));
      if (
        r !== active &&
        (boxes.some(
          (b) => Math.abs(x - b.x) < b.half + half && Math.abs(y - b.y) < 57,
        ) ||
          (y < 97 && x < 365) ||
          (y > bottom - 55 && x < 230))
      )
        continue;
      boxes.push({ x, y, half });
      const b = document.createElement("button");
      b.className = "pin" + (r === active ? " active" : "");
      b.style.cssText = "left:" + x + "px;top:" + y + "px;--c:" + color;
      const label = document.createElement("span");
      label.textContent = name;
      if (name.length > 30) label.textContent = name.slice(0, 27) + "…";
      b.append(label);
      b.onclick = () => choose(r, [], true);
      fragment.append(b);
    }
    labels.replaceChildren(fragment);
  }
  function hit(x, y) {
    return points
      .map((p) => [Math.hypot(x - p.x, y - p.y), p.r])
      .filter(([d]) => d < 10)
      .sort((a, b) => a[0] - b[0])
      .map((a) => a[1]);
  }
  function magnify(k, x = cx, y = cy) {
    if (!Number.isFinite(cx)) return;
    const next = Math.max(0.85, Math.min(16, zoom * k));
    k = next / zoom;
    if (mode === "universe") {
      x = cx;
      y = cy;
    }
    dx = (dx + cx - x) * k + x - cx;
    dy = (dy + cy - y) * k + y - cy;
    zoom = next;
    tip.hidden = true;
    schedule();
  }
  function move(x, y) {
    if (mode === "universe") {
      yaw += x / 120;
      pitch += y / 120;
    } else {
      dx += x;
      dy += y;
    }
    schedule();
  }
  canvas.onwheel = (e) => {
    e.preventDefault();
    magnify(Math.exp(-Math.sign(e.deltaY) * 0.18), e.offsetX, e.offsetY);
  };
  canvas.onpointerdown = (e) => {
    if (drag) return;
    tip.hidden = true;
    canvas.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
  };
  canvas.onpointermove = (e) => {
    if (drag) {
      if (e.pointerId !== drag.id) return;
      const x = e.clientX - drag.x,
        y = e.clientY - drag.y;
      if (Math.hypot(x, y) > 3 || drag.moved) {
        drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: true };
        move(x, y);
      }
    } else if (e.pointerType !== "touch") {
      const matches = hit(e.offsetX, e.offsetY);
      tip.hidden = !matches.length;
      canvas.style.cursor = matches.length ? "pointer" : "grab";
      if (matches.length) {
        tip.textContent =
          title(matches[0]) +
          (matches.length > 1 ? " +" + (matches.length - 1) : "");
        tip.style.left =
          Math.max(0, Math.min(host.clientWidth - 250, e.offsetX + 12)) + "px";
        tip.style.top = Math.max(0, e.offsetY - 46) + "px";
      }
    }
  };
  canvas.onpointercancel = () => {
    drag = null;
  };
  canvas.onpointerleave = () => {
    tip.hidden = true;
  };
  canvas.onpointerup = (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    if (!drag.moved) {
      const items = hit(e.offsetX, e.offsetY);
      if (items.length) choose(items[0], items);
    }
    drag = null;
  };
  canvas.onkeydown = (e) => {
    if (e.key === "+" || e.key === "=") magnify(1.4);
    if (e.key === "-") magnify(1 / 1.4);
    if (e.key === "Home") reset();
    const steps = {
      ArrowLeft: [-42, 0],
      ArrowRight: [42, 0],
      ArrowUp: [0, -42],
      ArrowDown: [0, 42],
    };
    if (steps[e.key]) {
      e.preventDefault();
      move(...steps[e.key]);
    }
  };
  const observer = new ResizeObserver(schedule);
  observer.observe(host);
  observer.observe(document.querySelector("aside"));
  document.fonts.ready.then(schedule);
  return {
    display,
    reset,
    magnify,
    redraw: schedule,
    relief,
    merc,
    center,
    camera: () => ({
      x: cx,
      y: cy + host.getBoundingClientRect().top,
      radius: cameraRadius,
    }),
    orbitPosition: (r) => star(r, r.epochs[0], true, 0, 0),
  };
}
