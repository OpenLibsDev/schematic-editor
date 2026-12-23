/*!
 * schematic-editor_simui — the Simulation card of the Schematic-Editor page: the kind of analysis and its settings,
 * the nets to plot, the project's own models, Run; ngspice runs in a worker (schematic-editor_sim.js), loaded only
 * at the first run. Results: an operating point puts the voltage of every net on the drawing and lists voltages and
 * source currents (it runs again after every change, like the check); a transient, AC or DC sweep is a graph under
 * the drawing (Chart.js, loaded at the first graph), saved as PNG; every result can be saved as CSV.
 * Also: the current through each part (I(R1)), nets and currents put on the graph by a click on the drawing (Probe),
 * two cursors on the graph with the values, differences and measurements of every curve (min, max, peak to peak,
 * mean; the -3 dB frequency of a response), and a value varied over several runs (R2 = 1k 2k 5k: one curve each).
 * Live: the operating point is computed again at once after every change; dots run along the wires at the speed of
 * their current (Kirchhoff's current law fills in the wires between junctions), LEDs and lamps glow with theirs, a
 * resistor over its power, an LED or fuse over its current is marked; switches and buttons work by a click.
 * The settings live in the project (project.extra.sim), so they are saved, undone and restored with it.
 *
 * License: MIT.
 */
import * as Logic from "./schematic-editor_logicui.js";
const KINDS = ["op", "tran", "ac", "dc", "logic"];
const DEFAULTS = { kind: "op", stop: "10m", from: "10", to: "1Meg", points: "20", source: "", dcFrom: "0", dcTo: "5", dcStep: "0.1", probes: [], models: "", sweepRef: "", sweepValues: "" };
const MAX_RUNS = 8;
const COLORS = ["#2563eb", "#dc2626", "#16a34a", "#d97706", "#7c3aed", "#0891b2", "#db2777", "#4b5563"];
const SWITCHES = /^(elSwitch|elPushButton|elContactNO|elContactNC|elSwitchSpdt)$/;
let worker = null, engineReady = false, busy = false, jobId = 0, last = null, liveTimer = null, chart = null, stale = false, cursors = [], probeKey = "";
let live = false, anim = [], raf = 0, again = false;                                  // the live schematic: its moving dots, the animation frame; a run asked for while one runs

function settings(a) {
    const p = a.project; if (!p.extra) p.extra = {};
    p.extra.sim = Object.assign({}, DEFAULTS, p.extra.sim || {});
    return p.extra.sim;
}
/* 0.00123 -> "1.23 m"; the unit added */
function eng(v, unit) {
    if (v == null || !isFinite(v)) return "—";
    const a = Math.abs(v);
    if (a < 1e-15) return "0 " + unit;
    const P = [[1e9, "G"], [1e6, "M"], [1e3, "k"], [1, ""], [1e-3, "m"], [1e-6, "µ"], [1e-9, "n"], [1e-12, "p"], [1e-15, "f"]];
    const p = P.find(function (x) { return a >= x[0] * 0.9995; }) || P[P.length - 1];
    return Number((v / p[0]).toPrecision(3)) + " " + p[1] + unit;
}
function status(a, kind, text) {   // error | warning | ok | info: the look of each, the template's data-ol-states
    const el = a.$("simStatus");
    a.state(el, text ? kind : "off");
    el.textContent = text || "";
}
function problemsList(a, list) {   // the template's piece "sim-problem": its mark by level
    const box = a.$("simProblems"); box.replaceChildren();
    list.forEach(function (x) {
        const row = a.piece("sim-problem"); row.dataset.code = x.code;
        a.state(row.querySelector("i"), x.level === "error" || x.level === "warning" ? x.level : "info");
        row.querySelector("[data-sim=text]").textContent = a.t("erc." + x.code, x.params);
        box.appendChild(row);
    });
    box.classList.toggle("d-none", !list.length);
}

/* ----- the worker ----- */
function engineUrl() {
    try { return import.meta.resolve("eecircuit-engine"); } catch (_) { return "https://cdn.jsdelivr.net/npm/eecircuit-engine@1.9.0/dist/eecircuit-engine.mjs"; }
}
function call(msg, ms) {
    if (!worker) { worker = new Worker(new URL("./schematic-editor_sim.js", import.meta.url), { type: "module" }); engineReady = false; }
    const id = ++jobId;
    return new Promise(function (resolve) {
        const timer = setTimeout(function () { worker.terminate(); worker = null; resolve({ id: id, ok: false, timeout: true }); }, ms);
        worker.onmessage = function (e) { if (e.data && e.data.id === id) { clearTimeout(timer); resolve(e.data); } };
        worker.onerror = function (e) { clearTimeout(timer); resolve({ id: id, ok: false, error: e.message || "worker" }); };
        worker.postMessage(Object.assign({ id: id, engine: engineUrl() }, msg));
    });
}

