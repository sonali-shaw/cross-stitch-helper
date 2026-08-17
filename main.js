const stage = document.getElementById("stage");
const promptEl = document.getElementById("prompt");
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const controlsEl = document.getElementById("controls");
const sidebarEl = document.getElementById("sidebar");
const gridSizeInput = document.getElementById("grid-size");
const gridSizeValueEl = document.getElementById("grid-size-value");
const gridThumbEl = document.getElementById("grid-thumb");
const gridThumbCanvas = document.getElementById("grid-thumb-canvas");
const colorCountInput = document.getElementById("color-count");
const colorCountValueEl = document.getElementById("color-count-value");
const toggleGridBtn = document.getElementById("toggle-grid");
const gridToggleLabelEl = document.getElementById("grid-toggle-label");
const toggleSectionBtn = document.getElementById("toggle-section");
const backBtn = document.getElementById("back-to-full");
const toggleManualBtn = document.getElementById("toggle-manual");
const toggleOriginalBtn = document.getElementById("toggle-original");
const originalToggleLabelEl = document.getElementById("original-toggle-label");
const editColorsBtn = document.getElementById("edit-colors-toggle");
const zoomInBtn = document.getElementById("zoom-in");
const zoomOutBtn = document.getElementById("zoom-out");
const zoomValueEl = document.getElementById("zoom-value");
const paletteEl = document.getElementById("palette");
const swatchesEl = document.getElementById("palette-swatches");
const paletteHeadingEl = document.getElementById("palette-heading");
const paletteCountEl = document.getElementById("palette-count");
const settingsColorListEl = document.getElementById("settings-color-list");
const addColorBtn = document.getElementById("add-color");
const colorWheel = document.getElementById("color-wheel");
const openSettingsBtn = document.getElementById("open-settings");
const closeSettingsBtn = document.getElementById("close-settings");
const exportPdfBtn = document.getElementById("export-pdf");
const printAreaEl = document.getElementById("print-area");
const printTitleEl = document.getElementById("print-title");
const printMetaEl = document.getElementById("print-meta");
const printImageEl = document.getElementById("print-image");
const printLegendEl = document.getElementById("print-legend");
const settingsBackdrop = document.getElementById("settings-backdrop");
const sectionSizeInput = document.getElementById("section-size");
const sectionSizeValueEl = document.getElementById("section-size-value");
const hintBarEl = document.getElementById("hint-bar");
const appStatsEl = document.getElementById("app-stats");
const stageCaptionEl = document.getElementById("stage-caption");
const captionLeftEl = document.getElementById("caption-left");
const captionRightEl = document.getElementById("caption-right");
const statusbarEl = document.getElementById("statusbar");
const statusLeftEl = document.getElementById("status-left");
const statusRightEl = document.getElementById("status-right");
const ditherToggle = document.getElementById("dither-toggle");
const serpentineToggle = document.getElementById("serpentine-toggle");
const colorMappingSelect = document.getElementById("color-mapping");
const patternSizeValueEl = document.getElementById("pattern-size-value");
const statStitchCountEl = document.getElementById("stat-stitch-count");
const statFlossEl = document.getElementById("stat-floss");
const statComplexityEl = document.getElementById("stat-complexity");
const colorBarChartEl = document.getElementById("color-bar-chart");

// How many grid cells make up one clickable section, per axis — a full
// pattern is often too fine to read at once, so section view splits it
// into zoomed-in, workable chunks (like a printed cross-stitch chart
// split across pages). Adjustable via the Advanced Settings panel.
let SECTION_SIZE = Number(sectionSizeInput.value);

const EYE_SLASH_ICON = '<svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s4-7 10-7c1.6 0 3.05.36 4.32.94M22 12s-1.6 2.8-4.32 4.44M9.9 9.9a3 3 0 1 0 4.2 4.2"/><line x1="3" y1="3" x2="21" y2="21"/></svg>';

let gridColumns = Number(gridSizeInput.value);
let colorCount = Number(colorCountInput.value);
let gridVisible = false;
let currentSection = null; // { col0, row0, col1, row1 } while zoomed in, else null
let gridData = null; // { cols, rows, width, height, indices[row][col] = palette index }
let palette = []; // [r,g,b][], sorted by hue — the mutable, editable color list
let currentImage = null; // re-rendered on any control change, without re-reading the file
let showOriginal = false;

// Exclusive canvas-click behavior: 'section' arms click-to-zoom, 'manual'
// arms click-to-select-a-cell. Only one is active at a time; null means
// clicking the canvas does nothing.
let interactionMode = null;
let isolatedIndex = null; // palette index currently isolated, or null for "show all"
let selectedCell = null; // { row, col } selected in manual mode
let editColorsOn = false; // when on, clicking a swatch recolors it instead of isolating
let colorWheelTarget = null; // { type: "palette", index } | { type: "new" }

let zoomScale = 1;
let panX = 0;
let panY = 0;
let pinchState = null;

// Advanced generation options — each regenerates the pattern when changed,
// same as grid size / color count.
let ditherEnabled = false;
let serpentineEnabled = false;
let colorMappingType = "normal"; // "normal" | "perceptual"

const modeButtons = { section: toggleSectionBtn, manual: toggleManualBtn };

// Regenerating the pattern re-reads pixel data, re-runs k-means, and
// repaints every cell — far too expensive to do on every single "input"
// tick while a slider is being dragged (it fires continuously, not just
// on release). Debouncing means the number label still updates live, but
// the actual regeneration waits until the user pauses or lets go.
function debounce(fn, delay) {
  let timeoutId;
  return (...args) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => fn(...args), delay);
  };
}

const scheduleRegenerate = debounce(() => {
  if (currentImage) renderImageWithGrid(currentImage);
}, 250);

gridSizeInput.addEventListener("input", () => {
  gridColumns = Number(gridSizeInput.value);
  gridSizeValueEl.textContent = gridColumns;
  scheduleRegenerate();
});

