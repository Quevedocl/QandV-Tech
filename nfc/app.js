'use strict';
/* App nativa: carga el adaptador antes que todo. En la web no se descarga.
   Se mira el puente nativo: isNativePlatform() no existe hasta importar @capacitor/core. */
if (window.webkit?.messageHandlers?.bridge || window.androidBridge) await import('./nativo.js');
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

/* ---------- Iconos ---------- */
const P = {
  nfc:'M6 8.5q3 3.5 0 7M10 6q5 6 0 12M14 3.5q7 8.5 0 17',
  scan:'M3 8V4h4M17 4h4v4M21 16v4h-4M7 20H3v-4M7 12h10',
  edit:'M12 4H5v15h15v-7M10 14l1-4 8-8 3 3-8 8z',
  tag:'M3 12V4h8l10 10-8 8zM7.5 8h.1',
  hist:'M4 12a8 8 0 1 0 2.5-5.8M4 3v5h5M12 8v5l3 2',
  link:'M9 15l6-6M11 6l2-2a4 4 0 0 1 6 6l-2 2M13 18l-2 2a4 4 0 0 1-6-6l2-2',
  phone:'M5 3h4l2 5-3 2q2 4 6 6l2-3 5 2v4c-9 2-18-7-16-16z',
  text:'M5 3h14v18H5zM8 8h8M8 12h8M8 16h5',
  wifi:'M2 9q10-9 20 0M5.5 13q6.5-6 13 0M9 16.5q3-3 6 0M12 20h.1',
  home:'M3 11l9-8 9 8v10h-6v-6H9v6H3z',
  tool:'M14 7a4 4 0 0 0 5 5l2-2a6 6 0 0 1-8 7l-6 5-3-3 6-6a6 6 0 0 1 7-8z',
  user:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1-8 15-8 16 0',
  gear:'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2',
  copy:'M9 9h11v12H9zM5 15H4V3h11v2',
  trash:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15',
  lock:'M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4',
  layers:'M12 3l10 5-10 5L2 8zM2 13l10 5 10-5M2 17l10 5 10-5'
};
const icon = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[n]}"/></svg>`;
$$('[data-i]').forEach(e => e.outerHTML = icon(e.dataset.i));
$('.gear').innerHTML = icon('gear');
$('#radar').innerHTML = icon('nfc');