/* ----- running ----- */
function analysis(a) {
    const s = settings(a);
    if (s.kind === "tran") return { kind: "tran", stop: s.stop };
    if (s.kind === "ac") return { kind: "ac", start: s.from, stop: s.to, points: s.points };
    if (s.kind === "dc") return { kind: "dc", source: s.source, from: s.dcFrom, to: s.dcTo, step: s.dcStep };
    return { kind: "op" };
}
/* the runs to make: one, or one per value of the varied part (a copy of the project with that value) */
function variants(a) {
    const s = settings(a), D = a.D, vals = String(s.sweepValues || "").split(/[\s;]+/).filter(Boolean).slice(0, MAX_RUNS);
    if (!s.sweepRef || !vals.length || !D.components(a.project).some(function (c) { return c.ref === s.sweepRef; })) return [{ label: "", project: a.project }];
    return vals.map(function (v) {
        const p = JSON.parse(JSON.stringify(a.project));
        p.pages.forEach(function (pg) { pg.diagram.nodes.forEach(function (n) { if (n.ref === s.sweepRef) n.value = v; }); });
        return { label: s.sweepRef + " = " + v, project: p };
    });
}
async function run(a, quiet) {
    if (settings(a).kind === "logic") { last = null; showResults(a); problemsList(a, []); Logic.start(a); a.$("simCsv").disabled = false; if (!quiet) a.log("action", a.t("logLogic")); return; }   // logic runs in the page, not in ngspice
    if (Logic.active()) Logic.stop(a);
    if (busy) { if (live) again = true; return; }
    const D = a.D, t = a.t, list = variants(a), runs = [];
    const first = D.simNetlist(list[0].project, analysis(a));
    problemsList(a, first.problems);
    if (!first.ok) { last = null; status(a, "error", t("sim.failed")); showResults(a); return; }
    busy = true; a.$("simRun").disabled = true;
    if (!engineReady) { status(a, "info", t("sim.loading")); const r0 = await call({}, 180000); if (!r0.ok) { busy = false; a.$("simRun").disabled = false; status(a, "error", t("erc.simEngine", { msg: r0.timeout ? t("erc.simTimeout") : r0.error })); return; } engineReady = true; }
    if (!quiet) status(a, "info", t("sim.running"));
    const t0 = performance.now();
    for (let i = 0; i < list.length; i++) {
        const built = i ? D.simNetlist(list[i].project, analysis(a)) : first;
        const r = await call({ netlist: built.netlist }, 60000);
        if (!r.ok) { busy = false; a.$("simRun").disabled = false; last = null; showResults(a); status(a, "error", r.timeout ? t("erc.simTimeout") : t("sim.failed") + " " + (r.error || "")); if (r.timeout) engineReady = false; return; }
        const res = D.readSim(r.result, built), errs = D.simErrors(r.info, r.errors);
        if (!res.fresh) {
            busy = false; a.$("simRun").disabled = false; last = null; showResults(a);
            problemsList(a, built.problems.concat((errs.length ? errs : ["simConverge"]).map(function (c) { return { level: "error", code: c, params: list[i].label ? { run: list[i].label } : {} }; })));
            status(a, "error", t("sim.failed") + (list[i].label ? " (" + list[i].label + ")" : "")); return;
        }
        runs.push({ label: list[i].label, res: res, built: built });
    }
    const ms = Math.round(performance.now() - t0);
    busy = false; a.$("simRun").disabled = false;
    last = { kind: first.kind, runs: runs }; stale = false;
    if (!quiet) cursors = [];
    showResults(a);
    status(a, "ok", t(runs.length > 1 ? "sim.doneRuns" : "sim.done", { ms: ms, n: runs.length }));
    if (!quiet) a.log("action", t("logSim", { kind: t("sim." + first.kind), ms: ms }));
    if (again) { again = false; run(a, true); }
}

