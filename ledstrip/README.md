# Ledstrips

Een lopend lichtje over de ledstrips, aangestuurd vanaf de laptop via de usb-kabel, zonder wifi. Met deze demo bestuur je het vanaf je gsm.

## Wat je nodig hebt

- **ESP32-S3** (N16R8) met **WLED 16.0.1**, geïnstalleerd via install.wled.me.
- **WS2813-ledstrips**, 5 V, 60 leds per meter.
- 2 weerstanden van **330 Ω**.

## Aansluiten

| Draad van de strip | Op de ESP32 |
|---|---|
| Geel (data, DI) | via 330 Ω naar **GPIO 47** (strip 1) of **GPIO 48** (strip 2) |
| Zwart | **GND** |
| Rood | **3V3** voorlopig. Op **5V** zodra de pads **IN-OUT** dichtgesoldeerd zijn |
| Wit (backup, BI) | GND, of los laten |

Steek de usb-kabel in de poort waarlangs WLED luistert. Op de Mac verschijnt die als `/dev/cu.usbmodem1101`. De andere poort geeft wel stroom, maar geen data.

## WLED-instellingen

- Uitgang 1: GPIO 47, 60 leds. Uitgang 2: GPIO 48, 60 leds. Type: WS281x.
- Segment 0 = strip 1 (leds 0–59), segment 1 = strip 2 (leds 60–119).
- Stroomgrens: 300 mA, zolang de strips op 3V3 hangen.
- Opstartpreset 1, "Krabbels donker": alles uit.

## Starten

```bash
node 5-demos/ledstrip/server.mjs
```

Open op je gsm het adres dat de server toont, bijvoorbeeld `http://192.168.0.187:8090`. De gsm moet op hetzelfde wifi zitten als de laptop.

Op de pagina:
- **In** en **Uit** per strip of voor allebei samen;
- een kleur kiezen;
- de duur instellen.

## Na het solderen (3 m per strip)

1. Zet `STRIPS` in `led.mjs` op `[180, 180]`, en de lengte van beide uitgangen in WLED ook op 180.
2. Zet de stroomgrens in WLED hoger, ongeveer 1500 mA, zodra rood op 5V zit.
3. Test opnieuw of het lichtje zonder flikkeren loopt. Elk beeld wordt dan groter.
   Flikkert het, verhoog dan de pauze tussen de stukjes in `stuur()`.

## Hoe het werkt

`led.mjs` berekent elk beeld en stuurt het via usb naar WLED, in het Adalight-protocol. De usb-ingang van de ESP32 vangt maar ongeveer 256 bytes tegelijk op. Daarom gaat elk beeld in stukjes van 64 bytes, met 2 ms pauze ertussen.
