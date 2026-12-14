// Lopende lichtjes op de ledstrips via WLED, over de usb-kabel (Adalight), zonder wifi.
// De ESP32 moet in de usb-poort zitten waarlangs WLED luistert (de "ingebouwde" usb, /dev/cu.usbmodem1101).
import fs from "node:fs";
import { execSync } from "node:child_process";

export const STRIPS = [178, 178]; // echte leds per strip (3 m min de afgeknipte), uitgangen GPIO 47 en 48
const WLED = [180, 180]; // lengtes zoals ingesteld in WLED: bepalen waar strip 2 begint
const KLEUR = [255, 130, 28]; // oranje, zoals de ster op de iPad
const STAART = 8; // aantal leds dat nagloeit
const FPS = 30;
const STUK = 64; // de usb-ingang van de ESP32 vangt maar ±256 bytes tegelijk op

const totaal = WLED.reduce((a, b) => a + b, 0);
const kop = Buffer.from([0x41, 0x64, 0x61, (totaal - 1) >> 8, (totaal - 1) & 0xff, ((totaal - 1) >> 8) ^ ((totaal - 1) & 0xff) ^ 0x55]);
const pixels = Buffer.alloc(totaal * 3);
const wacht = ms => new Promise(r => setTimeout(r, ms));

let fd = null;
export let poort = null;

function zoekPoort() {
  if (process.env.LED_PORT) return process.env.LED_PORT;
  const alle = fs.readdirSync("/dev").filter(f => f.startsWith("cu.usbmodem"));
  // De ingebouwde usb heeft een kort nummer (usbmodem1101), de andere poort een lange code met letters.
  const juist = alle.find(f => /^cu\.usbmodem\d+$/.test(f)) ?? alle[0];
  return juist ? `/dev/${juist}` : null;
}

function open() {
  poort = zoekPoort();
  if (!poort) return false;
  try {
    fd = fs.openSync(poort, fs.constants.O_RDWR | fs.constants.O_NOCTTY);
    execSync(`stty -f ${poort} 115200 raw -echo -hupcl clocal`);
    return true;
  } catch { fd = null; return false; }
}

export function verbonden() { return fd !== null || open(); }

async function stuur() {
  if (fd === null && !open()) return;
  const beeld = Buffer.concat([kop, pixels]);
  try {
    for (let i = 0; i < beeld.length; i += STUK) {
      fs.writeSync(fd, beeld.subarray(i, i + STUK));
      await wacht(2);
    }
  } catch {
    try { fs.closeSync(fd); } catch {}
    fd = null; // kabel uitgetrokken: volgende keer opnieuw proberen
  }
}

// Lichtjes die nu lopen. Meerdere tegelijk kan, ook op dezelfde strip.
const lopend = [];
let bezig = false;

function teken({ strip, richting, t0, ms, kleur }, nu) {
  const start = WLED.slice(0, strip).reduce((a, b) => a + b, 0);
  const n = STRIPS[strip];
  const kopPos = Math.min(1, (nu - t0) / ms) * (n + STAART);
  for (let i = 0; i < n; i++) {
    const d = kopPos - i;
    if (d < 0 || d > STAART) continue;
    const k = (1 - d / STAART) ** 2;
    const led = richting === "in" ? i : n - 1 - i;
    kleur.forEach((c, j) => {
      const p = (start + led) * 3 + j;
      pixels[p] = Math.max(pixels[p], Math.round(c * k));
    });
  }
}

async function draai() {
  bezig = true;
  while (lopend.length) {
    const nu = Date.now();
    pixels.fill(0);
    for (const a of [...lopend]) {
      teken(a, nu);
      if (nu - a.t0 >= a.ms) lopend.splice(lopend.indexOf(a), 1);
    }
    await stuur();
    await wacht(Math.max(0, 1000 / FPS - (Date.now() - nu)));
  }
  pixels.fill(0);
  await stuur();
  bezig = false;
}

// Kleur als "#ff821c" of [255, 130, 28].
function leesKleur(k) {
  if (Array.isArray(k) && k.length === 3) return k.map(c => Math.max(0, Math.min(255, Number(c) || 0)));
  const m = /^#?([0-9a-f]{6})$/i.exec(String(k ?? ""));
  return m ? [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)) : KLEUR;
}

// strip: 0 of 1 · richting: "in" (van het begin van de strip naar het einde) of "uit" (terug) · ms: duur · kleur
export function lichtje(strip, richting = "in", ms = 1500, kleur = KLEUR) {
  if (!(strip in STRIPS)) return;
  lopend.push({ strip, richting, t0: Date.now(), ms, kleur: leesKleur(kleur) });
  if (!bezig) draai();
}