/* ----- results ----- */
function showResults(a) {
    const $ = a.$, t = a.t, tbl = $("simTable");
    tbl.replaceChildren(); $("simCsv").disabled = !last && !Logic.active();
    const op = last && last.kind === "op";
    tbl.classList.toggle("d-none", !op);
    $("simPlotBox").classList.toggle("d-none", !last || op);
    const card = $("simPlotBox").closest(".ol-result"); if (card) card.classList.toggle("sc-scroll", !!last && !op);
    if (op) {
        // the template's pieces: the table, a head row and a row per value, their cells
        const runs = last.runs, table = a.piece("sim-table"), tb = table.querySelector("tbody");
        const cellOf = function (name, text) { const c = a.piece(name); c.textContent = text; return c; };
        const head = function (x, y) { const tr = a.piece("sim-head"); tr.firstElementChild.textContent = x; (runs.length > 1 ? runs.map(function (r) { return r.label; }) : [y]).forEach(function (c) { tr.appendChild(cellOf("sim-head-cell", c)); }); tb.appendChild(tr); };
        const row = function (x, vals) { const tr = a.piece("sim-row"); tr.firstElementChild.textContent = x; vals.forEach(function (v) { tr.appendChild(cellOf("sim-cell", v)); }); tb.appendChild(tr); };
        const col = function (pick) { return runs.map(pick); };
        head(t("sim.net"), t("sim.voltage"));
        runs[0].res.voltages.filter(function (v) { return !v.ground; }).forEach(function (v) { row(v.net, col(function (r) { const w = r.res.voltages.find(function (x) { return x.net === v.net; }); return eng(w && w.values[0], "V"); })); });
        if (runs[0].res.currents.length) { head(t("sim.source"), t("sim.current")); runs[0].res.currents.forEach(function (c) { row(c.ref, col(function (r) { const w = r.res.currents.find(function (x) { return x.ref === c.ref; }); return eng(w && -w.values[0] * (w.meter ? -1 : 1), "A"); })); }); }
        if (runs[0].res.parts.length) { head(t("sim.part"), t("sim.current")); runs[0].res.parts.forEach(function (c) { row("I(" + c.ref + ")", col(function (r) { const w = r.res.parts.find(function (x) { return x.ref === c.ref; }); return eng(w && w.values[0], "A"); })); }); }
        tbl.appendChild(table);
    } else if (last) plot(a);
    a.render();
}
function wanted(a) { const s = settings(a); return s.probes.length ? s.probes : defaultProbes(a); }
/* the curves: each wanted net (V or dB) and part current (A), for every run */
function series(a) {
    const ac = last.kind === "ac", want = wanted(a), out = [], ch = channels(a), nm = function (net) { return ch[net] ? ch[net] + " · " + net : net; };
    last.runs.forEach(function (r, ri) {
        const xs = r.res.axis ? r.res.axis.values : [], tag = r.label ? " · " + r.label : "";
        r.res.voltages.filter(function (v) { return !v.ground && want.indexOf(v.net) >= 0; }).forEach(function (v) { out.push({ name: nm(v.net) + tag, key: v.net, run: ri, xs: xs, ys: v.values.map(function (y) { return ac ? y.db : y; }), deg: ac ? v.values.map(function (y) { return y.deg; }) : null, unit: ac ? "dB" : "V" }); });
        r.res.parts.filter(function (c) { return want.indexOf("I(" + c.ref + ")") >= 0; }).forEach(function (c) { out.push({ name: "I(" + c.ref + ")" + tag, key: "I(" + c.ref + ")", run: ri, xs: xs, ys: c.values.slice(), deg: null, unit: "A" }); });
    });
    out.sort(function (x, y) { return x.run - y.run || want.indexOf(x.key) - want.indexOf(y.key); });   // in the order of the probes (CH1, CH2 …)
    return out;
}
async function plot(a) {
    const $ = a.$, t = a.t, s = settings(a), ac = last.kind === "ac", phase = ac && $("simPhase").checked, all = series(a), many = last.runs.length > 1;
    $("simPhaseRow").classList.toggle("d-none", !ac);
    const keys = all.map(function (x) { return x.key; }).filter(function (v, i, arr) { return arr.indexOf(v) === i; });
    const ds = [], amps = all.some(function (x) { return x.unit === "A"; });
    all.forEach(function (x) {
        const c = COLORS[(many ? x.run : keys.indexOf(x.key)) % COLORS.length], dash = many ? [[], [6, 3], [2, 3], [8, 3, 2, 3]][keys.indexOf(x.key) % 4] : [];
        ds.push({ label: x.name, borderColor: c, backgroundColor: c, borderDash: dash, data: x.xs.map(function (v, k) { return { x: v, y: x.ys[k] }; }), yAxisID: x.unit === "A" ? "y3" : "y", unit: x.unit });
        if (phase && x.deg) ds.push({ label: x.name + " °", borderColor: c, backgroundColor: c, borderDash: [5, 4], data: x.xs.map(function (v, k) { return { x: v, y: x.deg[k] }; }), yAxisID: "y2", unit: "°" });
    });
    const src = s.source && last.runs[0].built.sources.some(function (q) { return q.ref === s.source; }) ? s.source : (last.runs[0].built.sources[0] || {}).ref || "";
    const xTitle = last.kind === "tran" ? t("sim.time") : ac ? t("sim.freq") : t("sim.sweep", { src: src }), xUnit = last.kind === "tran" ? "s" : ac ? "Hz" : "V";
    $("simPlotTitle").textContent = t("sim." + last.kind);
    $("simPlot").dataset.ready = "";
    const Chart = (await import("chart.js/auto")).default;
    if (chart) chart.destroy();
    const css = getComputedStyle(document.documentElement), fg = css.getPropertyValue("--bs-body-color").trim() || "#212529", grid = css.getPropertyValue("--bs-border-color").trim() || "#dee2e6";
    const cursorPlugin = { id: "scCursors", afterDraw: function (c) {                    // the cursors A and B
        const ctx = c.ctx, area = c.chartArea, sx = c.scales.x;
        cursors.forEach(function (cx, i) {
            const px = sx.getPixelForValue(cx); if (!(px >= area.left && px <= area.right)) return;
            ctx.save(); ctx.strokeStyle = fg; ctx.setLineDash([4, 3]); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(px, area.top); ctx.lineTo(px, area.bottom); ctx.stroke();
            ctx.setLineDash([]); ctx.fillStyle = fg; ctx.font = "bold 11px sans-serif"; ctx.fillText(i ? "B" : "A", px + 3, area.top + 11); ctx.restore();
        });
    } };
    chart = new Chart($("simPlot"), {
        type: "line", data: { datasets: ds }, plugins: [cursorPlugin],
        options: { parsing: false, animation: false, maintainAspectRatio: false, normalized: true, elements: { point: { radius: 0 }, line: { borderWidth: 1.6 } },
            interaction: { mode: "nearest", intersect: false, axis: "x" },
            onClick: function (ev, els, c) { const x = c.scales.x.getValueForPixel(ev.x); if (!isFinite(x)) return; cursors = cursors.length >= 2 ? [x] : cursors.concat([x]); c.update("none"); measure(a); },
            plugins: { legend: { labels: { color: fg, boxWidth: 14 } }, tooltip: { callbacks: { label: function (c) { return c.dataset.label + ": " + (c.dataset.unit === "°" ? c.parsed.y.toFixed(1) + "°" : c.dataset.unit === "dB" ? c.parsed.y.toFixed(2) + " dB" : eng(c.parsed.y, c.dataset.unit)); },
                title: function (c) { return c.length ? eng(c[0].parsed.x, xUnit) : ""; } } } },
            scales: { x: { type: ac ? "logarithmic" : "linear", title: { display: true, text: xTitle, color: fg }, ticks: { color: fg, callback: function (v) { return eng(v, ""); } }, grid: { color: grid } },
                y: { display: all.some(function (x) { return x.unit !== "A"; }) || !amps, title: { display: true, text: ac ? t("sim.db") : t("sim.volts"), color: fg }, ticks: { color: fg }, grid: { color: grid } },
                y2: { display: phase, position: "right", title: { display: true, text: t("sim.deg"), color: fg }, ticks: { color: fg }, grid: { drawOnChartArea: false } },
                y3: { display: amps, position: "right", title: { display: true, text: t("sim.amps"), color: fg }, ticks: { color: fg, callback: function (v) { return eng(v, ""); } }, grid: { drawOnChartArea: false } } } }
    });
    chart.$xUnit = xUnit;
    measure(a);
    $("simPlot").dataset.ready = "1";                                                   // the graph is drawn (the tests wait for it)
}
/* a curve's value at x (between two points: on the line joining them) */
function valueAt(xs, ys, x) {
    if (!xs.length) return null;
    const up = xs[xs.length - 1] >= xs[0]; let lo = 0, hi = xs.length - 1;
    if ((up && (x <= xs[0] || x >= xs[hi])) || (!up && (x >= xs[0] || x <= xs[hi]))) return (up ? x <= xs[0] : x >= xs[0]) ? ys[0] : ys[hi];
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if ((xs[mid] <= x) === up) lo = mid; else hi = mid; }
    const k = (x - xs[lo]) / ((xs[hi] - xs[lo]) || 1); return ys[lo] + (ys[hi] - ys[lo]) * k;
}
/* the frequency where a response has fallen 3 dB below its highest level (after the peak), or null */
function minus3dB(xs, ys) {
    let top = -Infinity, at = 0; ys.forEach(function (y, i) { if (y > top) { top = y; at = i; } });
    for (let i = at + 1; i < ys.length; i++) if (ys[i] <= top - 3) { const k = (top - 3 - ys[i - 1]) / ((ys[i] - ys[i - 1]) || 1); return xs[i - 1] + (xs[i] - xs[i - 1]) * k; }
    return null;
}
function measure(a) {
    const $ = a.$, t = a.t, box = $("simMeasure"); box.replaceChildren();
    if (!last || last.kind === "op") return;
    const all = series(a), xu = chart ? chart.$xUnit : "", ac = last.kind === "ac", tran = last.kind === "tran";
    const fmt = function (v, u) { return v == null ? "—" : u === "dB" ? v.toFixed(2) + " dB" : eng(v, u); };
    // the template's pieces: the table (its first column: the curve), a row per curve and its cells, the note
    const table = a.piece("measure-table"), tb = table.querySelector("tbody"), hr = table.querySelector("thead tr");
    const piece = function (name, text) { const c = a.piece(name); c.textContent = text; return c; };
    const cols = [t("sim.curve")].concat(cursors.length ? ["A"] : [], cursors.length > 1 ? ["B", "B − A"] : [], [t("sim.min"), t("sim.max")], tran ? [t("sim.pp"), t("sim.mean")] : [], ac ? [t("sim.f3db")] : []);
    cols.forEach(function (c, i) { if (i) hr.appendChild(piece("sim-head-cell", c)); else hr.firstElementChild.textContent = c; });
    all.forEach(function (x) {
        const tr = a.piece("measure-row"), cell = function (v) { tr.appendChild(piece("measure-cell", v)); };
        tr.firstElementChild.textContent = x.name;
        const va = cursors.length ? valueAt(x.xs, x.ys, cursors[0]) : null, vb = cursors.length > 1 ? valueAt(x.xs, x.ys, cursors[1]) : null;
        if (cursors.length) cell(fmt(va, x.unit));
        if (cursors.length > 1) { cell(fmt(vb, x.unit)); cell(fmt(vb - va, x.unit)); }
        const mn = Math.min.apply(null, x.ys), mx = Math.max.apply(null, x.ys); cell(fmt(mn, x.unit)); cell(fmt(mx, x.unit));
        if (tran) { cell(fmt(mx - mn, x.unit)); let area = 0; for (let k = 1; k < x.xs.length; k++) area += (x.ys[k] + x.ys[k - 1]) / 2 * (x.xs[k] - x.xs[k - 1]); cell(fmt(area / ((x.xs[x.xs.length - 1] - x.xs[0]) || 1), x.unit)); }
        if (ac) cell(x.unit === "dB" ? fmt(minus3dB(x.xs, x.ys), "Hz") : "—");
        tb.appendChild(tr);
    });
    box.appendChild(table);
    const note = a.piece("measure-note");
    note.textContent = cursors.length > 1 ? t("sim.cursorsDelta", { a: eng(cursors[0], xu), b: eng(cursors[1], xu), d: eng(cursors[1] - cursors[0], xu) }) + (tran && cursors[1] !== cursors[0] ? " · " + eng(1 / Math.abs(cursors[1] - cursors[0]), "Hz") : "")
        : cursors.length ? t("sim.cursorA", { a: eng(cursors[0], xu) }) : t("sim.cursorHint");
    box.appendChild(note);
}
/* the oscilloscope's probes on the drawing: net name -> its channel (CH1 …), in the order of the channels */
function channels(a) {
    const N = a.D.nets(a.project), out = {};
    a.project.pages.forEach(function (pg, pi) { pg.diagram.nodes.forEach(function (n) { if (n.type !== "scProbe") return; const k = N.byPin[pi + ":" + n.id + ":0"]; if (k != null && !out[N.nets[k].name]) out[N.nets[k].name] = n.text || "CH"; }); });
    return out;
}
function defaultProbes(a) {
    const ch = channels(a), list = Object.keys(ch).sort(function (x, y) { return ch[x] < ch[y] ? -1 : ch[x] > ch[y] ? 1 : 0; });
    if (list.length) return list;                                                       // probes placed: their nets
    const g = a.D.nets(a.project).nets.filter(function (x) { return x.name !== "GND"; });
    const named = g.filter(function (x) { return !x.auto && a.D.powerVolts(x.name) == null; }).map(function (x) { return x.name; });
    return (named.length ? named : g.map(function (x) { return x.name; })).slice(0, 6);
}
function csv() {
    const q = function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; };
    return last.runs.map(function (r) {
        const res = r.res, top = r.label ? q("# " + r.label) + "\r\n" : "";
        if (last.kind === "op") return top + [q("net"), q("V")].join(",") + "\r\n" + res.voltages.map(function (v) { return q(v.net) + "," + v.values[0]; }).join("\r\n") +
            (res.currents.length ? "\r\n" + res.currents.map(function (c) { return q("I(" + c.ref + ")") + "," + (-c.values[0] * (c.meter ? -1 : 1)); }).join("\r\n") : "") +
            (res.parts.length ? "\r\n" + res.parts.map(function (c) { return q("I(" + c.ref + ")") + "," + c.values[0]; }).join("\r\n") : "");
        const ac = last.kind === "ac", cols = res.voltages.filter(function (v) { return !v.ground; });
        const head = [q(res.axis.name)].concat(cols.map(function (v) { return ac ? q(v.net + " dB") + "," + q(v.net + " deg") : q(v.net); }), res.parts.map(function (c) { return q("I(" + c.ref + ")"); })).join(",");
        return top + head + "\r\n" + res.axis.values.map(function (x, k) { return [x].concat(cols.map(function (v) { return ac ? v.values[k].db + "," + v.values[k].deg : v.values[k]; }), res.parts.map(function (c) { return c.values[k]; })).join(","); }).join("\r\n");
    }).join("\r\n\r\n");
}

