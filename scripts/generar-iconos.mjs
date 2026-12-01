// Genera los íconos PNG de la PWA (sin dependencias): npm run iconos
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const AZUL = hex('#1D4ED8'), BLANCO = hex('#FFFFFF'), CELESTE = hex('#9DB8FF'), CLARO = hex('#DCE6FF');

// Formas en coordenadas 0..1: rectángulos redondeados y círculos (de atrás hacia adelante).
const formas = [
  { t: 'rect', x0: 0.29, y0: 0.22, x1: 0.69, y1: 0.42, r: 0.04, c: CELESTE },
  { t: 'rect', x0: 0.18, y0: 0.32, x1: 0.82, y1: 0.77, r: 0.08, c: BLANCO },
  { t: 'rect', x0: 0.55, y0: 0.46, x1: 0.86, y1: 0.63, r: 0.06, c: CLARO },
  { t: 'circ', cx: 0.64, cy: 0.545, r: 0.03, c: AZUL },
];

function dentro(f, x, y) {
  if (f.t === 'circ') return (x - f.cx) ** 2 + (y - f.cy) ** 2 <= f.r ** 2;
  if (x < f.x0 || x > f.x1 || y < f.y0 || y > f.y1) return false;
  const cx = Math.min(Math.max(x, f.x0 + f.r), f.x1 - f.r);
  const cy = Math.min(Math.max(y, f.y0 + f.r), f.y1 - f.r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= f.r ** 2;
}

function icono(tam, escala = 1, redondeo = 0) {
  const ss = 4;
  const px = Buffer.alloc(tam * tam * 4);
  for (let py = 0; py < tam; py++) {
    for (let pxx = 0; pxx < tam; pxx++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < ss; sy++) for (let sx = 0; sx < ss; sx++) {
        const u = (pxx + (sx + 0.5) / ss) / tam, v = (py + (sy + 0.5) / ss) / tam;
        if (redondeo && !dentro({ t: 'rect', x0: 0, y0: 0, x1: 1, y1: 1, r: redondeo }, u, v)) continue;
        const x = (u - 0.5) / escala + 0.5, y = (v - 0.5) / escala + 0.5;
        let c = AZUL;
        for (const f of formas) if (dentro(f, x, y)) c = f.c;
        r += c[0]; g += c[1]; b += c[2]; a += 255;
      }
      const n = ss * ss, i = (py * tam + pxx) * 4;
      const al = a / n;
      px[i] = al ? r / (a / 255) : 0; px[i + 1] = al ? g / (a / 255) : 0; px[i + 2] = al ? b / (a / 255) : 0; px[i + 3] = al;
    }
  }
  return png(tam, tam, px);
}

function png(w, h, rgba) {
  const crcT = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
  const crc = (buf) => { let c = -1; for (const b of buf) c = crcT[(c ^ b) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const chunk = (tipo, datos) => {
    const t = Buffer.from(tipo), len = Buffer.alloc(4), c = Buffer.alloc(4);
    len.writeUInt32BE(datos.length); c.writeUInt32BE(crc(Buffer.concat([t, datos])));
    return Buffer.concat([len, t, datos, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  const filas = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) rgba.copy(filas, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(filas, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

writeFileSync('public/pwa-192.png', icono(192));
writeFileSync('public/pwa-512.png', icono(512));
writeFileSync('public/pwa-512-maskable.png', icono(512, 0.78));
writeFileSync('public/apple-touch-icon.png', icono(180));
console.log('Íconos generados en public/');