/* ---------- Almacenamiento ---------- */
const load = (k, d) => { try { return JSON.parse(localStorage.getItem('qv_nfc_' + k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem('qv_nfc_' + k, JSON.stringify(v)); } catch {} };
let tags = load('tags', []), hist = load('hist', []), cfg = load('cfg', { biz:'', base:'', demo:false });
/* Por defecto, los enlaces apuntan a los perfiles de clientes del sitio */
if (!cfg.base) cfg.base = window.QVNative ? 'https://qvtech.lat/cliente/?c=' : new URL('../cliente/?c=', location.href).href;

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function log(action, detail) {
  hist.unshift({ action, detail, date: Date.now(), demo: cfg.demo });
  hist = hist.slice(0, 100);
  save('hist', hist);
}

/* ---------- Tipos de contenido ---------- */
const TYPES = {
  url:     { label:'URL',      icon:'link',  fields:[['url','Enlace','url','https://']] },
  contact: { label:'Contacto', icon:'phone', fields:[['nombre','Nombre completo','text'],['tel','Teléfono','tel','+56 9 '],['mail','Correo (opcional)','email'],['empresa','Empresa (opcional)','text'],['web','Sitio web (opcional)','url']] },
  text:    { label:'Texto',    icon:'text',  fields:[['text','Texto','area']] },
  wifi:    { label:'Wi-Fi',    icon:'wifi',  fields:[['ssid','Nombre de la red','text'],['pass','Contraseña','text'],['sec','Seguridad','select']] }
};
let type = 'url';

function renderForm(t, data = {}) {
  type = t;
  $$('#types .q').forEach(b => b.classList.toggle('sel', b.dataset.t === t));
  $('#fields').innerHTML = TYPES[t].fields.map(([k, l, kind, def]) => {
    const v = esc(data[k] ?? (k === 'url' && cfg.base ? cfg.base : def ?? ''));
    const req = ['url','nombre','tel','text','ssid'].includes(k) ? 'required' : '';
    let el = `<input id="f_${k}" name="${k}" type="${kind}" value="${v}" ${req} autocomplete="off">`;
    if (kind === 'area') el = `<textarea id="f_${k}" name="${k}" rows="4" required>${v}</textarea>`;
    if (kind === 'select') el = `<select id="f_${k}" name="${k}"><option value="wpa">WPA / WPA2</option><option value="open">Abierta (sin clave)</option></select>`;
    return `<label for="f_${k}">${l}</label>${el}`;
  }).join('');
  if (data.sec) $('#f_sec').value = data.sec;
  const u = $('#f_url');
  if (u) { u.pattern = '(?!.*[?]c=$).*'; u.title = 'Completa el enlace con el nombre del cliente después de ?c='; }
}
const formData = () => Object.fromEntries(new FormData($('#form')));
const summary = (t, d) => t === 'url' ? d.url : t === 'text' ? d.text : t === 'wifi' ? d.ssid : `${d.nombre} · ${d.tel}`;

/* ---------- Construcción de registros NDEF ---------- */
function vcard(d) {
  const e = s => String(s).replace(/([\\;,])/g, '\\$1');
  return ['BEGIN:VCARD','VERSION:3.0',`N:${e(d.nombre)};;;;`,`FN:${e(d.nombre)}`,`TEL;TYPE=CELL:${d.tel}`,
    d.mail && `EMAIL:${d.mail}`, d.empresa && `ORG:${e(d.empresa)}`, d.web && `URL:${d.web}`, 'END:VCARD']
    .filter(Boolean).join('\r\n');
}
/* Formato Wi-Fi Simple Configuration que Android reconoce */
function wsc(d) {
  const enc = new TextEncoder();
  const tlv = (id, val) => [id >> 8, id & 255, val.length >> 8, val.length & 255, ...val];
  const open = d.sec === 'open';
  const cred = [
    ...tlv(0x1026, [1]),
    ...tlv(0x1045, [...enc.encode(d.ssid)]),
    ...tlv(0x1003, [0, open ? 0x01 : 0x20]),
    ...tlv(0x100F, [0, open ? 0x01 : 0x08]),
    ...tlv(0x1027, open ? [] : [...enc.encode(d.pass)]),
    ...tlv(0x1020, [255,255,255,255,255,255])
  ];
  return new Uint8Array(tlv(0x100E, cred));
}
function records(t, d) {
  if (t === 'url') return [{ recordType:'url', data:d.url }];
  if (t === 'text') return [{ recordType:'text', data:d.text, lang:'es' }];
  if (t === 'contact') return [{ recordType:'mime', mediaType:'text/vcard', data:new TextEncoder().encode(vcard(d)) }];
  return [{ recordType:'mime', mediaType:'application/vnd.wfa.wsc', data:wsc(d) }];
}

/* ---------- NFC ---------- */
/* En la app nativa, nativo.js define NDEFReader sobre el NFC del teléfono; en la web es Web NFC */
let hasNFC = 'NDEFReader' in window;
let ctrl = null, demoRun = null;

function sheet(state, title, text) {
  $('#overlay').classList.add('on');
  $('#sheet').className = 'sheet ' + state;
  $('#oTitle').textContent = title;
  $('#oText').textContent = text;
  $('#oClose').textContent = state ? 'Listo' : 'Cancelar';
  $('#oDemo').style.display = !state && cfg.demo ? 'block' : 'none';
}
function closeSheet() { ctrl?.abort(); ctrl = null; demoRun = null; $('#overlay').classList.remove('on'); }
const ok = (title, text) => { sheet('done', title, text); navigator.vibrate?.(80); };
const fail = e => {
  const msg = {
    NotAllowedError:'Falta el permiso de NFC. Actívalo en los ajustes del sitio.',
    NotSupportedError:'Este teléfono o etiqueta no es compatible.',
    NotReadableError:'No se pudo usar el NFC. Revisa que esté encendido.',
    NetworkError:'Se perdió el contacto. Mantén la etiqueta quieta e intenta de nuevo.'
  }[e.name] || e.message;
  sheet('fail', 'No se pudo completar', msg);
};
function canUse() {
  if (cfg.demo || hasNFC) return true;
  fail({ message: window.QVNative ? 'Este dispositivo no tiene NFC disponible.' : 'Este navegador no tiene NFC. Usa Chrome en Android, o activa el modo demo en Perfil.' });
  return false;
}

/* Lee una etiqueta y entrega los registros decodificados */
async function read(onDone) {
  if (!canUse()) return;
  sheet('', 'Acerca la etiqueta', 'Apóyala en la parte trasera del teléfono');
  const finish = (items, serial) => { closeSheet(); navigator.vibrate?.(80); onDone(items, serial); };
  if (cfg.demo) { demoRun = () => finish([{ kind:'url', value:'https://ejemplo.cl/perfil', raw:{ recordType:'url', data:'https://ejemplo.cl/perfil' } }], 'DEMO'); return; }
  try {
    ctrl?.abort(); ctrl = new AbortController();
    const r = new NDEFReader();
    await r.scan({ signal: ctrl.signal });
    r.onreading = ({ message, serialNumber }) => finish([...message.records].map(decode), serialNumber);
    r.onreadingerror = e => fail(e?.message ? e : { message:'No pude leer esta etiqueta. Puede no ser NDEF.' });
  } catch (e) { fail(e); }
}
function decode(rec) {
  const bytes = rec.data ? new Uint8Array(rec.data.buffer, rec.data.byteOffset, rec.data.byteLength).slice() : new Uint8Array();
  const text = new TextDecoder(rec.recordType === 'text' && rec.encoding ? rec.encoding : 'utf-8').decode(bytes);
  const raw = { recordType: rec.recordType };
  if (rec.recordType === 'url' || rec.recordType === 'absolute-url') raw.data = text;
  else if (rec.recordType === 'text') Object.assign(raw, { data:text, lang:rec.lang });
  else raw.data = bytes;
  if (rec.mediaType) raw.mediaType = rec.mediaType;
  if (rec.recordType === 'empty') return { kind:'empty', value:'Etiqueta vacía', raw };
  if (rec.mediaType === 'application/vnd.wfa.wsc') return { kind:'wifi', value:'Configuración de red Wi-Fi', raw };
  return { kind: rec.mediaType || rec.recordType, value:text, raw };
}

/* Ejecuta una operación de escritura o bloqueo */
async function operate(op, label, detail, after) {
  if (!canUse()) return;
  sheet('', 'Acerca la etiqueta', label);
  const done = () => {
    log(label, detail);
    ok('¡Listo!', `${label}: completado${cfg.demo ? ' (simulado)' : ''}`);
    after?.();
  };
  if (cfg.demo) { demoRun = done; return; }
  try {
    ctrl?.abort(); ctrl = new AbortController();
    const mine = ctrl;
    const r = new NDEFReader();
    /* Mantener el escaneo activo evita que Android abra la etiqueta recién grabada */
    await r.scan({ signal: mine.signal });
    await op(r, mine.signal);
    done();
    setTimeout(() => mine.abort(), 2500);
  } catch (e) {
    if (e.name === 'AbortError') return;
    if (window.QVNative) ctrl?.abort(); /* cierra la ventana NFC para que se vea el error */
    fail(e);
  }
}
const writeTag = (recs, detail, label = 'Grabar etiqueta', after) =>
  operate((r, signal) => r.write({ records: recs }, { signal }), label, detail, after);

/* ---------- Vistas ---------- */
function go(id) {
  $$('section').forEach(s => s.classList.toggle('on', s.id === id));
  $$('#nav button').forEach(b => b.classList.toggle('on', b.dataset.go === id));
  if (id === 'etiquetas') renderTags();
  if (id === 'historial') renderHist();
  scrollTo(0, 0);
}
function showRead(items, serial) {
  go('lectura');
  log('Leer etiqueta', items[0]?.value || 'Sin datos');
  $('#readOut').innerHTML = `<div class="box"><small>Número de serie</small><p>${esc(serial || 'No disponible')}</p></div>` +
    (items.length ? items.map(i => `<div class="box"><small>${esc(i.kind)}</small><p>${esc(i.value)}</p><div class="row">
      ${/^https?:\/\//i.test(i.value) ? `<a class="chip" href="${esc(i.value)}" target="_blank" rel="noopener">Abrir enlace</a>` : ''}
      </div></div>`).join('') : '<div class="empty">La etiqueta está vacía.</div>');
}
const fmt = d => new Date(d).toLocaleString('es-CL', { dateStyle:'short', timeStyle:'short' });
function renderTags() {
  $('#tagList').innerHTML = tags.length ? tags.map((t, i) => `<div class="box"><small>${TYPES[t.type].label}</small>
    <p><b>${esc(t.name)}</b></p><p>${esc(summary(t.type, t.data))}</p><div class="row">
    <button class="chip" data-w="${i}">Grabar</button><button class="chip" data-e="${i}">Editar</button><button class="chip" data-d="${i}">Eliminar</button></div></div>`).join('')
    : '<div class="empty">Todavía no guardas etiquetas.<br>Créalas desde “Grabar NFC”.</div>';
}
function renderHist() {
  $('#histList').innerHTML = hist.length ? hist.map(h => `<div class="box"><small>${fmt(h.date)}${h.demo ? ' · demo' : ''}</small>
    <p><b>${esc(h.action)}</b></p><p>${esc(h.detail)}</p></div>`).join('') : '<div class="empty">Sin operaciones todavía.</div>';
}
function store() {
  const d = formData();
  const name = $('#name').value.trim() || summary(type, d).slice(0, 40);
  const item = { name, type, data: d };
  const i = tags.findIndex(t => t.name === name);
  i < 0 ? tags.unshift(item) : tags[i] = item;
  save('tags', tags);
}

/* ---------- Eventos ---------- */
$('#nav').innerHTML = [['inicio','home','Inicio'],['herramientas','tool','Herramientas'],['etiquetas','tag','Etiquetas'],['perfil','user','Perfil']]
  .map(([id, ic, l], i) => `<button data-go="${id}" class="${i ? '' : 'on'}">${icon(ic)}${l}</button>`).join('');
const chips = Object.entries(TYPES).map(([k, t]) => `<button type="button" class="q" data-t="${k}">${icon(t.icon)}${t.label}</button>`).join('');
$('#quick').innerHTML = chips;
$('#types').innerHTML = chips;
renderForm('url');

$$('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
$('#quick').onclick = e => { const b = e.target.closest('[data-t]'); if (b) { renderForm(b.dataset.t); $('#name').value = ''; go('grabar'); } };
$('#types').onclick = e => { const b = e.target.closest('[data-t]'); if (b) renderForm(b.dataset.t); };
$('#scanBtn').onclick = $('#readTile').onclick = () => read(showRead);
$('#form').onsubmit = e => {
  e.preventDefault();
  const d = formData(), name = $('#name').value.trim();
  writeTag(records(type, d), summary(type, d), 'Grabar etiqueta', name ? store : null);
};
$('#saveOnly').onclick = () => { if ($('#form').reportValidity()) { store(); go('etiquetas'); } };
$('#tagList').onclick = e => {
  const { w, e: ed, d } = e.target.dataset;
  if (w !== undefined) { const t = tags[w]; writeTag(records(t.type, t.data), t.name); }
  if (ed !== undefined) { const t = tags[ed]; renderForm(t.type, t.data); $('#name').value = t.name; go('grabar'); }
  if (d !== undefined && confirm('¿Eliminar esta etiqueta guardada?')) { tags.splice(d, 1); save('tags', tags); renderTags(); }
};

$('#copyTool').onclick = () => read(items => {
  const recs = items.filter(i => i.kind !== 'empty').map(i => i.raw);
  if (!recs.length) return fail({ message:'La etiqueta de origen está vacía.' });
  setTimeout(() => {
    if (confirm('Contenido leído. Retira la etiqueta, toma la nueva y pulsa Aceptar.'))
      writeTag(recs, items[0].value, 'Copiar etiqueta');
  }, 100);
});
$('#eraseTool').onclick = () => { if (confirm('Se borrará el contenido de la etiqueta. ¿Continuar?')) writeTag([{ recordType:'empty' }], 'Contenido eliminado', 'Borrar etiqueta'); };
$('#lockTool').onclick = () => {
  if (!confirm('Bloquear es PERMANENTE: la etiqueta nunca más se podrá modificar. ¿Continuar?')) return;
  operate((r, signal) => {
    if (!r.makeReadOnly) throw new Error('Tu versión de Chrome no permite bloquear etiquetas.');
    return r.makeReadOnly({ signal });
  }, 'Bloquear etiqueta', 'Solo lectura');
};
$('#batchTool').onclick = () => {
  if (!$('#form').checkValidity()) { go('grabar'); return $('#form').reportValidity(); }
  const d = formData(), recs = records(type, d);
  let n = 0;
  const next = () => writeTag(recs, summary(type, d), `Grabar en serie #${n + 1}`, () => {
    n++;
    setTimeout(() => { if (confirm(`${n} grabada(s). ¿Grabar otra? Cambia la etiqueta y acepta.`)) next(); }, 600);
  });
  if (confirm(`Se grabará: ${summary(type, d)}`)) next();
};

/* Contraseña: solo en la app nativa */
if (window.QVNative?.passwords) {
  $('#security').hidden = false;
  $('#key').oninput = e => QVNative.setKey(e.target.value);
  const withKey = (method, label) => () => {
    const key = $('#key').value;
    if (key.length < 6) return alert('Escribe una contraseña de al menos 6 caracteres.');
    if (method === 'protect' && !confirm('Si olvidas la contraseña no podrás volver a modificar la tarjeta. ¿Continuar?')) return;
    operate(r => r[method](key), label, 'Contraseña');
  };
  $('#protectTool').onclick = withKey('protect', 'Proteger tarjeta');
  $('#unprotectTool').onclick = withKey('unprotect', 'Quitar contraseña');
}

$('#oClose').onclick = closeSheet;
$('#oDemo').onclick = () => { const f = demoRun; demoRun = null; f?.(); };

['biz','base'].forEach(k => { $('#' + k).value = cfg[k]; $('#' + k).onchange = e => { cfg[k] = e.target.value.trim(); save('cfg', cfg); }; });
function banner() {
  const w = $('#warn');
  w.style.display = cfg.demo || !hasNFC ? 'block' : 'none';
  w.textContent = cfg.demo ? 'Modo demo activo: no se lee ni se graba ninguna etiqueta real.'
    : window.QVNative ? 'Este dispositivo no tiene NFC disponible.'
    : 'Este navegador no puede usar NFC. Para leer y grabar abre la app en Chrome para Android.';
}
$('#demo').checked = cfg.demo;
$('#demo').onchange = e => { cfg.demo = e.target.checked; save('cfg', cfg); banner(); };
$('#export').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ tags, hist }, null, 2)], { type:'application/json' }));
  a.download = 'respaldo-qv-nfc.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$('#importBtn').onclick = () => $('#importFile').click();
