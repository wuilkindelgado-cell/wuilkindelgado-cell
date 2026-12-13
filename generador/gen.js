// Genera las tarjetas SVG animadas de tecnologías del perfil.
// Cada chip se enciende con el color de su marca, uno tras otro.
const fs = require("fs"), path = require("path");
const opentype = require("opentype.js");
const si = require("simple-icons");

const FONT = opentype.parse(fs.readFileSync(require.resolve("@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff")).buffer);
const FONT_M = opentype.parse(fs.readFileSync(require.resolve("@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff")).buffer);

const C = { bg: "#0D1117", tile: "#161B22", edge: "#30363D", ink: "#E6EDF3", muted: "#7D8590" };

// Íconos propios (24x24) para lo que no está en Simple Icons.
const CHIP = "M7 3h2v2h2V3h2v2h2V3h2v2h1a2 2 0 0 1 2 2v1h2v2h-2v2h2v2h-2v2h2v2h-2v1a2 2 0 0 1-2 2h-1v2h-2v-2h-2v2h-2v-2H9v2H7v-2H6a2 2 0 0 1-2-2v-1H2v-2h2v-2H2v-2h2V8H2V6h2V7a2 2 0 0 1 2-2h1V3Zm-1 4v10h12V7H6Zm3 3h6v4H9v-4Z";
const TERM = "M3 4h18a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Zm1 2v12h16V6H4Zm2.3 2.3L10 12l-3.7 3.7-1.4-1.4L7.2 12 4.9 9.7l1.4-1.4ZM11 14h7v2h-7v-2Z";
const WAVE = "M2 12h3l2-6 3 12 3-9 2 5 2-2h5v2h-4l-3 3-2-5-3 9-3-12-1 3H2v-2Z";

function icon(slug) {
  if (slug === "@chip") return CHIP;
  if (slug === "@term") return TERM;
  if (slug === "@wave") return WAVE;
  const k = "si" + slug.charAt(0).toUpperCase() + slug.slice(1);
  if (!si[k]) throw new Error("Sin ícono: " + slug);
  return si[k].path;
}
// Color de marca; los que son casi negros se aclaran para verse sobre fondo oscuro.
const FIX = { angular: "#DD0031", vercel: "#FFFFFF", github: "#FFFFFF", ngrok: "#FFFFFF", autodesk: "#FFFFFF", ultralytics: "#4C7DFF", mqtt: "#B25FB2", eclipsemosquitto: "#6C8CD5" };
function brand(slug, col) {
  if (col) return col;
  if (FIX[slug]) return FIX[slug];
  const k = "si" + slug.charAt(0).toUpperCase() + slug.slice(1);
  return "#" + si[k].hex;
}

const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
// Glifo por glifo con posiciones redondeadas (opentype.js da NaN con flotantes largos).
const textPath = (font, s, x, y, size) => { let d = "", cx = x; for (const ch of s) { const g = font.charToGlyph(ch); d += g.getPath(Math.round(cx * 100) / 100, y, size).toPathData(2); cx += g.advanceWidth * size / font.unitsPerEm; } return d; };
const textW = (font, s, size) => [...s].reduce((a, ch) => a + font.charToGlyph(ch).advanceWidth * size / font.unitsPerEm, 0);

const CATS = [
  ["software", "Software", [
    ["javascript", "JavaScript"], ["typescript", "TypeScript"], ["html5", "HTML"], ["css", "CSS"], ["nodedotjs", "Node.js"],
    ["react", "React"], ["angular", "Angular"], ["electron", "Electron"], ["python", "Python"], ["fastapi", "FastAPI"],
    ["postgresql", "PostgreSQL"], ["supabase", "Supabase"], ["vercel", "Vercel"], ["docker", "Docker"], ["nginx", "NGINX"],
    ["cloudflare", "Cloudflare"], ["git", "Git"], ["github", "GitHub"], ["githubactions", "GitHub Actions"],
    ["androidstudio", "Android Studio"], ["claude", "Agentes de IA · Claude Code"], ["vitest", "Vitest"], ["pwa", "PWA"],
    ["eclipsemosquitto", "Mosquitto"], ["telegram", "Telegram Bot"], ["ngrok", "ngrok"], ["@term", "Genymotion", "#FF6E00"],
  ]],
  ["embebidos", "Embebidos", [
    ["c", "C"], ["cplusplus", "C++"], ["arduino", "Arduino"], ["raspberrypi", "Raspberry Pi"], ["espressif", "ESP32 · S3 · C3"],
    ["@chip", "PIC · MPLAB", "#EE2223"], ["platformio", "PlatformIO"], ["@chip", "FreeRTOS", "#7BC142"], ["mqtt", "MQTT"],
    ["@wave", "RS485 / Modbus RTU", "#F2B705"], ["@wave", "OTA", "#58A6FF"], ["@chip", "SIM808 GSM/GPS", "#2EA043"],
    ["intel", "FPGA Cyclone IV"],
  ]],
  ["electronica", "Diseño electrónico", [
    ["easyeda", "EasyEDA"], ["kicad", "KiCad"], ["@chip", "Proteus", "#1E88E5"], ["@chip", "PCB artesanal", "#C9A227"],
  ]],
  ["cad", "CAD, CAM y manufactura", [
    ["autodesk", "Autodesk Inventor"], ["blender", "Blender"], ["bambulab", "Impresión 3D · Bambu Lab"],
    ["siemens", "CNC Sinumerik 808D"], ["autodesk", "DWG TrueView"],
  ]],
  ["control", "Automatización y control", [
    ["@wave", "MATLAB", "#E16737"], ["siemens", "TIA Portal V17"], ["siemens", "S7-PLCSIM"], ["siemens", "WinCC"],
    ["@term", "FluidSIM", "#2F80ED"], ["labview", "LabVIEW"],
  ]],
  ["ia", "IA y visión", [
    ["opencv", "OpenCV"], ["ultralytics", "YOLO11 · Ultralytics"], ["kaggle", "Kaggle"], ["python", "Tkinter + PyInstaller"],
  ]],
];

