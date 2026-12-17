"use strict";
const $ = (s) => document.querySelector(s);
const embedded = document.querySelector("#offline");
const archive = embedded ? JSON.parse(embedded.textContent) : null;
const photoURL = (id) =>
  archive?.images[id] ||
  (id === "vani" ? "assets/finds/vani-gold.jpg" : "assets/" + id + ".jpg");
const glyphs = {
  map: "M3 5l6-2 6 3 6-2v15l-6 2-6-3-6 2z M9 3v15M15 6v15",
  universe: "M12 2a10 10 0 1 0 .01 0M3 13Q-5 25 14 15T21 6M10 10h.01",
  index: "M4 5h1m4 0h11M4 12h1m4 0h11M4 19h1m4 0h11",
  info: "M12 2a10 10 0 1 0 .01 0M12 11v6M12 7h.01",
  filter: "M3 7h4m4 0h10M3 17h10m4 0h4M7 5h4v4H7zM13 15h4v4h-4z",
  search: "M10 3a7 7 0 1 0 .01 0M15 15l6 6",
  close: "M6 6l12 12M6 18L18 6",
  prev: "M15 5l-7 7 7 7",
  next: "M9 5l7 7-7 7",
  plus: "M4 12h16M12 4v16",
  minus: "M4 12h16",
  fit: "M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5M9 12h6M12 9v6",
  expand: "M14 4h6v6M20 4l-6 6M4 14v6h6M4 20l6-6",
  pin: "M12 22S4 14 4 9a8 8 0 0 1 16 0c0 5-8 13-8 13M12 6a3 3 0 1 0 .01 0",
  clock: "M12 2a10 10 0 1 0 .01 0M12 6v6l4 2",
  play: "M7 4l13 8-13 8z",
  pause: "M8 5v14M16 5v14",
  layers: "M2 8l10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5",
  book: "M12 6Q8 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
};
const icon = (k) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="' +
  (k === "play" ? "currentColor" : "none") +
  '" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  glyphs[k] +
  '"/></svg>';
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
const link = (url, label) =>
  /^https:\/\//.test(url)
    ? '<a href="' +
      esc(url) +
      '" target="_blank" rel="noopener noreferrer">' +
      esc(label) +
      " ↗</a>"
    : esc(label);
const button = (id, g, label, show = false) =>
  '<button id="' +
  id +
  '" aria-label="' +
  label +
  '" title="' +
  label +
  '">' +
  icon(g) +
  (show ? label : "") +
  "</button>";
const eras = {
  paleo: ["Paleolithic", "პალეოლითი", "1.8M–9000 BCE", "#93c5ff"],
  neo: ["Neolithic", "ნეოლითი", "9000–3500 BCE", "#60d8bc"],
  bronze: ["Bronze Age", "ბრინჯაოს ხანა", "3500–1000 BCE", "#f3bd67"],
  iron: ["Iron Age", "რკინის ხანა", "1000–500 BCE", "#f58e76"],
  classical: ["Antiquity", "ანტიკურობა", "500 BCE–400 CE", "#c1a0ff"],
  medieval: ["Medieval", "შუა საუკუნეები", "400–1800 CE", "#f0cf8e"],
  modern: ["Modern", "ახალი დრო", "1800 CE +", "#86e3f3"],
  unknown: ["Unassigned", "პერიოდის გარეშე", "—", "#a8b8c2"],
};
const colors = Object.fromEntries(
  Object.entries(eras).map(([k, v]) => [k, v[3]]),
);
const params = new URLSearchParams(location.hash.slice(1));
let openingHome = !location.hash;
let ka = params.get("lang") === "ka",
  mode = ["map", "universe", "index"].includes(params.get("view"))
    ? params.get("view")
    : "map";
let epoch = Object.hasOwn(eras, params.get("epoch"))
  ? params.get("epoch")
  : "all";
let all = [],
  visible = [],
  profiles = [],
  selected = null,
  credits = {},
  timer = null,
  region = "",
  kind = "",
  limit = 60,
  nearby = [];
