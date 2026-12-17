const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let focusedSite = false;
const objectButtons = new Map();

// Project real buttons from the live deck.gl camera. DOM hit areas also
// accept keyboard input and do not depend on GPU picking during a flight.
const pins = new Map();
function projectSites() {
  if (!artefactMode || !view.isInitialized) return;
  const viewport = view.getViewports()[0];
  if (!viewport) return;
  const {clientWidth, clientHeight} = stage;
  for (const [site, pin] of pins) {
    const [x,y] = viewport.project(position(site));
    pin.style.transform = 'translate(' + Math.round(x-22) + 'px,' + Math.round(y-22) + 'px)';
    pin.hidden = x < 0 || y < 0 || x > clientWidth || y > clientHeight;
  }
}

if (view) {
  for (const site of artefacts) {
    const pin = document.createElement('button');
    pin.className = 'site-pin';
    pin.dataset.site = site.siteId;
    pin.setAttribute('aria-label', 'Select ' + site.site + ' on map');
    const label = document.createElement('span');
    label.textContent = site.site;
    pin.append(label);
    pin.onclick = () => selectArtefact(site, focusedSite);
    stage.append(pin);
    pins.set(site,pin);
  }
  view.setProps({onAfterRender: projectSites});
  projectSites();
}

function setCamera(site = null, animate = false) {
  if (!view) return;
  focusedSite = Boolean(site);
  const target = home();
  if (site) Object.assign(target, {longitude: site.lon, latitude: site.lat, zoom: 8.3, pitch: 38, bearing: -14});
  if (animate && !reducedMotion.matches) {
    Object.assign(target, {transitionDuration: 1250, transitionInterpolator: new deck.FlyToInterpolator()});
  }
  view.setProps({initialViewState: target});
}

function selectArtefact(item, focus = false) {
  const changed = activeArtefact !== item;
  activeArtefact = item;
  $('exhibit').dataset.site = item.siteId;
  $('map-photo').src = item.image;
  $('map-title').textContent = item.spot;
  $('site-name').textContent = item.site + ' · ' + item.ka;
  $('period').textContent = item.period;
  $('site-history').textContent = item.history;
  $('references').replaceChildren(...item.references.map(source => {
    const link = document.createElement('a');
    link.textContent = source.title;
    link.href = source.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    return link;
  }));
  for (const [site, pin] of pins) pin.setAttribute('aria-pressed',String(site === item));
  $('map-fact').textContent = item.title + ' · ' + item.id;
  $('place').textContent = item.site + ' · ' + item.lat.toFixed(2) + '° N  ' + item.lon.toFixed(2) + '° E';
  $('watch').hidden = item.siteId !== 'vani';
  if (changed && !reducedMotion.matches) {
    $('object-photo').animate([{opacity:0, filter:'blur(8px)'}, {opacity:1}], {duration:520, easing:'ease-out'});
  }
  for (const [id, button] of objectButtons) {
    button.setAttribute('aria-pressed', String(id === item.siteId));
  }
  $('loupe').hidden = true;
  $('photo').src = item.image;
  $('photo').alt = item.title;
  $('object-title').textContent = item.title;
  $('object-period').textContent = item.type + ' · ' + item.date;
  $('object-id').textContent = item.id;
  $('object-context').textContent = item.spot + '. ' + item.text;
  $('object-source').textContent = item.srcName + ' ↗';
  $('object-source').href = item.src;
  $('open-atlas').href = 'index.html#' + new URLSearchParams({view: 'map', site: item.siteId});
  $('photo-credit').textContent = item.credit + (item.siteId === 'vani' ? ' · resized and masked for display' : item.siteId === 'dmanisi' ? ' · resized' : '');
  $('photo-credit').href = item.photo;
  $('photo-license').href = item.license;
  draw();
  if (focus) setCamera(item, true);
}

function showMode(showArtefacts) {
  artefactMode = showArtefacts;
  $('experience').classList.toggle('registry', !showArtefacts);
  $('artefact-mode').setAttribute('aria-pressed', String(showArtefacts));
  $('registry-mode').setAttribute('aria-pressed', String(!showArtefacts));
  for (const id of ['exhibit', 'rights', 'map-heading', 'field-notes']) $(id).hidden = !showArtefacts;
  for (const id of ['registry-filters', 'registry-detail']) $(id).hidden = showArtefacts;
  for (const pin of pins.values()) pin.hidden = !showArtefacts;
  view?.setProps({initialViewState: home()});
  $('open-atlas').href = showArtefacts ? 'index.html#' + new URLSearchParams({view: 'map', site: activeArtefact.siteId}) : 'index.html';
  focusedSite = false;
  draw();
}

for (const item of artefacts) {
  const button = document.createElement('button');
  button.type = 'button';
  const thumbnail = document.createElement('img');
  thumbnail.src = item.image;
  thumbnail.alt = '';
  button.append(thumbnail, item.site);
  button.onclick = () => selectArtefact(item, focusedSite);
  $('objects').append(button);
  objectButtons.set(item.siteId, button);
}

$('artefact-mode').onclick = () => showMode(true);
$('registry-mode').onclick = () => showMode(false);
$('findsite').onclick = () => {
  setCamera(activeArtefact, true);
  $('return').focus({preventScroll:true});
  $('map-panel').scrollIntoView({block:'start', behavior:reducedMotion.matches ? 'instant' : 'smooth'});
};
$('overview').onclick = event => {
  event.preventDefault();
  setCamera(null, true);
};
$('object-photo').onclick = () => {
  $('full-photo').src = activeArtefact.image;
  $('full-photo').alt = activeArtefact.title;
  $('caption').textContent = activeArtefact.title + ' · ' + activeArtefact.credit;
  $('photo-dialog').showModal();
  lens.reset({contain:false, animate:false});
};
for (const id of ['findsite', 'overview']) $(id).hidden = !view;
if (!view) $('map-caption').textContent = 'The map needs WebGL 2. You can still browse the artefacts and registry.';
if (location.protocol === 'file:') $('open-atlas').hidden = true;
window.addEventListener('resize', () => setCamera(artefactMode && focusedSite ? activeArtefact : null));
selectArtefact(activeArtefact);