// Ola: cada elemento se enciende STEP s después del anterior y queda encendido ON s.
function wave(n, rules) {
  const STEP = 0.32, ON = 1.3, FADE = 0.25;
  const T = +(n * STEP + ON + 1.2).toFixed(2);
  const p = s => +((s / T) * 100).toFixed(2);
  let css = "";
  for (let i = 0; i < n; i++) {
    const a = i * STEP, b = a + FADE, c = b + ON, d = c + FADE;
    for (const r of rules(i)) {
      css += `.${r.cls}{animation:${r.cls} ${T}s infinite}@keyframes ${r.cls}{0%,${p(a)}%,${p(d)}%,100%{${r.prop}:${r.from}}${p(b)}%,${p(c)}%{${r.prop}:${r.to}}}`;
    }
  }
  return `<style>${css}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>`;
}

function card([id, title, items], W) {
  const PAD = 14, H_HEAD = 34, CH = 36, GAP = 10, IC = 18, FS = 14;
  const head = "› " + title.toUpperCase();
  const chips = items.map(([slug, name, col]) => ({ slug, name, col: brand(slug, col), w: Math.ceil(12 + IC + 9 + textW(FONT_M, name, FS) + 14) }));
  const rows = [[]]; let rw = 0; const max = W - PAD * 2;
  for (const c of chips) { if (rw + c.w > max && rows.at(-1).length) { rows.push([]); rw = 0; } rows.at(-1).push(c); rw += c.w + GAP; }
  const H = PAD + H_HEAD + rows.length * CH + (rows.length - 1) * GAP + PAD;
  let rects = "", icons = "", texts = "", n = 0;
  rows.forEach((row, r) => {
    let x = PAD; const y = PAD + H_HEAD + r * (CH + GAP);
    for (const c of row) {
      rects += `<rect class="b${n}" x="${x}" y="${y}" width="${c.w}" height="${CH}" rx="8"/>`;
      icons += `<path class="i${n}" transform="translate(${x + 12} ${y + (CH - IC) / 2}) scale(${(IC / 24).toFixed(4)})" d="${icon(c.slug)}"/>`;
      texts += `<path d="${textPath(FONT_M, c.name, x + 12 + IC + 9, y + 23.5, FS)}"/>`;
      x += c.w + GAP; n++;
    }
  });
  const style = wave(n, i => [
    { cls: `i${i}`, prop: "fill", from: C.ink, to: chips[i].col },
    { cls: `b${i}`, prop: "stroke", from: C.edge, to: chips[i].col },
  ]);
  const label = title + ": " + items.map(i => i[1]).join(", ");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(label)}">
<defs><filter id="g" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur in="SourceGraphic" stdDeviation="1.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
${style}
<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="12" fill="${C.bg}" stroke="${C.edge}"/>
<path fill="${C.muted}" d="${textPath(FONT, head, PAD + 2, PAD + 18, 15)}"/>
<g fill="${C.tile}" stroke="${C.edge}" stroke-width="1.2">${rects}</g>
<g fill="${C.ink}" filter="url(#g)">${icons}</g>
<g fill="${C.ink}">${texts}</g>
</svg>
`;
}

const out = process.argv[2];
fs.mkdirSync(out, { recursive: true });
for (const cat of CATS) {
  fs.writeFileSync(path.join(out, `tec-${cat[0]}.svg`), card(cat, 860));
  fs.writeFileSync(path.join(out, `tec-${cat[0]}-m.svg`), card(cat, 440));
}
console.log(CATS.map(c => c[0]).join(" "));