const T = (en, ge) => (ka ? ge : en);
const title = (r) => (ka ? r.ka : r.name);
const era = (e) => eras[e][ka ? 1 : 0];
const dot = (e) => '<i class="dot" style="--c:' + colors[e] + '"></i>';
const query = $("#query"),
  dialog = $("#dialog"),
  detail = $("#detail");
const sky = createSky(
  $("#stage"),
  $("#sky"),
  $("#labels"),
  $("#tip"),
  choose,
  T,
  title,
  colors,
);
const regions = new Map();
const place = (r) => (ka ? regions.get(r.region) || r.region : r.region);
const label = (e) =>
  ka
    ? eras[e][2]
        .replace("1.8M", "1,8 მლნ")
        .replace("BCE", "ძვ. წ.")
        .replace("CE", "ახ. წ.")
    : eras[e][2];
const dictionary = [
  ["პალეოლით", "Paleolithic · before 12,000 BCE"],
  ["მეზოლით", "Mesolithic · 12th–9th millennia BCE"],
  ["ნეოლითი-ძვ.წ. მე-8-მე-6", "Neolithic · 8th to early 6th millennium BCE"],
  ["ნეოლით", "Neolithic · 8th to early 4th millennium BCE"],
  ["ადრე ბრინჯაო", "Early Bronze Age · 3500–2500 BCE"],
  [
    "შუა ბრინჯაო",
    "Middle Bronze Age · late 3rd millennium to 17th century BCE",
  ],
  ["გვიანბრინჯაო", "Late Bronze Age · 16th–11th centuries BCE"],
  ["ადრე რკინის", "Early Iron Age · 10th–8th centuries BCE"],
  ["რკინის ფართო", "Widespread iron use · 7th–6th centuries BCE"],
  ["ადრეანტიკური", "Early Antiquity · 5th–4th centuries BCE"],
  ["ელინისტური", "Hellenistic · 3rd–1st centuries BCE"],
  ["გვიანანტიკური", "Late Roman · 1st–3rd centuries CE"],
  ["ადრე შუა", "Early medieval · 4th–9th centuries CE"],
  ["განვითარებული შუა", "High medieval · 10th–15th centuries CE"],
  ["გვიანი შუა", "Late medieval · 16th–18th centuries CE"],
  ["ახალი ისტორია", "19th century"],
  ["უახლესი ისტორია", "20th–21st centuries"],
];
function dating(period) {
  return period
    .split(";")
    .map((x) => x.split(">>").at(-1).trim())
    .filter(Boolean)
    .map((x) => dictionary.find(([key]) => x.startsWith(key))?.[1] || x)
    .join(" • ");
}
function init() {
  $("#nav").innerHTML = ["map", "universe", "index"]
    .map((m, i) =>
      button(
        m,
        m,
        T(["Map", "3D Universe", "Index"][i], ["რუკა", "3D სამყარო", "სია"][i]),
        true,
      ),
    )
    .join("");
  for (const m of ["map", "universe", "index"])
    $("#" + m).onclick = () => {
      mode = m;
      hideMenus();
      render();
    };
  $("#lang").textContent = T("ქა", "EN");
  $("#replay").title = $("#replay").ariaLabel = T(
    "Replay journey",
    "მოგზაურობის გამეორება",
  );
  $("#lang").title = T("ქართული", "English");
  document.documentElement.lang = T("en", "ka");
  $("h1").textContent = T(
    "Georgian Archaeological Universe",
    "საქართველოს არქეოლოგიური სამყარო",
  );
  $("#about").innerHTML =
    icon("info") + "<span>" + T("About", "შესახებ") + "</span>";
  $("#about").ariaLabel = T("About this atlas", "ატლასის შესახებ");
  $("#glass").innerHTML = icon("search");
  query.ariaLabel = query.placeholder = T(
    "Search sites and regions",
    "ძეგლის ან მხარის ძიება",
  );
  $("#filters").innerHTML = icon("filter");
  $("#filters").ariaLabel = T("Filter records", "ფილტრები");
  $("#sky").ariaLabel = T(
    "Arrow keys to pan or rotate, plus and minus to zoom. All records available in Index.",
    "ისრები გადასაადგილებლად, პლუსი და მინუსი მასშტაბისთვის. ჩანაწერები ხელმისაწვდომია სიაში.",
  );
  $("#controls").innerHTML =
    button("in", "plus", T("Zoom in", "გადიდება")) +
    button("out", "minus", T("Zoom out", "დაპატარავება")) +
    button("fit", "fit", T("Reset view", "საწყისი ხედი"));
  $("#in").onclick = () => sky.magnify(1.4);
  $("#out").onclick = () => sky.magnify(1 / 1.4);
  $("#fit").onclick = sky.reset;
  $("#player").innerHTML =
    button("play", "play", T("Play epochs", "ეპოქების ჩვენება")) +
    button("all", "layers", T("All epochs", "ყველა ეპოქა"), true);
  $("#play").onclick = () => {
    if (timer) stop();
    else {
      advance();
      timer = setInterval(advance, 5000);
      playState();
    }
  };
  $("#all").onclick = () => changeEpoch("all");
  $("#track").innerHTML = Object.keys(eras)
    .map(
      (e) =>
        '<button class="era" data-e="' +
        e +
        '" style="--c:' +
        colors[e] +
        '">' +
        dot(e) +
        "<b>" +
        era(e) +
        "</b><small>" +
        label(e) +
        "</small></button>",
    )
    .join("");
  for (const b of document.querySelectorAll(".era"))
    if (b instanceof HTMLButtonElement)
      b.onclick = () => changeEpoch(b.dataset.e);
  buildFilters();
  render();
  document
    .querySelector(".era[aria-pressed=true]")
    ?.scrollIntoView({ block: "nearest", inline: "nearest" });
}
function playState() {
  $("#play").innerHTML = icon(timer ? "pause" : "play");
  $("#play").title = $("#play").ariaLabel = timer
    ? T("Pause", "პაუზა")
    : T("Play epochs", "ეპოქების ჩვენება");
}
function stop() {
  clearInterval(timer);
  timer = null;
  playState();
}
function advance() {
  const sequence = Object.keys(eras).filter((e) => e !== "unknown");
  changeEpoch(sequence[(sequence.indexOf(epoch) + 1) % sequence.length], true);
}
function changeEpoch(e, playing = false) {
  if (!playing) stop();
  epoch = e;
  hideMenus();
  limit = 60;
  nearby = [];
  sky.reset();
  filter();
  const recommended = {
    all: "vardzia",
    paleo: "dmanisi",
    neo: "gadachrili-gora",
    bronze: "trialeti-kurgans",
    iron: "grakliani",
    classical: "uplistsikhe",
    medieval: "vardzia",
  };
  if (playing || !visible.includes(selected))
    selected =
      visible.find((r) => r.id === recommended[e]) ||
      visible.find((r) => credits[r.id]) ||
      visible[0] ||
      null;
  render();
  if (e === "all") $("#track").scrollLeft = 0;
  else
    document
      .querySelector(".era[aria-pressed=true]")
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
}
function buildFilters() {
  $("#choices").innerHTML =
    "<label>" +
    T("Region", "მხარე") +
    '<select id="region"><option value="">' +
    T("All regions", "ყველა მხარე") +
    "</option>" +
    [...regions.keys()]
      .sort()
      .map(
        (v) =>
          '<option value="' +
          esc(v) +
          '">' +
          esc(place({ region: v })) +
          "</option>",
      )
      .join("") +
    "</select></label>" +
    "<label>" +
    T("Collection", "კოლექცია") +
    '<select id="kind"><option value="">' +
    T("All records", "ყველა ჩანაწერი") +
    '</option><option value="profiles">' +
    T("Sourced profiles", "მიმოხილვები") +
    '</option><option value="registry">' +
    T("Agency records", "სააგენტოს ჩანაწერები") +
    '</option><option value="uncertain">' +
    T("Uncertain locations", "დასაზუსტებელი მდებარეობა") +
    "</option></select></label>" +
    '<button id="clear">' +
    T("Reset filters", "ფილტრების გასუფთავება") +
    "</button>";
  $("#region").value = region;
  $("#kind").value = kind;
  $("#choices").onchange = () => {
    region = $("#region").value;
    kind = $("#kind").value;
    refine();
  };
  $("#clear").onclick = clearFilters;
}
function hideMenus() {
  $("#choices").hidden = $("#results").hidden = true;
  $("#filters").setAttribute("aria-expanded", "false");
}
function clearFilters() {
  region = kind = query.value = "";
  epoch = "all";
  buildFilters();
  hideMenus();
  sky.reset();
  refine();
}
function filter() {
  const q = query.value.toLowerCase().trim().split(/\s+/);
  visible = all.filter(
    (r) =>
      (epoch === "all" || r.epochs.includes(epoch)) &&
      (!region || r.region === region) &&
      (!kind ||
        (kind === "profiles"
          ? r.sources
          : kind === "registry"
            ? !r.sources
            : r.precise === false)) &&
      q.every((s) => r.search.includes(s)),
  );
}
function refine() {
  stop();
  limit = 60;
  nearby = [];
  filter();
  if (!visible.includes(selected)) selected = null;
  sky.reset();
  render();
}
function result(r) {
  return (
    '<button class="result' +
    (r === selected ? " selected" : "") +
    '" data-id="' +
    r.id +
    '">' +
    (credits[r.id]
      ? '<img alt="" src="' + photoURL(r.id) + '">'
      : dot(epoch === "all" ? r.epochs[0] : epoch)) +
    "<span>" +
    esc(title(r)) +
    "<small>" +
    esc(place(r)) +
    " · " +
    r.epochs.map(era).join(" / ") +
    " · " +
    (r.sources ? T("Profile", "მიმოხილვა") : "#" + r.id) +
    "</small></span>" +
    icon("next") +
    "</button>"
  );
}
function results() {
  const node = $("#results");
  node.hidden = mode === "index" || !query.value.trim() || !visible.length;
  node.innerHTML = node.hidden
    ? ""
    : visible.slice(0, 12).map(result).join("") +
      (visible.length > 12
        ? '<button id="more">' +
          T("See all matches", "ყველა შედეგი") +
          " (" +
          visible.length +
          ")</button>"
        : "");
  if ($("#more"))
    $("#more").onclick = () => {
      mode = "index";
      hideMenus();
      render();
    };
}
function choose(r, others = [], keepView = false) {
  if (r && !others.length && !keepView) sky.reset();
  stop();
  hideMenus();
  nearby = others;
  selected = r;
  if (mode === "index" && matchMedia("(max-width:760px)").matches) mode = "map";
  if (mode !== "index" && document.activeElement === query) query.blur();
  render();
}
function showDetail() {
  const r = selected;
  detail.hidden = !r;
  $("main").classList.toggle("open", !!r);
  if (!r) {
    detail.innerHTML = "";
    return;
  }
  const phases = r.phases?.filter((p) => epoch === "all" || p.epoch === epoch);
  const e = epoch === "all" ? r.epochs[0] : epoch,
    photo = credits[r.id];
  const order =
    nearby.length > 1
      ? nearby
      : r.sources
        ? visible.filter((t) => t.sources)
        : visible.filter((t) => !t.sources);
  const idx = order.indexOf(r);
  const meta = (g, s) => "<div>" + icon(g) + esc(s) + "</div>";
  let content = photo
    ? '<button class="hero" aria-label="' +
      T("View photograph and credit", "ფოტოს ნახვა") +
      '"><img alt="' +
      esc(r.name) +
      '" src="' +
      photoURL(r.id) +
      '"><span>' +
      icon("expand") +
      "</span></button>"
    : "";
  content +=
    button("dismiss", "close", T("Close details", "დახურვა")) +
    '<div class="info"><div class="kicker">' +
    dot(e) +
    (r.sources ? era(e) : T("Registry", "რეესტრი") + " · " + r.id) +
    "</div>" +
    "<h2>" +
    esc(title(r)) +
    '</h2><div class="sub">' +
    esc(ka ? r.name : r.ka) +
    '</div><div class="meta">' +
    meta(
      "pin",
      [ka ? r.place : r.locality, place(r)].filter(Boolean).join(", "),
    ) +
    meta(
      "clock",
      phases
        ? phases.map((p) => (ka ? p.dateKa : p.date)).join(" · ")
        : !ka && r.period
          ? dating(r.period)
          : r.epochs.map(era).join(" · "),
    ) +
    "</div>";
  const objects = siteFinds(r);
  if (objects.length) {
    content += '<button id="findPhotos">' + T("View finds", "აღმოჩენების ნახვა") + " (" + objects.length + ") →</button>";
  }
  if (phases) {
    content +=
      phases.map((p) => "<p>" + esc(ka ? p.ka : p.text) + "</p>").join("") +
      "<details><summary>" +
      T("Sources", "წყაროები") +
      " (" +
      (r.sources.length + (r.agency ? 1 : 0)) +
      ")</summary>" +
      r.sources
        .map((s) => link(s.url, s.title) + "<p>" + esc(s.note) + "</p>")
        .join("") +
      (r.agency
        ? link(
            "https://memkvidreoba.gov.ge/immovable-monument/" + r.agency,
            T("Related heritage record", "სააგენტოს ჩანაწერი") +
              " #" +
              r.agency,
          )
        : "") +
      "</details>";
  } else {
    content +=
      "<p>" +
      esc(T(r.type, "არქეოლოგიური ობიექტი")) +
      " · " +
      T("Approximate location", "მიახლოებითი მდებარეობა") +
      "</p>" +
      "<p>" +
      (!r.precise
        ? T(
            "The agency has not confirmed this location.",
            "მდებარეობა დასაზუსტებელია.",
          )
        : "") +
      "</p>" +
      "<details open><summary>" +
      T("Original dating in Georgian", "დათარიღება") +
      '</summary><p lang="ka">' +
      esc(
        [r.period, r.date].filter(Boolean).join(" · ") || "არ არის მითითებული",
      ) +
      "</p></details>" +
      link(
        "https://memkvidreoba.gov.ge/immovable-monument/" + r.id,
        T("Open agency record", "სააგენტოს ჩანაწერი"),
      );
  }
  detail.innerHTML =
    content +
    "</div>" +
    (order.length > 1
      ? '<div class="row pager">' +
        button("prev", "prev", T("Previous", "წინა")) +
        "<span>" +
        (nearby.length > 1
          ? T("Nearby", "ახლოს")
          : r.sources
            ? T("Site profile", "მიმოხილვა")
            : T("Record", "ჩანაწერი")) +
        " " +
        (idx + 1) +
        " / " +
        order.length +
        "</span>" +
        button("next", "next", T("Next", "შემდეგი")) +
        "</div>"
      : "");
  if (objects.length) $("#findPhotos").onclick = () => {
    modal('<h2>' + esc(title(r)) + '</h2><section class="findViewer"></section>');
    showFinds($(".findViewer"), objects, T);
  };
  $("#dismiss").className = "close";
  $("#dismiss").onclick = () => choose(null);
  detail.scrollTop = 0;
  $("details").ontoggle = () => sky.redraw();
  if (photo)
    $(".hero").onclick = () =>
      modal(
        '<img src="' +
          photoURL(r.id) +
          '" alt="' +
          esc(r.name) +
          '"><p>' +
          link(photo[0], photo[1] + " · Wikimedia Commons") +
          " · " +
          link(photo[3], photo[2]) +
          "</p>",
      );
  for (const d of [-1, 1]) {
    const b = $(d < 0 ? "#prev" : "#next");
    if (b)
      b.onclick = () => {
        choose(order[(idx + d + order.length) % order.length], nearby);
        $(d < 0 ? "#prev" : "#next")?.focus({ preventScroll: true });
      };
  }
}
function render() {
  filter();
  if (!visible.includes(selected)) selected = null;
  for (const b of document.querySelectorAll("nav button"))
    b.setAttribute("aria-pressed", String(b.id === mode));
  for (const b of document.querySelectorAll(".era,#all"))
    b.setAttribute(
      "aria-pressed",
      String((b.getAttribute("data-e") || "all") === epoch),
    );
  $("#filters").classList.toggle("on", !!(kind || region));
  const n = visible.filter((r) => r.sources).length;
  $("#count").textContent =
    (visible.length - n).toLocaleString("en") +
    T(" registry records", " ჩანაწერი") +
    "  ·  " +
    n +
    T(" profiles", " მიმოხილვა");
  $("#empty").hidden = !!visible.length;
  $("#empty").innerHTML =
    T("No matching records", "შედეგი ვერ მოიძებნა") +
    "<br><button>" +
    T("Clear filters", "გასუფთავება") +
    "</button>";
  $("#empty button").onclick = clearFilters;
  const list = $("#catalog");
  list.hidden = mode !== "index";
  if (!list.hidden) {
    list.innerHTML =
      visible.slice(0, limit).map(result).join("") +
      (visible.length > limit
        ? '<button id="load">' + T("Show more", "მეტის ნახვა") + "</button>"
        : "");
    if ($("#load"))
      $("#load").onclick = () => {
        limit += 100;
        render();
      };
  }
  $("#hint").hidden = $("#controls").hidden = mode === "index";
  $("#hint").textContent =
    mode === "map"
      ? T("Approximate locations", "მიახლოებითი მდებარეობა")
      : T(
          "Drag to rotate · Lines connect records in the same region and epoch",
          "გადაადგილებით მოაბრუნეთ · ხაზები აერთიანებს ერთ მხარესა და ეპოქას",
        );
  if (mode === "universe") {
    const spiral = document.createElement("button");
    spiral.id = "showSpiral";
    spiral.textContent = T("Photo constellation", "ფოტოების თანავარსკვლავედი");
    spiral.onclick = presentSky;
    $("#hint").prepend(spiral);
  }
  showDetail();
  sky.display(visible, selected, mode, epoch);
  const hash = new URLSearchParams({
    view: mode,
    epoch,
    site: selected?.id || "",
    lang: T("en", "ka"),
  });
  if (region) hash.set("region", region);
  if (kind) hash.set("kind", kind);
  if (!openingHome && !$("#journey")) history.replaceState(null, "", "#" + hash);
}
function modal(html) {
  stop();
  dialog.innerHTML = button("exit", "close", T("Close", "დახურვა")) + html;
  $("#exit").className = "close";
  $("#exit").onclick = () => dialog.close();
  dialog.showModal();
}
$("#about").onclick = () =>
  modal(
    "<h2>" +
      T("About the atlas", "ატლასის შესახებ") +
      "</h2><p>" +
      T(
        "This atlas pairs public archaeological records from Georgia’s National Agency for Cultural Heritage Preservation with independently sourced site profiles. A place can have several records and a profile. Counts refer to entries, not unique places.",
        "ატლასი აერთიანებს საქართველოს კულტურული მემკვიდრეობის დაცვის ეროვნული სააგენტოს არქეოლოგიურ ჩანაწერებსა და რამდენიმე წყაროზე დაყრდნობით შედგენილ მიმოხილვებს. ერთ ადგილს შეიძლება რამდენიმე ჩანაწერი ჰქონდეს.",
      ) +
      "</p><p>" +
      link(
        "https://memkvidreoba.gov.ge/download-services",
        T("National heritage data", "სააგენტოს მონაცემები"),
      ) +
      " · 17.12.2026</p><p>" +
      T(
        "We compared IDs, coordinates and fields in the GeoJSON and Shapefile exports from the same agency. Profile sources appear separately. Registry names use transliteration, with broad types translated where recognized. Locations are rounded. Fainter dots mark locations without confirmed accuracy.",
        "შევადარეთ ერთი სააგენტოს GeoJSON და Shapefile ფაილები. მიმოხილვებს ცალკე წყაროები ახლავს. კოორდინატები დამრგვალებულია. მკრთალი წერტილები დასაზუსტებელ ადგილებს აღნიშნავს.",
      ) +
      "</p><p>" +
      T(
        "The timeline uses approximate, overlapping period labels. Paleolithic includes Mesolithic, Neolithic includes Chalcolithic. A record can appear in several periods. Unassigned means no mapped period, even if a date appears in free text. Colors show the first listed group in the overview.",
        "ეპოქების საზღვრები მიახლოებითია. პალეოლითი მოიცავს მეზოლითს, ნეოლითი კი ენეოლითს. ჩანაწერი შეიძლება რამდენიმე ეპოქაში მოხვდეს. ფერი პირველ ჯგუფს აღნიშნავს.",
      ) +
      "</p><p>" +
      T(
        "In 3D, records cluster by epoch with offsets for region, type and spacing. Lines mark a shared region and epoch with the selection. They do not establish historic contact.",
        "3D ხედში ჩანაწერები ეპოქების მიხედვით ჯგუფდება. ხაზები აღნიშნავს საერთო მხარესა და ეპოქას. ეს ისტორიული კავშირის მტკიცებულება არ არის.",
      ) +
      "</p><p>" +
      link("https://www.naturalearthdata.com/", "Natural Earth") +
      " · " +
      link(
        "https://github.com/tilezen/joerd/blob/master/docs/attribution.md",
        "Mapzen terrain · NASA SRTM, USGS, GMTED2010, ETOPO1",
      ) +
      "</p><p>" +
      T(
        "Open a photograph for its author and license.",
        "ფოტოს ავტორისა და ლიცენზიის სანახავად გახსენით სურათი.",
      ) +
      "</p>",
  );
