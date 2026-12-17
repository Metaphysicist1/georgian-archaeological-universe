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

// A find and its attribution must change together, even on image load failure.
function showFinds(container, items, T) {
  container.innerHTML = `<img alt=""><span aria-live="polite"></span><div></div><button type="button" class="nextFind"></button>`;
  const image = container.querySelector("img");
  const caption = container.querySelector("span");
  const credit = container.querySelector("div");
  const next = container.querySelector("button");
  let index = 0;
  function show() {
    const photo = items[index];
    image.hidden = false;
    image.alt = caption.textContent = photo.caption;
    image.onerror = () => {
      image.hidden = true;
      caption.textContent = photo.caption + " · " + T("Photo unavailable", "ფოტო მიუწვდომელია");
    };
    image.src = photo.src;
    credit.replaceChildren();
    for (const [url, label] of [
      [photo.reference, photo.record || T("Evidence", "წყარო")],
      [photo.source, photo.author], [photo.terms, photo.license],
    ]) {
      if (!url?.startsWith("https://")) continue;
      const a = document.createElement("a");
      a.href = url;
      a.textContent = label;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      credit.append(a);
    }
    next.hidden = items.length < 2;
    next.textContent = (index+1) + " / " + items.length + " · " + T("Next find", "შემდეგი აღმოჩენა") + " →";
  }
  next.onclick = () => { index = (index + 1) % items.length; show(); };
  show();
}