/* ----- the card ----- */
const CURRENT_TYPES = /^(elResistor|elResistorUS|elLdr|elThermistor|elCapacitor|elCapPolar|elCapVar|elInductor|elInductorCore|elDiode|elZener|elLed|elPhotodiode|elNpn|elPnp|elMosfet)$/;
function fill(a) {
    const $ = a.$, s = settings(a), set = function (id, v) { if (document.activeElement !== $(id)) $(id).value = v; };
    $("simKind").value = s.kind;
    set("simStop", s.stop); set("simFrom", s.from); set("simTo", s.to); set("simPoints", s.points); set("dcFrom", s.dcFrom); set("dcTo", s.dcTo); set("dcStep", s.dcStep); set("simModels", s.models); set("sweepValues", s.sweepValues);
    document.querySelectorAll("[data-sim]").forEach(function (el) { el.classList.toggle("d-none", el.dataset.sim.split(" ").indexOf(s.kind) < 0); });
    const comps = a.D.components(a.project);
    // the sources a DC sweep can use; the parts whose value can be varied
    const src = $("simSource"), list = comps.filter(function (c) { return /^(elBattery|elDcSource|elCurrentSource)$/.test(c.type); }).map(function (c) { return c.ref; });
    a.refill(src, { sources: list }); if (list.indexOf(s.source) >= 0) src.value = s.source;   // the template's lists {sources}, {parts}
    const sw = $("sweepRef");
    a.refill(sw, { parts: comps.filter(function (c) { return c.ref && a.D.spiceValue(c.value) != null; }).map(function (c) { return { value: c.ref, text: c.ref + " (" + c.value + ")" }; }) });
    sw.value = comps.some(function (c) { return c.ref === s.sweepRef; }) ? s.sweepRef : "";
    // the nets and part currents to plot
    const box = $("simProbes"), names = a.D.nets(a.project).nets.filter(function (g) { return g.name !== "GND"; }).map(function (g) { return g.name; })
        .concat(s.kind === "ac" ? [] : comps.filter(function (c) { return c.ref && CURRENT_TYPES.test(c.type); }).map(function (c) { return "I(" + c.ref + ")"; }));
    const want = s.probes.length ? s.probes : defaultProbes(a);
    box.replaceChildren();
    names.forEach(function (nm, i) {   // the template's piece "probe": a toggle and its label
        const f = a.piece("probe"), inp = f.querySelector("input"), lab = f.querySelector("label"), id = "simProbe" + i;
        inp.id = id; inp.dataset.net = nm; inp.checked = want.indexOf(nm) >= 0; lab.htmlFor = id; lab.textContent = nm;
        box.append(f);
    });
    if (!names.length) box.appendChild(a.piece("probe-none"));
}
function setProbes(a, list) { settings(a).probes = list; fill(a); a.snapshot(); if (last && last.kind !== "op") plot(a); }
/* Prepare to work offline: with the site's service worker in charge, the simulator is started, the graph and PDF
   libraries are loaded (the worker keeps what passes through it) and every file the page has used is kept */