$("#lang").onclick = () => {
  ka = !ka;
  hideMenus();
  stop();
  init();
};
$("#filters").onclick = () => {
  const show = $("#choices").hidden;
  hideMenus();
  $("#choices").hidden = !show;
  $("#filters").setAttribute("aria-expanded", String(show));
};
query.oninput = () => {
  hideMenus();
  refine();
  results();
};
query.onfocus = () => {
  hideMenus();
  results();
};
query.onkeydown = (e) => {
  if (e.key === "Enter" && visible.length) {
    mode = "map";
    choose(visible[0]);
  }
};
document.addEventListener("click", (e) => {
  if (!(e.target instanceof Element)) return;
  const b = e.target.closest("[data-id]");
  if (b) {
    if (b.closest("#results")) mode = "map";
    choose(visible.find((r) => r.id === b.getAttribute("data-id")));
  }
  if (!e.target.closest(".toolbar")) hideMenus();
});
document.onkeydown = (e) => {
  if (dialog.open || $("#journey")) return;
  if (e.key === "/" && document.activeElement !== query) {
    e.preventDefault();
    query.focus();
  }
  if (e.key === "Escape") {
    if (!$("#choices").hidden || !$("#results").hidden) {
      hideMenus();
      query.blur();
    } else if (query.value) {
      query.value = "";
      refine();
    } else choose(null);
  }
};
let finds = [];
function siteFinds(row) {
  const id = String(row.agency || row.id);
  return finds.filter(f => f.agency === id).map(f => ({
    ...f,
    caption: T(f.en, f.ka),
    src: archive ? archive.images["find:" + f.id] || archive.images[f.profile] : "assets/" + f.asset,
  }));
}
function presentSky() {
  const keys = Object.keys(eras);
  const rows = all
    .filter((r) => !r.sources)
    .map((r) => [r.id, title(r), r.epochs.map((e) => keys.indexOf(e))]);
  const photos = {};
  for (const profile of profiles) {
    if (!profile.agency) continue;
    const items = siteFinds(profile);
    if (!items.length && !credits[profile.id]) continue;
    if (!items.length) {
      const [source, author, license, terms] = credits[profile.id];
      items.push({
        src: photoURL(profile.id), source, author, license, terms,
        caption: T("Site photograph", "ძეგლის ფოტო") + " · " + place(profile),
      });
    }
    photos[profile.agency] = {name: title(profile), items};
  }
  stop();
  hideMenus();
  dialog.innerHTML = '<section class="spiral"></section>';
  dialog.setAttribute(
    "aria-label",
    T("Archaeological Universe", "არქეოლოგიური სამყარო"),
  );
  dialog.showModal();
  let destination;
  const close = showConstellation(
    $(".spiral"),
    rows,
    photos,
    keys.map(era),
    T,
    (id) => {
      destination =
        profiles.find((p) => String(p.agency) === id) ||
        all.find((r) => r.id === id);
      dialog.close();
    },
  );
  $(".spiral canvas").focus();
  dialog.addEventListener(
    "close",
    () => {
      close();
      dialog.removeAttribute("aria-label");
      dialog.replaceChildren();
      if (destination) {
        mode = "map";
        clearFilters();
        choose(destination);
        $("#dismiss")?.focus({ preventScroll: true });
      } else {
        render();
        ($("#showSpiral") || $("#sky")).focus({ preventScroll: true });
      }
    },
    { once: true },
  );
  if (!openingHome) history.replaceState(null, "", "#view=constellation&lang=" + T("en", "ka"));
}