colorCountInput.addEventListener("input", () => {
  colorCount = Number(colorCountInput.value);
  colorCountValueEl.textContent = colorCount;
  scheduleRegenerate();
});

ditherToggle.addEventListener("change", () => {
  ditherEnabled = ditherToggle.checked;
  serpentineToggle.disabled = !ditherEnabled;
  if (currentImage) renderImageWithGrid(currentImage);
});

serpentineToggle.addEventListener("change", () => {
  serpentineEnabled = serpentineToggle.checked;
  if (currentImage) renderImageWithGrid(currentImage);
});

colorMappingSelect.addEventListener("change", () => {
  colorMappingType = colorMappingSelect.value;
  if (currentImage) renderImageWithGrid(currentImage);
});

toggleGridBtn.addEventListener("click", () => {
  gridVisible = !gridVisible;
  gridToggleLabelEl.textContent = gridVisible ? "Grid on" : "Grid off";
  renderCurrentView();
});

toggleSectionBtn.addEventListener("click", () => setMode("section"));
toggleManualBtn.addEventListener("click", () => setMode("manual"));

backBtn.addEventListener("click", () => {
  currentSection = null;
  renderCurrentView();
});

toggleOriginalBtn.addEventListener("click", () => {
  showOriginal = !showOriginal;
  originalToggleLabelEl.textContent = showOriginal ? "Show Pattern" : "Show Original";
  toggleOriginalBtn.classList.toggle("active", showOriginal);
  updateCanvasCursor();
  renderCurrentView();
});

zoomInBtn.addEventListener("click", () => {
  zoomScale = Math.min(4, zoomScale + 0.25);
  panX = 0;
  panY = 0;
  applyZoomTransform();
});

zoomOutBtn.addEventListener("click", () => {
  zoomScale = Math.max(1, zoomScale - 0.25);
  panX = 0;
  panY = 0;
  applyZoomTransform();
});

openSettingsBtn.addEventListener("click", () => {
  settingsBackdrop.hidden = false;
});

exportPdfBtn.addEventListener("click", () => {
  if (!gridData) return;
  buildPrintableChart();
});

closeSettingsBtn.addEventListener("click", () => {
  settingsBackdrop.hidden = true;
});

settingsBackdrop.addEventListener("click", (e) => {
  if (e.target === settingsBackdrop) settingsBackdrop.hidden = true;
});

sectionSizeInput.addEventListener("input", () => {
  SECTION_SIZE = Number(sectionSizeInput.value);
  sectionSizeValueEl.textContent = SECTION_SIZE;
  // Existing section bounds were computed with the old size — exit back
  // to the full pattern rather than show a stale/mismatched zoom.
  currentSection = null;
  renderCurrentView();
});

function setMode(mode) {
  interactionMode = interactionMode === mode ? null : mode;
  for (const [name, btn] of Object.entries(modeButtons)) {
    btn.classList.toggle("active", name === interactionMode);
  }
  if (interactionMode !== "manual") selectedCell = null;
  updateCanvasCursor();
  renderCurrentView();
}

canvas.addEventListener("click", (e) => {
  if (showOriginal || !gridData || !interactionMode) return;

  const cell = cellFromEvent(e);
  if (!cell) return;

  if (interactionMode === "section") {
    if (currentSection) return;
    const col0 = Math.floor(cell.col / SECTION_SIZE) * SECTION_SIZE;
    const row0 = Math.floor(cell.row / SECTION_SIZE) * SECTION_SIZE;
    currentSection = {
      col0,
      row0,
      col1: Math.min(gridData.cols, col0 + SECTION_SIZE),
      row1: Math.min(gridData.rows, row0 + SECTION_SIZE),
    };
  } else if (interactionMode === "manual") {
    selectedCell = selectedCell && selectedCell.row === cell.row && selectedCell.col === cell.col
      ? null
      : cell;
  }
  renderCurrentView();
});

// Converts a click's page coordinates into a { row, col } grid cell,
// accounting for both the canvas's CSS-vs-buffer scale and, when zoomed
// into a section, that section's centered/scaled viewport.
function cellFromEvent(e) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const x = (e.clientX - rect.left) * scaleX;
  const y = (e.clientY - rect.top) * scaleY;

  const vp = currentSection ? sectionViewport(currentSection) : fullViewport();
  const col = vp.col0 + Math.floor((x - vp.offsetX) / vp.cellSize);
  const row = vp.row0 + Math.floor((y - vp.offsetY) / vp.cellSize);
  if (col < vp.col0 || col >= vp.col1 || row < vp.row0 || row >= vp.row1) return null;
  return { row, col };
}

function updateCanvasCursor() {
  canvas.style.cursor = !showOriginal && interactionMode ? "pointer" : "default";
}

// ---------- pinch-to-zoom (touch) ----------

function touchDist(t0, t1) {
  return Math.hypot(t0.clientX - t1.clientX, t0.clientY - t1.clientY);
}

function touchMid(t0, t1) {
  return { x: (t0.clientX + t1.clientX) / 2, y: (t0.clientY + t1.clientY) / 2 };
}

canvas.addEventListener("touchstart", (e) => {
  if (e.touches.length === 2) {
    e.preventDefault();
    pinchState = {
      startDist: touchDist(e.touches[0], e.touches[1]),
      startScale: zoomScale,
      startPan: { x: panX, y: panY },
      startMid: touchMid(e.touches[0], e.touches[1]),
    };
  }
}, { passive: false });

canvas.addEventListener("touchmove", (e) => {
  if (pinchState && e.touches.length === 2) {
    e.preventDefault();
    const ratio = touchDist(e.touches[0], e.touches[1]) / pinchState.startDist;
    zoomScale = Math.min(4, Math.max(1, pinchState.startScale * ratio));
    const mid = touchMid(e.touches[0], e.touches[1]);
    panX = pinchState.startPan.x + (mid.x - pinchState.startMid.x);
    panY = pinchState.startPan.y + (mid.y - pinchState.startMid.y);
    applyZoomTransform();
  }
}, { passive: false });

