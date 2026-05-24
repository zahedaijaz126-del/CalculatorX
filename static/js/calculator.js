/**
 * CalculatorX — multi-mode calculator client
 */

const HISTORY_KEY = "calculatorxHistory";

const CALC_MODES = ["standard", "scientific"];
const TOOL_MODES = ["algebra", "geometry", "converter", "bmi", "date", "time", "percentage", "finance"];

function loadHistory() {
  const saved = localStorage.getItem(HISTORY_KEY);
  if (saved) return JSON.parse(saved);
  const legacy = localStorage.getItem("nexusHistory");
  if (legacy) {
    localStorage.setItem(HISTORY_KEY, legacy);
    localStorage.removeItem("nexusHistory");
    return JSON.parse(legacy);
  }
  return [];
}

const state = {
  currentInput: "",
  shouldReset: false,
  memory: 0,
  history: loadHistory(),
  mode: "standard",
  historyOpen: false,
};

const $ = (id) => document.getElementById(id);

const els = {
  expression: $("expression"),
  result: $("result"),
  historyList: $("historyList"),
  memoryIndicator: $("memoryIndicator"),
  modeLabel: $("modeLabel"),
  clearHistory: $("clearHistory"),
  calcDisplay: $("calcDisplay"),
  memRow: $("memRow"),
  modeNav: $("modeNav"),
};

const UNIT_OPTIONS = [
  ["celsius", "Celsius"], ["fahrenheit", "Fahrenheit"],
  ["meters", "Meters"], ["feet", "Feet"],
  ["kg", "Kilograms"], ["lbs", "Pounds"],
  ["km", "Kilometers"], ["miles", "Miles"],
  ["cm", "Centimeters"], ["inches", "Inches"],
];

const OP_DISPLAY = { "*": "×", "/": "÷", "-": "−", "+": "+" };

const MODE_LABELS = {
  standard: "STANDARD", scientific: "SCIENTIFIC", algebra: "ALGEBRA",
  geometry: "GEOMETRY", converter: "UNITS", bmi: "BMI", date: "DATE",
  time: "TIME", percentage: "PERCENT", finance: "FINANCE",
};

// ─── Utilities ───────────────────────────────────────────────

function formatNumber(num) {
  if (typeof num !== "number" || !isFinite(num)) return "Error";
  const str = Number(num.toPrecision(12)).toString();
  return str.length > 14 ? num.toExponential(6) : str;
}

function escapeHtml(str) {
  const d = document.createElement("div");
  d.textContent = String(str);
  return d.innerHTML;
}

