const MOODS = [
  { name: "Sehr schwer", color: "#B03A3A" },
  { name: "Schwer", color: "#BF4A3C" },
  { name: "Eher schlecht", color: "#CB5B3D" },
  { name: "Nicht gut", color: "#D96E3D" },
  { name: "Durchwachsen", color: "#EFA85A" },
  { name: "Okay", color: "#F3D077" },
  { name: "Ganz gut", color: "#DAE08A" },
  { name: "Gut", color: "#83BE75" },
  { name: "Sehr gut", color: "#79AF95" },
  { name: "Großartig", color: "#74A3B4" },
  { name: "Wunderschön", color: "#739AD6" },
];

const MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const DB_NAME = "year-in-pixels";
const DB_VERSION = 1;
const STORE_NAME = "entries";
const currentDate = localDateString(new Date());
const currentYear = new Date().getFullYear();

const elements = {
  yearLabel: document.querySelector("#year-label"),
  monthHeadings: document.querySelector("#month-headings"),
  yearGrid: document.querySelector("#year-grid"),
  previousYear: document.querySelector("#previous-year"),
  nextYear: document.querySelector("#next-year"),
  todayButton: document.querySelector("#today-button"),
  entryDialog: document.querySelector("#entry-dialog"),
  entryTitle: document.querySelector("#entry-title"),
  palette: document.querySelector("#palette"),
  emoji: document.querySelector("#emoji-input"),
  note: document.querySelector("#note-input"),
  saveStatus: document.querySelector("#save-status"),
  doneButton: document.querySelector("#done-button"),
  storageStatus: document.querySelector("#storage-status"),
  menuButton: document.querySelector("#menu-button"),
  overflowMenu: document.querySelector("#overflow-menu"),
  dataButton: document.querySelector("#data-button"),
  themeButton: document.querySelector("#theme-button"),
  pngButton: document.querySelector("#png-button"),
  dataDialog: document.querySelector("#data-dialog"),
  exportButton: document.querySelector("#export-button"),
  importFile: document.querySelector("#import-file"),
  dataStatus: document.querySelector("#data-status"),
  pngDialog: document.querySelector("#png-dialog"),
  pngFormat: document.querySelector("#png-format"),
  pngStatus: document.querySelector("#png-status"),
  pngExportButton: document.querySelector("#png-export-button"),
};

let database;
let displayedYear = currentYear;
let selectedDate = currentDate;
let selectedMood = null;
let noteSaveTimer;
let palettePointerDown = false;
const entryCache = new Map();
const pixelsByDate = new Map();