canvas.addEventListener("touchend", (e) => {
  if (e.touches.length < 2) pinchState = null;
});

function applyZoomTransform() {
  if (zoomScale <= 1) {
    zoomScale = 1;
    panX = 0;
    panY = 0;
  }
  canvas.style.transform = `translate(${panX}px, ${panY}px) scale(${zoomScale})`;
  zoomValueEl.textContent = `${Math.round(zoomScale * 100)}%`;
}

function resetZoom() {
  zoomScale = 1;
  panX = 0;
  panY = 0;
  canvas.style.transform = "";
  zoomValueEl.textContent = "100%";
}

// ---------- color wheel (recolor palette / add new color) ----------

editColorsBtn.addEventListener("click", () => {
  editColorsOn = !editColorsOn;
  editColorsBtn.classList.toggle("active", editColorsOn);
  renderCurrentView();
});

addColorBtn.addEventListener("click", () => {
  colorWheelTarget = { type: "new" };
  colorWheel.value = "#ffffff";
  colorWheel.click();
});

colorWheel.addEventListener("input", () => {
  if (!colorWheelTarget) return;
  const rgb = hexToRgb(colorWheel.value);

  if (colorWheelTarget.type === "palette") {
    palette[colorWheelTarget.index] = rgb;
  } else {
    palette.push(rgb);
    if (interactionMode === "manual" && selectedCell) {
      gridData.indices[selectedCell.row][selectedCell.col] = palette.length - 1;
    }
  }
  renderCurrentView();
});

// In Manual Edit mode with a cell selected, clicking a swatch assigns that
// color to the selected cell. In Edit Colors mode, it opens the color
// wheel to recolor every cell using that color. Outside those two modes,
// clicking the row itself does nothing — isolating a color is a dedicated
// action on the eye-slash button instead (see onIsolateClick).
function onSwatchClick(idx) {
  if (interactionMode === "manual" && selectedCell) {
    gridData.indices[selectedCell.row][selectedCell.col] = idx;
    renderCurrentView();
    return;
  }

  if (editColorsOn) {
    colorWheelTarget = { type: "palette", index: idx };
    colorWheel.value = rgbToHex(palette[idx]);
    colorWheel.click();
  }
}

// Isolates (or, if already isolated, un-isolates) a color via its
// dedicated eye-slash button — stops the click from also bubbling up to
// the row's own click handler (manual-assign / recolor).
function onIsolateClick(idx, event) {
  event.stopPropagation();
  isolatedIndex = isolatedIndex === idx ? null : idx;
  if (isolatedIndex !== null && !gridVisible) {
    gridVisible = true;
    gridToggleLabelEl.textContent = "Grid on";
  }
  renderCurrentView();
}

["dragenter", "dragover"].forEach((evt) => {
  stage.addEventListener(evt, (e) => {
    e.preventDefault();
    stage.classList.add("drag-over");
  });
});

["dragleave", "drop"].forEach((evt) => {
  stage.addEventListener(evt, (e) => {
    e.preventDefault();
    stage.classList.remove("drag-over");
  });
});

stage.addEventListener("drop", (e) => {
  const file = [...(e.dataTransfer?.files ?? [])].find((f) => f.type.startsWith("image/"));
  if (!file) return;
  loadImageFile(file);
});

function loadImageFile(file) {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    renderImageWithGrid(img);
    URL.revokeObjectURL(url);
  };
  img.src = url;
}

// Fits the image to occupy #stage's own (pre-determined, fixed) size —
// scaling up as well as down, so the image always fills the stage along
// at least one axis instead of floating small inside it — computes the
// pixelated/quantized grid data once, then hands off to renderCurrentView
// for the actual drawing (full pattern or a zoomed section).
function renderImageWithGrid(img) {
  const availableWidth = stage.clientWidth;
  const availableHeight = stage.clientHeight;

  const scale = Math.min(availableWidth / img.naturalWidth, availableHeight / img.naturalHeight);
  const displayWidth = Math.round(img.naturalWidth * scale);
  const displayHeight = Math.round(img.naturalHeight * scale);

  canvas.width = displayWidth;
  canvas.height = displayHeight;
  ctx.globalCompositeOperation = "source-over";
  ctx.drawImage(img, 0, 0, displayWidth, displayHeight);

  updateGridSizeMax(displayWidth, displayHeight);
  gridData = computePixelatedGrid(displayWidth, displayHeight);
  currentSection = null;
  isolatedIndex = null;
  selectedCell = null;
  editColorsOn = false;
  editColorsBtn.classList.remove("active");
  resetZoom();
  updateCanvasCursor();

  currentImage = img;
  promptEl.hidden = true;
  canvas.hidden = false;
  controlsEl.hidden = false;
  sidebarEl.hidden = false;
  stageCaptionEl.hidden = false;
  statusbarEl.hidden = false;
  exportPdfBtn.disabled = false;
  updateThumbnail();

  renderCurrentView();
}

// A small square preview of the dropped photo shown next to the Grid Size
// control, drawn (rather than linked via object URL) so it stays valid
// even after the original blob URL has been revoked.
function updateThumbnail() {
  const size = gridThumbCanvas.width;
  const tctx = gridThumbCanvas.getContext("2d");
  const scale = Math.max(size / currentImage.naturalWidth, size / currentImage.naturalHeight);
  const w = currentImage.naturalWidth * scale;
  const h = currentImage.naturalHeight * scale;
  tctx.clearRect(0, 0, size, size);
  tctx.drawImage(currentImage, (size - w) / 2, (size - h) / 2, w, h);
  gridThumbEl.hidden = false;
}