function escapeAttr(str) {
  return String(str).replace(/"/g, "&quot;");
}

function setResult(value, isError = false) {
  els.result.textContent = value;
  els.result.classList.toggle("error", isError);
  if (!isError) {
    els.result.classList.remove("flash");
    void els.result.offsetWidth;
    els.result.classList.add("flash");
  }
}

function addToHistory(expression, resultText) {
  const entry = { expression, result: String(resultText), ts: Date.now() };
  state.history.unshift(entry);
  if (state.history.length > 50) state.history.pop();
  localStorage.setItem(HISTORY_KEY, JSON.stringify(state.history));
  renderHistory();
}

function renderHistory() {
  els.historyList.innerHTML = state.history
    .map((h) => `
      <li class="history-item" data-expr="${escapeAttr(h.expression)}">
        <div class="hist-expr">${escapeHtml(h.expression)}</div>
        <div class="hist-result">= ${escapeHtml(h.result)}</div>
      </li>`)
    .join("");

  els.historyList.querySelectorAll(".history-item").forEach((item) => {
    item.addEventListener("click", () => {
      if (CALC_MODES.includes(state.mode)) {
        state.currentInput = item.dataset.expr;
        state.shouldReset = false;
        setResult(item.querySelector(".hist-result").textContent.replace(/^=\s*/, ""));
        updateDisplay();
      }
    });
  });
}

async function apiPost(url, body) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

function formatOutput(obj) {
  if (typeof obj === "number") return formatNumber(obj);
  if (typeof obj === "string") return obj;
  return Object.entries(obj)
    .map(([k, v]) => {
      const label = k.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
      const val = typeof v === "number" ? formatNumber(v) : Array.isArray(v) ? v.map(formatNumber).join(", ") : v;
      return `${label}: ${val}`;
    })
    .join("\n");
}

function renderToolOutput(el, result, label) {
  const text = formatOutput(result);
  const lines = text.split("\n");
  if (lines.length > 1) {
    el.innerHTML = `<span class="result-main">${escapeHtml(lines[0])}</span><br>${lines.slice(1).map(escapeHtml).join("<br>")}`;
  } else {
    el.innerHTML = `<span class="result-main">${escapeHtml(text)}</span>`;
  }
  if (label) addToHistory(label, text);
}

// ─── Calculator input ────────────────────────────────────────

function updateDisplay() {
  els.expression.textContent = state.currentInput || "";
}

function toApiExpression(expr) {
  return expr.replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-")
    .replace(/π/g, "pi").replace(/√\(/g, "sqrt(").replace(/\^/g, "**");
}

function appendInput(value) {
  if (state.shouldReset) { state.currentInput = ""; state.shouldReset = false; }
  state.currentInput += value;
  els.result.classList.remove("error");
  updateDisplay();
}

function handleDigit(d) { appendInput(d); }

function handleOperator(op) {
  if (state.shouldReset) state.shouldReset = false;
  const displayOp = OP_DISPLAY[op] || op;
  const last = state.currentInput.slice(-1);
  if ("+-×÷−*/".includes(last)) state.currentInput = state.currentInput.slice(0, -1) + displayOp;
  else if (state.currentInput) state.currentInput += displayOp;
  updateDisplay();
}

function handleClear() {
  state.currentInput = "";
  state.shouldReset = false;
  setResult("0");
  els.expression.textContent = "";
}

function handleToggleSign() {
  if (!state.currentInput) return;
  state.currentInput = state.currentInput.startsWith("-")
    ? state.currentInput.slice(1) : "-" + state.currentInput;
  updateDisplay();
}

function handlePercent() {
  const num = parseFloat(state.currentInput);
  if (!isNaN(num)) { state.currentInput = String(num / 100); updateDisplay(); }
}

function handleDecimal() {
  const parts = state.currentInput.split(/[+\-×÷−]/);
  if (!parts[parts.length - 1].includes(".")) appendInput(state.currentInput ? "." : "0.");
}

function handleBackspace() {
  state.currentInput = state.currentInput.slice(0, -1);
  updateDisplay();
}

function handleFunction(fn) {
  if (state.shouldReset) state.shouldReset = false;
  const t = { sin: "sin(", cos: "cos(", tan: "tan(", asin: "asin(", acos: "acos(",
    log: "log(", ln: "ln(", sqrt: "sqrt(" };
  if (fn === "factorial" && state.currentInput) state.currentInput += "!";
  else if (t[fn]) state.currentInput += t[fn];
  updateDisplay();
}

function handleInsert(val) { appendInput(val === "pi" ? "π" : val); }
function handleParen(p) { appendInput(p); }

async function handleEquals() {
  if (!state.currentInput.trim()) return;
  const expr = state.currentInput;
  els.expression.textContent = expr;
  try {
    const data = await apiPost("/api/calculate", { expression: toApiExpression(expr) });
    const formatted = formatNumber(data.result);
    setResult(formatted);
    addToHistory(expr, formatted);
    state.currentInput = formatted;
    state.shouldReset = true;
  } catch (err) {
    setResult(err.message, true);
    state.shouldReset = true;
  }
}

function handleMemory(action) {
  const current = parseFloat(els.result.textContent) || 0;
  switch (action) {
    case "mc": state.memory = 0; els.memoryIndicator.hidden = true; break;
    case "mr":
      state.currentInput = String(state.memory);
      setResult(formatNumber(state.memory));
      state.shouldReset = true;
      updateDisplay();
      break;
    case "m-plus": state.memory += current; els.memoryIndicator.hidden = false; break;
    case "m-minus": state.memory -= current; els.memoryIndicator.hidden = false; break;
  }
}

// ─── Mode switching ──────────────────────────────────────────

function switchMode(mode) {
  state.mode = mode;
  els.modeLabel.textContent = MODE_LABELS[mode] || mode.toUpperCase();

  document.querySelectorAll(".mode-btn").forEach((btn) => {
    const on = btn.dataset.mode === mode;
    btn.classList.toggle("active", on);
    btn.setAttribute("aria-selected", on);
  });

  document.querySelectorAll(".mode-panel").forEach((p) => {
    p.classList.toggle("active", p.dataset.panel === mode);
  });

  const isCalc = CALC_MODES.includes(mode);
  els.calcDisplay.classList.toggle("hidden", !isCalc);
  els.memRow.classList.toggle("hidden", !isCalc);

  if (mode === "algebra") buildAlgebraFields();
  if (mode === "geometry") buildGeometryFields();
  if (mode === "date") buildDateFields();
  if (mode === "time") buildTimeFields();
}

// ─── Dynamic form builders ───────────────────────────────────

function fieldHtml(label, id, type = "number", placeholder = "") {
  return `<div class="field-row"><label>${label}</label>
    <input type="${type}" id="${id}" class="field-input" placeholder="${placeholder}" /></div>`;
}

function buildAlgebraFields() {
  const kind = $("algebraKind").value;
  const box = $("algebraFields");
  if (kind === "quadratic") {
    box.innerHTML = fieldHtml("a (x²)", "algA") + fieldHtml("b (x)", "algB") + fieldHtml("c", "algC");
  } else if (kind === "linear") {
    box.innerHTML = fieldHtml("a1", "algA1") + fieldHtml("b1", "algB1") + fieldHtml("c1", "algC1")
      + fieldHtml("a2", "algA2") + fieldHtml("b2", "algB2") + fieldHtml("c2", "algC2");
  } else {
    box.innerHTML = fieldHtml("x1", "algX1") + fieldHtml("y1", "algY1")
      + fieldHtml("x2", "algX2") + fieldHtml("y2", "algY2");
  }
}

function buildGeometryFields() {
  const shape = $("geometryShape").value;
  const box = $("geometryFields");
  const maps = {
    circle: [fieldHtml("Radius", "geoR")],
    rectangle: [fieldHtml("Length", "geoL"), fieldHtml("Width", "geoW")],
    triangle: [fieldHtml("Base", "geoB"), fieldHtml("Height", "geoH")],
    sphere: [fieldHtml("Radius", "geoR")],
    cylinder: [fieldHtml("Radius", "geoR"), fieldHtml("Height", "geoH")],
    pythagoras: [fieldHtml("Side a (optional)", "geoA"), fieldHtml("Side b (optional)", "geoB"), fieldHtml("Hypotenuse c (optional)", "geoC")],
  };
  box.innerHTML = (maps[shape] || []).join("");
}

function buildDateFields() {
  const op = $("dateOp").value;
  const today = new Date().toISOString().slice(0, 10);
  $("dateFields").innerHTML = op === "diff"
    ? fieldHtml("Date 1", "date1", "date", today) + fieldHtml("Date 2", "date2", "date", today)
    : fieldHtml("Start Date", "dateStart", "date", today) + fieldHtml("Days to Add", "dateDays", "number", "30");
}

function buildTimeFields() {
  const op = $("timeOp").value;
  $("timeFields").innerHTML = op === "diff"
    ? fieldHtml("Time 1 (HH:MM)", "time1", "text", "09:00") + fieldHtml("Time 2 (HH:MM)", "time2", "text", "17:30")
    : fieldHtml("Start Time", "timeStart", "text", "09:00")
      + fieldHtml("Add Hours", "timeAddH", "number", "2") + fieldHtml("Add Minutes", "timeAddM", "number", "30");
}

function populateUnitSelects() {
  const opts = UNIT_OPTIONS.map(([v, l]) => `<option value="${v}">${l}</option>`).join("");
  $("convertFrom").innerHTML = opts;
  $("convertTo").innerHTML = opts;
  $("convertTo").selectedIndex = 1;
}

// ─── Tool handlers ───────────────────────────────────────────

async function solveAlgebra() {
  const kind = $("algebraKind").value;
  let params = { kind };
  if (kind === "quadratic") {
    params = { ...params, a: $("algA").value, b: $("algB").value, c: $("algC").value };
  } else if (kind === "linear") {
    params = { ...params, a1: $("algA1").value, b1: $("algB1").value, c1: $("algC1").value,
      a2: $("algA2").value, b2: $("algB2").value, c2: $("algC2").value };
  } else {
    params = { ...params, x1: $("algX1").value, y1: $("algY1").value, x2: $("algX2").value, y2: $("algY2").value };
  }
  try {
    const data = await apiPost("/api/solve", { type: "algebra", params });
    renderToolOutput($("algebraOutput"), data.result, `Algebra ${kind}`);
  } catch (e) { $("algebraOutput").textContent = e.message; }
}

async function solveGeometry() {
  const shape = $("geometryShape").value;
  const params = { shape };
  if (shape === "circle" || shape === "sphere") params.radius = $("geoR").value;
  else if (shape === "rectangle") { params.length = $("geoL").value; params.width = $("geoW").value; }
  else if (shape === "triangle") { params.base = $("geoB").value; params.height = $("geoH").value; }
  else if (shape === "cylinder") { params.radius = $("geoR").value; params.height = $("geoH").value; }
  else if (shape === "pythagoras") {
    params.a = $("geoA")?.value; params.b = $("geoB")?.value; params.c = $("geoC")?.value;
  }
  try {
    const data = await apiPost("/api/solve", { type: "geometry", params });
    renderToolOutput($("geometryOutput"), data.result, `Geometry ${shape}`);
  } catch (e) { $("geometryOutput").textContent = e.message; }
}

async function handleConvert() {
  const value = $("convertValue").value;
  if (value === "") { $("convertResult").textContent = "Enter a value"; return; }
  try {
    const data = await apiPost("/api/convert", {
      value: parseFloat(value), from: $("convertFrom").value, to: $("convertTo").value,
    });
    const fmt = formatNumber(data.result);
    $("convertResult").innerHTML = `<span class="result-main">${escapeHtml(fmt)}</span>`;
    addToHistory(`${value} ${$("convertFrom").value} → ${$("convertTo").value}`, fmt);
  } catch (e) { $("convertResult").textContent = e.message; }
}

async function solveBmi() {
  try {
    const data = await apiPost("/api/solve", {
      type: "bmi",
      params: { weight: $("bmiWeight").value, height: $("bmiHeight").value, unit: $("bmiUnit").value },
    });
    const r = data.result;
    $("bmiOutput").innerHTML = `<span class="result-main">BMI ${r.bmi} — ${r.category}</span>
      Healthy weight: ${r.healthy_weight_min}–${r.healthy_weight_max} kg`;
    addToHistory("BMI", `BMI ${r.bmi} (${r.category})`);
  } catch (e) { $("bmiOutput").textContent = e.message; }
}

async function solveDate() {
  const op = $("dateOp").value;
  let params = { operation: op };
  if (op === "diff") {
    params.date1 = $("date1").value;
    params.date2 = $("date2").value;
  } else {
    params.date = $("dateStart").value;
    params.days = $("dateDays").value;
  }
  try {
    const data = await apiPost("/api/solve", { type: "date", params });
    renderToolOutput($("dateOutput"), data.result, "Date calc");
  } catch (e) { $("dateOutput").textContent = e.message; }
}

async function solveTime() {
  const op = $("timeOp").value;
  let params = { operation: op };
  if (op === "diff") {
    params.time1 = $("time1").value;
    params.time2 = $("time2").value;
  } else {
    params.time = $("timeStart").value;
    params.hours = $("timeAddH").value;
    params.minutes = $("timeAddM").value;
  }
  try {
    const data = await apiPost("/api/solve", { type: "time", params });
    renderToolOutput($("timeOutput"), data.result, "Time calc");
  } catch (e) { $("timeOutput").textContent = e.message; }
}

async function solvePercent() {
  const mode = $("percentMode").value;
  const params = { mode, value: $("percentValue").value, percent: $("percentAmount").value };
  if (mode === "change") params.base = $("percentBase").value;
  try {
    const data = await apiPost("/api/solve", { type: "percentage", params });
    renderToolOutput($("percentOutput"), data.result, "Percentage");
  } catch (e) { $("percentOutput").textContent = e.message; }
}

async function solveFinance() {
  try {
    const data = await apiPost("/api/solve", {
      type: "finance",
      params: {
        mode: $("financeMode").value,
        principal: $("finPrincipal").value,
        rate: $("finRate").value,
        time: $("finTime").value,
        n: $("finN").value,
      },
    });
    renderToolOutput($("financeOutput"), data.result, "Finance");
  } catch (e) { $("financeOutput").textContent = e.message; }
}

// ─── Events ──────────────────────────────────────────────────

function handleKeyClick(e) {
  const btn = e.target.closest("[data-action]");
  if (!btn) return;
  const { action, value } = btn.dataset;
  const map = {
    digit: () => handleDigit(value),
    operator: () => handleOperator(value),
    clear: handleClear,
    "toggle-sign": handleToggleSign,
    percent: handlePercent,
    decimal: handleDecimal,
    equals: handleEquals,
    backspace: handleBackspace,
    function: () => handleFunction(value),
    insert: () => handleInsert(value),
    paren: () => handleParen(value),
    memory: () => handleMemory(value),
  };
  (map[action] || (() => {}))();
}

function handleKeyboard(e) {
  if (!CALC_MODES.includes(state.mode)) return;
  const { key } = e;
  if (/\d/.test(key)) { e.preventDefault(); handleDigit(key); }
  else if (key === ".") { e.preventDefault(); handleDecimal(); }
  else if ("+-*/".includes(key)) { e.preventDefault(); handleOperator(key); }
  else if (key === "Enter" || key === "=") { e.preventDefault(); handleEquals(); }
  else if (key === "Escape") handleClear();
  else if (key === "Backspace") { e.preventDefault(); handleBackspace(); }
}

function initHistoryToggle() {
  const toggle = document.getElementById("historyToggle");
  const panel = document.getElementById("historyPanel");
  if (!toggle || !panel) return;

  const isMobile = () => window.matchMedia("(max-width: 768px)").matches;

  toggle.addEventListener("click", () => {
    if (!isMobile()) return;
    state.historyOpen = !state.historyOpen;
    panel.classList.toggle("is-open", state.historyOpen);
    toggle.setAttribute("aria-expanded", state.historyOpen);
  });

  window.matchMedia("(max-width: 768px)").addEventListener("change", (e) => {
    if (!e.matches) {
      panel.classList.add("is-open");
      panel.style.display = "";
      state.historyOpen = true;
    } else {
      panel.classList.remove("is-open");
      state.historyOpen = false;
    }
  });

  if (!isMobile()) {
    panel.classList.add("is-open");
    toggle.setAttribute("aria-expanded", "true");
  }
}

function isMobileView() {
  return window.matchMedia("(max-width: 768px)").matches;
}

function init() {
  populateUnitSelects();
  renderHistory();
  initHistoryToggle();

  els.modeNav.addEventListener("click", (e) => {
    const btn = e.target.closest(".mode-btn");
    if (btn) switchMode(btn.dataset.mode);
  });

  document.querySelector(".calc-panel").addEventListener("click", handleKeyClick);
  document.addEventListener("keydown", handleKeyboard);

  els.clearHistory.addEventListener("click", () => {
    state.history = [];
    localStorage.removeItem(HISTORY_KEY);
    renderHistory();
  });

  $("algebraKind").addEventListener("change", buildAlgebraFields);
  $("geometryShape").addEventListener("change", buildGeometryFields);
  $("dateOp").addEventListener("change", buildDateFields);
  $("timeOp").addEventListener("change", buildTimeFields);

  $("percentMode").addEventListener("change", () => {
    $("percentBaseRow").classList.toggle("hidden", $("percentMode").value !== "change");
  });

  $("financeMode").addEventListener("change", () => {
    $("finNRow").classList.toggle("hidden", $("financeMode").value !== "compound");
  });

  $("algebraBtn").addEventListener("click", solveAlgebra);
  $("geometryBtn").addEventListener("click", solveGeometry);
  $("convertBtn").addEventListener("click", handleConvert);
  $("swapUnits").addEventListener("click", () => {
    const tmp = $("convertFrom").value;
    $("convertFrom").value = $("convertTo").value;
    $("convertTo").value = tmp;
    handleConvert();
  });
  $("bmiBtn").addEventListener("click", solveBmi);
  $("dateBtn").addEventListener("click", solveDate);
  $("timeBtn").addEventListener("click", solveTime);
  $("percentBtn").addEventListener("click", solvePercent);
  $("financeBtn").addEventListener("click", solveFinance);

  buildAlgebraFields();
  buildGeometryFields();
  buildDateFields();
  buildTimeFields();
  switchMode("standard");
}

init();