// Spiral presentation. One selectable star per agency record.
// Decorative dust is never picked. Only explicit profile crosswalks carry photos.
function showConstellation(root, rows, photos, eras, T, openAtlas) {
  root.innerHTML = `
<canvas tabindex="0" aria-label="${T("Drag or use arrows to rotate. Enter selects the next photographed place. Home resets.", "გადაადგილეთ ან გამოიყენეთ ისრები. Enter აჩვენებს შემდეგ ფოტოს. Home აბრუნებს საწყის ხედს.")}"></canvas>
<div class="skyTitle"><small>${T("Georgian Atlas", "საქართველოს ატლასი")} · 01</small>
<h2>${T("Archaeological Universe", "არქეოლოგიური სამყარო")}</h2></div>
<div class="skyTools">
<button class="skyMotion"></button>
<button aria-label="${T("Zoom in", "გადიდება")}" data-zoom="in">+</button>
<button aria-label="${T("Zoom out", "შემცირება")}" data-zoom="out">−</button>
<button aria-label="${T("Reset view", "საწყისი ხედი")}" class="skyReset">↺</button></div>
<div class="skyPreview" hidden><strong></strong><section></section></div>
<div class="skyFoot"><div aria-live="polite"><small></small><h3></h3>
<a target="_blank" rel="noopener noreferrer"></a> <button class="skyOpen">${T("Locate on map", "რუკაზე ნახვა")} →</button></div>
<button class="skyNext">${T("Next star", "შემდეგი ვარსკვლავი")} &nbsp; →</button></div>
<div class="skyHint">${T("Drag to orbit · Gold rings mark photos · Positions are illustrative", "გადაადგილეთ · ოქროს რგოლები აღნიშნავს ფოტოებს · განლაგება პირობითია")}</div>`;
  const $ = (q) => root.querySelector(q),
    cv = $("canvas"),
    c = cv.getContext("2d"),
    tau = Math.PI * 2,
    { sin, cos, min, max, pow, round } = Math,
    clamp = (x, l = 0, h = 1) => max(l, min(h, x)),
    mix = (x, y, t) => x + (y - x) * t,
    rand = (i) => {
      let s = sin(i * 23.745 + 9.235) * 64783.713;
      return s - Math.floor(s);
    },
    motion = matchMedia("(prefers-reduced-motion: reduce)"),
    pt = (e) => {
      let r = cv.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
  let w, h, m, d;
  function dot(x, y, r, col) {
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    c.fillStyle = col;
    c.fill();
  }
  function ring(x, y, r, col, b = 0.7) {
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    c.lineWidth = b;
    c.strokeStyle = col;
    c.stroke();
  }
  const sprites = new Map();
  function light(x, y, r, col) {
    if (x + r < 0 || y + r < 0 || x - r > w || y - r > h) return;
    if (!sprites.has(col)) {
      const sprite = document.createElement("canvas");
      sprite.width = sprite.height = 128;
      const ctx = sprite.getContext("2d");
      const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, col);
      g.addColorStop(1, col.slice(0, 7) + "00");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
      sprites.set(col, sprite);
    }
    c.drawImage(sprites.get(col), x - r, y - r, r * 2, r * 2);
  }
  function line(x, y, a, b, col, t = 0.7) {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(a, b);
    c.lineWidth = t;
    c.strokeStyle = col;
    c.stroke();
  }
  function size() {
    w = cv.clientWidth;
    h = cv.clientHeight;
    m = w <= 530;
    d = Math.min(2, devicePixelRatio || 1);
    cv.width = round(w * d);
    cv.height = round(h * d);
    c.setTransform(d, 0, 0, d, 0, 0);
    prepare();
    draw();
  }

  const colors = [
    "#9aceff",
    "#81ead1",
    "#ffd28b",
    "#ff9563",
    "#c8aeff",
    "#67d9f9",
    "#fa91be",
    "#9eabc2",
  ];
  const vani = rows.findIndex((r) => r[0] === "10291");
  let driftX = 0,
    driftY = 0;
  let yaw = 0.17,
    tilt = 0.57,
    zoom = 1,
    selected = vani,
    focus = 0,
    offset = null,
    back,
    hits = [],
    frame = 0;
  function coords(index) {
    // The local database and the offline export return different orders.
    // Keep Vani at the original mockup's opening point and seed the rest by ID.
    const i = index === vani ? 2977 : Number(rows[index][0]) + 0.5;
    let j = rows[index][2][0],
      r = pow(rand(i + 55.7), 0.64),
      a = (j * tau) / 8 + 3.4 * r + (rand(i + 41) - 0.5) * (0.35 + r * 0.5),
      q = 0.035 + r * 0.98;
    return [
      q * cos(a),
      q * sin(a),
      (rand(i + 111) - 0.5) * (0.18 + 0.21 * (1 - r)),
      j,
    ];
  }
  const stars = rows.map((r, i) => coords(i));
  // Keep the decorative geometry stable. Reproject it with the real stars
  // instead of reseeding thousands of particles on every animation frame.
  const dust = Array.from({ length: 3200 }, (_, i) => {
    const k = i % 8, r = rand(i + 24);
    const a = (k * tau) / 8 + 3.4 * r + (rand(i + 99) - 0.5) * 0.51;
    return {
      point: [r * cos(a), r * sin(a), (rand(i + 1) - 0.5) * 0.11],
      radius: 0.19 + rand(i) * 0.27,
      color: colors[k] + "53",
    };
  });
  function prepare() {
    back = document.createElement("canvas");
    back.width = w * d;
    back.height = h * d;
    let g = back.getContext("2d");
    g.scale(d, d);
    g.fillStyle = "#030915";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2200; i++) {
      g.fillStyle = "rgba(195,218,250," + (0.06 + rand(i + 1) * 0.52) + ")";
      let z = 0.3 + rand(i) ** 6;
      g.fillRect(rand(i + 12) * w, rand(i + 80) * h, z, z);
    }
  }
  function draw() {
    c.drawImage(back, 0, 0, w, h);
    hits = [];
    let cx = w * 0.485,
      cy = h * 0.49,
      rad = min(w * 0.435, h * 0.685) * (m ? 1.06 : 1) * zoom;
    const sy = sin(yaw), cyaw = cos(yaw), st = sin(tilt), ct = cos(tilt);
    function rot(s) {
      let [x, y, z] = s,
        u = x * cyaw - y * sy,
        v = x * sy + y * cyaw,
        a = v * st - z * ct,
        b = v * ct + z * st;
      let dep = 1 / (1 - b * 0.32);
      return [
        (u * 0.964 + a * 0.264) * dep,
        (a * 0.964 - u * 0.264) * dep,
        dep,
      ];
    }
    const sel = rot(offset || stars[selected]);
    function project(s) {
      let [x, y, z] = rot(s);
      return [
        cx + rad * (x - sel[0] * focus) + driftX * (z - 1),
        cy + rad * (y - sel[1] * focus) + driftY * (z - 1),
        z,
      ];
    }
    c.globalCompositeOperation = "lighter";
    for (let k = 0; k < 8; k++) {
      let col = colors[k];
      for (let i = 0; i < 50; i++) {
        let r = i / 50,
          a = (k * tau) / 8 + 3.4 * r,
          [x, y] = project([r * cos(a), r * sin(a), 0]);
        light(x, y, rad * (0.09 + 0.13 * r), col + (k === 7 ? "03" : "07"));
      }
    }
    for (const grain of dust) {
      const [x, y] = project(grain.point);
      if (x > 0 && x < w && y > 0 && y < h)
        dot(x, y, grain.radius, grain.color);
    }
    let [x0, y0] = project([0, 0, 0]);
    light(x0, y0, rad * 0.235, "#e9984c5c");
    light(x0, y0, rad * 0.075, "#fff1c78c");
    for (let i = 0; i < stars.length; i++) {
      let [x, y, z] = project(stars[i]);
      if (x < 0 || x > w || y < 0 || y > h) continue;
      hits.push([x, y, i]);
      let k = stars[i][3],
        col = colors[k],
        r =
          (0.39 + 1.02 * rand(Number(rows[i][0]) + 9) ** 3) *
          z *
          min(zoom, 2.1) *
          (k === 7 ? 0.69 : 1);
      dot(x, y, r, col + (k === 7 ? "a8" : "dd"));
      if (photos[rows[i][0]]) {
        light(x, y, 14, "#ffc05685");
        ring(x, y, 5, "#ffdea6", 1);
        dot(x, y, 2.1, "#fff2c8");
      } else if (r > 1.17) {
        light(x, y, r * 4.8, col + "55");
        if (r > 1.65) {
          line(x - 4 * r, y, x + 4 * r, y, col + "91", 0.52);
          line(x, y - 4 * r, x, y + 4 * r, col + "91", 0.52);
        }
      }
    }
    c.globalCompositeOperation = "source-over";
    let [px, py] = project(stars[selected]);
    if (px < 0 || px > w || py < 0 || py > h) return;
    light(px, py, 28, "#ffb440cc");
    ring(px, py, 10, "#fff8df", 1);
    ring(px, py, 16, "#ffe9b791");
    dot(px, py, 3.5, "#fff7dd");
    let dir = px > w * 0.5 ? -1 : 1,
      up = py < 135 ? 1 : -1;
    line(px + dir * 11, py + up * 11, px + dir * 30, py + up * 30, "#ffebc1");
    line(px + dir * 30, py + up * 30, px + dir * 58, py + up * 30, "#ffebc1");
    c.textAlign = dir > 0 ? "left" : "right";
    c.font = "italic 17px Georgia";
    c.shadowColor = "#000";
    c.shadowBlur = 6;
    c.fillStyle = "#ffedcd";
    c.fillText(nameOf(selected), px + dir * 32, py + up * 30 - 6, w * 0.3);
    c.shadowBlur = 0;
  }

  const nameOf = (i) => photos[rows[i][0]]?.name || rows[i][1];
  const tour = rows
    .map((r, i) => i)
    .filter((i) => photos[rows[i][0]])
    .sort((a, b) => Number(rows[a][0]) - Number(rows[b][0]));
  const card = $(".skyPreview");
  let pinned = false,
    shown = -1,
    drag = null,
    redraw = 0;
  function preview(i) {
    if (shown === i) return;
    shown = i;
    card.hidden = i < 0;
    if (i < 0) return;
    const [id, , epochs] = rows[i],
      photo = photos[id];
    card.querySelector("strong").textContent = nameOf(i);
    const body = card.querySelector("section");
    if (photo) showFinds(body, photo.items, T);
    else {
      body.innerHTML = "<span></span>";
      body.querySelector("span").textContent = T("No linked photograph", "ფოტო არ არის მიბმული") + " · " + epochs.map(j=>eras[j]).join(" · ") + " · #" + id;
    }
  }
  function report() {
    const [id, , epochs] = rows[selected];
    $(".skyFoot small").textContent = epochs.map((j) => eras[j]).join(" · ");
    $(".skyFoot h3").textContent = nameOf(selected);
    const a = $(".skyFoot a");
    a.textContent = T("Registry #", "რეესტრი #") + id + " ↗";
    a.href = "https://memkvidreoba.gov.ge/immovable-monument/" + id;
    $(".skyOpen").hidden = !openAtlas;
  }
  const toggle = $(".skyMotion");
  const cruise = 0.24; // radians per second
  let automatic = !motion.matches, orbitFrame = 0, last = 0;
  let speed = 0, pitchSpeed = 0, inspecting = false, disposed = false;

  function orbit(now) {
    orbitFrame = 0;
    if (disposed || !automatic || drag || frame || inspecting || document.hidden) return;
    if (!last) last = now;
    const elapsed = now - last;
    // Limit canvas work while keeping rotation independent of display refresh.
    if (elapsed >= 30) {
      const dt = min(elapsed / 1000, 0.1);
      last = now;
      const decay = Math.exp(-3.2 * dt);
      speed = cruise + (speed - cruise) * decay;
      pitchSpeed *= decay;
      yaw += speed * dt;
      tilt = clamp(tilt + pitchSpeed * dt, -1.35, 1.35);
      draw();
    }
    orbitFrame = requestAnimationFrame(orbit);
  }
  function syncOrbit() {
    cancelAnimationFrame(orbitFrame);
    orbitFrame = last = 0;
    if (!disposed && automatic && !drag && !frame && !inspecting && !document.hidden)
      orbitFrame = requestAnimationFrame(orbit);
  }
  function setAutomatic(enabled) {
    automatic = enabled;
    speed = pitchSpeed = 0;
    toggle.textContent = enabled ? "Ⅱ" : "▶";
    toggle.title = toggle.ariaLabel = enabled
      ? T("Pause rotation", "ბრუნვის შეჩერება")
      : T("Start rotation", "ბრუნვის დაწყება");
    syncOrbit();
  }
  function preference() {
    setAutomatic(!motion.matches);
  }
  toggle.onclick = () => setAutomatic(!automatic);
  motion.addEventListener("change", preference);
  document.addEventListener("visibilitychange", syncOrbit);

  function stopFlight() {
    cancelAnimationFrame(frame);
    frame = 0;
    syncOrbit();
  }
  function invalidate() {
    if (!redraw)
      redraw = requestAnimationFrame(() => {
        redraw = 0;
        draw();
      });
  }
  function fly(i) {
    inspecting = false;
    speed = pitchSpeed = 0;
    stopFlight();
    const prev = offset || stars[selected],
      start = performance.now(),
      a = yaw,
      f = focus,
      z = zoom;
    selected = i;
    pinned = true;
    report();
    preview(i);
    function tick(now) {
      let t = motion.matches || !automatic ? 1 : clamp((now - start) / 650);
      t = t * t * (3 - 2 * t);
      offset = t < 1 ? prev.map((v, k) => mix(v, stars[selected][k], t)) : null;
      yaw = a + 0.33 * t;
      focus = mix(f, 1, t);
      zoom = mix(z, 2.15, t);
      draw();
      frame = t < 1 ? requestAnimationFrame(tick) : 0;
      if (!frame) syncOrbit();
    }
    tick(start);
  }
  function pick(x, y, touch = false) {
    let best = touch ? 18 : 8,
      k = -1;
    for (const [u, v, i] of hits) {
      const distance = Math.hypot(u - x, v - y);
      const score =
        distance - (i === selected ? 10 : photos[rows[i][0]] ? 6 : 0);
      if (score < best) {
        best = score;
        k = i;
      }
    }
    return k;
  }
  cv.onpointerdown = (e) => {
    if (drag) return;
    stopFlight();
    cv.setPointerCapture(e.pointerId);
    const [x, y] = pt(e);
    drag = { id: e.pointerId, x, y, yaw, tilt, moved: false, time: e.timeStamp };
    inspecting = false;
    speed = pitchSpeed = 0;
    syncOrbit();
  };
  cv.onpointermove = (e) => {
    const [x, y] = pt(e);
    if (!drag) {
      if (e.pointerType === "touch" || frame) return;
      // Perspective parallax without moving the pointer target during a click.
      if (!motion.matches) {
        driftX = (x / w - 0.5) * 38;
        driftY = (y / h - 0.5) * 38;
        invalidate();
      }
      const i = pick(x, y);
      // A photographed point should not escape while someone aims at it.
      const hold = i >= 0 && Boolean(photos[rows[i][0]]);
      if (hold !== inspecting) {
        inspecting = hold;
        syncOrbit();
      }
      cv.style.cursor = i < 0 ? "grab" : "pointer";
      preview(pinned ? selected : i);
      return;
    }
    if (e.pointerId !== drag.id) return;
    const dx = x - drag.x,
      dy = y - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 5) return;
    drag.moved = true;
    pinned = false;
    preview(-1);
    const nextYaw = drag.yaw + (dx / w) * 5.4;
    const nextTilt = clamp(drag.tilt + (dy / h) * 3.4, -1.35, 1.35);
    const dt = max(0.008, (e.timeStamp - drag.time) / 1000);
    speed = clamp((nextYaw - yaw) / dt, -3.2, 3.2);
    pitchSpeed = clamp((nextTilt - tilt) / dt, -1.5, 1.5);
    drag.time = e.timeStamp;
    yaw = nextYaw;
    tilt = nextTilt;
    invalidate();
  };
  cv.onpointerup = (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const click = !drag.moved;
    // A held release loses its impulse gradually, even on slower touch devices.
    const retained = Math.exp(-max(0, e.timeStamp - drag.time - 60) / 110);
    speed *= retained;
    pitchSpeed *= retained;
    drag = null;
    syncOrbit();
    if (!click) return;
    const [x, y] = pt(e),
      i = pick(x, y, e.pointerType === "touch");
    if (i >= 0) fly(i);
    else {
      pinned = false;
      preview(-1);
    }
  };
  cv.onlostpointercapture = cv.onpointercancel = (e) => {
    if (drag?.id !== e.pointerId) return;
    drag = null;
    speed = pitchSpeed = 0;
    syncOrbit();
  };
  cv.onpointerleave = (e) => {
    if (!(e.relatedTarget instanceof Node && card.contains(e.relatedTarget)))
      releaseHover();
  };
  function releaseHover() {
    inspecting = false;
    preview(pinned ? selected : -1);
    syncOrbit();
  }
  card.onpointerleave = releaseHover;
  function reset() {
    inspecting = false;
    speed = pitchSpeed = 0;
    stopFlight();
    selected = vani;
    driftX = driftY = 0;
    pinned = false;
    preview(-1);
    offset = null;
    yaw = 0.17;
    tilt = 0.57;
    focus = 0;
    zoom = 1;
    report();
    draw();
  }
  function move(delta) {
    stopFlight();
    zoom = clamp(zoom * delta, 0.55, 4);
    focus = clamp((zoom - 1) * 1.5);
    invalidate();
  }
  $(".skyReset").onclick = reset;
  $('[data-zoom="in"]').onclick = () => move(1.33);
  $('[data-zoom="out"]').onclick = () => move(0.75);
  $(".skyNext").onclick = () =>
    fly(tour[(tour.indexOf(selected) + 1) % tour.length] ?? vani);
  if (openAtlas) $(".skyOpen").onclick = () => openAtlas(rows[selected][0]);
  cv.onkeydown = (e) => {
    if (e.key === "Enter") $(".skyNext").click();
    else if (e.key === "Home") reset();
    else if (e.key === "+" || e.key === "=") move(1.33);
    else if (e.key === "-") move(0.75);
    else if (e.key.startsWith("Arrow")) {
      stopFlight();
      yaw += e.key === "ArrowRight" ? 0.2 : e.key === "ArrowLeft" ? -0.2 : 0;
      tilt = clamp(
        tilt + (e.key === "ArrowDown" ? 0.15 : e.key === "ArrowUp" ? -0.15 : 0),
        -1.35,
        1.35,
      );
      invalidate();
    } else return;
    e.preventDefault();
  };
  report();
  size();
  preference();
  const observer = new ResizeObserver(() => {
    if (w !== cv.clientWidth || h !== cv.clientHeight) size();
  });
  observer.observe(cv);
  return () => {
    disposed = true;
    motion.removeEventListener("change", preference);
    document.removeEventListener("visibilitychange", syncOrbit);
    observer.disconnect();
    stopFlight();
    cancelAnimationFrame(redraw);
  };
}