// A ΔE (CIE76, in Lab space) below this is considered indistinguishable
// at a glance — commonly cited color-difference tables put "perceptible
// at a glance" around ΔE 10, versus ΔE 1-2 which only shows up under
// close side-by-side inspection. Cross-stitch is viewed as a whole
// pattern, not swatch-by-swatch, so the more forgiving "at a glance"
// threshold is the realistic one here.
const JND_THRESHOLD = 10;

// A hard ceiling on how many representative colors the estimate below will
// ever return, regardless of image complexity — even a very "busy" photo
// has no business asking for a 300-thread cross-stitch pattern.
const MAX_SENSIBLE_COLORS = 200;

// Greedily builds a set of mutually-distinguishable representative colors
// (in Lab space): a color only becomes a new representative if it's at
// least JND_THRESHOLD away from every representative found so far. The
// resulting count is a real, image-derived answer to "how many colors
// can a human actually tell apart here" — near-duplicate shades (a wall
// that's 40 nearly-identical grays, say) collapse into one representative
// instead of each counting as a separate usable color.
function estimateMaxDistinctColors(colors) {
  const representatives = [];
  for (const color of colors) {
    if (representatives.length >= MAX_SENSIBLE_COLORS) break;
    const lab = rgbToLab(color);
    const isDistinct = representatives.every((rep) => deltaE76(lab, rep) >= JND_THRESHOLD);
    if (isDistinct) representatives.push(lab);
  }
  return Math.max(2, representatives.length);
}

function rgbToLab([r, g, b]) {
  const toLinear = (c) => {
    c /= 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  const rl = toLinear(r), gl = toLinear(g), bl = toLinear(b);

  // linear sRGB -> XYZ (D65)
  const x = rl * 0.4124564 + gl * 0.3575761 + bl * 0.1804375;
  const y = rl * 0.2126729 + gl * 0.7151522 + bl * 0.0721750;
  const z = rl * 0.0193339 + gl * 0.1191920 + bl * 0.9503041;

  const xn = x / 0.95047, yn = y / 1, zn = z / 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(xn), fy = f(yn), fz = f(zn);

  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

function deltaE76(labA, labB) {
  const dL = labA[0] - labB[0];
  const da = labA[1] - labB[1];
  const db = labA[2] - labB[2];
  return Math.sqrt(dL * dL + da * da + db * db);
}

// The largest total stitch count (grid columns × rows) the Grid Size
// slider is allowed to reach.
const MAX_STITCH_COUNT = 390000;

// Grid Size only controls columns directly — rows follow from the image's
// aspect ratio — so the slider's max has to be derived per image: since
// rows ≈ columns * (height/width), total ≈ columns² * (height/width),
// solving for columns gives the largest value that keeps the total at or
// under MAX_STITCH_COUNT for this particular image's shape.
function updateGridSizeMax(displayWidth, displayHeight) {
  const maxColumns = Math.max(10, Math.floor(Math.sqrt(MAX_STITCH_COUNT * (displayWidth / displayHeight))));
  gridSizeInput.max = maxColumns;
  if (gridColumns > maxColumns) {
    gridColumns = maxColumns;
    gridSizeInput.value = maxColumns;
    gridSizeValueEl.textContent = maxColumns;
  }
}

// The slider's real ceiling is however many colors are actually
// distinguishable in this image (see estimateMaxDistinctColors) — asking
// for more than that just forces k-means to split visually-identical
// shades apart for no benefit. Clamps the current value down too, if the
// new image/grid supports fewer distinct colors than before.
function updateColorCountMax(maxDistinctColors) {
  colorCountInput.max = maxDistinctColors;
  if (colorCount > maxDistinctColors) {
    colorCount = maxDistinctColors;
    colorCountInput.value = maxDistinctColors;
    colorCountValueEl.textContent = maxDistinctColors;
  }
}

// Averages each grid cell down to one color, runs k-means over those cell
// colors to find `colorCount` representative palette colors (sorted by
// hue for a readable side panel), and assigns each cell the index of its
// nearest palette color — directly, or via error-diffusion dithering when
// enabled. Returns the quantized grid as data (not yet drawn) so it can be
// rendered as the full pattern or a zoomed section, and so individual
// cells/colors can be edited afterward without recomputing anything.
function computePixelatedGrid(width, height) {
  const cellSize = width / gridColumns;
  const rows = Math.max(1, Math.floor(height / cellSize));

  const { data } = ctx.getImageData(0, 0, width, height);

  const cellAverages = [];
  for (let row = 0; row < rows; row++) {
    const y0 = Math.floor(row * cellSize);
    const y1 = Math.min(height, Math.floor((row + 1) * cellSize));
    const rowColors = [];
    for (let col = 0; col < gridColumns; col++) {
      const x0 = Math.floor(col * cellSize);
      const x1 = Math.min(width, Math.floor((col + 1) * cellSize));

      let r = 0, g = 0, b = 0, count = 0;
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const i = (y * width + x) * 4;
          r += data[i];
          g += data[i + 1];
          b += data[i + 2];
          count++;
        }
      }
      rowColors.push(count > 0 ? [r / count, g / count, b / count] : [0, 0, 0]);
    }
    cellAverages.push(rowColors);
  }

  updateColorCountMax(estimateMaxDistinctColors(cellAverages.flat()));

  palette = sortPalette(kMeans(cellAverages.flat(), colorCount));
  const indices = ditherEnabled
    ? ditherAssignIndices(cellAverages, palette, serpentineEnabled)
    : cellAverages.map((rowColors) => rowColors.map((c) => nearestColorIndex(c, palette)));

  return { cols: gridColumns, rows, width, height, indices };
}