$('#importFile').onchange = async e => {
  try {
    const d = JSON.parse(await e.target.files[0].text());
    if (!Array.isArray(d.tags) || !d.tags.every(t => TYPES[t.type] && t.data)) throw 0;
    tags = d.tags; hist = Array.isArray(d.hist) ? d.hist : hist;
    save('tags', tags); save('hist', hist);
    alert('Respaldo importado.');
  } catch { alert('El archivo no es un respaldo válido.'); }
  e.target.value = '';
};
$('#wipe').onclick = () => { if (confirm('¿Borrar todo el historial?')) { hist = []; save('hist', hist); } };

banner();
window.QVNative?.available().then(ok => { hasNFC = ok; banner(); }).catch(() => {});
if (!window.QVNative && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

/* Solo vertical. La app nativa se bloquea en Info.plist. En la web se intenta el bloqueo
   (app instalada en Android) y, donde el navegador no lo permite, se pide girar el teléfono. */
if (!window.QVNative) {
  const turn = $('#rotate');
  const check = () => {
    const type = screen.orientation?.type; /* orientación del equipo: no cambia al abrir el teclado */
    const landscape = type ? type.startsWith('landscape') : Math.abs(window.orientation) === 90;
    turn.hidden = !(landscape && matchMedia('(pointer: coarse)').matches);
  };
  screen.orientation?.lock?.('portrait').catch(() => {});
  screen.orientation?.addEventListener('change', check);
  addEventListener('orientationchange', check);
  check();
}