async function offline(a) {
    const $ = a.$, t = a.t, el = $("offlineStatus"), say = function (kind, text) { a.state(el, kind); el.textContent = text; };   // wait | warning | ok
    const can = "serviceWorker" in navigator && (location.protocol === "https:" || /[?&]sw=1(&|$)/.test(location.search));
    if (can && !navigator.serviceWorker.controller) {                                 // a first visit: the worker is being installed, wait for it to take the page
        say("wait", t("offline.wait"));
        await new Promise(function (done) { navigator.serviceWorker.addEventListener("controllerchange", done, { once: true }); setTimeout(done, 15000); });
    }
    const sw = can && navigator.serviceWorker.controller;
    if (!sw) { say("warning", t(can ? "offline.later" : "offline.noSw")); return; }
    $("offlineBtn").disabled = true; say("wait", t("offline.wait"));
    try {
        if (!engineReady) { const r0 = await call({}, 180000); if (r0.ok) engineReady = true; }
        await Promise.all(["chart.js/auto", "jspdf", "jszip"].map(function (m) { return import(m).catch(function () { return null; }); }));
        const urls = [location.href.split("#")[0]].concat(performance.getEntriesByType("resource").map(function (r) { return r.name; }))
            .filter(function (u, i, all) { return /^https?:/.test(u) && all.indexOf(u) === i; });
        const res = await new Promise(function (resolve) {
            const on = function (e) { if (e.data && e.data.type === "cached") { navigator.serviceWorker.removeEventListener("message", on); resolve(e.data); } };
            navigator.serviceWorker.addEventListener("message", on); sw.postMessage({ type: "cache", urls: urls });
            setTimeout(function () { resolve({ ok: 0, failed: urls.length }); }, 120000);
        });
        if (res.failed || !engineReady) say("warning", t("offline.part", { n: res.ok, m: res.failed + (engineReady ? 0 : 1) }));
        else say("ok", t("offline.done", { n: res.ok }));
    } finally { $("offlineBtn").disabled = false; }
}
function wire(a) {
    a.$("offlineBtn").addEventListener("click", function () { offline(a); });
    // the toolbar's "Offline" (assets/site/offline.js) also starts the simulator, so the engine is kept too
    document.addEventListener("ol:offline", function (e) {
        e.detail.wait.push(engineReady ? Promise.resolve() : call({}, 180000).then(function (r) { if (r.ok) engineReady = true; else throw new Error("engine"); }));
    });
    const $ = a.$, t = a.t, save = function (k, v, final) { settings(a)[k] = v; if (final) a.snapshot(); else a.scheduleSnapshot(); };
    [["simStop", "stop"], ["simFrom", "from"], ["simTo", "to"], ["simPoints", "points"], ["dcFrom", "dcFrom"], ["dcTo", "dcTo"], ["dcStep", "dcStep"], ["simModels", "models"], ["sweepValues", "sweepValues"]].forEach(function (f) {
        $(f[0]).addEventListener("input", function () { save(f[1], this.value.slice(0, f[1] === "models" ? 100000 : 120), false); });
        $(f[0]).addEventListener("change", function () { save(f[1], this.value.slice(0, f[1] === "models" ? 100000 : 120), true); });
    });
    $("simKind").addEventListener("change", function () { save("kind", this.value, true); fill(a); if (this.value !== "logic" && Logic.active()) { Logic.stop(a); a.$("simCsv").disabled = !last; } });
    $("simSource").addEventListener("change", function () { save("source", this.value, true); });
    $("sweepRef").addEventListener("change", function () { save("sweepRef", this.value, true); });
    $("simProbes").addEventListener("change", function () { setProbes(a, Array.prototype.map.call($("simProbes").querySelectorAll("input:checked"), function (i) { return i.dataset.net; })); });
    $("simPhase").addEventListener("change", function () { if (last && last.kind === "ac") plot(a); });
    $("simCursorsClear").addEventListener("click", function () { cursors = []; if (chart) chart.update("none"); measure(a); });
    $("simRun").addEventListener("click", function () { run(a, false); });
    $("simLive").addEventListener("change", function () { setLive(a, this.checked); });
    $("simCsv").addEventListener("click", function () { if (Logic.active()) { a.saveFile(new Blob(["\ufeff" + Logic.csv()], { type: "text/csv" }), "simulation-logic.csv"); a.log("action", t("logSimCsv")); return; } if (!last) return; a.saveFile(new Blob(["\ufeff" + csv()], { type: "text/csv" }), "simulation-" + last.kind + ".csv"); a.log("action", t("logSimCsv")); });
    $("simPlotPng").addEventListener("click", function () { if (!chart) return; $("simPlot").toBlob(function (b) { if (b) a.saveFile(b, "simulation-" + last.kind + ".png"); }); });
    // the Component card: the position of a switch
    $("compClosed").addEventListener("change", function () {
        const n = a.selNodes()[0]; if (!n || !SWITCHES.test(n.type)) return;
        n.closed = this.checked; a.commit(t("logSwitch", { ref: n.ref }));
    });
}
/* the selection: a switch shows its position; with Probe on, a selected wire puts its net on the graph (or takes it
   off), a selected part its current */