// Floyd–Steinberg error-diffusion dithering, applied per grid cell rather
// than per pixel: each cell is matched to its nearest palette color, and
// the resulting quantization error is spread to not-yet-visited
// neighboring cells — softening hard color transitions instead of every
// cell rounding to its nearest color independently. With `serpentine` on,
// alternate rows scan right-to-left (mirroring the diffusion kernel) to
// avoid directional streaking, a standard refinement of the technique.
function ditherAssignIndices(cellAverages, paletteColors, serpentine) {
  const rows = cellAverages.length;
  const cols = cellAverages[0].length;
  const working = cellAverages.map((row) => row.map((c) => [...c]));
  const indices = Array.from({ length: rows }, () => new Array(cols));

  for (let row = 0; row < rows; row++) {
    const leftToRight = !serpentine || row % 2 === 0;
    const dir = leftToRight ? 1 : -1;
    const start = leftToRight ? 0 : cols - 1;
    const end = leftToRight ? cols : -1;

    for (let col = start; col !== end; col += dir) {
      const oldColor = working[row][col];
      const idx = nearestColorIndex(oldColor, paletteColors);
      indices[row][col] = idx;

      const newColor = paletteColors[idx];
      const err = [oldColor[0] - newColor[0], oldColor[1] - newColor[1], oldColor[2] - newColor[2]];

      diffuseError(working, row, col + dir, cols, rows, err, 7 / 16);
      diffuseError(working, row + 1, col - dir, cols, rows, err, 3 / 16);
      diffuseError(working, row + 1, col, cols, rows, err, 5 / 16);
      diffuseError(working, row + 1, col + dir, cols, rows, err, 1 / 16);
    }
  }

  return indices;
}

function diffuseError(working, row, col, cols, rows, err, weight) {
  if (row < 0 || row >= rows || col < 0 || col >= cols) return;
  const c = working[row][col];
  c[0] = clamp255(c[0] + err[0] * weight);
  c[1] = clamp255(c[1] + err[1] * weight);
  c[2] = clamp255(c[2] + err[2] * weight);
}

function clamp255(v) {
  return Math.max(0, Math.min(255, v));
}

function renderCurrentView() {
  backBtn.hidden = !currentSection;
  updateManualAvailability();
  updateHint();
  if (!gridData) return;
  refreshPaletteUI();
  updateStats();
  updatePatternData();
  if (showOriginal) {
    renderOriginalImage();
  } else if (currentSection) {
    renderSection(currentSection);
  } else {
    renderFullPattern();
  }
}

// Manual Edit only makes sense once zoomed into a section (editing
// individual squares on the tiny full-pattern view isn't practical) — so
// the button is disabled outside Section View, and forcibly turned off if
// the user backs out of a section while it's on.
function updateManualAvailability() {
  const available = Boolean(currentSection);
  toggleManualBtn.disabled = !available;
  if (!available && interactionMode === "manual") {
    interactionMode = null;
    toggleManualBtn.classList.remove("active");
    selectedCell = null;
    updateCanvasCursor();
  }
}

// A single line of contextual instructions that changes with whatever
// mode is currently active, so the page explains itself instead of
// relying on the user to remember what each button does.
function updateHint() {
  let text;
  if (!currentImage) {
    text = "Drag and drop an image onto the stage to get started.";
  } else if (showOriginal) {
    text = "Showing the original photo. Click “Show Original” again to return to the cross-stitch pattern.";
  } else if (editColorsOn) {
    text = "Edit Colors is on — click a color on the right to open the color picker. Changing it will change the value of every square with this color in the image.";
  } else if (interactionMode === "manual" && currentSection) {
    text = selectedCell
      ? "Square selected — click a color on the right to apply it, or “+ Add Color” to create and apply a brand-new color."
      : "Manual Edit is on — click a square in this section to select it.";
  } else if (interactionMode === "section" && !currentSection) {
    text = "Section View is on — click a square in the pattern to zoom into that section.";
  } else if (currentSection) {
    text = "Viewing one section of the pattern. Turn on Manual Edit to hand-edit squares here, or click “← Back to Full Pattern” to zoom out.";
  } else {
    text = "Click the eye-slash icon next to a color on the right to isolate it on the pattern. Use the Controls panel on the left to adjust the grid, colors, and view.";
  }
  hintBarEl.textContent = text;
  hintBarEl.hidden = false;
}

// Real numbers pulled straight from the current grid/palette state — the
// top bar, the caption under the pattern, and the status bar footer all
// stay in sync with whatever's actually on screen.
function updateStats() {
  const { cols, rows } = gridData;
  const stitches = cols * rows;
  const colours = palette.length;

  appStatsEl.textContent = `${cols} × ${rows} stitches · ${colours} colours`;
  captionLeftEl.textContent = `Cross-stitch pattern — worked area ${cols} × ${rows}`;
  captionRightEl.textContent = `${stitches.toLocaleString()} stitches`;

  statusLeftEl.textContent = `${stitches.toLocaleString()} stitches · Grid ${cols} × ${rows} · Colours ${colours}`;
  statusRightEl.textContent = showOriginal
    ? "Original Photo"
    : currentSection
    ? "Zoomed Section"
    : "Full Pattern";
}

// Drives the sidebar's "Pattern Data" panel: real stitch count, a rough
// floss estimate (~1 skein per 800 stitches, a commonly cited rule of
// thumb — labeled as an estimate rather than implied precision), a
// complexity label derived from size and palette breadth, and a bar per
// color sized to its share of total stitches.
function updatePatternData() {
  const { cols, rows } = gridData;
  const totalStitches = cols * rows;
  const counts = countColorsInRegion(0, rows, 0, cols);

  patternSizeValueEl.textContent = `${cols} × ${rows}`;
  statStitchCountEl.textContent = `${totalStitches.toLocaleString()}`;

  const skeins = Math.max(1, Math.ceil(totalStitches / 800));
  statFlossEl.textContent = `~${skeins} skein${skeins === 1 ? "" : "s"} (est.)`;

  statComplexityEl.textContent = complexityLabel(totalStitches, palette.length);

  const maxCount = Math.max(1, ...counts.values());
  colorBarChartEl.innerHTML = "";
  palette.forEach((color, idx) => {
    const count = counts.get(idx) || 0;
    const bar = document.createElement("div");
    bar.className = "color-bar";
    bar.style.height = `${Math.max(4, Math.round((count / maxCount) * 100))}%`;
    bar.style.background = rgbToCss(color);
    bar.title = `Color ${idx + 1}: ${count} stitches`;
    colorBarChartEl.appendChild(bar);
  });
}

