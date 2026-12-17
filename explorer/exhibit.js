const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let focusedSite = false;
const objectButtons = new Map();

function artefactLayers() {
  const pulse = new deck.ScatterplotLayer({
    id: 'active-findspot',
    data: [activeArtefact],
    getPosition: position,
    radiusUnits: 'pixels',
    getRadius: 16,
    stroked: true,
    lineWidthMinPixels: 1.5,
    getFillColor: [255, 195, 106, 45],
    getLineColor: [255, 213, 147, 195]
  });
  const pins = new deck.ScatterplotLayer({
    id: 'findspots',
    data: artefacts,
    pickable: true,
    getPosition: position,
    radiusUnits: 'pixels',
    getRadius: 8,
    stroked: true,
    lineWidthMinPixels: 2,
    getFillColor: [179, 104, 49, 255],
    getLineColor: [255, 239, 195, 255],
    onClick: ({object}) => {
      if (!object) return;
      selectArtefact(object, focusedSite);
      if (window.matchMedia('(max-width: 760px)').matches) {
        $('exhibit').scrollIntoView({block: 'nearest', behavior: reducedMotion.matches ? 'instant' : 'smooth'});
      }
    }
  });
  const names = new deck.TextLayer({
    id: 'findspot-names',
    data: artefacts,
    getPosition: position,
    getText: item => item.site,
    getPixelOffset: item => item.siteId === 'dmanisi' ? [0, 21] : [0, -21],
    getColor: [255, 247, 215, 255],
    getSize: 13,
    fontWeight: 700,
    background: true,
    getBackgroundColor: [11, 34, 41, 224],
    backgroundPadding: [5, 3]
  });
  return [pulse, pins, names];
}

function setCamera(site = null, animate = false) {
  if (!view) return;
  focusedSite = Boolean(site);
  const target = home();
  if (site) Object.assign(target, {longitude: site.lon, latitude: site.lat, zoom: 9.2, pitch: 38, bearing: -14});
  if (animate && !reducedMotion.matches) {
    Object.assign(target, {transitionDuration: 1250, transitionInterpolator: new deck.FlyToInterpolator()});
  }
  view.setProps({initialViewState: target});
}

function selectArtefact(item, focus = false) {
  activeArtefact = item;
  for (const [id, button] of objectButtons) {
    button.setAttribute('aria-pressed', String(id === item.siteId));
  }
  $('photo').src = item.image;
  $('photo').alt = item.title;
  $('object-title').textContent = item.title;
  $('object-period').textContent = item.type + ' · ' + item.date;
  $('object-id').textContent = item.id;
  $('object-context').textContent = item.spot + '. ' + item.text;
  $('object-source').textContent = item.srcName + ' ↗';
  $('object-source').href = item.src;
  $('open-atlas').href = 'index.html#' + new URLSearchParams({view: 'map', site: item.siteId});
  $('photo-credit').textContent = item.credit + (item.siteId === 'dmanisi' ? ' · resized' : '');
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
  for (const id of ['exhibit', 'objects', 'map-caption']) $(id).hidden = !showArtefacts;
  for (const id of ['registry-filters', 'registry-detail']) $(id).hidden = showArtefacts;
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
  stage.scrollIntoView({block: 'nearest', behavior: reducedMotion.matches ? 'instant' : 'smooth'});
};
$('overview').onclick = event => {
  event.preventDefault();
  setCamera(null, true);
};
$('object-photo').onclick = () => {
  $('full-photo').src = activeArtefact.image;
  $('full-photo').alt = activeArtefact.title;
  $('photo-dialog').showModal();
};
for (const id of ['findsite', 'overview']) $(id).hidden = !view;
if (!view) $('map-caption').textContent = 'The map needs WebGL 2. You can still browse the artefacts and registry.';
if (location.protocol === 'file:') $('open-atlas').hidden = true;
window.addEventListener('resize', () => setCamera(artefactMode && focusedSite ? activeArtefact : null));
selectArtefact(activeArtefact);