function sync(a) {
    const n = a.selNodes(), es = a.selEdges(), c = n.length === 1 && !es.length && SWITCHES.test(n[0].type) ? n[0] : null;
    a.$("compClosedRow").classList.toggle("d-none", !c);
    if (c) a.$("compClosed").checked = a.D.isClosed(c);
    const key = es.length === 1 && !n.length ? "e:" + es[0].id : n.length === 1 && !es.length ? "n:" + n[0].id : "";
    if (key === probeKey) return; probeKey = key;
    if (!key || !a.$("simProbeMode").checked || !last || last.kind === "op") return;
    let name = null;
    if (es.length) { const N = a.D.nets(a.project), i = N.byEdge[a.project.current + ":" + es[0].id]; name = i == null ? null : N.nets[i].name; }
    else if (n[0].ref && CURRENT_TYPES.test(n[0].type) && last.kind !== "ac") name = "I(" + n[0].ref + ")";
    else { const N = a.D.nets(a.project), i = N.byPin[a.project.current + ":" + n[0].id + ":0"]; name = !a.D.isComponent(n[0]) && i != null ? N.nets[i].name : null; }
    if (!name || name === "GND") return;
    const list = wanted(a).slice(), at = list.indexOf(name);
    if (at >= 0) list.splice(at, 1); else list.push(name);
    setProbes(a, list); a.log("action", a.t(at >= 0 ? "logProbeOff" : "logProbeOn", { name: name }));
}
/* after a change of the project: an operating point is computed again (shortly after the last change); a graph stays,
   marked as old */
function changed(a) {
    fill(a);
    if (Logic.active()) { if (settings(a).kind !== "logic") { Logic.stop(a); a.$("simCsv").disabled = !last; } else Logic.changed(a); return; }
    if (!last) return;
    if (last.kind === "op") { clearTimeout(liveTimer); liveTimer = setTimeout(function () { run(a, true); }, live ? 40 : 250); }
    else if (!stale) { stale = true; status(a, "warning", a.t("sim.stale")); }
}
/* the voltages of an operating point on the drawing (of the first run): at the middle of a wire of each net of this page;
   live: the moving dots, the glow of LEDs and lamps, the marks of overloads */
function overlay(a, o, u) {
    anim = [];
    if (Logic.active()) { Logic.overlay(a, o, u); return; }
    if (!last || last.kind !== "op") return;
    if (live) liveLayer(a, o, u);
    const D = a.D, p = a.project.current, N = D.nets(a.project);
    last.runs[0].res.voltages.forEach(function (v) {
        if (v.ground) return;
        const g = N.nets.find(function (x) { return x.name === v.net; }); if (!g) return;
        const w = g.wires.find(function (x) { return x.page === p; }), e = w && D.findEdge(a.doc, w.edge), r = e && D.route(a.doc, e);
        const at = r ? r.label : (g.pins.concat(g.labels).find(function (q) { return q.page === p; }) || null); if (!at) return;
        const text = eng(v.values[0], "V"), fs = 11 * u, wdt = text.length * fs * 0.6 + 6 * u;
        const gr = a.svgEl("g", { class: "sc-volt" });
        gr.append(a.svgEl("rect", { x: at.x - wdt / 2, y: at.y - fs * 1.9, width: wdt, height: fs * 1.4, rx: 3 * u, class: "sc-volt-bg", "stroke-width": u }));
        const tx = a.svgEl("text", { x: at.x, y: at.y - fs * 1.2, "text-anchor": "middle", "dominant-baseline": "central", "font-size": fs, class: "sc-volt-text" }); tx.textContent = text;
        gr.appendChild(tx); o.appendChild(gr);
    });
    meterLayer(a, o, u);
}
function text(a) {
    const s = a.$("simKind");   // the template's list {simKinds}, in the current language
    a.refill(s, { simKinds: KINDS.map(function (k) { return { value: k, text: a.t("sim." + k) }; }) }); s.value = settings(a).kind;
    a.$("simModels").placeholder = a.t("ph.simModels"); a.$("sweepValues").placeholder = a.t("ph.sweepValues");
    fill(a); if (last) showResults(a);
}
/* ----- the live schematic ----- */
const LED_COLORS = { red: "#ef4444", orange: "#f97316", amber: "#f59e0b", yellow: "#facc15", green: "#22c55e", blue: "#3b82f6", white: "#f8fafc", uv: "#a855f7" };
/* the current into each pin of each part of this page: { "nodeId:pin": amperes } (two-terminal parts: in at pin 1,
   out at pin 2; a transistor: its collector / drain current, the base / gate taken as 0; a source: its current) */