function complexityLabel(totalStitches, colours) {
  const score = totalStitches * (1 + colours / 20);
  if (score < 3000) return "Simple";
  if (score < 12000) return "Moderate";
  return "Complex";
}

// Renders a dedicated, full-resolution version of the pattern onto an
// offscreen canvas — every cell colored, a black grid, heavier black
// lines at each section boundary, and each cell's palette number — then
// hands it to the browser's print dialog. Choosing "Save as PDF" there
// produces a real, stitchable chart without needing any PDF library.
function buildPrintableChart() {
  const { cols, rows, indices } = gridData;

  // Keep the export canvas within a size every browser can reliably
  // handle, while giving each cell as much room as possible for its
  // number — for very large patterns the numbers get small, but they're
  // still drawn.
  const SAFE_MAX_DIM = 8000;
  const cellPx = Math.max(6, Math.min(28, Math.floor(SAFE_MAX_DIM / Math.max(cols, rows))));

  const printCanvas = document.createElement("canvas");
  printCanvas.width = cols * cellPx;
  printCanvas.height = rows * cellPx;
  const pctx = printCanvas.getContext("2d");

  pctx.fillStyle = "#ffffff";
  pctx.fillRect(0, 0, printCanvas.width, printCanvas.height);

  pctx.textAlign = "center";
  pctx.textBaseline = "middle";
  pctx.font = `${Math.max(6, Math.round(cellPx * 0.55))}px sans-serif`;

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const idx = indices[row][col];
      const color = palette[idx];
      const x = col * cellPx;
      const y = row * cellPx;

      pctx.fillStyle = rgbToCss(color);
      pctx.fillRect(x, y, cellPx, cellPx);

      pctx.fillStyle = relativeLuminance(color) > 0.5 ? "#000000" : "#ffffff";
      pctx.fillText(String(idx + 1), x + cellPx / 2, y + cellPx / 2 + 1);
    }
  }

  pctx.strokeStyle = "rgba(0, 0, 0, 0.4)";
  pctx.lineWidth = 1;
  pctx.beginPath();
  for (let col = 0; col <= cols; col++) {
    const x = col * cellPx + 0.5;
    pctx.moveTo(x, 0);
    pctx.lineTo(x, rows * cellPx);
  }
  for (let row = 0; row <= rows; row++) {
    const y = row * cellPx + 0.5;
    pctx.moveTo(0, y);
    pctx.lineTo(cols * cellPx, y);
  }
  pctx.stroke();

  // Heavier section-boundary lines, in black rather than the on-screen
  // accent color — bolder and more reliably legible once printed/copied.
  pctx.strokeStyle = "#000000";
  pctx.lineWidth = 3;
  pctx.beginPath();
  for (let col = 0; col <= cols; col += SECTION_SIZE) {
    const x = col * cellPx;
    pctx.moveTo(x, 0);
    pctx.lineTo(x, rows * cellPx);
  }
  for (let row = 0; row <= rows; row += SECTION_SIZE) {
    const y = row * cellPx;
    pctx.moveTo(0, y);
    pctx.lineTo(cols * cellPx, y);
  }
  pctx.stroke();

  printTitleEl.textContent = "Cross-Stitch Pattern";
  printMetaEl.textContent = `Worked area ${cols} × ${rows} — ${(cols * rows).toLocaleString()} stitches — ${palette.length} colours`;

  printLegendEl.innerHTML = "";
  palette.forEach((color, idx) => {
    const item = document.createElement("div");
    item.className = "print-legend-item";

    const swatch = document.createElement("div");
    swatch.className = "print-legend-swatch";
    swatch.style.background = rgbToCss(color);

    const label = document.createElement("span");
    label.textContent = `${idx + 1} — ${rgbToHex(color)}`;

    item.append(swatch, label);
    printLegendEl.appendChild(item);
  });

  // Wait for the data URL to actually decode into the <img> before
  // printing — otherwise some browsers open the print dialog with a
  // still-blank image.
  printImageEl.onload = () => window.print();
  printImageEl.src = printCanvas.toDataURL("image/png");
}

