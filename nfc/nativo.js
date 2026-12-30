/* Adaptador para la app nativa. app.js lo carga solo dentro de Capacitor.
   Imita NDEFReader (Web NFC):
   - iPhone: plugin propio QvNfc (ios/App/App/QvNfcPlugin.swift), con contraseña NTAG213/215/216.
   - Android: @capgo/capacitor-nfc (sin contraseña: la versión 7 no envía comandos directos). */
import { Capacitor, registerPlugin } from '@capacitor/core';
import { CapacitorNfc } from '@capgo/capacitor-nfc';

{
  const ios = Capacitor.getPlatform() === 'ios';
  const Ios = registerPlugin('QvNfc');
  const enc = new TextEncoder();
  const CHIPS = { 0x0F:{ cfg:0x29, size:144 }, 0x11:{ cfg:0x83, size:504 }, 0x13:{ cfg:0xE3, size:888 } };
  const PREFIX = ['', 'http://www.', 'https://www.', 'http://', 'https://', 'tel:', 'mailto:'];
  const error = (message, name = 'Error') => Object.assign(new Error(message), { name });
  let clave = ''; /* solo en memoria: nunca se guarda */
  let stopCurrent = async () => {};

  /* ---------- Comandos del chip ---------- */
  const send = async data => (await Ios.transceive({ data })).response;
  const readPage = async p => {
    const r = await send([0x30, p]);
    if (r.length < 16) throw error('No se pudo leer el chip. Acércalo de nuevo.');
    return r.slice(0, 4);
  };
  async function writePage(p, bytes) {
    const r = await send([0xA2, p, ...bytes]);
    /* Algunos teléfonos devuelven ACK (0x0A) y otros una respuesta vacía */
    if (r.length && r[0] !== 0x0A) throw error('El chip rechazó la escritura.');
  }

  async function chipInfo() {
    let v;
    try { v = await send([0x60]); } catch { return null; }
    if (v.length < 8 || v[1] !== 0x04 || v[2] !== 0x04) return null;
    const chip = CHIPS[v[6]];
    if (!chip) return null;
    const cfg0 = await readPage(chip.cfg);
    return { ...chip, locked: cfg0[3] < chip.cfg + 4 };
  }

  /* Cada tarjeta recibe una clave distinta, derivada de tu clave y su número de serie */
  async function derive(key, uid) {
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new Uint8Array([...enc.encode('qv-nfc:' + key + ':'), ...uid])));
    return { pwd: [...hash.slice(0, 4)], pack: [...hash.slice(4, 6)] };
  }
  async function auth(key, uid) {
    if (!key) throw error('Esta tarjeta tiene contraseña. Escríbela en Herramientas.');
    const { pwd, pack } = await derive(key, uid);
    let r = [];
    try { r = await send([0x1B, ...pwd]); } catch {}
    if (r.length !== 2 || r[0] !== pack[0] || r[1] !== pack[1]) throw error('Contraseña incorrecta. Retira la tarjeta e intenta de nuevo.');
  }

  async function protect(key, tag) {
    const chip = await chipInfo();
    if (!chip) throw error('La contraseña solo funciona con chips NTAG213, 215 o 216.');
    if (chip.locked) throw error('Esta tarjeta ya tiene contraseña. Quítala primero.');
    const { pwd, pack } = await derive(key, tag.id);
    const c = chip.cfg;
    await writePage(c + 2, pwd);
    await writePage(c + 3, [...pack, 0, 0]);
    const access = await readPage(c + 1);
    access[0] &= 0x7F; /* PROT = 0: leer sigue siendo libre */
    await writePage(c + 1, access);
    const cfg0 = await readPage(c);
    cfg0[3] = 0x02; /* protege datos y también los bytes de bloqueo permanente */
    await writePage(c, cfg0);
    await auth(key, tag.id); /* comprobación */
  }

  async function unprotect(key, tag) {
    const chip = await chipInfo();
    if (!chip) throw error('La contraseña solo funciona con chips NTAG213, 215 o 216.');
    if (!chip.locked) throw error('Esta tarjeta no tiene contraseña.');
    await auth(key, tag.id);
    const c = chip.cfg;
    const cfg0 = await readPage(c);
    cfg0[3] = 0xFF;
    await writePage(c, cfg0);
    await writePage(c + 2, [0xFF, 0xFF, 0xFF, 0xFF]);
    await writePage(c + 3, [0, 0, 0, 0]);
  }

  /* ---------- NDEF ---------- */
  function toNative(rec) {
    const out = (tnf, type, payload) => ({ tnf, type:[...enc.encode(type)], id:[], payload:[...payload] });
    if (rec.recordType === 'empty') return out(0, '', []);
    if (rec.recordType === 'url') {
      let i = PREFIX.findIndex((p, n) => n && rec.data.startsWith(p));
      if (i < 0) i = 0;
      return out(1, 'U', [i, ...enc.encode(rec.data.slice(PREFIX[i].length))]);
    }
    if (rec.recordType === 'text') {
      const lang = enc.encode(rec.lang || 'es');
      return out(1, 'T', [lang.length, ...lang, ...enc.encode(rec.data)]);
    }
    if (rec.recordType === 'mime') return out(2, rec.mediaType, new Uint8Array(rec.data));
    throw error('Este tipo de contenido no se puede copiar.');
  }
  function fromNative(r) {
    const type = new TextDecoder().decode(new Uint8Array(r.type));
    let p = new Uint8Array(r.payload);
    const rec = (recordType, bytes, extra) => ({ recordType, data: new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), ...extra });
    if (r.tnf === 0) return rec('empty', new Uint8Array());
    if (r.tnf === 1 && type === 'U') return rec('url', enc.encode((PREFIX[p[0]] || '') + new TextDecoder().decode(p.slice(1))));
    if (r.tnf === 1 && type === 'T') {
      const n = p[0] & 0x3F;
      return rec('text', p.slice(1 + n), { lang: new TextDecoder().decode(p.slice(1, 1 + n)), encoding: p[0] & 0x80 ? 'utf-16' : 'utf-8' });
    }
    if (r.tnf === 2) return rec('mime', p, { mediaType: type });
    return rec(type || 'unknown', p);
  }
  const ndefBytes = records => records.flatMap((r, i) => {
      const short = r.payload.length < 256, n = r.payload.length;
      const head = r.tnf | (i === 0 ? 0x80 : 0) | (i === records.length - 1 ? 0x40 : 0) | (short ? 0x10 : 0);
      return [head, r.type.length, ...(short ? [n] : [n >>> 24, n >> 16 & 255, n >> 8 & 255, n & 255]), ...r.type, ...r.payload];
  });
  function tlv(records) {
    const msg = ndefBytes(records);
    const len = msg.length < 255 ? [msg.length] : [0xFF, msg.length >> 8, msg.length & 255];
    return [0x03, ...len, ...msg, 0xFE];
  }

  async function writeTag(records, tag) {
    const native = records.map(toNative);
    if (!ios) return CapacitorNfc.write({ records: native, allowFormat: true });
    const chip = await chipInfo();
    if (!chip) return Ios.write({ data: ndefBytes(native) }); /* otros chips */
    const bytes = tlv(native);
    if (bytes.length > chip.size) throw error('El contenido no cabe en esta tarjeta.');
    if (chip.locked) await auth(clave, tag.id);
    while (bytes.length % 4) bytes.push(0);
    /* La primera página va al final: si se corta, no queda un mensaje a medias */
    await writePage(4, [0x03, 0x00, 0xFE, 0x00]);
    for (let i = 4; i < bytes.length; i += 4) await writePage(4 + i / 4, bytes.slice(i, i + 4));
    await writePage(4, bytes.slice(0, 4));
  }

  /* ---------- Reemplazo de NDEFReader ---------- */
  class NativeReader {
    async scan({ signal } = {}) {
      await stopCurrent(); /* nunca dos sesiones ni listeners duplicados */
      const handles = [];
      let seen, failed, active = true;
      this.next = new Promise((res, rej) => { seen = res; failed = rej; });
      this.next.catch(() => {});
      let stopping; /* quien llame espera a que la sesión termine de cerrarse */
      const stop = () => stopping ||= (async () => {
        active = false;
        failed(error('Cancelado', 'AbortError'));
        await Promise.all(handles.map(h => h.remove()));
        await (ios ? Ios.stop() : CapacitorNfc.stopScanning()).catch(() => {});
      })();
      stopCurrent = stop;
      const onTag = tag => {
        if (!active) return;
        seen(tag);
        this.onreading?.({
          message: { records: (tag.ndefMessage || []).map(fromNative) },
          serialNumber: (tag.id || []).map(b => b.toString(16).padStart(2, '0')).join(':')
        });
      };
      if (ios) {
        handles.push(await Ios.addListener('tag', onTag));
        handles.push(await Ios.addListener('sessionEnd', ({ reason }) => {
          const e = error({ userCancelled:'Lectura cancelada.', sessionTimeout:'Se acabó el tiempo. Intenta de nuevo.' }[reason] || 'Se cerró la lectura NFC. Intenta de nuevo.');
          failed(e);
          this.onreadingerror?.(e);
        }));
      } else handles.push(await CapacitorNfc.addListener('nfcEvent', ({ tag }) => onTag(tag)));
      signal?.addEventListener('abort', stop, { once:true });
      try {
        await (ios ? Ios.start({ alertMessage:'Acerca la tarjeta' }) : CapacitorNfc.startScanning());
      } catch (e) {
        await stop();
        throw error('No se pudo iniciar el NFC. En iPhone la app debe estar firmada con el permiso NFC (cuenta Apple Developer de pago). Detalle: ' + e.message);
      }
    }
    async run(action) {
      const tag = await this.next;
      try { await action(tag); }
      catch (e) {
        if (/transceive|connection lost/i.test(e.message)) throw error('Se perdió el contacto. Mantén la tarjeta quieta e intenta de nuevo.');
        throw e;
      }
    }
    write({ records }) { return this.run(tag => writeTag(records, tag)); }
    makeReadOnly() {
      if (ios) return Promise.reject(error('En iPhone esta app no puede bloquear etiquetas.'));
      return this.run(() => CapacitorNfc.makeReadOnly());
    }
    protect(key) { return this.run(tag => protect(key, tag)); }
    unprotect(key) { return this.run(tag => unprotect(key, tag)); }
  }

  window.NDEFReader = NativeReader;
  window.QVNative = {
    passwords: ios,
    setKey: k => { clave = k; },
    available: async () => ios
      ? (await Ios.isAvailable()).available
      : (await CapacitorNfc.getStatus()).status === 'NFC_OK'
  };
}