$('return').onclick = () => {
  $('object-photo').focus({preventScroll:true});
  document.querySelector('.masthead').scrollIntoView({block:'start', behavior:reducedMotion.matches ? 'instant' : 'smooth'});
};

// The loupe samples the full photograph without replacing the original view.
const loupe = $('loupe');
const glass = loupe.getContext('2d');
$('photo').addEventListener('pointermove', event => {
  if (event.pointerType !== 'mouse' || reducedMotion.matches || !glass) return;
  const photo = event.currentTarget;
  if (!photo.naturalWidth) return;
  const bounds = photo.getBoundingClientRect();
  const frame = $('object-photo').getBoundingClientRect();
  const factor = photo.naturalWidth / bounds.width;
  const sample = 74 * factor;
  const x = (event.clientX - bounds.left) * factor;
  const y = (event.clientY - bounds.top) * factor;
  glass.clearRect(0,0,loupe.width,loupe.height);
  glass.drawImage(photo,x-sample/2,y-sample/2,sample,sample,0,0,loupe.width,loupe.height);
  loupe.style.transform = 'translate(' + (event.clientX-frame.left-90) + 'px,' + (event.clientY-frame.top-90) + 'px)';
  loupe.hidden = false;
});
$('photo').addEventListener('pointerleave', () => { loupe.hidden = true; });

const lens = Panzoom($('full-photo'), {minScale:1, maxScale:6, contain:'outside', step:.35});
$('viewport').addEventListener('wheel', lens.zoomWithWheel, {passive:false});
$('less').onclick = () => lens.zoomOut({animate:!reducedMotion.matches});
$('more').onclick = () => lens.zoomIn({animate:!reducedMotion.matches});
$('fit').onclick = () => lens.reset({contain:false, animate:!reducedMotion.matches});
$('photo-dialog').addEventListener('keydown', event => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const delta = 80 / lens.getScale();
  const keys = {
    ArrowDown:[0,-delta], ArrowUp:[0,delta], ArrowLeft:[delta,0], ArrowRight:[-delta,0]
  };
  if (keys[event.key]) lens.pan(...keys[event.key], {relative:true});
  else if (['=', '+'].includes(event.key)) $('more').click();
  else if (event.key === '-') $('less').click();
  else if (event.key === '0') $('fit').click();
  else return;
  event.preventDefault();
});

const film = $('film');
const flight = $('flight');
function playFilm() {
  $('film-error').hidden = true;
  flight.src = 'cinema/flight.mp4';
  flight.play().catch(error => {
    if (film.open && error.name !== 'AbortError' && error.name !== 'NotAllowedError') {
      $('film-error').hidden = false;
    }
  });
}
$('watch').onclick = () => {
  film.showModal();
  playFilm();
};
flight.onerror = () => { if (film.open) $('film-error').hidden = false; };
$('retry').onclick = playFilm;
film.onclose = () => flight.pause();
$('land').hidden = !view;
$('land').onclick = () => {
  film.close();
  $('findsite').click();
};

// A sparse decorative field with depth. Repaint on input only, never on a timer.
const sky = $('sky');
const skyContext = sky.getContext('2d');
const instrument = document.querySelector('.instrument');
let pointerX = 0, pointerY = 0, scheduled = false;
function lightField() {
  scheduled = false;
  if (!skyContext || !sky.clientWidth) return;
  const width = sky.clientWidth, height = sky.clientHeight;
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  if (sky.width !== Math.round(width * ratio) || sky.height !== Math.round(height * ratio)) {
    sky.width = Math.round(width * ratio);
    sky.height = Math.round(height * ratio);
  }
  skyContext.setTransform(ratio,0,0,ratio,0,0);
  skyContext.clearRect(0,0,width,height);
  let seed = 1342;
  const random = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296);
  for (let i=0; i<width*height/2100; i++) {
    const z = .2 + random() ** 3;
    const x = random() * width + pointerX * z * 25;
    const y = random() * height + pointerY * z * 19;
    skyContext.fillStyle = i % 4 ? '#f5d6a0' : '#cbe7f8';
    skyContext.globalAlpha = (.18 + .52 * random()) * (1 - y / height * .8);
    skyContext.beginPath();
    skyContext.arc(x,y,z,0,Math.PI*2);
    skyContext.fill();
  }
  instrument.style.transform = 'translate(' + pointerX*9 + 'px,' + pointerY*7 + 'px)';
}
function moveLight(x=0,y=0) {
  pointerX=x;
  pointerY=y;
  if (!scheduled) requestAnimationFrame(lightField);
  scheduled = true;
}
$('exhibit').addEventListener('pointermove', event => {
  if (reducedMotion.matches || event.pointerType !== 'mouse') return;
  moveLight(event.clientX / innerWidth - .5, event.clientY / innerHeight - .5);
});
$('exhibit').addEventListener('pointerleave', () => moveLight());
new ResizeObserver(() => moveLight()).observe(sky);
reducedMotion.addEventListener('change', () => {
  if (!reducedMotion.matches) return;
  moveLight();
  loupe.hidden = true;
  $('object-photo').getAnimations().forEach(animation => animation.cancel());
  if (artefactMode) setCamera(focusedSite ? activeArtefact : null);
});