function relativeLuminance([r, g, b]) {
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

function renderOriginalImage() {
  const availableWidth = stage.clientWidth;
  const availableHeight = stage.clientHeight;
  const scale = Math.min(availableWidth / currentImage.naturalWidth, availableHeight / currentImage.naturalHeight);
  const w = Math.round(currentImage.naturalWidth * scale);
  const h = Math.round(currentImage.naturalHeight * scale);

  canvas.width = w;
  canvas.height = h;
  ctx.globalCompositeOperation = "source-over";
  ctx.drawImage(currentImage, 0, 0, w, h);
}

function fullViewport() {
  const { cols, rows, width } = gridData;
  return { col0: 0, row0: 0, col1: cols, row1: rows, cellSize: width / cols, offsetX: 0, offsetY: 0 };
}

// A zoomed section's cells, scaled up to fill as much of the canvas as
// possible while staying centered — the "view only that square of
// squares" cross-stitch chart page.
function sectionViewport(section) {
  const { width, height } = gridData;
  const { col0, row0, col1, row1 } = section;
  const cols = col1 - col0;
  const rows = row1 - row0;
  const cellSize = Math.min(width / cols, height / rows);
  return {
    col0, row0, col1, row1,
    cellSize,
    offsetX: (width - cellSize * cols) / 2,
    offsetY: (height - cellSize * rows) / 2,
  };
}

function renderFullPattern() {
  const { width, height } = gridData;
  canvas.width = width;
  canvas.height = height;
  fillBackground(width, height);

  const vp = fullViewport();
  paintCells(vp);
  if (gridVisible) drawGridLines(vp);
  if (interactionMode === "section" && !currentSection) drawSectionOverlay(vp);
  drawSelectionHighlight(vp);
}

function renderSection(section) {
  const { width, height } = gridData;
  canvas.width = width;
  canvas.height = height;
  fillBackground(width, height);

  const vp = sectionViewport(section);
  paintCells(vp);
  if (gridVisible) drawGridLines(vp);
  drawSelectionHighlight(vp);
}

function fillBackground(width, height) {
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = getComputedStyle(document.body).getPropertyValue("--bg").trim() || "#000";
  ctx.fillRect(0, 0, width, height);
}

// Paints every cell in the viewport with its palette color — except when
// a color is isolated, in which case non-matching cells are left as
// background ("empty"), so only the isolated color's squares show.
function paintCells(vp) {
  ctx.globalCompositeOperation = "source-over";
  for (let row = vp.row0; row < vp.row1; row++) {
    for (let col = vp.col0; col < vp.col1; col++) {
      const idx = gridData.indices[row][col];
      if (isolatedIndex !== null && idx !== isolatedIndex) continue;
      ctx.fillStyle = rgbToCss(palette[idx]);
      const x = vp.offsetX + (col - vp.col0) * vp.cellSize;
      const y = vp.offsetY + (row - vp.row0) * vp.cellSize;
      ctx.fillRect(Math.floor(x), Math.floor(y), Math.ceil(vp.cellSize), Math.ceil(vp.cellSize));
    }
  }
}

function drawSelectionHighlight(vp) {
  if (!selectedCell) return;
  const { row, col } = selectedCell;
  if (row < vp.row0 || row >= vp.row1 || col < vp.col0 || col >= vp.col1) return;
  const x = vp.offsetX + (col - vp.col0) * vp.cellSize;
  const y = vp.offsetY + (row - vp.row0) * vp.cellSize;
  ctx.globalCompositeOperation = "source-over";
  ctx.strokeStyle = "#b8763a";
  ctx.lineWidth = 3;
  ctx.strokeRect(x + 1.5, y + 1.5, vp.cellSize - 3, vp.cellSize - 3);
}

function refreshPaletteUI() {
  updatePaletteSwatches();
  updateSettingsColorList();
}

// Counts how many cells within [row0,row1) x [col0,col1) use each palette
// index — drives both the per-color stitch counts shown in the side
// panel/settings/pattern data, and (via its key set) which colors are
// even listed.
function countColorsInRegion(row0, row1, col0, col1) {
  const counts = new Map();
  for (let row = row0; row < row1; row++) {
    for (let col = col0; col < col1; col++) {
      const idx = gridData.indices[row][col];
      counts.set(idx, (counts.get(idx) || 0) + 1);
    }
  }
  return counts;
}

// The side panel labels swatches "Color N" (a stable 1-based index into
// the sorted palette) rather than hex — hex codes live in Advanced
// Settings instead — plus a stitch count. While zoomed into a section,
// only colors that actually appear in that section are listed.
function updatePaletteSwatches() {
  const inSection = Boolean(currentSection);
  const region = inSection
    ? currentSection
    : { row0: 0, row1: gridData.rows, col0: 0, col1: gridData.cols };
  const counts = countColorsInRegion(region.row0, region.row1, region.col0, region.col1);
  const indicesToShow = [...counts.keys()].sort((a, b) => a - b);

  paletteHeadingEl.textContent = inSection ? "Colors in This Section:" : "Colors:";
  paletteCountEl.textContent = inSection ? `${indicesToShow.length} of ${palette.length}` : `${palette.length}`;

  // A plain row click only does something in Manual Edit (with a cell
  // selected) or Edit Colors mode — reflect that in the cursor/hover so
  // the row doesn't look clickable when it wouldn't do anything.
  const rowIsClickable = editColorsOn || (interactionMode === "manual" && Boolean(selectedCell));

  swatchesEl.innerHTML = "";
  for (const idx of indicesToShow) {
    const row = document.createElement("div");
    row.className = "swatch-row";
    row.classList.toggle("no-action", !rowIsClickable);

    const swatch = document.createElement("div");
    swatch.className = "swatch";
    swatch.style.background = rgbToCss(palette[idx]);

    const label = document.createElement("span");
    label.className = "swatch-label";
    label.textContent = `Color ${idx + 1}`;

    const count = document.createElement("span");
    count.className = "swatch-count";
    count.textContent = counts.get(idx);

    const isolateBtn = document.createElement("button");
    isolateBtn.type = "button";
    isolateBtn.className = "isolate-btn";
    isolateBtn.classList.toggle("active", isolatedIndex === idx);
    isolateBtn.title = isolatedIndex === idx ? "Show all colors" : "Isolate this color";
    isolateBtn.innerHTML = EYE_SLASH_ICON;
    isolateBtn.addEventListener("click", (e) => onIsolateClick(idx, e));

    row.append(swatch, label, count, isolateBtn);
    row.addEventListener("click", () => onSwatchClick(idx));
    swatchesEl.appendChild(row);
  }
  paletteEl.hidden = palette.length === 0;
}

// Advanced Settings always lists every palette color (regardless of
// section view) with its hex code and total stitch count, sorted the
// same way as the side panel.
function updateSettingsColorList() {
  const counts = countColorsInRegion(0, gridData.rows, 0, gridData.cols);

  settingsColorListEl.innerHTML = "";
  palette.forEach((color, idx) => {
    const row = document.createElement("div");
    row.className = "settings-color-row";

    const swatch = document.createElement("div");
    swatch.className = "swatch";
    swatch.style.background = rgbToCss(color);

    const label = document.createElement("span");
    label.textContent = `Color ${idx + 1} — ${rgbToHex(color)}`;

    const count = document.createElement("span");
    count.className = "swatch-count";
    count.textContent = `${counts.get(idx) || 0} stitches`;

    row.append(swatch, label, count);
    settingsColorListEl.appendChild(row);
  });
}

// A thicker, accent-colored grid marking section boundaries on top of the
// full pattern, so it's clear what a click will zoom into.
function drawSectionOverlay(vp) {
  ctx.globalCompositeOperation = "source-over";
  ctx.strokeStyle = "#b8763a";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let col = 0; col <= vp.col1; col += SECTION_SIZE) {
    const x = Math.round(col * vp.cellSize);
    ctx.moveTo(x, 0);
    ctx.lineTo(x, vp.row1 * vp.cellSize);
  }
  for (let row = 0; row <= vp.row1; row += SECTION_SIZE) {
    const y = Math.round(row * vp.cellSize);
    ctx.moveTo(0, y);
    ctx.lineTo(vp.col1 * vp.cellSize, y);
  }
  ctx.stroke();
}

