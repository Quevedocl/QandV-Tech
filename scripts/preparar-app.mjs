/* Copia a www/ solo lo que necesita la app nativa */
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
rmSync('www', { recursive:true, force:true });
mkdirSync('www');
cpSync('nfc', 'www/nfc', { recursive:true });
cpSync('images', 'www/images', { recursive:true, filter: f => !f.includes('originales') });
cpSync('node_modules/@capacitor/core/dist/capacitor.js', 'www/nfc/capacitor-core.js');
const page = 'www/nfc/index.html';
writeFileSync(page, readFileSync(page, 'utf8').replace('<script src="nativo.js">', '<script src="capacitor-core.js"></script>\n<script src="nativo.js">'));
writeFileSync('www/index.html', '<!doctype html><meta charset="utf-8"><script>location.replace("nfc/index.html")</script>');