function pinCurrents(a) {
    const res = last.runs[0].res, D = a.D, out = {}, part = {}, src = {};
    res.parts.forEach(function (c) { part[c.ref] = c.values[0]; });
    res.currents.forEach(function (c) { if (!c.meter) src[c.ref] = c.values[0]; else src[c.ref] = c.values[0]; });
    a.doc.nodes.forEach(function (n) {
        if (!n.ref) return;
        const I = part[n.ref] != null ? part[n.ref] : src[n.ref] != null ? src[n.ref] : null; if (I == null) return;
        if (/^(elNpn|elPnp|elMosfet)$/.test(n.type)) { out[n.id + ":0"] = 0; out[n.id + ":1"] = I; out[n.id + ":2"] = -I; }
        else if (D.pins(n).length === 2) { out[n.id + ":0"] = I; out[n.id + ":1"] = -I; }
    });
    return out;
}
/* the current along each wire of this page, from its start to its end; the wires between junctions by Kirchhoff */
function wireCurrents(a) {
    const D = a.D, d = a.doc, pinI = pinCurrents(a), I = {}, ends = {};
    d.edges.forEach(function (e) {
        if (e.bus) return; const E = D.edgeEnds(d, e); if (!E) return;
        const at = function (k, end) { return typeof e[k] === "string" && end.pin != null ? e[k] + ":" + end.pin : null; };
        const A = at("from", E[0]), B = at("to", E[1]); ends[e.id] = [typeof e.from === "string" ? e.from : null, typeof e.to === "string" ? e.to : null];
        if (A && pinI[A] != null) I[e.id] = -pinI[A]; else if (B && pinI[B] != null) I[e.id] = pinI[B];
    });
    const through = {};                                                                // nodes that only join wires: junctions, terminals
    d.nodes.forEach(function (n) { if (n.type === "elJunction" || n.type === "elTerminal") through[n.id] = true; });
    for (let pass = 0; pass < 20; pass++) {
        let changed = false;
        Object.keys(through).forEach(function (j) {
            const att = d.edges.filter(function (e) { return ends[e.id] && (ends[e.id][0] === j || ends[e.id][1] === j); });
            const unknown = att.filter(function (e) { return I[e.id] == null; }); if (unknown.length !== 1) return;
            let sum = 0; att.forEach(function (e) { if (I[e.id] == null) return; sum += ends[e.id][0] === j ? I[e.id] : -I[e.id]; });   // what leaves j along known wires
            const u = unknown[0]; I[u.id] = ends[u.id][0] === j ? -sum : sum; changed = true;
        });
        if (!changed) break;
    }
    return I;
}
function liveLayer(a, o, u) {
    const D = a.D, d = a.doc, I = wireCurrents(a), part = {}, g = a.svgEl("g", { class: "sc-live" });
    last.runs[0].res.parts.forEach(function (c) { part[c.ref] = c.values[0]; });
    // glow and overloads
    d.nodes.forEach(function (n) {
        const i = part[n.ref]; if (i == null) return;
        const c = { x: n.x + n.w / 2, y: n.y + n.h / 2 }, r = Math.max(n.w, n.h) * 0.6, ai = Math.abs(i);
        const mark = function (cls, title) { const m = a.svgEl("circle", { cx: c.x, cy: c.y, r: r, class: cls, "stroke-width": 2.5 * u }); if (title) { const tt = a.svgEl("title", {}); tt.textContent = title; m.appendChild(tt); } g.appendChild(m); };
        if (n.type === "elLed") {
            const v = String(n.value || "").trim().toLowerCase(), col = LED_COLORS[v] || LED_COLORS.red;
            if (ai > 2e-4) { const gl = a.svgEl("circle", { cx: c.x, cy: c.y, r: r * 1.1, class: "sc-glow", fill: col, "fill-opacity": Math.min(0.85, 0.15 + ai / 0.02) }); g.appendChild(gl); }
            if (ai > 0.03) mark("sc-over", a.t("live.ledOver", { ref: n.ref, i: eng(ai, "A") }));
        } else if (n.type === "elLamp") {
            if (ai > 1e-3) g.appendChild(a.svgEl("circle", { cx: c.x, cy: c.y, r: r * 1.2, class: "sc-glow", fill: "#fde047", "fill-opacity": Math.min(0.85, 0.1 + ai / 0.12) }));
        } else if (/^(elResistor|elResistorUS)$/.test(n.type)) {
            const R = D.spiceNumber(D.spiceValue(n.value) || ""), pw = R ? ai * ai * R.value : 0, rated = D.spiceNumber(((n.fields || {}).Power || "0.25").replace(/\s*W$/i, "")), lim = rated ? rated.value : 0.25;
            if (pw > lim) mark("sc-over", a.t("live.rOver", { ref: n.ref, p: eng(pw, "W"), lim: eng(lim, "W") }));
        } else if (n.type === "elFuse") {
            const lim = D.spiceNumber(D.spiceValue(n.value) || ""); if (lim && ai > lim.value) mark("sc-over", a.t("live.fuseOver", { ref: n.ref, i: eng(ai, "A") }));
        }
    });
    // a closed switch or a pressed button: a bar across its contacts (the symbol itself stays in its normal position, as drawn)
    d.nodes.forEach(function (n) {
        if (!SWITCHES.test(n.type) || n.type === "elContactNC" || !D.isClosed(n)) return;
        const ps = D.pins(n), mix = function (p, q, f) { return { x: p.x + (q.x - p.x) * f, y: p.y + (q.y - p.y) * f }; };
        let A, B;
        if (n.type === "elSwitchSpdt") { const mid = mix(ps[1], ps[2], 0.5); A = mix(ps[0], mid, 0.25); B = mix(ps[2], ps[0], 0.25); }
        else { A = mix(ps[0], ps[1], 0.25); B = mix(ps[0], ps[1], 0.75); }
        g.appendChild(a.svgEl("path", { d: "M" + A.x + " " + A.y + "L" + B.x + " " + B.y, class: "sc-closed", "stroke-width": 4 * Math.max(1, u) }));
    });
    // dots along the wires
    d.edges.forEach(function (e) {
        const i = I[e.id]; if (i == null || Math.abs(i) < 1e-6) return;
        const rt = D.route(d, e); if (!rt) return;
        const pts = rt.points, cum = [0]; for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + Math.hypot(pts[k].x - pts[k - 1].x, pts[k].y - pts[k - 1].y));
        const len = cum[cum.length - 1]; if (len < 4) return;
        const n = Math.max(1, Math.floor(len / 24)), dots = [];
        for (let k = 0; k < n; k++) { const c = a.svgEl("circle", { r: 2.6 * Math.max(1, u), class: "sc-dot" }); g.appendChild(c); dots.push(c); }
        anim.push({ pts: pts, cum: cum, len: len, step: len / n, speed: Math.min(160, Math.max(12, Math.log10(Math.abs(i) / 1e-6) * 28)) * Math.sign(i), dots: dots });
    });
    o.insertBefore(g, o.firstChild);
    tick();
}
function tick() {
    cancelAnimationFrame(raf);
    if (!live || !anim.length) return;
    const t = performance.now() / 1000;
    anim.forEach(function (w) {
        const off = ((t * w.speed) % w.step + w.step) % w.step;
        w.dots.forEach(function (c, k) {
            const s = off + k * w.step; let j = 1; while (j < w.cum.length - 1 && w.cum[j] < s) j++;
            const p0 = w.pts[j - 1], p1 = w.pts[j], seg = (w.cum[j] - w.cum[j - 1]) || 1, f = (s - w.cum[j - 1]) / seg;
            c.setAttribute("cx", p0.x + (p1.x - p0.x) * f); c.setAttribute("cy", p0.y + (p1.y - p0.y) * f);
        });
    });
    raf = requestAnimationFrame(tick);
}
/* a press on the drawing while live: a switch changes over (kept in the project), a push button is closed while held */
/* the meter: where the pointer is, the voltage of the net under it (a wire or a pin) and, live, the current of that wire
   or of the part; null when nothing is measured there */
