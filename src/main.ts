import "./style.css";
import { searchDistricts } from "./districts";
import { downloadExport, composeExport, EXPORT_SPECS, type ExportKind } from "./export";
import { huColorForYear, huYearOptions } from "./hu";
import { drawPlate, loadPlateFonts, platePixelSize } from "./render";
import { loadWappen } from "./wappen";
import { BUNDESLAENDER, defaultStateForDistrict } from "./states";
import type { PlateInput, PlateKind, PlateLayout, PlateStyle } from "./types";
import { validatePlate } from "./validation";

const MONTHS = [
  "Januar", "Februar", "März", "April", "Mai", "Juni",
  "Juli", "August", "September", "Oktober", "November", "Dezember",
];

const state: PlateInput = {
  district: "B",
  letters: "AB",
  digits: "1234",
  kind: "normal",
  layout: "one-line",
  seasonal: false,
  seasonStart: 4,
  seasonEnd: 10,
  huYear: 2029,
  huMonth: 6,
  state: "Berlin",
  showHu: true,
  showSeal: true,
  style: "classic",
};

let previewBg: "dark" | "light" | "check" = "dark";
let fontsLoaded = false;
let lastDistrictCode = "B";

const app = document.querySelector<HTMLDivElement>("#app");
if (!app) throw new Error("App-Wurzel fehlt.");

app.innerHTML = `
  <header class="app-head">
    <div>
      <h1>Kennzeichen</h1>
      <p>Deutsche Schilder für Tesla Paint Shop</p>
    </div>
  </header>

  <section class="preview-card">
    <div class="preview-toolbar">
      <span>Live-Vorschau</span>
      <div class="seg" id="bg-seg">
        <button type="button" data-bg="dark" class="active">Dunkel</button>
        <button type="button" data-bg="light">Hell</button>
        <button type="button" data-bg="check">Karo</button>
      </div>
    </div>
    <div class="stage dark" id="stage">
      <canvas id="preview" width="1040" height="220" aria-label="Kennzeichen-Vorschau"></canvas>
    </div>
    <div class="plate-readout">
      <strong id="readout">B AB 1234</strong>
      <span id="hu-label"></span>
    </div>
  </section>

  <section class="panel">
    <h2>Kennzeichen</h2>
    <div class="grid-3">
      <label class="field">Unterscheidungszeichen
        <input id="district" maxlength="3" autocomplete="off" autocapitalize="characters" spellcheck="false" value="B" />
      </label>
      <label class="field">Buchstaben
        <input id="letters" maxlength="2" autocomplete="off" autocapitalize="characters" spellcheck="false" value="AB" />
      </label>
      <label class="field span-2">Zahl
        <input id="digits" maxlength="4" inputmode="numeric" autocomplete="off" value="1234" />
      </label>
    </div>
    <div class="suggest" id="suggest"></div>
    <p class="hint" id="district-hint">B = Stadt Berlin, Berlin</p>
    <div class="grid-2" style="margin-top:10px">
      <label class="field">Art
        <select id="kind">
          <option value="normal" selected>Normal</option>
          <option value="e">E (Elektro)</option>
          <option value="h">H (Oldtimer)</option>
        </select>
      </label>
      <label class="field">Format
        <select id="layout">
          <option value="one-line" selected>Einzeilig</option>
          <option value="two-line">Zweizeilig / kurz</option>
        </select>
      </label>
    </div>
    <label class="field" style="margin-top:10px">Schrift auf dem Schild
      <select id="style">
        <option value="classic" selected>Klassisch</option>
        <option value="3d-matt">3D Schwarz matt</option>
        <option value="3d-glanz">3D Schwarz hochglanz</option>
        <option value="carbon">Carbon matt</option>
        <option value="carbon-glanz">Carbon glanz</option>
      </select>
    </label>
    <p class="hint">3D- und Carbon-Kennzeichen haben erhabene Zeichen. Der Rand bleibt matt schwarz, auch bei Glanz und Carbon.</p>
    <div class="toggles">
      <label class="toggle"><input type="checkbox" id="seasonal" /> Saisonkennzeichen</label>
    </div>
    <div class="grid-2" id="season-fields" hidden>
      <label class="field">Saison von
        <select id="season-start"></select>
      </label>
      <label class="field">Saison bis
        <select id="season-end"></select>
      </label>
    </div>
    <p class="status" id="status"></p>
  </section>

  <section class="panel">
    <h2>Plaketten</h2>
    <div class="grid-2">
      <label class="field">HU-Jahr
        <select id="hu-year"></select>
      </label>
      <label class="field">HU-Monat
        <select id="hu-month"></select>
      </label>
    </div>
    <label class="field" style="margin-top:10px">Stempelplakette / Bundesland
      <select id="state"></select>
    </label>
    <div class="toggles">
      <label class="toggle"><input type="checkbox" id="show-hu" checked /> HU/TÜV oben</label>
      <label class="toggle"><input type="checkbox" id="show-seal" checked /> Siegel unten</label>
    </div>
    <p class="hint">Die Stempelplakette zeigt das Landeswappen, das auf der echten Plakette dieses Landes steht.</p>
  </section>

  <section class="panel">
    <h2>Export</h2>
    <div class="export-grid">
      <button class="export-btn" data-export="decal-256">Tesla Decal 256×256<small>PNG, transparent, max. 320 KB</small></button>
      <button class="export-btn" data-export="decal-128">Tesla Decal 128×128<small>kleinere Variante</small></button>
      <button class="export-btn" data-export="plate-420x100">LicensePlate 420×100<small>USB-Ordner LicensePlate, unter 500 KB</small></button>
      <button class="export-btn" data-export="plate-420x200">LicensePlate 420×200<small>hohe Variante, transparenter Rand</small></button>
      <button class="export-btn" data-export="hires">Hochauflösendes PNG<small>für allgemeine Nutzung</small></button>
    </div>
    <p class="hint" id="export-status">Auf dem Handy öffnet sich nach Möglichkeit das Teilen-Menü.</p>
  </section>

  <section class="panel help">
    <h2>Hilfe</h2>
    <details open>
      <summary>Decal in der Tesla-App</summary>
      <p>In der Tesla-App: Creations → Decals, Bild hochladen. Im Auto im Parkmodus: Toybox / Spielekiste → Paint Shop → Decals → Uploads. Das Decal erscheint nur auf der Fahrzeuganzeige.</p>
    </details>
    <details>
      <summary>USB-Ordner LicensePlate</summary>
      <p>USB-Stick mit exFAT oder FAT32 formatieren, im Stammverzeichnis den Ordner <strong>LicensePlate</strong> anlegen und die 420×100- oder 420×200-PNG dort ablegen. Stick wieder ins Auto stecken und in Paint Shop die Kennzeichen-Grafik wählen.</p>
    </details>
    <details>
      <summary>Wichtiger Hinweis</summary>
      <p>Diese Bilder sind nur für den Bildschirm im Auto bzw. in der App. Sie sind kein amtliches Kennzeichen und dürfen nicht am Fahrzeug als Nummernschild verwendet werden.</p>
    </details>
    <details>
      <summary>Schrift und Offline</summary>
      <p>Die Beschriftung nutzt die frei lizenzierte Schrift GL-Nummernschild von Gutenberg Labo als FE-Schrift-ähnlich. Nach dem ersten Laden funktioniert die App offline und kann zum Home-Bildschirm hinzugefügt werden.</p>
    </details>
  </section>

  <p class="disclaimer">Keine Speicherung, alles läuft lokal im Browser. Unbekannte Kürzel und gesperrte Kombinationen erzeugen nur Warnungen bzw. Hinweise.</p>
`;