async function start() {
  const [registry, stories, photos, objects] =
    archive?.tables ||
    (await Promise.all(
      ["registry", "profiles", "credits", "finds"].map(async (f) => {
        const response = await fetch(f + ".json");
        if (!response.ok) throw Error(f);
        return response.json();
      }),
    ));
  // The companion catalogue keeps the bronze torso. Atlas follows the gold ornament.
  credits = {
    ...photos,
    vani: [
      "https://commons.wikimedia.org/wiki/File:Gold_Headdress_-_Pre-Christian_Era_-_Pre-Christian_Gold_Relic_-_Museum_of_Georgia_-_Tbilisi_-_Georgia_(18711160870).jpg",
      "Adam Jones",
      "CC BY-SA 2.0",
      "https://creativecommons.org/licenses/by-sa/2.0/",
    ],
  };
  profiles = stories;
  finds = objects || [];
  for (const r of profiles) r.epochs = r.phases.map((p) => p.epoch);
  for (const r of profiles.concat(registry)) {
    if (
      !/^[a-z0-9-]+$/.test(r.id) ||
      !r.epochs.every((e) => Object.hasOwn(eras, e))
    )
      throw Error("Invalid atlas record");
  }
  for (const r of registry) regions.set(r.region, r.regionKa);
  region = regions.has(params.get("region")) ? params.get("region") : "";
  kind = ["profiles", "registry", "uncertain"].includes(params.get("kind"))
    ? params.get("kind")
    : "";
  all = profiles.concat(registry);
  for (const r of all)
    r.search = [
      r.id,
      r.name,
      r.ka,
      r.type,
      r.place,
      r.locality,
      r.region,
      regions.get(r.region),
    ]
      .join(" ")
      .toLowerCase();
  selected = all.find((r) => r.id === (params.get("site") ?? "vardzia"));
  const opening = () => {
    if ($("#play")) stop();
    hideMenus();
    startJourney({
      rows: all,
      sky,
      colors,
      T,
      link,
      credits,
      photoURL,
      icon,
      language: () => {
        ka = !ka;
        init();
      },
      exit: (explore) => {
        if (explore) {
          mode = "universe";
          region = kind = query.value = "";
          epoch = "all";
          nearby = [];
          selected = profiles.find((r) => r.id === "vani");
          sky.reset();
          init();
        } else render();
        (mode === "index" ? query : $("#sky")).focus({ preventScroll: true });
      },
    });
  };
  $("#replay").onclick = opening;
  const home = [...params.keys()].every((key) => key === "lang");
  if (params.get("view") === "journey") opening();
  init();
  if (home || params.get("view") === "constellation") presentSky();
  openingHome = false;
}
start().catch((e) => {
  console.error(e);
  $("#empty").hidden = false;
  $("#empty").innerHTML = "Could not load the atlas. <button>Retry</button>";
  $("#empty button").onclick = () => location.reload();
});