function localDateString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function dateFromParts(year, monthIndex, day) {
  return `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function formatDate(dateString) {
  const [year, month, day] = dateString.split("-").map(Number);
  return new Intl.DateTimeFormat("de-DE", { weekday: "long", day: "numeric", month: "long", year: "numeric" })
    .format(new Date(year, month - 1, day));
}

function requestPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Datenbankanfrage fehlgeschlagen."));
  });
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME, { keyPath: "date" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Die Datenbank konnte nicht geöffnet werden."));
  });
}

function transactionDone(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error || new Error("Speichern fehlgeschlagen."));
    transaction.onabort = () => reject(transaction.error || new Error("Speichern wurde abgebrochen."));
  });
}

async function readEntries() {
  const transaction = database.transaction(STORE_NAME, "readonly");
  const rows = await requestPromise(transaction.objectStore(STORE_NAME).getAll());
  rows.forEach((entry) => entryCache.set(entry.date, entry));
}

async function saveEntry(entry) {
  const transaction = database.transaction(STORE_NAME, "readwrite");
  transaction.objectStore(STORE_NAME).put(entry);
  await transactionDone(transaction);
  entryCache.set(entry.date, entry);
  updatePixel(entry.date);
  elements.storageStatus.textContent = "Auf diesem Gerät gespeichert";
  if (selectedDate === entry.date) elements.saveStatus.textContent = "Gespeichert";
}

function entryFor(date) {
  return entryCache.get(date) || { date, mood: null, emoji: "", note: "" };
}

function buildCalendar() {
  elements.monthHeadings.replaceChildren();
  elements.yearGrid.replaceChildren();
  pixelsByDate.clear();
  elements.yearLabel.textContent = displayedYear;

  MONTHS.forEach((month, monthIndex) => {
    const heading = document.createElement("span");
    heading.className = "month-heading";
    heading.textContent = [...month][0];
    heading.setAttribute("aria-label", month);
    heading.title = month;
    elements.monthHeadings.append(heading);

    const column = document.createElement("div");
    column.className = "month-column";
    const daysInMonth = new Date(displayedYear, monthIndex + 1, 0).getDate();

    for (let day = 1; day <= 31; day += 1) {
      const date = dateFromParts(displayedYear, monthIndex, day);
      const pixel = document.createElement("button");
      pixel.type = "button";
      pixel.className = "pixel";
      pixel.dataset.date = date;

      if (day > daysInMonth) {
        pixel.classList.add("is-invalid");
        pixel.disabled = true;
        pixel.tabIndex = -1;
        pixel.setAttribute("aria-hidden", "true");
      } else if (date > currentDate) {
        pixel.classList.add("is-future");
        pixel.disabled = true;
        pixel.setAttribute("aria-label", `${formatDate(date)}, noch nicht verfügbar`);
      } else {
        pixel.setAttribute("aria-label", formatDate(date));
        pixel.addEventListener("click", () => openEntry(date));
      }

      if (date === currentDate) pixel.classList.add("is-today");
      if (date === selectedDate && date <= currentDate) pixel.classList.add("is-selected");
      pixelsByDate.set(date, pixel);
      column.append(pixel);
    }

    elements.yearGrid.append(column);
  });

  entryCache.forEach((_, date) => updatePixel(date));
  elements.previousYear.disabled = displayedYear <= 1900;
  elements.nextYear.disabled = displayedYear >= currentYear;
}

function updatePixel(date) {
  const pixel = pixelsByDate.get(date);
  if (!pixel) return;
  const entry = entryCache.get(date);
  const isToday = date === currentDate;
  pixel.classList.toggle("has-entry", entry?.mood !== null && entry?.mood !== undefined);
  pixel.classList.toggle("is-today", isToday);
  pixel.classList.toggle("is-selected", date === selectedDate && date <= currentDate);
  if (entry?.mood !== null && entry?.mood !== undefined) {
    pixel.style.backgroundColor = MOODS[entry.mood].color;
    pixel.textContent = entry.emoji || "";
    pixel.setAttribute("aria-label", `${formatDate(date)}: ${MOODS[entry.mood].name}${entry.emoji ? ` ${entry.emoji}` : ""}${entry.note ? ", mit Notiz" : ""}`);
  } else {
    pixel.style.backgroundColor = "";
    pixel.textContent = "";
    if (!pixel.disabled) pixel.setAttribute("aria-label", formatDate(date));
  }
}

function buildPalette() {
  elements.palette.replaceChildren();
  MOODS.forEach((mood, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "mood-chip";
    button.style.backgroundColor = mood.color;
    button.setAttribute("aria-label", `${index + 1}: ${mood.name}`);
    button.setAttribute("aria-pressed", "false");
    button.dataset.mood = String(index);
    button.addEventListener("click", (event) => {
      if (event.detail === 0) void chooseMood(index);
    });
    elements.palette.append(button);
  });
}

function updatePalette() {
  elements.palette.querySelectorAll(".mood-chip").forEach((button) => {
    const active = Number(button.dataset.mood) === selectedMood;
    button.classList.toggle("selected", active);
    button.setAttribute("aria-pressed", String(active));
  });
}

function openEntry(date) {
  if (date > currentDate) return;
  selectedDate = date;
  const entry = entryFor(date);
  selectedMood = entry.mood;
  elements.entryTitle.textContent = formatDate(date);
  elements.emoji.value = entry.emoji || "";
  elements.note.value = entry.note || "";
  elements.saveStatus.textContent = "";
  updatePalette();
  buildCalendar();
  elements.entryDialog.showModal();
}

async function chooseMood(mood) {
  selectedMood = mood;
  updatePalette();
  const previous = entryFor(selectedDate);
  try {
    await saveEntry({ ...previous, mood });
  } catch (error) {
    elements.saveStatus.textContent = "Konnte nicht speichern. Bitte erneut versuchen.";
    console.error(error);
  }
}

async function saveOptionalFields(date, emoji, note) {
  if (date > currentDate) return;
  const previous = entryFor(date);
  const entry = { ...previous, emoji, note };
  try {
    await saveEntry(entry);
  } catch (error) {
    elements.saveStatus.textContent = "Konnte nicht speichern. Bitte erneut versuchen.";
    console.error(error);
  }
}

function exportEntries() {
  const payload = {
    format: "year-in-pixels",
    version: 1,
    exportedAt: new Date().toISOString(),
    entries: [...entryCache.values()].sort((a, b) => a.date.localeCompare(b.date)),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `year-in-pixels-${currentDate.slice(0, 4)}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  elements.dataStatus.textContent = "Sicherung heruntergeladen.";
}