function $<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Element #${id} fehlt`);
  return el as T;
}

function fillSelects(): void {
  const yearSel = $<HTMLSelectElement>("hu-year");
  for (const year of huYearOptions()) {
    const opt = document.createElement("option");
    opt.value = String(year);
    opt.textContent = `${year} · ${huColorForYear(year).name}`;
    if (year === state.huYear) opt.selected = true;
    yearSel.append(opt);
  }
  const monthSel = $<HTMLSelectElement>("hu-month");
  MONTHS.forEach((name, i) => {
    const opt = document.createElement("option");
    opt.value = String(i + 1);
    opt.textContent = `${i + 1} · ${name}`;
    if (i + 1 === state.huMonth) opt.selected = true;
    monthSel.append(opt);
  });
  for (const id of ["season-start", "season-end"] as const) {
    const sel = $<HTMLSelectElement>(id);
    MONTHS.forEach((name, i) => {
      const opt = document.createElement("option");
      opt.value = String(i + 1);
      opt.textContent = `${i + 1} · ${name}`;
      const current = id === "season-start" ? state.seasonStart : state.seasonEnd;
      if (i + 1 === current) opt.selected = true;
      sel.append(opt);
    });
  }
  const stateSel = $<HTMLSelectElement>("state");
  for (const land of BUNDESLAENDER) {
    const opt = document.createElement("option");
    opt.value = land.name;
    opt.textContent = land.name;
    if (land.name === state.state) opt.selected = true;
    stateSel.append(opt);
  }
}

function readForm(): void {
  state.district = $<HTMLInputElement>("district").value;
  state.letters = $<HTMLInputElement>("letters").value;
  state.digits = $<HTMLInputElement>("digits").value;
  state.kind = $<HTMLSelectElement>("kind").value as PlateKind;
  state.layout = $<HTMLSelectElement>("layout").value as PlateLayout;
  state.seasonal = $<HTMLInputElement>("seasonal").checked;
  state.seasonStart = Number($<HTMLSelectElement>("season-start").value);
  state.seasonEnd = Number($<HTMLSelectElement>("season-end").value);
  state.huYear = Number($<HTMLSelectElement>("hu-year").value);
  state.huMonth = Number($<HTMLSelectElement>("hu-month").value);
  state.state = $<HTMLSelectElement>("state").value;
  state.showHu = $<HTMLInputElement>("show-hu").checked;
  state.showSeal = $<HTMLInputElement>("show-seal").checked;
  state.style = $<HTMLSelectElement>("style").value as PlateStyle;
}

