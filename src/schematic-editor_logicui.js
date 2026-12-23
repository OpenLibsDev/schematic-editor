/*!
 * schematic-editor_logicui — logic simulation on the Schematic-Editor page (the "Logic" analysis of the Simulation
 * card): the library's logic model (gates, flip-flops, 74HC00 / 74HC04, inputs, clocks, power symbols, pull
 * resistors, switches) runs in the page; wires show their level (1 bright, 0 dark, X red, Z grey), a click on an input
 * changes it, a switch changes over, a button is closed while held, LEDs light from a 1 to a 0, clocks tick in real
 * time; a timing diagram under the drawing shows the named signals.
 *
 * License: MIT.
 */
let model = null, st = null, values = null, timer = 0, t0 = 0, history = [], probes = [], osc = false, lastKey = "";
const WINDOW = 10;                                                                    // seconds shown in the timing diagram
const active = () => !!model;

function probeList(a) {
    const D = a.D, list = [], seen = {};
    a.project.pages.forEach(function (pg, pi) {
        pg.diagram.nodes.forEach(function (n) {
            if (!/^(lgInput|lgOutput|lgClock)$/.test(n.type)) return;
            const k = D.nets(a.project).byPin[pi + ":" + n.id + ":0"]; if (k == null) return;
            const g = model.groups[k], name = n.text || n.ref || D.nets(a.project).nets[k].name;
            if (!seen[g]) { seen[g] = true; list.push({ g: g, name: name }); }
        });
    });
    D.nets(a.project).nets.forEach(function (net, k) { const g = model.groups[k]; if (!seen[g] && net.labels.length && !net.power.length) { seen[g] = true; list.push({ g: g, name: net.name }); } });
    return list.slice(0, 12);
}
function settle(a) {
    const r = a.D.logicSettle(model, st); values = r.values; osc = r.oscillating;
    const key = probes.map(function (p) { return values[p.g]; }).join("");
    if (key !== lastKey) { lastKey = key; history.push({ t: st.time, v: probes.map(function (p) { return values[p.g]; }) }); if (history.length > 2000) history.shift(); }
}
function build(a) {
    model = a.D.logicModel(a.project); st = a.D.logicState(model, st); probes = probeList(a); lastKey = ""; settle(a);
}
function start(a) {
    st = null; history = []; t0 = performance.now(); build(a);
    clearInterval(timer);
    timer = setInterval(function () {                                                   // clocks run in real time
        if (!model) return; st.time = (performance.now() - t0) / 1000;
        const before = JSON.stringify(values); settle(a);
        if (JSON.stringify(values) !== before) a.render();
        drawTiming(a);
    }, 25);
    a.$("logicBox").classList.remove("d-none");
    const card = a.$("logicBox").closest(".ol-result"); if (card) card.classList.add("sc-scroll");   // the sticky preview scrolls inside
    a.render(); drawTiming(a);
    status(a);
}
function stop(a) {
    clearInterval(timer); model = null; st = null; values = null; a.$("logicBox").classList.add("d-none");
    const card = a.$("logicBox").closest(".ol-result"); if (card && a.$("simPlotBox").classList.contains("d-none")) card.classList.remove("sc-scroll");
    a.render();
}
function status(a) {
    const el = a.$("simStatus"); a.state(el, osc ? "error" : "ok");   // the template's data-ol-states
    el.textContent = osc ? a.t("logic.osc") : a.t("logic.running", { n: model.devices.filter(function (d) { return /gate|dff|sr/.test(d.kind); }).length });
}
function changed(a) { if (!model) return; build(a); status(a); }
/* a press while the logic runs: an input changes (kept in the project), a switch changes over, a button is closed while held */
function press(a, n, phase) {
    if (!model) return false;
    if (n.type === "lgInput") { if (phase === "down") { n.closed = !n.closed; a.commit(a.t("logInput", { name: n.text || "IN", v: n.closed ? 1 : 0 })); } return true; }
    if (n.type === "elPushButton") { n.closed = phase === "down"; build(a); a.render(); return true; }
    if (/^(elSwitch|elContactNO|elContactNC|elSwitchSpdt)$/.test(n.type)) { if (phase === "down") { n.closed = !a.D.isClosed(n); a.commit(a.t("logSwitch", { ref: n.ref })); } return true; }
    return false;
}
const CLS = { 1: "sc-l1", 0: "sc-l0", X: "sc-lx", Z: "sc-lz" };
function overlay(a, o, u) {
    if (!model || !values) return;
    const D = a.D, d = a.doc, p = a.project.current, N = D.nets(a.project), g = a.svgEl("g", { class: "sc-live" });
    d.edges.forEach(function (e) {
        if (e.bus) return; const k = N.byEdge[p + ":" + e.id]; if (k == null) return;
        const v = values[model.groups[k]], r = D.route(d, e); if (!r) return;
        g.appendChild(a.svgEl("path", { d: r.d, class: "sc-level " + CLS[v], "stroke-width": e.strokeWidth + 2 }));
    });
    d.nodes.forEach(function (n) {
        const k = N.byPin[p + ":" + n.id + ":0"], v = k == null ? "Z" : values[model.groups[k]], c = { x: n.x + n.w / 2, y: n.y + n.h / 2 };
        if (n.type === "lgInput" || n.type === "lgOutput" || n.type === "lgClock") {
            const box = n.type === "lgOutput" ? { x: n.x + 18, y: n.y, w: 20, h: 20 } : { x: n.x, y: n.y, w: 28, h: 20 };
            g.appendChild(a.svgEl(n.type === "lgOutput" ? "circle" : "rect", n.type === "lgOutput" ? { cx: box.x + 10, cy: box.y + 10, r: 9, class: "sc-lamp " + CLS[v] } : { x: box.x + 1, y: box.y + 1, width: box.w - 2, height: box.h - 2, rx: 2, class: "sc-lamp " + CLS[v] }));
            const tx = a.svgEl("text", { x: box.x + box.w / 2, y: box.y + box.h / 2, "text-anchor": "middle", "dominant-baseline": "central", "font-size": 12, class: "sc-level-text" }); tx.textContent = String(v); g.appendChild(tx);
        } else if (n.type === "elLed") {
            const ka = N.byPin[p + ":" + n.id + ":0"], kk = N.byPin[p + ":" + n.id + ":1"], va = ka == null ? "Z" : values[model.groups[ka]], vk = kk == null ? "Z" : values[model.groups[kk]];
            if (va === 1 && vk === 0) g.appendChild(a.svgEl("circle", { cx: c.x, cy: c.y, r: Math.max(n.w, n.h) * 0.6, class: "sc-glow", fill: "#ef4444", "fill-opacity": 0.6 }));
        }
    });
    o.insertBefore(g, o.firstChild);
}
/* the timing diagram: one row per signal, the last ten seconds */
function drawTiming(a) {
    const box = a.$("logicTiming"); if (!model || !box) return;
    const W = 900, rowH = 26, left = 70, H = probes.length * rowH + 22, now = st.time, from = Math.max(0, now - WINDOW), xs = function (t) { return left + (t - from) / WINDOW * (W - left - 10); };
    let svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + " " + H + '" class="w-100 sc-timing" role="img">';
    probes.forEach(function (p, i) {
        const y0 = 6 + i * rowH, hi = y0 + 4, lo = y0 + rowH - 8;
        svg += '<text x="4" y="' + (y0 + rowH / 2) + '" dominant-baseline="central" class="sc-t-name">' + String(p.name).replace(/[<&>]/g, "") + "</text>";
        let d = "", prevV = null, xPrev = left;
        const pts = history.filter(function (h) { return h.t <= now; });
        let cur = null; for (let k = pts.length - 1; k >= 0; k--) if (pts[k].t <= from) { cur = pts[k].v[i]; break; }
        const seq = [{ t: from, v: cur == null && pts.length ? pts[0].v[i] : cur }].concat(pts.filter(function (h) { return h.t > from; }).map(function (h) { return { t: h.t, v: h.v[i] }; }), [{ t: now, v: null }]);
        seq.forEach(function (s2, k) {
            const x = xs(s2.t);
            if (k) { const y = prevV === 1 ? hi : prevV === 0 ? lo : (hi + lo) / 2; d += (d ? "L" : "M") + xPrev.toFixed(1) + " " + y + "L" + x.toFixed(1) + " " + y; }
            if (s2.v != null) prevV = s2.v; xPrev = x;
        });
        svg += '<path d="' + d + '" class="sc-t-wave"/><line x1="' + left + '" x2="' + (W - 10) + '" y1="' + (y0 + rowH - 2) + '" y2="' + (y0 + rowH - 2) + '" class="sc-t-grid"/>';
    });
    svg += '<text x="' + left + '" y="' + (H - 4) + '" class="sc-t-axis">' + from.toFixed(1) + ' s</text><text x="' + (W - 10) + '" y="' + (H - 4) + '" text-anchor="end" class="sc-t-axis">' + (from + WINDOW).toFixed(1) + " s</text></svg>";   // the right edge of the window
    box.innerHTML = svg;
}
function csv() {
    const q = function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; };
    return [q("t, s")].concat(probes.map(function (p) { return q(p.name); })).join(",") + "\r\n" + history.map(function (h) { return [h.t.toFixed(4)].concat(h.v).join(","); }).join("\r\n");
}
export { start, stop, changed, press, overlay, active, csv };