// ---------- color helpers & k-means quantization ----------

// "Normal" is plain Euclidean RGB distance. "Perceptual" uses the redmean
// weighting (a well-known low-cost approximation of human color-difference
// perception), which shifts channel weighting based on how red the pair
// of colors is — closer to how the eye actually distinguishes colors than
// flat Euclidean distance. Used both for k-means clustering and for
// assigning each cell to its nearest palette color, so the mapping type
// affects the whole pipeline.
function colorDistSq(a, b) {
  if (colorMappingType === "perceptual") {
    const rmean = (a[0] + b[0]) / 2;
    const dr = a[0] - b[0], dg = a[1] - b[1], db = a[2] - b[2];
    return (2 + rmean / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rmean) / 256) * db * db;
  }
  const dr = a[0] - b[0], dg = a[1] - b[1], db = a[2] - b[2];
  return dr * dr + dg * dg + db * db;
}

function averageColor(colors) {
  let r = 0, g = 0, b = 0;
  for (const c of colors) {
    r += c[0]; g += c[1]; b += c[2];
  }
  return [r / colors.length, g / colors.length, b / colors.length];
}

function nearestColorIndex(color, paletteColors) {
  let bestIdx = 0, bestDist = Infinity;
  paletteColors.forEach((p, i) => {
    const d = colorDistSq(color, p);
    if (d < bestDist) { bestDist = d; bestIdx = i; }
  });
  return bestIdx;
}

function rgbToCss([r, g, b]) {
  return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
}

function rgbToHex([r, g, b]) {
  const toHex = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  switch (max) {
    case r: h = (g - b) / d + (g < b ? 6 : 0); break;
    case g: h = (b - r) / d + 2; break;
    default: h = (r - g) / d + 4; break;
  }
  return [h * 60, s, l];
}

// Sorted by hue then lightness so related/similar colors sit near each
// other in the side panel instead of appearing in arbitrary cluster order.
function sortPalette(colors) {
  return [...colors].sort((a, b) => {
    const [ha, , la] = rgbToHsl(a);
    const [hb, , lb] = rgbToHsl(b);
    return ha - hb || la - lb;
  });
}

// k-means++-style init: first centroid random, each following one chosen
// with probability proportional to its squared distance from the closest
// existing centroid — spreads the starting centroids out instead of
// letting them clump, so k-means converges to a better result.
function initializeCentroids(colors, k) {
  const centroids = [colors[Math.floor(Math.random() * colors.length)]];
  while (centroids.length < k) {
    const distances = colors.map((c) => Math.min(...centroids.map((cen) => colorDistSq(c, cen))));
    const totalDist = distances.reduce((a, b) => a + b, 0);
    if (totalDist === 0) {
      centroids.push(colors[Math.floor(Math.random() * colors.length)]);
      continue;
    }
    let remaining = Math.random() * totalDist;
    let idx = 0;
    for (; idx < distances.length - 1; idx++) {
      remaining -= distances[idx];
      if (remaining <= 0) break;
    }
    centroids.push(colors[idx]);
  }
  return centroids;
}

function kMeans(colors, k, maxIterations = 12) {
  if (colors.length === 0) return [];
  k = Math.min(k, colors.length);

  let centroids = initializeCentroids(colors, k);

  for (let iter = 0; iter < maxIterations; iter++) {
    const clusters = Array.from({ length: k }, () => []);
    for (const c of colors) {
      let bestIdx = 0, bestDist = Infinity;
      for (let i = 0; i < k; i++) {
        const d = colorDistSq(c, centroids[i]);
        if (d < bestDist) { bestDist = d; bestIdx = i; }
      }
      clusters[bestIdx].push(c);
    }

    let moved = false;
    const next = clusters.map((cluster, i) => {
      if (cluster.length === 0) return centroids[i];
      const avg = averageColor(cluster);
      if (colorDistSq(avg, centroids[i]) > 1) moved = true;
      return avg;
    });
    centroids = next;
    if (!moved) break;
  }

  return centroids;
}

function drawGridLines(vp) {
  // "difference" blend mode inverts whatever's underneath, so a white
  // stroke reads as a visible line over both light and dark parts of the
  // pattern instead of disappearing into similarly-colored cells.
  ctx.globalCompositeOperation = "difference";
  ctx.strokeStyle = "white";
  ctx.lineWidth = 1;

  const cols = vp.col1 - vp.col0, rows = vp.row1 - vp.row0;
  ctx.beginPath();
  for (let col = 0; col <= cols; col++) {
    const x = Math.round(vp.offsetX + col * vp.cellSize) + 0.5;
    ctx.moveTo(x, vp.offsetY);
    ctx.lineTo(x, vp.offsetY + rows * vp.cellSize);
  }
  for (let row = 0; row <= rows; row++) {
    const y = Math.round(vp.offsetY + row * vp.cellSize) + 0.5;
    ctx.moveTo(vp.offsetX, y);
    ctx.lineTo(vp.offsetX + cols * vp.cellSize, y);
  }
  ctx.stroke();
  ctx.globalCompositeOperation = "source-over";
}

updateManualAvailability();
updateHint();