let meterAt = null;
function reading(a, p) {
    if (!p || !last || last.kind !== "op" || Logic.active()) return null;
    const D = a.D, d = a.doc, N = D.nets(a.project), pg = a.project.current, res = last.runs[0].res;
    const volts = function (k) { if (k == null) return null; const v = res.voltages.find(function (q) { return q.net === N.nets[k].name; }); return v ? v.values[0] : null; };
    const wp = D.wirePoint(d, p.x, p.y, 6);
    if (wp) {
        const k = N.byEdge[pg + ":" + wp.edge], v = volts(k), I = live ? wireCurrents(a)[wp.edge] : null; if (v == null) return null;
        return { x: wp.x, y: wp.y, lines: [N.nets[k].name + ": " + eng(v, "V")].concat(I != null ? ["I = " + eng(Math.abs(I), "A")] : []) };
    }
    const n = D.nodeAt(d, p.x, p.y); if (!n || !D.isComponent(n)) return null;
    const pc = res.parts.find(function (q) { return q.ref === n.ref; }), vs = D.pins(n).map(function (q, i) { return volts(N.byPin[pg + ":" + n.id + ":" + i]); });
    const lines = [n.ref + (n.value ? " " + n.value : "")];
    if (vs.length === 2 && vs[0] != null && vs[1] != null) lines.push("U = " + eng(Math.abs(vs[0] - vs[1]), "V"));
    if (pc) { lines.push("I = " + eng(Math.abs(pc.values[0]), "A")); if (vs.length === 2 && vs[0] != null && vs[1] != null) lines.push("P = " + eng(Math.abs((vs[0] - vs[1]) * pc.values[0]), "W")); }
    return lines.length > 1 ? { x: n.x + n.w, y: n.y, lines: lines } : null;
}
function hover(a, p) {
    const r = reading(a, p), key = r ? r.lines.join("|") + r.x + "," + r.y : "", was = meterAt ? meterAt.key : "";
    meterAt = r ? Object.assign(r, { key: key }) : null;
    return key !== was;
}
function meterLayer(a, o, u) {
    if (!meterAt || !last || last.kind !== "op") return;
    const fs = 11 * u, w = Math.max.apply(null, meterAt.lines.map(function (l) { return l.length; })) * fs * 0.6 + 10 * u, h = meterAt.lines.length * fs * 1.3 + 6 * u, x = meterAt.x + 8 * u, y = meterAt.y - h - 6 * u;
    const g = a.svgEl("g", { class: "sc-meter" });
    g.appendChild(a.svgEl("rect", { x: x, y: y, width: w, height: h, rx: 3 * u, class: "sc-meter-bg", "stroke-width": u }));
    meterAt.lines.forEach(function (l, i) { const t = a.svgEl("text", { x: x + 5 * u, y: y + 3 * u + fs * (1.3 * i + 0.65), "dominant-baseline": "central", "font-size": fs, class: "sc-meter-text" }); t.textContent = l; g.appendChild(t); });
    o.appendChild(g);
}
function press(a, n, phase) {
    if (Logic.active()) return Logic.press(a, n, phase);
    if (!live || !SWITCHES.test(n.type)) return false;
    if (n.type === "elPushButton") { n.closed = phase === "down"; a.render(); run(a, true); return true; }
    if (phase === "down") { n.closed = !a.D.isClosed(n); a.commit(a.t("logSwitch", { ref: n.ref })); }
    return true;
}
function setLive(a, on) {
    live = !!on; a.$("simLive").checked = live;
    document.getElementById("stage").classList.toggle("sc-live-on", live);
    if (live) { const s = settings(a); if (s.kind !== "op") { s.kind = "op"; a.snapshot(); fill(a); } a.status("info", a.t("hint.live")); run(a, false); }
    else { cancelAnimationFrame(raf); anim = []; a.status("", ""); a.render(); }
}
export { wire, sync, changed, overlay, text, eng, valueAt, minus3dB, press, setLive, hover, channels };