function closeMenu() {
  elements.overflowMenu.hidden = true;
  elements.menuButton.setAttribute("aria-expanded", "false");
}

function setTheme(theme, persist = true) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]').content = theme === "light" ? "#f0f1eb" : "#111310";
  elements.themeButton.textContent = theme === "light" ? "Dark Mode" : "White Mode";
  if (!persist) return;
  try {
    localStorage.setItem("year-in-pixels-theme", theme);
  } catch (error) {
    elements.storageStatus.textContent = "Ansicht geändert, aber die Einstellung konnte nicht gespeichert werden.";
    console.error(error);
  }
}

function drawRoundedRect(context, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  context.beginPath();
  context.moveTo(x + r, y);
  context.lineTo(x + width - r, y);
  context.quadraticCurveTo(x + width, y, x + width, y + r);
  context.lineTo(x + width, y + height - r);
  context.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  context.lineTo(x + r, y + height);
  context.quadraticCurveTo(x, y + height, x, y + height - r);
  context.lineTo(x, y + r);
  context.quadraticCurveTo(x, y, x + r, y);
  context.closePath();
}

function drawYearExport(context, width, height, year, light) {
  const page = light ? "#f0f1eb" : "#111310";
  const card = light ? "#ffffff" : "#1b1e19";
  const border = light ? "#e0e2da" : "#282b25";
  const foreground = light ? "#24271f" : "#f2f0e8";
  const muted = light ? "#72756b" : "#c7c8bd";
  const empty = light ? "#e4e6df" : "#393d36";
  const future = light ? "#eff0eb" : "#262923";
  const months = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
  const ratio = height / width;
  const panelX = width * 0.05;
  const panelY = height * 0.045;
  const panelWidth = width * 0.9;
  const panelBottom = height * (ratio > 1.6 ? 0.91 : 0.9);
  const panelHeight = panelBottom - panelY;

  context.fillStyle = page;
  context.fillRect(0, 0, width, height);
  drawRoundedRect(context, panelX, panelY, panelWidth, panelHeight, width * 0.045);
  context.fillStyle = card;
  context.fill();
  context.strokeStyle = border;
  context.lineWidth = 3;
  context.stroke();

  const gridX = panelX + panelWidth * 0.045;
  const gridWidth = panelWidth * 0.91;
  const columnGap = width * 0.008;
  const cellWidth = (gridWidth - columnGap * 11) / 12;
  const gridTop = panelY + panelHeight * 0.075;
  const gridBottom = panelBottom - panelHeight * 0.028;
  const rowGap = width * 0.006;
  const cellHeight = (gridBottom - gridTop - rowGap * 30) / 31;

  context.fillStyle = muted;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = `500 ${width * 0.027}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  months.forEach((month, index) => {
    const x = gridX + index * (cellWidth + columnGap) + cellWidth / 2;
    context.fillText(month, x, panelY + panelHeight * 0.041);
  });

  for (let month = 0; month < 12; month += 1) {
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    for (let day = 1; day <= 31; day += 1) {
      if (day > daysInMonth) continue;
      const date = dateFromParts(year, month, day);
      const entry = entryCache.get(date);
      const x = gridX + month * (cellWidth + columnGap);
      const y = gridTop + (day - 1) * (cellHeight + rowGap);
      drawRoundedRect(context, x, y, cellWidth, cellHeight, Math.min(width * 0.009, cellHeight * 0.22));
      context.fillStyle = entry?.mood !== null && entry?.mood !== undefined
        ? MOODS[entry.mood].color
        : date > currentDate ? future : empty;
      context.fill();

      if (date === currentDate) {
        context.strokeStyle = foreground;
        context.lineWidth = Math.max(3, width * 0.003);
        context.stroke();
      }

      if (entry?.mood !== null && entry?.mood !== undefined && entry.emoji) {
        context.fillStyle = foreground;
        context.font = `${Math.min(cellHeight * 0.65, cellWidth * 0.38)}px "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.fillText(entry.emoji, x + cellWidth / 2, y + cellHeight / 2, cellWidth - 4);
      }
    }
  }

  const legendY = panelBottom + height * 0.045;
  const swatchSize = width * 0.027;
  const swatchGap = width * 0.007;
  context.font = `500 ${width * 0.021}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  const roughWidth = context.measureText("rough").width;
  const greatWidth = context.measureText("great").width;
  const yearText = String(year);
  const yearWidth = context.measureText(yearText).width;
  const swatchesWidth = swatchSize * MOODS.length + swatchGap * (MOODS.length - 1);
  const labelGap = width * 0.015;
  const yearGap = width * 0.03;
  const legendWidth = roughWidth + labelGap + swatchesWidth + labelGap + greatWidth + yearGap + yearWidth;
  let cursor = (width - legendWidth) / 2;

  context.fillStyle = muted;
  context.textAlign = "left";
  context.textBaseline = "middle";
  context.fillText("rough", cursor, legendY + swatchSize / 2);
  cursor += roughWidth + labelGap;
  MOODS.forEach((mood, index) => {
    const x = cursor + index * (swatchSize + swatchGap);
    drawRoundedRect(context, x, legendY, swatchSize, swatchSize, width * 0.006);
    context.fillStyle = mood.color;
    context.fill();
  });
  cursor += swatchesWidth + labelGap;
  context.fillStyle = muted;
  context.fillText("great", cursor, legendY + swatchSize / 2);
  cursor += greatWidth + yearGap;
  context.fillText(yearText, cursor, legendY + swatchSize / 2);
}

async function exportYearPng(ratio) {
  const width = 1080;
  const height = ratio === "4:5" ? 1350 : 1920;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("PNG konnte nicht erstellt werden.");
  drawYearExport(context, width, height, displayedYear, document.documentElement.dataset.theme === "light");
  const blob = await new Promise((resolve, reject) => {
    if (!canvas.toBlob) {
      reject(new Error("PNG-Export wird von diesem Browser nicht unterstützt."));
      return;
    }
    canvas.toBlob((image) => image ? resolve(image) : reject(new Error("PNG konnte nicht erstellt werden.")), "image/png");
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `year-in-pixels-${displayedYear}-${ratio.replace(":", "x")}.png`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function validateImport(payload) {
  if (!payload || payload.format !== "year-in-pixels" || payload.version !== 1 || !Array.isArray(payload.entries)) {
    throw new Error("Diese Datei ist keine gültige Year-in-Pixels-Sicherung.");
  }
  const dates = new Set();
  return payload.entries.map((entry) => {
    if (!entry || typeof entry.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(entry.date)) {
      throw new Error("Die Sicherung enthält ein ungültiges Datum.");
    }
    const [year, month, day] = entry.date.split("-").map(Number);
    const parsed = new Date(year, month - 1, day);
    if (parsed.getFullYear() !== year || parsed.getMonth() !== month - 1 || parsed.getDate() !== day || entry.date > currentDate) {
      throw new Error("Die Sicherung enthält ein ungültiges oder zukünftiges Datum.");
    }
    if (dates.has(entry.date)) throw new Error("Die Sicherung enthält ein Datum mehrfach.");
    dates.add(entry.date);
    if (entry.mood !== null && (!Number.isInteger(entry.mood) || entry.mood < 0 || entry.mood >= MOODS.length)) {
      throw new Error("Die Sicherung enthält einen ungültigen Stimmungswert.");
    }
    if (typeof (entry.emoji ?? "") !== "string" || typeof (entry.note ?? "") !== "string" || (entry.note ?? "").length > 5000) {
      throw new Error("Die Sicherung enthält ungültige Zusatzdaten.");
    }
    return { date: entry.date, mood: entry.mood, emoji: entry.emoji || "", note: entry.note || "" };
  });
}

async function importEntries(file) {
  const payload = JSON.parse(await file.text());
  const entries = validateImport(payload);
  const transaction = database.transaction(STORE_NAME, "readwrite");
  const store = transaction.objectStore(STORE_NAME);
  entries.forEach((entry) => store.put(entry));
  await transactionDone(transaction);
  entries.forEach((entry) => {
    entryCache.set(entry.date, entry);
    updatePixel(entry.date);
  });
  elements.dataStatus.textContent = `${entries.length} Einträge importiert. Vorhandene Tage wurden aktualisiert.`;
}

elements.previousYear.addEventListener("click", () => {
  if (displayedYear > 1900) {
    displayedYear -= 1;
    buildCalendar();
  }
});

elements.nextYear.addEventListener("click", () => {
  if (displayedYear < currentYear) {
    displayedYear += 1;
    buildCalendar();
  }
});

elements.todayButton.addEventListener("click", () => openEntry(currentDate));
elements.doneButton.addEventListener("click", async () => {
  clearTimeout(noteSaveTimer);
  await saveOptionalFields(selectedDate, elements.emoji.value, elements.note.value);
  elements.entryDialog.close();
});
function scheduleOptionalSave() {
  elements.saveStatus.textContent = "Speichert …";
  clearTimeout(noteSaveTimer);
  const date = selectedDate;
  const emoji = elements.emoji.value;
  const note = elements.note.value;
  noteSaveTimer = setTimeout(() => void saveOptionalFields(date, emoji, note), 350);
}
elements.emoji.addEventListener("input", scheduleOptionalSave);
elements.note.addEventListener("input", scheduleOptionalSave);
elements.menuButton.addEventListener("click", () => {
  elements.overflowMenu.hidden = !elements.overflowMenu.hidden;
  elements.menuButton.setAttribute("aria-expanded", String(!elements.overflowMenu.hidden));
});
document.addEventListener("click", (event) => {
  if (!event.target.closest(".menu-wrap")) closeMenu();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !elements.overflowMenu.hidden) closeMenu();
});
elements.dataButton.addEventListener("click", () => {
  closeMenu();
  elements.dataStatus.textContent = "";
  elements.dataDialog.showModal();
});
elements.themeButton.addEventListener("click", () => {
  const theme = document.documentElement.dataset.theme === "light" ? "dark" : "light";
  setTheme(theme);
  closeMenu();
});
elements.pngButton.addEventListener("click", () => {
  closeMenu();
  elements.pngStatus.textContent = "";
  elements.pngDialog.showModal();
});
elements.exportButton.addEventListener("click", exportEntries);
elements.pngExportButton.addEventListener("click", async () => {
  elements.pngExportButton.disabled = true;
  elements.pngStatus.textContent = "Erstellt PNG …";
  try {
    await exportYearPng(elements.pngFormat.value);
    elements.pngStatus.textContent = "PNG wurde erstellt.";
  } catch (error) {
    elements.pngStatus.textContent = error.message;
    console.error(error);
  } finally {
    elements.pngExportButton.disabled = false;
  }
});
elements.importFile.addEventListener("change", async () => {
  const [file] = elements.importFile.files || [];
  if (!file) return;
  try {
    await importEntries(file);
  } catch (error) {
    elements.dataStatus.textContent = error instanceof SyntaxError ? "Die JSON-Datei konnte nicht gelesen werden." : error.message;
    console.error(error);
  } finally {
    elements.importFile.value = "";
  }
});

elements.palette.addEventListener("pointerdown", (event) => {
  if (event.pointerType === "mouse" && event.button !== 0) return;
  palettePointerDown = true;
  const button = event.target.closest("[data-mood]");
  if (button) void chooseMood(Number(button.dataset.mood));
});
elements.palette.addEventListener("pointermove", (event) => {
  if (!palettePointerDown) return;
  const button = document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-mood]");
  if (button && Number(button.dataset.mood) !== selectedMood) void chooseMood(Number(button.dataset.mood));
});
window.addEventListener("pointerup", () => { palettePointerDown = false; });
window.addEventListener("pointercancel", () => { palettePointerDown = false; });

async function start() {
  try {
    const savedTheme = localStorage.getItem("year-in-pixels-theme");
    setTheme(savedTheme === "light" ? "light" : "dark", false);
  } catch (error) {
    setTheme("dark", false);
    console.error("Darstellungseinstellung konnte nicht gelesen werden.", error);
  }
  buildPalette();
  buildCalendar();
  try {
    database = await openDatabase();
    await readEntries();
    buildCalendar();
    elements.storageStatus.textContent = "Deine Einträge bleiben auf diesem Gerät.";
  } catch (error) {
    elements.storageStatus.textContent = "Lokaler Speicher ist nicht verfügbar.";
    elements.todayButton.disabled = true;
    elements.dataButton.disabled = true;
    console.error(error);
    return;
  }

  if (navigator.storage?.persist) {
    try {
      const persisted = await navigator.storage.persist();
      elements.storageStatus.textContent = persisted
        ? "Deine Einträge bleiben auf diesem Gerät."
        : "Lokal gespeichert · regelmäßig JSON-Sicherung exportieren";
    } catch (error) {
      elements.storageStatus.textContent = "Lokal gespeichert · regelmäßig JSON-Sicherung exportieren";
      console.error(error);
    }
  }

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch((error) => console.error("Service Worker konnte nicht registriert werden.", error));
  }
}

void start();