function currentInput(): PlateInput {
  const result = validatePlate(state);
  return {
    ...state,
    district: result.normalized.district || state.district.toUpperCase(),
    letters: result.normalized.letters || state.letters.toUpperCase(),
    digits: result.normalized.digits || state.digits,
  };
}

function renderPreview(): void {
  const input = currentInput();
  const result = validatePlate(state);
  const canvas = $<HTMLCanvasElement>("preview");
  const size = platePixelSize(input.layout, 2);
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  if (fontsLoaded) drawPlate(ctx, { width: size.width, height: size.height, input });

  $<HTMLElement>("readout").textContent = result.display || "—";
  const color = huColorForYear(state.huYear);
  $<HTMLElement>("hu-label").textContent = `HU ${String(state.huMonth).padStart(2, "0")}/${state.huYear} · ${color.name}`;

  const hint = $<HTMLElement>("district-hint");
  if (result.district) {
    const place = result.district.state ? `${result.district.name}, ${result.district.state}` : result.district.name;
    hint.textContent = `${result.district.code} = ${place}`;
    if (result.district.state && result.normalized.district !== lastDistrictCode) {
      const next = defaultStateForDistrict(result.district.state);
      if (BUNDESLAENDER.some((b) => b.name === next)) {
        state.state = next;
        $<HTMLSelectElement>("state").value = next;
      }
      lastDistrictCode = result.normalized.district;
    } else if (result.normalized.district) {
      lastDistrictCode = result.normalized.district;
    }
  } else if (result.normalized.district) {
    hint.textContent = `${result.normalized.district} ist nicht in der Liste.`;
  } else {
    hint.textContent = "Kürzel eingeben, z. B. B für Berlin.";
  }

  const suggest = $<HTMLElement>("suggest");
  suggest.innerHTML = "";
  if (document.activeElement?.id === "district") {
    for (const d of searchDistricts(state.district, 6)) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chip";
      btn.textContent = `${d.code} · ${d.name}`;
      btn.addEventListener("click", () => {
        $<HTMLInputElement>("district").value = d.code;
        readForm();
        lastDistrictCode = "";
        renderPreview();
      });
      suggest.append(btn);
    }
  }

  const status = $<HTMLElement>("status");
  const errors = result.issues.filter((i) => i.level === "error");
  const warnings = result.issues.filter((i) => i.level === "warning");
  if (errors.length) {
    status.className = "status err";
    status.textContent = errors.map((i) => i.message).join(" ");
  } else if (warnings.length) {
    status.className = "status warn";
    status.textContent = warnings.map((i) => i.message).join(" ");
  } else {
    status.className = "status ok";
    status.textContent = `${result.charCount} von ${result.maxChars} Stellen.`;
  }

  document.querySelectorAll<HTMLButtonElement>("[data-export]").forEach((btn) => {
    btn.disabled = !result.ok || !fontsLoaded;
  });
}

function bind(): void {
  fillSelects();
  const ids = [
    "district", "letters", "digits", "kind", "layout", "style", "seasonal",
    "season-start", "season-end", "hu-year", "hu-month", "state", "show-hu", "show-seal",
  ];
  for (const id of ids) {
    $(id).addEventListener("input", () => {
      readForm();
      $<HTMLElement>("season-fields").hidden = !state.seasonal;
      renderPreview();
    });
    $(id).addEventListener("change", () => {
      readForm();
      $<HTMLElement>("season-fields").hidden = !state.seasonal;
      renderPreview();
    });
  }

  $("bg-seg").addEventListener("click", (ev) => {
    const btn = (ev.target as HTMLElement).closest("button");
    if (!btn) return;
    previewBg = (btn.dataset.bg as typeof previewBg) ?? "dark";
    $("stage").className = `stage ${previewBg}`;
    document.querySelectorAll("#bg-seg button").forEach((b) => b.classList.toggle("active", b === btn));
  });

  document.querySelectorAll<HTMLButtonElement>("[data-export]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const kind = btn.dataset.export as ExportKind;
      const status = $<HTMLElement>("export-status");
      try {
        status.textContent = `${EXPORT_SPECS[kind].label} wird erzeugt …`;
        await downloadExport(currentInput(), kind);
        status.textContent = `${EXPORT_SPECS[kind].label} bereit.`;
      } catch (err) {
        status.textContent = err instanceof Error ? err.message : "Export fehlgeschlagen.";
      }
    });
  });
}

async function registerPwa(): Promise<void> {
  if (!("serviceWorker" in navigator)) return;
  try {
    await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`);
  } catch {
    // Offline-Cache ist optional; die App bleibt nutzbar.
  }
}

declare global {
  interface Window {
    __kz?: {
      validate: typeof validatePlate;
      compose: typeof composeExport;
      state: PlateInput;
    };
  }
}

async function boot(): Promise<void> {
  bind();
  renderPreview();
  await Promise.all([loadPlateFonts(), loadWappen()]);
  fontsLoaded = true;
  renderPreview();
  await registerPwa();
  window.__kz = {
    validate: validatePlate,
    compose: composeExport,
    state,
  };
}

void boot();
