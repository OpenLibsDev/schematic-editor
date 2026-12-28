/*!
 * schematic-editor — electrical schematics on the diagram-editor library: the electrical and logic symbols with
 * their pins, wires with bends and junctions (all from diagram-editor.js), plus what a schematic needs on top:
 * reference designators (R1, C2, U3 ...) in the IEC / IEEE style or the GOST style, automatic numbering and
 * renumbering, component values, and starting circuits.
 *
 *   import SchematicEditor from "@openlibsdev/schematic-editor";
 *   const p = SchematicEditor.createProject(), d = p.pages[0].diagram;
 *   const r = SchematicEditor.addComponent(p, d, "elResistor", 40, 40);   // r.ref === "R1", r.value === "10 kΩ"
 *   SchematicEditor.renumber(p, "gost");                                  // R1, VD1, VT1 ... by position
 *
 * Everything of diagram-editor.js is here too (SchematicEditor = the diagram library + these functions), so a page
 * can use this one object for both. Components are the symbols with pins (SHAPES[type].electric); a component's
 * reference and value are its node's ref and value, drawn as its label together with its text.
 *
 * Import map:
 *   "diagram-editor"  the diagram library this one builds on (it needs "font-forge", "image-forge", "jspdf" in turn)
 *
 * License: MIT.
 *
 * Live demo:     https://openlibs.dev/en/app/schematic-editor/
 * Documentation: https://openlibs.dev/en/lib/schematic-editor/
 * Source:        https://github.com/OpenLibsDev/schematic-editor
 */
import DiagramEditor from "@openlibsdev/diagram-editor";

const APP = { name: "Schematic-Editor", version: "1.1.0", created: "2026-11-16" };
const D = DiagramEditor;

/* ===== reference designators =====
   The letters of each symbol in the two common styles: IEC 81346 / IEEE 315 (R, C, D, Q, U ...) and GOST 2.710
   (R, C, VD, VT, DA, DD ...). null: the symbol has no reference (ground, supply, junction, label). */
const P = (iec, gost) => ({ iec: iec, gost: gost });
const PREFIX = {
    elResistor: P("R", "R"), elResistorUS: P("R", "R"), elPot: P("RV", "R"), elLdr: P("R", "R"), elThermistor: P("RT", "RK"),
    elCapacitor: P("C", "C"), elCapPolar: P("C", "C"), elCapVar: P("C", "C"),
    elInductor: P("L", "L"), elInductorCore: P("L", "L"), elTransformer: P("T", "TV"),
    elDiode: P("D", "VD"), elZener: P("D", "VD"), elPhotodiode: P("D", "VD"), elLed: P("D", "HL"),
    elNpn: P("Q", "VT"), elPnp: P("Q", "VT"), elMosfet: P("Q", "VT"), elPhototransistor: P("Q", "VT"), elThyristor: P("Q", "VS"), elTriac: P("Q", "VS"),
    elOpAmp: P("U", "DA"), elRegulator: P("U", "DA"), elOptocoupler: P("U", "U"), elIc8: P("U", "DD"), elIc14: P("U", "DD"), elIc16: P("U", "DD"),
    lgAnd: P("U", "DD"), lgNand: P("U", "DD"), lgOr: P("U", "DD"), lgNor: P("U", "DD"), lgXor: P("U", "DD"), lgXnor: P("U", "DD"), lgNot: P("U", "DD"), lgBuffer: P("U", "DD"),
    lgAndIec: P("U", "DD"), lgNandIec: P("U", "DD"), lgOrIec: P("U", "DD"), lgNorIec: P("U", "DD"), lgXorIec: P("U", "DD"), lgNotIec: P("U", "DD"), lgDff: P("U", "DD"), lgSrLatch: P("U", "DD"),
    elBattery: P("BT", "GB"), elDcSource: P("V", "G"), elAcSource: P("V", "G"), elCurrentSource: P("I", "G"),
    elSwitch: P("S", "SA"), elPushButton: P("S", "SB"), elSwitchSpdt: P("S", "SA"), elContactNO: P("K", "K"), elContactNC: P("K", "K"), elRelay: P("K", "K"), elRelayCoil: P("K", "K"),
    elLamp: P("H", "HL"), elFuse: P("F", "FU"), elCrystal: P("Y", "ZQ"), elMotor: P("M", "M"), elVoltmeter: P("PV", "PV"), elAmmeter: P("PA", "PA"),
    elSpeaker: P("LS", "BA"), elBuzzer: P("BZ", "HA"), elMicrophone: P("MK", "BM"), elAntenna: P("E", "WA"), elTerminal: P("J", "X"),
    elGround: null, elVcc: null, elJunction: null,
    scNetLabel: null, scGlobalLabel: null, scPowerArrow: null, scGndSignal: null, scGndChassis: null, scNoConnect: null, scBusEntry: null,
    lgInput: null, lgOutput: null, lgClock: P("G", "G"), elFuncGen: P("G", "G"), scProbe: null
};
/* Net labels (their text is the net name): a local label joins the wires of its page that carry the same name, a
   global label those of every page. Power symbols are global labels too; their name is their text or, when it is
   empty, the usual name of the symbol. */
const LABELS = { scNetLabel: "local", scGlobalLabel: "global" };
const POWER = { elVcc: "VCC", scPowerArrow: "VDD", elGround: "GND", scGndSignal: "GNDA", scGndChassis: "Earth" };
const NO_CONNECT = "scNoConnect", BUS_ENTRY = "scBusEntry";
const STYLES = ["iec", "gost"];
/* Values a new component starts with; the user changes them. */
const DEFAULT_VALUES = {
    elResistor: "10 kΩ", elResistorUS: "10 kΩ", elPot: "10 kΩ", elCapacitor: "100 nF", elCapPolar: "10 µF", elCapVar: "10–100 pF", elInductor: "10 µH", elInductorCore: "1 mH",
    elBattery: "9 V", elDcSource: "5 V", elAcSource: "230 V 50 Hz", elCurrentSource: "1 mA", elFuse: "1 A", elCrystal: "16 MHz", elLed: "red", elZener: "5.1 V",
    lgClock: "1 Hz", elFuncGen: "sine 1 V 1 kHz", elNpn: "BC547", elPnp: "BC557", elMosfet: "2N7000", elOpAmp: "LM358", elRegulator: "7805", elDiode: "1N4148", elRelay: "12 V", elRelayCoil: "12 V", elLamp: "12 V"
};
function isComponent(n) { return !!(n && PREFIX[n.type]); }
function refPrefix(type, style) { const p = PREFIX[type]; return p ? p[style === "gost" ? "gost" : "iec"] : null; }
const REF = /^([A-Z]+)(\d+)$/;
/* All diagrams of a project (or one diagram, or a list). */
function diagramsOf(x) { return Array.isArray(x) ? x : x && x.pages ? x.pages.map((p) => p.diagram) : x && x.nodes ? [x] : []; }
/* The next free number for a prefix in the whole project: R1, R2 ... (gaps are not refilled: the highest + 1). */
function nextRef(x, prefix) {
    let max = 0;
    diagramsOf(x).forEach((d) => d.nodes.forEach((n) => { const m = REF.exec(n.ref || ""); if (m && m[1] === prefix) max = Math.max(max, +m[2]); }));
    return prefix + (max + 1);
}
/* The designation style of a project: the one its first page says (page.refStyle), "iec" by default. */
function styleOf(x) { const ds = diagramsOf(x); return ds.length && ds[0].page.refStyle === "gost" ? "gost" : "iec"; }
function setStyle(x, style) { styleHint = style === "gost" ? "gost" : "iec"; diagramsOf(x).forEach((d) => { d.page.refStyle = styleHint; }); }
/* Gives a component a reference (and a default value when it has none). */
function assignRef(x, n, style) {
    const pre = refPrefix(n.type, style || styleOf(x)); if (!pre) return n;
    n.ref = nextRef(x, pre);
    if (!n.value && DEFAULT_VALUES[n.type]) n.value = DEFAULT_VALUES[n.type];
    return n;
}
/* Adds a component to a diagram of the project with its reference and default value. */
function addComponent(x, d, type, px, py, props) {
    let slot = null;
    if (SYMBOLS[type] && SYMBOLS[type].unitOf && !(props && props.ref)) { slot = freeUnit(x, type); type = SYMBOLS[type].unitOf + "/" + slot.unit; }   // a unit: into the first package with room
    const n = D.addNode(d, type, px, py, props);
    if (slot && slot.ref) { n.ref = slot.ref; if (!(props && props.value)) n.value = slot.from.value; if (slot.from.fields) n.fields = Object.assign({}, slot.from.fields); }
    else if (isComponent(n) && !(props && props.ref)) assignRef(x, n);
    if (POWER[type] && !n.text) n.text = POWER[type];
    if (type === "scProbe" && !n.text) { let k = 1; const used = {}; diagramsOf(x).forEach((dg) => dg.nodes.forEach((m) => { if (m.type === "scProbe") used[m.text] = true; })); while (used["CH" + k]) k++; n.text = "CH" + k; }   // CH1, CH2 …
    if (LABELS[type] && !n.text) n.text = nextLabel(x);
    return n;
}
/* A name for a new net label: NET1, NET2 ... (the first one not used by a label of the project). */
function nextLabel(x) {
    const used = {}; diagramsOf(x).forEach((d) => d.nodes.forEach((n) => { if (LABELS[n.type]) used[n.text.trim()] = true; }));
    let i = 1; while (used["NET" + i]) i++;
    return "NET" + i;
}
/* Gives new references to the given nodes (pasted or duplicated copies keep their prefix, get the next numbers). */
function refreshRefs(x, d, ids) {
    const style = styleOf(x), list = d.nodes.filter((n) => ids.indexOf(n.id) >= 0 && isComponent(n) && refPrefix(n.type, style));
    list.forEach((n) => { n.ref = ""; });
    list.forEach((n) => {
        const s = SYMBOLS[n.type];
        if (s && s.unitOf) { const slot = freeUnit(x, n.type); setUnitType(n, s.unitOf + "/" + slot.unit); if (slot.ref) { n.ref = slot.ref; return; } }   // a copied unit: the next free unit of a package
        n.ref = nextRef(x, refPrefix(n.type, style));
    });
}
/* Renumbers every component of the project in the given style (and makes it the project's style): page by page,
   then top to bottom, left to right (rows of 40 px), each prefix from 1. Returns the number of components. */
function renumber(x, style) {
    style = style || styleOf(x); setStyle(x, style);
    const count = {}, pack = {}; let total = 0;
    diagramsOf(x).forEach((d) => {
        d.nodes.filter(isComponent).filter((n) => refPrefix(n.type, style))
            .sort((a, b) => Math.round((a.y + a.h / 2) / 40) - Math.round((b.y + b.h / 2) / 40) || (a.x - b.x))
            .forEach((n) => {
                const pre = refPrefix(n.type, style), s = SYMBOLS[n.type], key = s && s.unitOf && n.ref ? s.unitOf + "|" + n.ref : null;   // the units of a package keep one number
                if (key && pack[key]) { n.ref = pack[key]; return; }
                count[pre] = (count[pre] || 0) + 1; n.ref = pre + count[pre]; total++;
                if (key) pack[key] = n.ref;
            });
    });
    return total;
}
/* The bill of materials: one row per reference, sorted (R1, R2, R10 in number order). */
function components(x) {
    const out = [], seen = {};
    diagramsOf(x).forEach((d, page) => d.nodes.filter(isComponent).forEach((n) => {
        const s = SYMBOLS[n.type], unit = s && s.unitOf;                                // the units of a package are one part (its package type)
        if (unit && n.ref) { const k = s.unitOf + "|" + n.ref; if (seen[k]) return; seen[k] = true; }
        out.push({ ref: n.ref, type: unit ? s.unitOf : n.type, value: n.value, page: page, fields: Object.assign({}, n.fields || {}) });
    }));
    return out.sort((a, b) => cmpRef(a.ref, b.ref));
}

/* ===== nets =====
   A net is everything that is electrically one point: pins joined by wires, junctions (all pins of a symbol that lie
   in one point are one), pins and wire ends that touch, a free wire end lying on another wire, and the wires of
   labels with the same name (local labels on their page, global labels and power symbols on all pages). A bus
   (edge.bus) is a drawing of a bundle: it joins nothing itself, its signals are joined by their labels. */
function labelName(n) { return POWER[n.type] ? (n.text.trim() || POWER[n.type]) : n.text.trim(); }
function nets(x) {
    const ds = diagramsOf(x), parent = {};
    const add = (k) => { if (!(k in parent)) parent[k] = k; return k; };
    const root = (k) => { add(k); while (parent[k] !== k) { parent[k] = parent[parent[k]]; k = parent[k]; } return k; };
    const join = (a, b) => { a = root(a); b = root(b); if (a !== b) parent[a] = b; };
    const pinKey = (pi, id, i) => pi + ":" + id + ":" + i;
    const terms = {}, wires = [], frees = [], linked = {};
    ds.forEach((d, pi) => {
        const spot = {}, at = (p) => pi + "@" + Math.round(p.x * 2) / 2 + "," + Math.round(p.y * 2) / 2;
        const touch = (k, p) => { const s = at(p); if (spot[s]) { join(spot[s], k); linked[k] = linked[spot[s]] = true; } else spot[s] = add(k); };
        d.nodes.forEach((n) => {
            if (!D.SHAPES[n.type].pins) return;
            const sp = SYMBOLS[n.type];
            D.pins(n).forEach((p, i) => {
                const k = add(pinKey(pi, n.id, i)), hid = sp && sp.pins[i] && sp.pins[i].global; terms[k] = { page: pi, node: n, pin: i, x: p.x, y: p.y, global: hid || "" };
                if (hid) { join(k, "global:" + hid); linked[k] = true; } else touch(k, p);                  // a hidden power pin (an imported symbol) is on the net of its name, wherever it lies
            });
            if (LABELS[n.type] && n.text.trim()) join(pinKey(pi, n.id, 0), LABELS[n.type] === "local" ? pi + ":label:" + n.text.trim() : "global:" + n.text.trim());
            if (POWER[n.type]) join(pinKey(pi, n.id, 0), "global:" + labelName(n));
        });
        const own = [];
        d.edges.forEach((e) => {
            if (e.bus) return;
            const ends = D.edgeEnds(d, e), r = D.route(d, e); if (!ends || !r) return;
            const wk = add(pi + ":wire:" + e.id), w = { page: pi, edge: e, key: wk, points: r.points };
            if (!(e.kind === "curved" && !(e.points && e.points.length))) r.points.slice(1, -1).forEach((p) => touch(wk, p));   // a bend is a joint too (as in KiCad)
            [["from", ends[0]], ["to", ends[1]]].forEach((s) => {
                const v = e[s[0]], end = s[1];
                if (typeof v !== "string") { const fk = add(pi + ":free:" + e.id + ":" + s[0]); join(wk, fk); touch(fk, end.p); frees.push({ page: pi, edge: e, which: s[0], key: fk, x: end.p.x, y: end.p.y, wire: w }); }
                else if (end.pin != null) { join(wk, pinKey(pi, v, end.pin)); linked[pinKey(pi, v, end.pin)] = true; }
                else join(wk, pi + ":shape:" + v);
            });
            wires.push(w); own.push(w);
        });
        frees.filter((f) => f.page === pi).forEach((f) => own.forEach((o) => {            // a free end on the middle of another wire joins it
            if (o === f.wire) return;
            for (let j = 1; j < o.points.length; j++) if (D.distToSegment(f, o.points[j - 1], o.points[j]) < 0.6) { join(f.key, o.key); f.onWire = true; break; }
        }));
    });
    // gather the groups
    const groups = {}, get = (k) => { const r = root(k); return groups[r] || (groups[r] = { pins: [], wires: [], labels: [], power: [], nc: [] }); };
    const seen = {}, samePoint = (tm) => { const s2 = tm.page + ":" + tm.node.id + "@" + tm.x + "," + tm.y; if (seen[s2]) return true; seen[s2] = true; return false; };   // a terminal's four pins in one point: one pin
    Object.keys(terms).forEach((k) => {
        const tm = terms[k], n = tm.node, g = get(k);
        if (LABELS[n.type]) g.labels.push({ page: tm.page, node: n.id, name: n.text.trim(), scope: LABELS[n.type], linked: !!linked[k], x: tm.x, y: tm.y });
        else if (POWER[n.type]) g.power.push({ page: tm.page, node: n.id, name: labelName(n), linked: !!linked[k], x: tm.x, y: tm.y });
        else if (n.type === NO_CONNECT) g.nc.push({ page: tm.page, node: n.id, x: tm.x, y: tm.y });
        else if (n.type !== BUS_ENTRY && n.type !== "elJunction" && (tm.global || !samePoint(tm))) g.pins.push({ page: tm.page, node: n.id, pin: tm.pin, number: SYMBOLS[n.type] && SYMBOLS[n.type].pins[tm.pin] ? SYMBOLS[n.type].pins[tm.pin].num : tm.pin + 1, ref: n.ref, type: n.type, component: isComponent(n), linked: !!linked[k], x: tm.x, y: tm.y });
    });
    wires.forEach((w) => get(w.key).wires.push({ page: w.page, edge: w.edge.id }));
    const list = Object.keys(groups).map((k) => groups[k]).filter((g) => g.pins.length + g.wires.length + g.labels.length + g.power.length);
    const uniq = (a) => a.filter((v, i) => a.indexOf(v) === i).sort();
    const byRef = (a, b) => cmpRef(a.ref, b.ref) || a.number - b.number;
    let auto = 0;
    list.forEach((g) => {
        g.powerNames = uniq(g.power.map((q) => q.name).concat(g.pins.map((q) => q.global).filter(Boolean)));
        g.labelNames = uniq(g.labels.filter((q) => q.name).map((q) => q.name));
        const comp = g.pins.filter((q) => q.component && q.ref).sort(byRef);
        g.name = g.powerNames[0] || uniq(g.labels.filter((q) => q.scope === "global" && q.name).map((q) => q.name))[0] || g.labelNames[0] || "";
        g.auto = !g.name;
        g.pages = uniq(g.pins.concat(g.wires, g.labels, g.power).map((q) => q.page)).map(Number).sort((a, b) => a - b);
        g.pins.sort(byRef);
        if (g.auto) g.name = comp.length ? "Net-(" + comp[0].ref + "-" + comp[0].number + ")" : "Net-" + (++auto);
    });
    list.sort((a, b) => (a.auto - b.auto) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    const byEdge = {}, byPin = {};
    list.forEach((g, i) => { g.index = i; g.wires.forEach((w) => { byEdge[w.page + ":" + w.edge] = i; }); g.pins.concat(g.labels, g.power, g.nc).forEach((q) => { byPin[q.page + ":" + q.node + ":" + (q.pin || 0)] = i; }); });
    return { nets: list, byEdge: byEdge, byPin: byPin, frees: frees.map((f) => ({ page: f.page, edge: f.edge.id, which: f.which, x: f.x, y: f.y, joined: !!f.onWire || connectedSpot(f, terms, frees) })) };
}
/* a free wire end touches a pin or the end of another wire */
function connectedSpot(f, terms, frees) {
    const same = (q) => q.page === f.page && Math.abs(q.x - f.x) < 0.6 && Math.abs(q.y - f.y) < 0.6;
    return Object.keys(terms).some((k) => same(terms[k])) || frees.some((o) => o !== f && same(o)) || false;
}
function cmpRef(a, b) {
    const ma = REF.exec(a || "") || [0, a || "", 0], mb = REF.exec(b || "") || [0, b || "", 0];
    return ma[1] < mb[1] ? -1 : ma[1] > mb[1] ? 1 : ma[2] - mb[2];
}
/* The signals a bus name stands for: "D[0..7]" -> D0 ... D7, "A[15..8]" -> A15 ... A8, "{SDA SCL}" or "{SDA, SCL}"
   -> SDA, SCL; both together: "{D[0..3] CLK}". null when the name is not a bus name (at most 256 signals). */
function busMembers(name) {
    name = String(name || "").trim(); if (!name) return null;
    const range = (s) => {
        const m = /^([A-Za-z_][\w.+-]*)\[(\d+)\.\.(\d+)\]$/.exec(s); if (!m) return null;
        const a = +m[2], b = +m[3], out = [];
        if (Math.abs(a - b) > 255) return null;
        for (let i = a; a <= b ? i <= b : i >= b; i += a <= b ? 1 : -1) out.push(m[1] + i);
        return out;
    };
    const g = /^\{([^{}]*)\}$/.exec(name);
    if (!g) return range(name);
    let out = [];
    for (const part of g[1].split(/[\s,]+/).filter(Boolean)) out = out.concat(range(part) || (/^[A-Za-z_+~/-][\w.+~/-]*$/.test(part) ? [part] : [null]));
    if (!out.length || out.indexOf(null) >= 0 || out.length > 256) return null;
    return out;
}
/* The buses of a project: [{ page, edge, name, members, used }] (used: the members that some label names). */
function buses(x) {
    const names = {}, out = [];
    diagramsOf(x).forEach((d) => d.nodes.forEach((n) => { if (LABELS[n.type] && n.text.trim()) names[n.text.trim()] = true; }));
    diagramsOf(x).forEach((d, pi) => d.edges.forEach((e) => {
        if (!e.bus) return;
        const m = busMembers(e.text);
        out.push({ page: pi, edge: e.id, name: e.text.trim(), members: m || [], used: (m || []).filter((s) => names[s]) });
    }));
    return out;
}

/* ===== electrical rules check =====
   Returns [{ level: "error" | "warning", code, page, ids, x, y, params }], errors first. The codes (the page has a
   text for each): refDuplicate, refMissing, valueMissing, pinUnconnected, netSinglePin, ncConnected, powerShort,
   netNames, labelEmpty, labelSingle (a global label used once), labelUnconnected, wireDangling, busName; with typed pins
   (own components, library parts): outputsShorted, powerNotDriven, inputNotDriven, ncPinConnected; once some part has
   a footprint: footprintMissing for the others (not for sources and meters, which are only simulated). */
function erc(x) {
    const ds = diagramsOf(x), out = [], N = nets(x);
    const issue = (level, code, page, ids, at, params) => out.push({ level: level, code: code, page: page, ids: ids, x: at ? Math.round(at.x * 100) / 100 : null, y: at ? Math.round(at.y * 100) / 100 : null, params: params || {} });
    const mid = (n) => ({ x: n.x + n.w / 2, y: n.y + n.h / 2 });
    // references
    const refs = {};
    ds.forEach((d, pi) => d.nodes.forEach((n) => {
        if (!isComponent(n) || !refPrefix(n.type, styleOf(x))) return;
        if (!n.ref.trim()) { issue("warning", "refMissing", pi, [n.id], mid(n), { part: n.type }); return; }
        (refs[n.ref] || (refs[n.ref] = [])).push({ page: pi, n: n });
        if (!n.value.trim() && DEFAULT_VALUES[n.type]) issue("warning", "valueMissing", pi, [n.id], mid(n), { ref: n.ref });
    }));
    const board = ds.map((d, pi) => d.nodes.filter((n) => isComponent(n) && !SIM_ONLY.test(n.type)).map((n) => ({ page: pi, n: n }))).reduce((a, b) => a.concat(b), []);
    if (board.some((q) => q.n.fields && q.n.fields.Footprint)) board.forEach((q) => { if (!(q.n.fields && q.n.fields.Footprint)) issue("warning", "footprintMissing", q.page, [q.n.id], mid(q.n), { ref: q.n.ref || "?" }); });
    Object.keys(refs).sort(cmpRef).forEach((r) => {
        const list = refs[r]; if (list.length < 2) return;
        const us = list.map((q) => SYMBOLS[q.n.type]);                                  // the units of one package share its reference
        if (us.every((u) => u && u.unitOf && u.unitOf === us[0].unitOf) && us.map((u) => u.unit).filter((v, i, a) => a.indexOf(v) === i).length === us.length) return;
        issue("error", "refDuplicate", list[0].page, list.filter((q) => q.page === list[0].page).map((q) => q.n.id), mid(list[0].n), { ref: r, n: list.length });
    });
    Object.keys(refs).sort(cmpRef).forEach((r) => {                                    // a package whose power unit is not placed: its supply pins are in no net
        const q = refs[r][0], u = SYMBOLS[q.n.type];
        if (u && u.unitOf && u.hasPower && !refs[r].some((o) => SYMBOLS[o.n.type] && SYMBOLS[o.n.type].unitOf === u.unitOf && SYMBOLS[o.n.type].unit === "p"))
            issue("warning", "unitPower", q.page, [q.n.id], mid(q.n), { ref: r, pins: SYMBOLS[u.unitOf + "/p"].pins.map((p) => p.num).join(", ") });
    });
    // nets
    N.nets.forEach((g) => {
        const comp = g.pins.filter((q) => q.component), parts = comp.map((q) => q.page + ":" + q.node).filter((v, i, a) => a.indexOf(v) === i);
        const named = g.labels.length + g.power.length > 0;
        if (g.nc.length) {
            if (parts.length > 1 || named) issue("warning", "ncConnected", g.nc[0].page, [g.nc[0].node], g.nc[0], { net: g.name });
        } else if (parts.length === 1 && !named) {
            const others = g.pins.filter((q) => !q.component || (q.page + ":" + q.node) !== parts[0]);
            const q = comp[0];
            if (!others.length && comp.length === 1 && pinType(q.type, q.pin) !== "nc") {
                if (g.wires.length) issue("warning", "netSinglePin", q.page, [q.node].concat(g.wires.filter((w) => w.page === q.page).map((w) => w.edge)), q, { ref: q.ref, pin: q.number, net: g.name });
                else issue("warning", "pinUnconnected", q.page, [q.node], q, { ref: q.ref, pin: q.number });
            }
        }
        // pin types of own components and library parts (KiCad's pin-type rules, simplified)
        const typed = g.pins.map((q) => ({ q: q, t: pinType(q.type, q.pin) })).filter((z) => z.t), uniq = (a) => a.filter((v, i) => a.indexOf(v) === i);
        if (typed.length) {
            const outs = typed.filter((z) => z.t === "output" || z.t === "power_out");
            if (uniq(outs.map((z) => z.q.page + ":" + z.q.node)).length > 1)
                issue("error", "outputsShorted", outs[0].q.page, outs.filter((z) => z.q.page === outs[0].q.page).map((z) => z.q.node), outs[0].q, { net: g.name, pins: outs.map((z) => z.q.ref + "." + z.q.number).join(", ") });
            const driven = g.power.length > 0 || g.pins.some((q) => pinType(q.type, q.pin) === "power_out" || /^(elBattery|elDcSource|elAcSource|elCurrentSource|elRegulator)$/.test(q.type));
            typed.filter((z) => z.t === "power_in").forEach((z) => { if (!driven) issue("warning", "powerNotDriven", z.q.page, [z.q.node], z.q, { ref: z.q.ref, pin: z.q.number, net: g.name }); });
            const drivers = g.power.length + g.pins.filter((q) => { const t = pinType(q.type, q.pin); return q.component && t !== "input" && t !== "nc"; }).length;
            typed.filter((z) => z.t === "input").forEach((z) => { if (!drivers && (g.wires.length || g.labels.length)) issue("warning", "inputNotDriven", z.q.page, [z.q.node], z.q, { ref: z.q.ref, pin: z.q.number, net: g.name }); });
            typed.filter((z) => z.t === "nc").forEach((z) => { if (g.wires.length || g.pins.length > 1 || named) issue("warning", "ncPinConnected", z.q.page, [z.q.node], z.q, { ref: z.q.ref, pin: z.q.number }); });
        }
        if (g.powerNames.length > 1) issue("error", "powerShort", g.power[0].page, g.power.filter((q) => q.page === g.power[0].page).map((q) => q.node), g.power[0], { names: g.powerNames.join(", ") });
        if (g.labelNames.length > 1) issue("warning", "netNames", g.labels[0].page, g.labels.filter((q) => q.page === g.labels[0].page).map((q) => q.node), g.labels[0], { names: g.labelNames.join(", ") });
        g.labels.concat(g.power).forEach((q) => { if (!q.linked) issue("warning", "labelUnconnected", q.page, [q.node], q, { name: q.name }); });   // attached to nothing
    });
    // labels: empty, used once
    const local = {}, global = {};
    ds.forEach((d, pi) => d.nodes.forEach((n) => {
        if (LABELS[n.type]) {
            const nm = n.text.trim();
            if (!nm) { issue("error", "labelEmpty", pi, [n.id], mid(n), {}); return; }
            const bag = LABELS[n.type] === "local" ? (local[pi + ":" + nm] || (local[pi + ":" + nm] = [])) : (global[nm] || (global[nm] = []));
            bag.push({ page: pi, n: n });
        } else if (POWER[n.type]) (global[labelName(n)] || (global[labelName(n)] = [])).push({ page: pi, n: n, power: true });
    }));
    const busNames = {}; buses(x).forEach((b) => b.members.forEach((m) => { busNames[m] = true; }));
    Object.keys(local).concat(Object.keys(global)).forEach((k) => {
        const bag = local[k] || global[k];
        if (bag.length !== 1 || bag[0].power || local[k]) return;                       // a lone local label just names its net (as in KiCad); a lone global label joins nothing
        const nm = bag[0].n.text.trim(); if (busNames[nm]) return;                         // a bus member: its other end may be drawn later
        issue("warning", "labelSingle", bag[0].page, [bag[0].n.id], mid(bag[0].n), { name: nm });
    });
    // wires: a free end that touches nothing
    N.frees.forEach((f) => { if (!f.joined) issue("warning", "wireDangling", f.page, [f.edge], f, {}); });
    // buses
    buses(x).forEach((b) => { if (!b.members.length) issue("warning", "busName", b.page, [b.edge], null, { name: b.name }); });
    const rank = { error: 0, warning: 1 };
    return out.sort((a, b) => rank[a.level] - rank[b.level] || a.page - b.page);
}

/* ===== netlists and the grouped parts list =====
   SPICE: each component as its SPICE element (R, C, L, D, Q, M, V, I) with the nets in SPICE's pin order and its value
   in SPICE notation (10 kΩ -> 10k, 1 MΩ -> 1Meg, 100 nF -> 100n); a part without a SPICE element (op amp, chip, gate,
   switch ...) becomes a subcircuit call X<ref> <nets in pin order> <model>, whose model the simulator needs from a
   library. The ground net (GND) is node 0. KiCad: an S-expression netlist (version E) with a KiCad library symbol for
   each part and KiCad's pin numbers (a diode's cathode is pin 1), for Pcbnew or another tool; footprints are left
   empty. */
const SPICE = {
    elResistor: ["R", [0, 1]], elResistorUS: ["R", [0, 1]], elLdr: ["R", [0, 1]], elThermistor: ["R", [0, 1]],
    elCapacitor: ["C", [0, 1]], elCapPolar: ["C", [0, 1]], elCapVar: ["C", [0, 1]], elInductor: ["L", [0, 1]], elInductorCore: ["L", [0, 1]],
    elDiode: ["D", [0, 1], "D"], elZener: ["D", [0, 1], "DZ"], elLed: ["D", [0, 1], "LED"], elPhotodiode: ["D", [0, 1], "DPHOTO"],
    elNpn: ["Q", [1, 0, 2], "NPN"], elPnp: ["Q", [1, 0, 2], "PNP"], elMosfet: ["M", [1, 0, 2, 2], "NMOS"],
    elBattery: ["V", [0, 1], "DC"], elDcSource: ["V", [0, 1], "DC"], elAcSource: ["V", [0, 1], "SIN"], elCurrentSource: ["I", [0, 1], "DC"], elAmmeter: ["V", [0, 1], "AMMETER"],
    elOpAmp: ["X", [1, 0, 2]]
};
/* [library:symbol, KiCad pin number of each of our pins] */
const KICAD = {
    elResistor: ["Device:R", [1, 2]], elResistorUS: ["Device:R_US", [1, 2]], elPot: ["Device:R_Potentiometer", [1, 3, 2]], elLdr: ["Device:R_Photo", [1, 2]], elThermistor: ["Device:Thermistor", [1, 2]],
    elCapacitor: ["Device:C", [1, 2]], elCapPolar: ["Device:C_Polarized", [1, 2]], elCapVar: ["Device:C_Variable", [1, 2]], elInductor: ["Device:L", [1, 2]], elInductorCore: ["Device:L_Iron", [1, 2]],
    elDiode: ["Device:D", [2, 1]], elZener: ["Device:D_Zener", [2, 1]], elLed: ["Device:LED", [2, 1]], elPhotodiode: ["Device:D_Photo", [2, 1]],
    elNpn: ["Device:Q_NPN_BCE", [1, 2, 3]], elPnp: ["Device:Q_PNP_BCE", [1, 2, 3]], elMosfet: ["Device:Q_NMOS_GDS", [1, 2, 3]], elPhototransistor: ["Device:Q_Photo_NPN_CE", [1, 2]],
    elThyristor: ["Device:Q_SCR_AKG", [1, 2, 3]], elTriac: ["Device:Q_Triac_A1A2G", [1, 2, 3]],
    elBattery: ["Device:Battery", [1, 2]], elDcSource: ["Simulation_SPICE:VDC", [1, 2]], elAcSource: ["Simulation_SPICE:VSIN", [1, 2]], elFuncGen: ["Simulation_SPICE:VPULSE", [1, 2]], elCurrentSource: ["Simulation_SPICE:IDC", [1, 2]],
    elSwitch: ["Switch:SW_SPST", [1, 2]], elPushButton: ["Switch:SW_Push", [1, 2]], elSwitchSpdt: ["Switch:SW_SPDT", [2, 1, 3]], elContactNO: ["Switch:SW_SPST", [1, 2]], elContactNC: ["Switch:SW_SPST", [1, 2]],
    elLamp: ["Device:Lamp", [1, 2]], elFuse: ["Device:Fuse", [1, 2]], elCrystal: ["Device:Crystal", [1, 2]], elMotor: ["Motor:Motor_DC", [1, 2]],
    elSpeaker: ["Device:Speaker", [1, 2]], elBuzzer: ["Device:Buzzer", [1, 2]], elMicrophone: ["Device:Microphone", [1, 2]], elAntenna: ["Device:Antenna", [1]],
    elTransformer: ["Device:Transformer_1P_1S", [1, 2, 3, 4]], elOpAmp: ["Amplifier_Operational:LM358", [2, 3, 1]], elRegulator: ["Regulator_Linear:L7805", [1, 3, 2]],
    elOptocoupler: ["Isolator:PC817", [1, 2, 4, 3]], elTerminal: ["Connector:Conn_01x01", [1, 1, 1, 1]], elRelayCoil: ["Device:L", [1, 2]]
};
/* "10 kΩ" -> "10k", "4.7 µF" -> "4.7u", "1 MΩ" -> "1Meg" (SPICE's M is milli), "16 MHz" -> "16Meg"; null when it does not start with a number */
function spiceValue(v) {
    const r = /^([0-9]+(?:[.,][0-9]+)?)\s*([pnuµmkKMG]?)(?:Ω|ohm|F|H|V|A|Hz|W)?(?=\s|$|[^\w])/.exec(String(v || "").trim());
    if (!r) return null;
    return r[1].replace(",", ".") + { "": "", p: "p", n: "n", u: "u", "µ": "u", m: "m", k: "k", K: "k", M: "Meg", G: "G" }[r[2]];
}
/* a part number that can name a model (BC547, 1N4148, 7805; not "red" or "12 V"), else the symbol's own name (LAMP, LED) */
function modelName(n, fallback) {
    const v = n.value.trim();
    return /^[A-Za-z0-9_.\-]+$/.test(v) && /\d/.test(v) ? v : fallback || n.type.replace(/^(el|lg|sc)/, "").toUpperCase();
}
function spiceNode(name) { return name === "GND" || name === "0" ? "0" : name.replace(/^Net-\((.*)-(\d+)\)$/, "N_$1_$2").replace(/[^A-Za-z0-9_+\-.]/g, "_"); }
function partsWithPins(x) {
    const N = nets(x), out = [];
    diagramsOf(x).forEach((d, pi) => d.nodes.forEach((n) => {
        if (!isComponent(n) || n.type === "elTerminal") return;
        const nodes = D.pins(n).map((p, i) => { const k = N.byPin[pi + ":" + n.id + ":" + i]; return k == null ? null : N.nets[k].name; });
        out.push({ n: n, page: pi, nets: nodes });
    }));
    return { parts: out.sort((a, b) => cmpRef(a.n.ref, b.n.ref)), N: N };
}
/* The SPICE netlist (text). opts.title: the first line. */
function spiceNetlist(x, opts) {
    opts = opts || {};
    const P = partsWithPins(x), lines = ["* " + (opts.title || "Schematic-Editor netlist"), "* " + APP.name + " " + APP.version + ", GND is node 0", ""], models = {}, sub = {};
    P.parts.forEach((q) => {
        const n = q.n, us = SYMBOLS[n.type] && SYMBOLS[n.type].unitOf ? SYMBOLS[n.type] : null; if (us && us.unit === "p") return;
        const ref = (n.ref || "?") + unitTag(n.type, "iec"), m = SPICE[like(n.type)], node = (i) => (q.nets[i] ? spiceNode(q.nets[i]) : "NC_" + ref + "_" + (i + 1));
        if (!m || m[0] === "X") {
            const order = m ? m[1] : q.nets.map((_, i) => i), model = (SYMBOLS[n.type] && SYMBOLS[n.type].subckt) || modelName(n);
            lines.push((ref[0] === "X" ? "" : "X") + ref + " " + order.map(node).join(" ") + " " + model); sub[model] = n.type; return;
        }
        const name = (ref[0] === m[0] ? "" : m[0]) + ref, nodes = m[1].map(node).join(" "), sv = spiceValue(n.value);
        let tail;
        if (m[0] === "R" || m[0] === "C" || m[0] === "L") tail = sv || "1";
        else if (m[2] === "DC") tail = "DC " + (sv || "0");
        else if (m[2] === "AMMETER") tail = "DC 0";
        else if (m[2] === "SIN") {
            const v = parseFloat(String(n.value).replace(",", ".")) || 1, f = /([0-9.]+)\s*Hz/i.exec(n.value);
            tail = "SIN(0 " + Math.round(v * Math.SQRT2 * 100) / 100 + " " + (f ? f[1] : "50") + ")";
        } else { const model = modelName(n, m[2]); tail = model; models[model] = m[0] + ":" + m[2]; }
        lines.push(name + " " + nodes + " " + tail);
    });
    const ml = Object.keys(models), sl = Object.keys(sub);
    if (ml.length || sl.length) lines.push("", "* models the simulator needs (from a library, with .include or .lib):");
    ml.forEach((k) => lines.push("*   .model " + k + " " + models[k].split(":")[1]));
    sl.forEach((k) => lines.push("*   .subckt " + k + " (" + sub[k] + ")"));
    lines.push(".end", "");
    return lines.join("\n");
}
function kq(s) { return '"' + String(s == null ? "" : s).replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\r?\n/g, "\\n").replace(/\t/g, " ") + '"'; }
/* The KiCad netlist (text, S-expression, version E). opts.date: "YYYY-MM-DD". */
function kicadNetlist(x, opts) {
    opts = opts || {};
    const P = partsWithPins(x), out = ["(export (version \"E\")", "  (design (source " + kq(opts.source || "schematic") + ") (date " + kq(opts.date || "") + ") (tool " + kq(APP.name + " " + APP.version) + "))", "  (components"];
    const pinNo = (type, i) => { if (SYMBOLS[type]) return SYMBOLS[type].pins[i] ? SYMBOLS[type].pins[i].num : String(i + 1); const k = KICAD[type]; return String(k && k[1][i] != null ? k[1][i] : i + 1); };
    const libOf = (type) => (KICAD[type] ? KICAD[type][0] : SYMBOLS[type] ? SYMBOLS[type].kicad || "Schematic-Editor:" + SYMBOLS[type].name.replace(/[^\w.+-]/g, "_") : "Schematic-Editor:" + type).split(":");
    const packs = {};
    P.parts.forEach((q) => {
        const us = SYMBOLS[q.n.type]; if (us && us.unitOf) { if (packs[q.n.ref]) return; packs[q.n.ref] = true; }   // a package once
        const lib = libOf(q.n.type);
        const f = q.n.fields || {}, own = Object.keys(f).filter((k) => k !== "Footprint" && k !== "Datasheet");
        out.push("    (comp (ref " + kq(q.n.ref) + ") (value " + kq(q.n.value || "~") + ") (footprint " + kq(f.Footprint || "") + ")" + (f.Datasheet ? " (datasheet " + kq(f.Datasheet) + ")" : "") +
            (own.length ? " (fields " + own.map((k) => "(field (name " + kq(k) + ") " + kq(f[k]) + ")").join(" ") + ")" : "") + " (libsource (lib " + kq(lib[0]) + ") (part " + kq(lib[1]) + ") (description \"\")))");
    });
    out.push("  )", "  (nets");
    P.N.nets.forEach((g, i) => {
        const pins = g.pins.filter((p) => p.component && p.ref), nodes = pins.map((p) => "(node (ref " + kq(p.ref) + ") (pin " + kq(pinNo(p.type, p.pin)) + "))");
        if (!nodes.length) return;
        const name = g.auto ? "Net-(" + pins[0].ref + "-Pad" + pinNo(pins[0].type, pins[0].pin) + ")" : g.name;   // KiCad's own way, with its pin numbers
        out.push("    (net (code " + kq(i + 1) + ") (name " + kq(name) + ")", "      " + nodes.join("\n      ") + ")");
    });
    out.push("  )", ")", "");
    return out.join("\n");
}
/* The parts list with equal parts together: [{ refs: ["R1", "R2"], type, value, qty }], by the first reference. */
function bomGrouped(x) {
    const groups = {}, out = [];
    components(x).forEach((c) => {
        const k = c.type + "\u0000" + c.value.trim() + "\u0000" + JSON.stringify(Object.keys(c.fields).sort().map((f) => [f, c.fields[f]]));   // equal fields too
        if (!groups[k]) { groups[k] = { refs: [], type: c.type, value: c.value.trim(), qty: 0, fields: c.fields }; out.push(groups[k]); }
        groups[k].refs.push(c.ref); groups[k].qty++;
    });
    return out;
}

/* ===== fields =====
   node.fields: name -> text. Four names have a meaning (KiCad's): Footprint (the land pattern, "Library:Footprint"),
   Datasheet (an address), Manufacturer, MPN (the manufacturer's part number); any other name is the user's own. They go
   into the parts list and the KiCad netlist, so a board can be laid out in KiCad from it. */
const FIELDS = ["Footprint", "Datasheet", "Manufacturer", "MPN"];
/* the columns of a parts list: the four, then the own field names in use (in order of first use) */
function fieldColumns(x) {
    const own = []; components(x).forEach((c) => Object.keys(c.fields).forEach((f) => { if (FIELDS.indexOf(f) < 0 && own.indexOf(f) < 0) own.push(f); }));
    return FIELDS.concat(own);
}
const FP = { r: ["Resistor_THT:R_Axial_DIN0207_L6.3mm_D2.5mm_P10.16mm_Horizontal", "Resistor_SMD:R_0805_2012Metric", "Resistor_SMD:R_0603_1608Metric"],
    c: ["Capacitor_THT:C_Disc_D5.0mm_W2.5mm_P5.00mm", "Capacitor_SMD:C_0805_2012Metric", "Capacitor_SMD:C_0603_1608Metric"],
    cp: ["Capacitor_THT:CP_Radial_D5.0mm_P2.00mm", "Capacitor_THT:CP_Radial_D8.0mm_P3.50mm", "Capacitor_SMD:CP_Elec_6.3x5.4"],
    l: ["Inductor_THT:L_Axial_L5.3mm_D2.2mm_P10.16mm_Horizontal_Vishay_IM-1", "Inductor_SMD:L_0805_2012Metric"],
    d: ["Diode_THT:D_DO-35_SOD27_P7.62mm_Horizontal", "Diode_THT:D_DO-41_SOD81_P10.16mm_Horizontal", "Diode_SMD:D_SOD-123", "Diode_SMD:D_SMA"],
    led: ["LED_THT:LED_D5.0mm", "LED_THT:LED_D3.0mm", "LED_SMD:LED_0805_2012Metric"],
    to92: ["Package_TO_SOT_THT:TO-92_Inline", "Package_TO_SOT_SMD:SOT-23"], to220: ["Package_TO_SOT_THT:TO-220-3_Vertical", "Package_TO_SOT_SMD:TO-252-2"],
    dip8: ["Package_DIP:DIP-8_W7.62mm", "Package_SO:SOIC-8_3.9x4.9mm_P1.27mm"], dip14: ["Package_DIP:DIP-14_W7.62mm", "Package_SO:SOIC-14_3.9x8.7mm_P1.27mm"],
    dip16: ["Package_DIP:DIP-16_W7.62mm", "Package_SO:SOIC-16_3.9x9.9mm_P1.27mm"], xtal: ["Crystal:Crystal_HC49-4H_Vertical", "Crystal:Crystal_SMD_3225-4Pin_3.2x2.5mm"],
    sw: ["Button_Switch_THT:SW_PUSH_6mm", "Button_Switch_THT:SW_Slide_1P2T_CK_OS102011MS2Q"], fuse: ["Fuse:Fuseholder_Cylinder-5x20mm_Stelvio-Kontek_PTF78_Horizontal_Open", "Fuse:Fuse_1206_3216Metric"],
    bat: ["Battery:BatteryHolder_Keystone_2460_1xAA", "Connector_PinHeader_2.54mm:PinHeader_1x02_P2.54mm_Vertical"], buz: ["Buzzer_Beeper:Buzzer_12x9.5RM7.6"],
    pot: ["Potentiometer_THT:Potentiometer_Bourns_3296W_Vertical", "Potentiometer_THT:Potentiometer_Alps_RK09K_Single_Vertical"],
    relay: ["Relay_THT:Relay_SPDT_SANYOU_SRD_Series_Form_C"], opto: ["Package_DIP:DIP-4_W7.62mm"], conn: (n) => ["Connector_PinHeader_2.54mm:PinHeader_1x" + String(n).padStart(2, "0") + "_P2.54mm_Vertical",
        "Connector_JST:JST_XH_B" + n + "B-XH-A_1x" + String(n).padStart(2, "0") + "_P2.50mm_Vertical"] };
const FP_OF = { elResistor: FP.r, elResistorUS: FP.r, elLdr: FP.r, elThermistor: FP.r, elPot: FP.pot, elCapacitor: FP.c, elCapVar: FP.c, elCapPolar: FP.cp, elInductor: FP.l, elInductorCore: FP.l,
    elDiode: FP.d, elZener: FP.d, elPhotodiode: FP.d, elLed: FP.led, elNpn: FP.to92, elPnp: FP.to92, elMosfet: FP.to92.concat(FP.to220), elPhototransistor: FP.to92, elThyristor: FP.to92.concat(FP.to220),
    elTriac: FP.to220, elRegulator: FP.to220, elOpAmp: FP.dip8, elIc8: FP.dip8, elIc14: FP.dip14, elIc16: FP.dip16, elCrystal: FP.xtal, elSwitch: FP.sw, elPushButton: FP.sw, elSwitchSpdt: FP.sw,
    elFuse: FP.fuse, elBattery: FP.bat, elBuzzer: FP.buz, elRelay: FP.relay, elOptocoupler: FP.opto, elTerminal: FP.conn(1),
    "part:NE555": FP.dip8, "part:LM317": FP.to220, "part:74HC00": FP.dip14, "part:74HC04": FP.dip14, "part:ATtiny85": FP.dip8,
    "part:CONN2": FP.conn(2), "part:CONN3": FP.conn(3), "part:CONN4": FP.conn(4), "part:CONN6": FP.conn(6), "part:CONN8": FP.conn(8),
    "part:CONN2x5": ["Connector_PinHeader_2.54mm:PinHeader_2x05_P2.54mm_Vertical", "Connector_IDC:IDC-Header_2x05_P2.54mm_Vertical"] };
/* footprints that suit a part (KiCad's standard library names); the first is a sensible start */
const packageType = (type) => (SYMBOLS[type] && SYMBOLS[type].unitOf) || type;
function footprintsFor(type) {
    if (FP_OF[like(type)]) return FP_OF[like(type)].slice();                           // a part drawn as a standard symbol: that symbol's footprints
    const s = SYMBOLS[packageType(type)]; if (!s) return [];
    const n = s.pins.length; return n <= 1 ? FP.conn(1) : [n <= 8 ? FP.dip8[0] : n <= 14 ? FP.dip14[0] : FP.dip16[0], "Package_DIP:DIP-" + (n + n % 2) + "_W7.62mm"].filter((v, i, a) => a.indexOf(v) === i);
}
/* sets a field on every component of a type (and value, when given); returns how many changed */
function setFieldAll(x, type, value, name, text) {
    let k = 0;
    diagramsOf(x).forEach((d) => d.nodes.forEach((n) => {
        if (packageType(n.type) !== packageType(type) || (value != null && n.value.trim() !== value.trim())) return;   // every unit of the packages too
        const f = Object.assign({}, n.fields || {}); if (text) f[name] = text; else delete f[name];
        n.fields = f; if (!Object.keys(f).length) delete n.fields; k++;
    }));
    return k;
}
/* parts that are only there to be simulated (no part on a board): sources, meters */
const SIM_ONLY = /^(elDcSource|elAcSource|elCurrentSource|elVoltmeter|elAmmeter|elFuncGen)$/;

/* ===== simulation =====
   simNetlist(project, analysis) writes the netlist ngspice runs (the page runs it in a worker, see
   schematic-editor_sim.js): every net a node (n1, n2 ...; the ground net node 0), every component an element with a
   built-in typical model (ours, MIT: no manufacturer's model is included) unless the project's own models
   (project.extra.sim.models: .model / .subckt text) define the name its value gives. Switches follow their
   position (node.closed), a relay's contact follows the voltage on its coil, a transformer is two coupled coils.
   Parts with no model are left out and reported. readSim(result, built) turns ngspice's vectors back into nets.
   analysis: { kind: "op" } | { kind: "tran", stop } | { kind: "ac", start, stop, points } | { kind: "dc", source, from, to, step }
   (numbers as SPICE numbers: "10m", "1Meg", "0.5"). */
const SIM_VT = 0.025852;
const LED_VF = { red: 1.8, orange: 1.9, amber: 1.95, yellow: 2.0, green: 2.1, blue: 3.0, white: 3.0, uv: 3.3, ir: 1.3, infrared: 1.3 };
const SIM_MODELS = {
    D_GEN: ".model D_GEN D(IS=2.5n N=1.75 RS=0.6 CJO=4p M=0.35 TT=10n BV=100 IBV=0.1u)",
    D_RECT: ".model D_RECT D(IS=14n N=1.98 RS=0.03 CJO=25p M=0.45 TT=5u BV=1000 IBV=5u)",
    Q_NPN: ".model Q_NPN NPN(IS=10f BF=250 VAF=80 IKF=0.1 BR=5 RB=10 RC=1 CJE=12p CJC=5p TF=0.4n TR=50n)",
    Q_PNP: ".model Q_PNP PNP(IS=10f BF=200 VAF=60 IKF=0.1 BR=5 RB=10 RC=1 CJE=12p CJC=8p TF=0.5n TR=50n)",
    M_NMOS: ".model M_NMOS NMOS(LEVEL=1 VTO=2 KP=0.1 LAMBDA=0.01 RD=1 RS=0.5 CBD=20p CBS=20p)",
    OPAMP_IDEAL: ".subckt OPAMP_IDEAL inp inn out\nRin inp inn 10Meg\nE1 x 0 inp inn 100k\nRo x out 10\n.ends OPAMP_IDEAL",
    // LM317: 1.25 V between OUT and ADJ while the input is 2 V higher; the load current is drawn from the input
    LM317: ".subckt LM317 vi vo adj\nRq vi adj 10Meg\nB1 x 0 V=V(adj)+min(1.25, max(0, V(vi)-V(adj)-2))\nVs x y 0\nRo y vo 0.05\nF1 vi 0 Vs 1\nIadj adj 0 50u\n.ends LM317"
};
const SOURCE_TYPES = ["elBattery", "elDcSource", "elAcSource", "elCurrentSource", "elFuncGen"];
const SIM_RAW = /^\s*(PULSE|SIN|PWL|EXP|SFFM|AM)\s*\(/i;
/* A function generator's value -> its SPICE source: "sine 1 V 1 kHz" (amplitude), "square 5 V 1 kHz" (0 … 5 V; "±5 V"
   swings both ways, starting from the middle: a repeated PWL), "triangle 2 V 100 Hz", "saw 3 V 50 Hz", "pulse 5 V 10 kHz 20%" (the duty; square: 50 %), an
   offset "dc 2 V"; or a SPICE waveform as it is. Returns { spice, wave, amp, freq } (spice: null when it is not one). */
function genWave(value) {
    const v = String(value || "").trim(); if (SIM_RAW.test(v)) return { spice: v, wave: "raw" };
    const low = v.toLowerCase(), wave = /squ|sq\b|rect|meander/.test(low) ? "square" : /tri/.test(low) ? "triangle" : /saw|ramp/.test(low) ? "saw" : /puls/.test(low) ? "pulse" : "sine";
    const num = (re, def) => { const m = re.exec(v); if (!m) return def; const s = spiceNumber(m[1] + (m[2] || "")); return s ? s.value : def; };
    const both = /[±]|\+-|\+\/-/.test(v), amp = Math.abs(num(/(?:^|[\s±+\-/])(\d+(?:[.,]\d+)?)\s*(m|k)?\s*V(?:pp|p)?\b/i, 1)), freq = Math.max(1e-3, num(/(\d+(?:[.,]\d+)?)\s*(k|M|G|m)?\s*Hz/i, 1000));
    const dcM = /dc\s*(-?\d+(?:[.,]\d+)?)\s*(m)?\s*V/i.exec(v), dc = dcM ? (spiceNumber(dcM[1] + (dcM[2] || "")) || { value: 0 }).value : 0;
    const duty = Math.min(0.99, Math.max(0.01, (/(\d+(?:[.,]\d+)?)\s*%/.exec(v) ? parseFloat(/(\d+(?:[.,]\d+)?)\s*%/.exec(v)[1].replace(",", ".")) : wave === "pulse" ? 20 : 50) / 100));
    const T = 1 / freq, g = (x) => Number(x.toPrecision(6)), edge = g(Math.min(T / 1000, 1e-6)), lo = g(dc + (both ? -amp : 0)), hi = g(dc + amp);
    let spice;
    const pwl = (pts, from) => "PWL(" + pts.map((q) => g(q[0]) + " " + g(q[1])).join(" ") + ") r=" + g(from);   // repeats from the time "from"
    if (both && wave !== "sine") {                                                      // ±: it starts from the middle, as a generator just switched on (no jump at t = 0)
        const A = amp, m = dc, hi2 = T * duty;
        if (wave === "triangle") spice = pwl([[0, m], [T / 4, m + A], [3 * T / 4, m - A], [5 * T / 4, m + A]], T / 4);
        else if (wave === "saw") spice = pwl([[0, m], [T / 2, m + A], [T / 2 + edge, m - A], [3 * T / 2, m + A]], T / 2);
        else spice = pwl([[0, m], [edge, m + A], [hi2, m + A], [hi2 + edge, m - A], [T, m - A], [T + edge, m + A]], edge);
        return { spice: spice, wave: wave, amp: amp, freq: freq };
    }
    if (wave === "sine") spice = "SIN(" + g(dc) + " " + g(amp) + " " + g(freq) + ")";
    else if (wave === "triangle") spice = "PULSE(" + lo + " " + hi + " 0 " + g(T / 2) + " " + g(T / 2) + " " + edge + " " + g(T) + ")";
    else if (wave === "saw") spice = "PULSE(" + lo + " " + hi + " 0 " + g(T - 2 * edge) + " " + edge + " " + edge + " " + g(T) + ")";
    else spice = "PULSE(" + lo + " " + hi + " 0 " + edge + " " + edge + " " + g(T * duty - edge) + " " + g(T) + ")";
    return { spice: spice, wave: wave, amp: amp, freq: freq };
}
/* a number written the SPICE way or with units: "10m", "10 ms", "1Meg", "1 MHz", "4.7k", "2,2" -> { text, value } or null
   (an upper-case M is mega, a lower-case m milli, as on the parts) */
function spiceNumber(t) {
    const m = /^\s*([+-]?[0-9]*[.,]?[0-9]+(?:e[+-]?\d+)?)\s*(meg|Meg|MEG|[fpnuµmkKMG])?\s*(?:s|Hz|hz|V|A|Ω|ohm|F|H)?\s*$/.exec(String(t == null ? "" : t));
    if (!m) return null;
    const mult = { f: 1e-15, p: 1e-12, n: 1e-9, u: 1e-6, "µ": 1e-6, m: 1e-3, k: 1e3, K: 1e3, M: 1e6, meg: 1e6, Meg: 1e6, MEG: 1e6, G: 1e9 }[m[2] || ""] || 1;
    const v = parseFloat(m[1].replace(",", ".")) * mult;
    return isFinite(v) ? { text: String(Number(v.toPrecision(12))), value: v } : null;
}
function userModels(x) {
    const text = (x && x.extra && x.extra.sim && typeof x.extra.sim.models === "string") ? x.extra.sim.models : "", names = {};
    text.replace(/^\s*\.(model|subckt)\s+(\S+)/gim, (all, kind, name) => { names[name.toLowerCase()] = kind.toLowerCase(); return all; });
    return { text: text, names: names };
}
function ledCard(value) {
    const v = String(value || "").trim().toLowerCase(), volts = /([0-9]+(?:[.,][0-9]+)?)\s*v\b/.exec(v);
    const vf = volts ? parseFloat(volts[1].replace(",", ".")) : (LED_VF[v] || 2.0), n = vf >= 2.5 ? 3 : 2;
    const is = 0.01 * Math.exp(-vf / (n * SIM_VT)), name = "LED_" + String(vf).replace(".", "V");
    return [name, ".model " + name + " D(IS=" + is.toExponential(3) + " N=" + n + " RS=2 CJO=20p BV=5 IBV=10u)"];
}
function simNetlist(x, analysis) {
    analysis = analysis || { kind: "op" };
    const N = nets(x), ds = diagramsOf(x), U = userModels(x), problems = [], models = {}, lines = [], sources = [], currents = [];
    const problem = (level, code, params) => problems.push({ level: level, code: code, params: params || {} });
    const nodeOf = (q) => ds[q.page].nodes.find((m) => m.id === q.node);
    let groundIdx = N.nets.findIndex((g) => g.name === "GND") >= 0 ? N.nets.findIndex((g) => g.name === "GND")
        : N.nets.findIndex((g) => g.power.some((q) => { const n = nodeOf(q); return n && /^(elGround|scGndSignal|scGndChassis)$/.test(n.type); }));
    if (groundIdx < 0) {                                                               // no ground symbol: the minus of the first source is the reference
        const src = ds.map((d, pi) => d.nodes.filter((n) => isComponent(n) && SOURCE_TYPES.indexOf(n.type) >= 0).map((n) => ({ n: n, page: pi }))).reduce((a, b) => a.concat(b), [])
            .sort((a, b) => cmpRef(a.n.ref, b.n.ref))[0];
        const k = src ? N.byPin[src.page + ":" + src.n.id + ":1"] : null;
        if (k != null) { groundIdx = k; problem("info", "simAutoGround", { ref: src.n.ref }); }
    }
    const nodeName = (i) => (i === groundIdx ? "0" : "n" + (i + 1));
    let nc = 0;
    const model = (name, card) => { if (!U.names[name.toLowerCase()]) models[name] = card; return name; };
    const own = (n, kind) => { const v = n.value.trim(); return v && U.names[v.toLowerCase()] === kind ? v : null; };
    const num = (n, def) => { const s = spiceValue(n.value); if (s) return s; if (n.value.trim()) problem("warning", "simValue", { ref: n.ref, value: n.value.trim(), used: def }); return def; };
    const parts = [];
    ds.forEach((d, pi) => d.nodes.forEach((n) => { if ((isComponent(n) && n.type !== "elTerminal") || n.type === "lgInput" || n.type === "lgOutput") parts.push({ n: n, page: pi }); }));   // logic inputs and outputs have no reference but take part
    parts.sort((a, b) => cmpRef(a.n.ref, b.n.ref));
    parts.forEach((q) => {
        const n = q.n; if (SYMBOLS[n.type] && SYMBOLS[n.type].unit === "p") return;                  // a power unit: nothing to simulate
        const ref = (n.ref || "N" + n.id).replace(/[^A-Za-z0-9_]/g, "_"), id = "_" + ref + unitTag(n.type, "iec");
        const P = (i) => { const k = N.byPin[q.page + ":" + n.id + ":" + i]; return k == null ? "nc" + (++nc) : nodeName(k); };
        const add = (s) => { lines.push(s); const m = /^([RCLDQM])(_\S+)\s/.exec(s); if (m && m[2] === id) currents.push({ ref: n.ref, vec: "@" + (m[1] + m[2]).toLowerCase() + "[" + ({ D: "id", Q: "ic", M: "id" }[m[1]] || "i") + "]" }); };   // the current through the part
        const t = like(n.type);
        if (/^(elResistor|elResistorUS|elLdr|elThermistor)$/.test(t)) add("R" + id + " " + P(0) + " " + P(1) + " " + num(n, "10k"));
        else if (t === "elPot") { const s = spiceNumber(num(n, "10k")), h = s ? String(s.value / 2) : "5k"; add("R" + id + "a " + P(0) + " " + P(2) + " " + h); add("R" + id + "b " + P(2) + " " + P(1) + " " + h); }
        else if (/^(elCapacitor|elCapPolar|elCapVar)$/.test(t)) add("C" + id + " " + P(0) + " " + P(1) + " " + num(n, "100n"));
        else if (/^(elInductor|elInductorCore)$/.test(t)) add("L" + id + " " + P(0) + " " + P(1) + " " + num(n, "10u"));
        else if (t === "elDiode" || t === "elPhotodiode") add("D" + id + " " + P(0) + " " + P(1) + " " + (own(n, "model") || (t === "elDiode" && /^1N400\d/i.test(n.value.trim()) ? model("D_RECT", SIM_MODELS.D_RECT) : model("D_GEN", SIM_MODELS.D_GEN))));
        else if (t === "elZener") { const bv = (spiceNumber(n.value) || { value: 5.1 }).value, nm = "DZ_" + String(bv).replace(".", "V"); add("D" + id + " " + P(0) + " " + P(1) + " " + (own(n, "model") || model(nm, ".model " + nm + " D(IS=1n N=1.5 RS=2 CJO=50p BV=" + bv + " IBV=5m)"))); }
        else if (t === "elLed") { const c = ledCard(n.value); add("D" + id + " " + P(0) + " " + P(1) + " " + (own(n, "model") || model(c[0], c[1]))); }
        else if (t === "elNpn" || t === "elPnp") add("Q" + id + " " + P(1) + " " + P(0) + " " + P(2) + " " + (own(n, "model") || (t === "elNpn" ? model("Q_NPN", SIM_MODELS.Q_NPN) : model("Q_PNP", SIM_MODELS.Q_PNP))));
        else if (t === "elMosfet") add("M" + id + " " + P(1) + " " + P(0) + " " + P(2) + " " + P(2) + " " + (own(n, "model") || model("M_NMOS", SIM_MODELS.M_NMOS)));
        else if (t === "elOpAmp") add("X" + id + " " + P(1) + " " + P(0) + " " + P(2) + " " + (own(n, "subckt") || model("OPAMP_IDEAL", SIM_MODELS.OPAMP_IDEAL)));
        else if (t === "elRegulator") {
            const m = /78(\d\d)/.exec(n.value) || /^\s*(\d+(?:[.,]\d+)?)\s*V?\s*$/i.exec(n.value), v = own(n, "subckt") ? 0 : m ? parseFloat(m[1].replace(",", ".")) : 5, nm = own(n, "subckt") || "REG_" + String(v).replace(".", "V");
            if (!own(n, "subckt")) model(nm, ".subckt " + nm + " in out gnd\nRq in gnd 1Meg\nB1 x gnd V=min(" + v + ", max(0, V(in,gnd)-2))\nVs x y 0\nRo y out 0.05\nF1 in gnd Vs 1\n.ends " + nm);
            add("X" + id + " " + P(0) + " " + P(1) + " " + P(2) + " " + nm);
        } else if (t === "elBattery" || t === "elDcSource" || t === "elAcSource" || t === "elFuncGen") {
            let src;
            if (t === "elFuncGen") src = genWave(n.value).spice;
            else if (SIM_RAW.test(n.value)) src = n.value.trim();
            else if (t === "elAcSource") { const v = parseFloat(String(n.value).replace(",", ".")) || 1, f = /([0-9.]+)\s*(k?)Hz/i.exec(n.value); src = "SIN(0 " + Math.round(v * Math.SQRT2 * 1000) / 1000 + " " + (f ? parseFloat(f[1]) * (f[2] ? 1000 : 1) : 50) + ")"; }
            else src = "DC " + num(n, t === "elBattery" ? "9" : "5");
            if (analysis.kind === "ac" && (t === "elAcSource" || t === "elFuncGen" || /^\s*(SIN)\s*\(/i.test(n.value))) src += " AC 1";
            add("V" + id + " " + P(0) + " " + P(1) + " " + src); sources.push({ ref: n.ref, element: "v" + id.toLowerCase(), type: t });
        } else if (t === "elCurrentSource") { add("I" + id + " " + P(0) + " " + P(1) + " " + (SIM_RAW.test(n.value) ? n.value.trim() : "DC " + num(n, "1m"))); sources.push({ ref: n.ref, element: "i" + id.toLowerCase(), type: t }); }
        else if (t === "elAmmeter") { add("V" + id + " " + P(0) + " " + P(1) + " DC 0"); sources.push({ ref: n.ref, element: "v" + id.toLowerCase(), type: t, meter: true }); }
        else if (t === "elVoltmeter") add("R" + id + " " + P(0) + " " + P(1) + " 10Meg");
        else if (/^(elSwitch|elPushButton|elContactNO|elContactNC)$/.test(t)) add("R" + id + " " + P(0) + " " + P(1) + " " + (isClosed(n) ? "1m" : "1T"));
        else if (t === "elSwitchSpdt") { const b = isClosed(n); add("R" + id + "a " + P(0) + " " + P(1) + " " + (b ? "1T" : "1m")); add("R" + id + "b " + P(0) + " " + P(2) + " " + (b ? "1m" : "1T")); }
        else if (t === "elRelay" || t === "elRelayCoil") {
            const v = (spiceNumber(n.value) || { value: 12 }).value, rc = Math.round(v * v / 0.36 * 100) / 100;
            add("R" + id + "c " + P(0) + " " + P(1) + " " + rc);
            if (t === "elRelay") { const nm = "SW" + id; model(nm, ".model " + nm + " SW(VT=" + v / 2 + " VH=" + v / 10 + " RON=0.01 ROFF=1T)"); add("S" + id + " " + P(2) + " " + P(3) + " " + P(0) + " " + P(1) + " " + nm); }
        } else if (/^(elLamp|elFuse|elMotor|elSpeaker|elBuzzer)$/.test(t)) add("R" + id + " " + P(0) + " " + P(1) + " " + { elLamp: "100", elFuse: "10m", elMotor: "10", elSpeaker: "8", elBuzzer: "200" }[t]);
        else if (t === "elTransformer") {
            const m = /([0-9.]+)\s*\/\s*([0-9.]+)/.exec(n.value), k = m ? parseFloat(m[2]) / parseFloat(m[1]) : 0.1, ls = Number((10 * k * k).toPrecision(6));
            add("L" + id + "p " + P(0) + " " + P(1) + " 10"); add("L" + id + "s " + P(2) + " " + P(3) + " " + ls); add("K" + id + " L" + id + "p L" + id + "s 0.999");
        } else if (t === "elCrystal") {
            const f = (spiceNumber(n.value) || { value: 16e6 }).value, c = 1 / Math.pow(2 * Math.PI * f, 2) / 0.01, a = "x" + id.toLowerCase();
            add("L" + id + " " + P(0) + " " + a + "1 10m"); add("C" + id + " " + a + "1 " + a + "2 " + c.toExponential(4)); add("R" + id + " " + a + "2 " + P(1) + " 20"); add("C" + id + "0 " + P(0) + " " + P(1) + " 5p");
        } else if (GATES[t] || t === "lgInput" || t === "lgClock" || t === "lgOutput") {   // logic in the analog simulation: gates drive 0 / VH through 100 Ω, inputs at VL / VH
            const VH = 5, sx = (k) => "(0.5*(1+tanh(25*(V(" + P(k) + ")-" + VH / 2 + "))))", fn = GATES[t];
            if (t === "lgInput") add("V" + id + " " + P(0) + " 0 DC " + (n.closed ? VH : 0));
            else if (t === "lgClock") { const f = Math.max(0.01, (spiceNumber(n.value) || { value: 1 }).value), T = 1 / f, e = Number(Math.min(T / 1000, 1e-6).toPrecision(4)); add("V" + id + " " + P(0) + " 0 PULSE(0 " + VH + " 0 " + e + " " + e + " " + Number((T / 2 - e).toPrecision(6)) + " " + Number(T.toPrecision(6)) + ")"); }
            else if (t === "lgOutput") add("R" + id + " " + P(0) + " 0 1Meg");
            else {
                const one = fn === "not" || fn === "buf", A = sx(0), B = one ? null : sx(1), out = one ? 1 : 2;
                const f = { and: A + "*" + B, nand: "(1-" + A + "*" + B + ")", or: "(1-(1-" + A + ")*(1-" + B + "))", nor: "((1-" + A + ")*(1-" + B + "))", xor: "(" + A + "+" + B + "-2*" + A + "*" + B + ")", xnor: "(1-" + A + "-" + B + "+2*" + A + "*" + B + ")", not: "(1-" + A + ")", buf: A }[fn];
                const k = "x" + id.toLowerCase();
                add("B" + id + " " + k + " 0 V=" + VH + "*" + f); add("R" + id + "o " + k + " " + P(out) + " 100"); add("C" + id + "o " + P(out) + " 0 10p");
                for (let i = 0; i < out; i++) add("R" + id + "i" + i + " " + P(i) + " 0 10Meg");   // an input that hangs free is low, not floating
            }
        } else if (t === "scProbe") {                                                   // a probe of the oscilloscope: nothing to simulate
        } else if (SYMBOLS[t]) {                                                     // own components and library parts: the subcircuit their value or definition names
            const sd = SYMBOLS[t], nm = own(n, "subckt") || (sd.subckt && U.names[sd.subckt.toLowerCase()] === "subckt" ? sd.subckt : sd.subckt && SIM_MODELS[sd.subckt] ? model(sd.subckt, SIM_MODELS[sd.subckt]) : null);
            if (nm) add("X" + id + " " + D.pins(n).map((p, i) => P(i)).join(" ") + " " + nm); else problem("warning", "simNoModel", { ref: n.ref, part: sd.name });
        } else if (own(n, "subckt")) add("X" + id + " " + D.pins(n).map((p, i) => P(i)).join(" ") + " " + own(n, "subckt"));
        else problem("warning", "simNoModel", { ref: n.ref, part: n.type });
    });
    // a power symbol whose name is a voltage (+5 V, -12V, 3V3) supplies its net from ground, unless a source already drives that net
    N.nets.forEach((g, i) => {
        if (i === groundIdx || !g.power.length) return;
        const v = powerVolts(g.name); if (v == null) { problem("info", "simPowerName", { name: g.name }); return; }
        if (g.pins.some((q) => SOURCE_TYPES.indexOf(q.type) >= 0)) return;
        const el = "V_PWR" + (i + 1); lines.push(el + " " + nodeName(i) + " 0 DC " + v); sources.push({ ref: g.name, element: el.toLowerCase(), type: "power" });
    });
    if (groundIdx < 0) problem("error", "simNoGround", {});
    if (analysis.kind === "ac" && !lines.some((l) => / AC 1$/.test(l))) problem("error", "simNoAcSource", {});
    const cmd = (() => {
        const sn = (v, def) => { const s = spiceNumber(v); return s && s.value > 0 ? s : spiceNumber(def); };
        if (analysis.kind === "tran") { const stop = sn(analysis.stop, "10m"); return ".tran " + Number((stop.value / 500).toPrecision(6)) + " " + stop.text; }
        if (analysis.kind === "ac") { const a = sn(analysis.start, "10"), b = sn(analysis.stop, "1Meg"), p = Math.max(1, Math.min(200, Math.round(+analysis.points || 20))); return ".ac dec " + p + " " + a.text + " " + (b.value > a.value ? b.text : String(a.value * 1000)); }
        if (analysis.kind === "dc") {
            const sweepable = (s) => !s.meter && s.type !== "power";
            const src = sources.find((s) => s.ref === analysis.source && sweepable(s)) || sources.find(sweepable);
            if (!src) { problem("error", "simNoSource", {}); return ".op"; }
            const a = spiceNumber(analysis.from) || spiceNumber("0"), b = spiceNumber(analysis.to) || spiceNumber("5"), st = spiceNumber(analysis.step);
            const step = st && st.value > 0 ? st.value : Math.abs(b.value - a.value) / 100 || 0.01;
            return ".dc " + src.element + " " + a.text + " " + b.text + " " + Number(step.toPrecision(6));
        }
        return ".op";
    })();
    // a marker of this run: ngspice keeps the vectors of its last good run when a run fails, so the page checks that
    // the vectors it gets carry this run's number (v(runid) = run in every analysis)
    const run = Math.max(1, Math.round(+analysis.run || 1 + Math.random() * 9999));
    lines.push("V_RUNID runid 0 DC " + run + (analysis.kind === "ac" ? " AC " + run : ""), "R_RUNID runid 0 1Meg");
    const text = ["* " + APP.name + " " + APP.version + " simulation"].concat(lines, Object.keys(models).map((k) => models[k]), U.text.trim() ? ["* the project's own models", U.text.trim()] : [],
        [".options rshunt=1e12", ".save all" + (analysis.kind === "ac" ? "" : currents.map((c) => " " + c.vec).join("")), cmd, ".end", ""]).join("\n");   // part currents: not in AC (ngspice has none there)
    const nodes = {}; N.nets.forEach((g, i) => { nodes[nodeName(i)] = g.name; });
    return { netlist: text, nodes: nodes, ground: groundIdx < 0 ? null : N.nets[groundIdx].name, sources: sources, parts: analysis.kind === "ac" ? [] : currents, problems: problems, ok: !problems.some((p) => p.level === "error"), kind: analysis.kind, run: run };
}
/* the voltage a power net's name gives: "+5 V" 5, "-12V" -12, "3V3" 3.3, "+3.3 V" 3.3; null for VCC, VDD ... */
function powerVolts(name) {
    const t = String(name || "").trim(), a = /^([+-]?)(\d+(?:[.,]\d+)?)\s*V$/i.exec(t), b = /^([+-]?)(\d+)V(\d+)$/i.exec(t);
    if (a) return (a[1] === "-" ? -1 : 1) * parseFloat(a[2].replace(",", "."));
    if (b) return (b[1] === "-" ? -1 : 1) * parseFloat(b[2] + "." + b[3]);
    return null;
}
function isClosed(n) { return n.type === "elContactNC" ? n.closed !== false : n.closed === true; }
/* ngspice's result -> { kind, fresh, axis: { name, values } | null, voltages: [{ net, values }], currents: [{ ref, values }] (sources),
   parts: [{ ref, values }] (the current through each resistor, capacitor, coil, diode, transistor's collector, MOSFET's drain) };
   in an AC analysis each value is { db, deg } (magnitude in dB, phase in degrees). fresh: false when the vectors are
   not those of this run (it failed): nothing of it may be shown then. */
function readSim(result, built) {
    const out = { kind: built.kind, fresh: false, axis: null, voltages: [], currents: [], parts: [] }; if (!result || !result.data) return out;
    const mark = result.data.find((col, i) => String(col.name || result.variableNames[i] || "").toLowerCase().replace(/^v\((.*)\)$/, "$1") === "runid");
    const mv = mark && mark.values.length ? mark.values[mark.values.length - 1] : null;
    out.fresh = mv != null && Math.abs((typeof mv === "object" ? Math.hypot(mv.real, mv.img) : mv) - built.run) < 1e-6 * built.run;
    if (!out.fresh) return out;
    const conv = result.dataType === "complex" ? (c) => ({ db: 20 * Math.log10(Math.max(1e-30, Math.hypot(c.real, c.img))), deg: Math.atan2(c.img, c.real) * 180 / Math.PI }) : (v) => v;
    const axisVals = (vals) => vals.map((v) => (typeof v === "object" ? v.real : v));
    result.data.forEach((col, i) => {
        const nm = String(col.name || result.variableNames[i] || "").toLowerCase();
        if (i === 0 && built.kind !== "op") { out.axis = { name: nm, values: axisVals(col.values) }; return; }
        let m = /^v\((.+)\)$/.exec(nm) || (/^[a-z]/.test(nm) && !/#branch$|^i\(/.test(nm) ? [0, nm] : null);
        if (m && m[1] === "runid") return;
        const pc = (built.parts || []).find((q) => q.vec === nm || "i(" + q.vec + ")" === nm);                       // the current through a part: I(R1), positive from its first pin into it
        if (pc) { out.parts.push({ ref: pc.ref, values: col.values.map(conv) }); return; }
        if (m && built.nodes[m[1]] != null) { out.voltages.push({ net: built.nodes[m[1]], values: col.values.map(conv) }); return; }
        m = /^i\((.+)\)$/.exec(nm) || /^(.+)#branch$/.exec(nm);
        if (m) { const s = built.sources.find((q) => q.element === m[1]); if (s) out.currents.push({ ref: s.ref, values: col.values.map(conv), meter: !!s.meter }); }
    });
    if (built.ground) out.voltages.push({ net: built.ground, values: (out.axis ? out.axis.values : [0]).map(() => (result.dataType === "complex" ? { db: -600, deg: 0 } : 0)), ground: true });
    return out;
}
/* problems ngspice reports in its output (convergence, a singular matrix ...) -> codes the page explains */
function simErrors(info, errors) {
    const text = String(info || "") + "\n" + (errors || []).join("\n"), out = [];
    if (/singular matrix/i.test(text)) out.push("simSingular");
    if (/timestep too small|iteration limit|no convergence|gmin stepping failed|source stepping failed/i.test(text)) out.push("simConverge");
    if (/error on line|unknown (model|subckt|device)|could not find|undefined/i.test(text) && !out.length) out.push("simSyntax");
    return out;
}

/* ===== sheets: the frame and the title block (GOST 2.104 / ISO 7200), the list of elements (GOST 2.701) =====
   project.extra.sheet = { frame: none | gost | iso, size: A4 … A1, orient: portrait | landscape, extraColumns, fields }.
   The drawing is at 4 units per millimetre (a resistor body is 10 × 4 mm), the sheet's top left corner at 0, 0.
   GOST: margins 20 / 5 mm, title block form 1 (185 × 55) on the first sheet and form 2a (185 × 15) on the others, the
   extra columns 19–23 on the left margin; geometry as in GOST 2.104-2006 (the same as the eskdx LaTeX package).
   ISO: margins 20 / 10 mm and a title block with the ISO 7200 fields (180 × 36). The texts of the forms come from the
   page (setSheetProject(project, labels)): the library has no language of its own. */
const MM = 4;
const SHEETS = { A4: [210, 297], A3: [297, 420], A2: [420, 594], A1: [594, 841] };
const FRAMES = ["none", "gost", "iso"];
const TB_FIELDS = ["title", "docName", "number", "org", "developer", "checker", "tcontrol", "ncontrol", "approver", "date", "lit", "mass", "scale",
    "docType", "status", "rev", "dept", "techRef", "lang"];
const LINE_THICK = 2.4, LINE_THIN = 0.8, INK_PAPER = "#000000";
const sheetState = { project: null, labels: {} };
function sheetOf(x) {
    const s = (x && x.extra && x.extra.sheet) || {}, f = {};
    TB_FIELDS.forEach((k) => { const v = s.fields && s.fields[k]; if (v != null && String(v).trim()) f[k] = String(v).slice(0, 200); });
    return { frame: FRAMES.indexOf(s.frame) >= 0 ? s.frame : "none", size: SHEETS[s.size] ? s.size : "A3", orient: s.orient === "portrait" ? "portrait" : "landscape",
        extraColumns: s.extraColumns !== false, fields: f };
}
function setSheetProject(x, labels) { sheetState.project = x; if (labels) sheetState.labels = labels; }
/* the paper in mm: A4 with a GOST frame is always upright (its title block runs along the short side) */
function sheetSize(sh) { const s = SHEETS[sh.size]; return (sh.frame === "gost" && sh.size === "A4") || sh.orient === "portrait" ? [s[0], s[1]] : [s[1], s[0]]; }
function sheetBox(sh) { const s = sheetSize(sh); return { x: 0, y: 0, w: s[0] * MM, h: s[1] * MM, mm: s }; }
function sheetInner(sh) { const s = sheetSize(sh), m = sh.frame === "iso" ? 10 : 5; return { x1: 20, y1: m, x2: s[0] - m, y2: s[1] - m }; }
/* where the drawing may go: the frame without the title block's band */
function sheetWorkArea(sh, first) {
    const r = sheetInner(sh), tb = sh.frame === "iso" ? 36 : first !== false ? 55 : 15;
    return { x: r.x1 * MM, y: r.y1 * MM, w: (r.x2 - r.x1) * MM, h: (r.y2 - r.y1 - tb) * MM };
}
/* ----- drawing primitives in millimetres ----- */
/* ink: the color of the lines and texts — black (the list of elements, a document of its own), or "auto" for the frame
   on the drawing (DiagramEditor draws it black on a light page, light on a dark one) */
function prim(ink) {
    const out = [], INK = ink || INK_PAPER;
    return {
        out: out,
        line: (x1, y1, x2, y2, thick) => out.push({ type: "path", d: `M${x1 * MM} ${y1 * MM}L${x2 * MM} ${y2 * MM}`, fill: "none", stroke: INK, strokeWidth: thick ? LINE_THICK : LINE_THIN, cap: "square" }),
        text: (t, x, y, h, anchor, more) => { if (t == null || t === "") return; out.push(Object.assign({ type: "text", text: String(t), x: x * MM, y: y * MM, anchor: anchor || "middle", fill: INK, size: Math.round(h * MM * 1.35 * 10) / 10, family: "DejaVu Sans", bold: false, italic: true }, more)); },
        // a text that fits a cell: smaller when it is too long (DejaVu: about 0.55 em per character)
        fit: function (t, x, y, w, h, anchor, more) { if (!t) return; const k = Math.min(1, w / Math.max(1, String(t).length * h * 1.35 * 0.55)); this.text(t, x, y, Math.max(1.4, h * k), anchor, more); }
    };
}
/* the GOST title block, form 1 (185 × 55), its top left corner at x0, y0 (mm); eskdx coordinates count up from the bottom */
function gostForm1(P, x0, y0, L, f, sheet, sheets) {
    const H = 55, X = (x) => x0 + x, Y = (y) => y0 + H - y, hl = (y, a, b, t) => P.line(X(a), Y(y), X(b), Y(y), t), vl = (x, a, b, t) => P.line(X(x), Y(a), X(x), Y(b), t);
    hl(55, 0, 185, 1); hl(40, 65, 185, 1); hl(35, 0, 65, 1); hl(35, 135, 185, 1); hl(30, 0, 65, 1); hl(20, 135, 185, 1); hl(15, 65, 185, 1);
    [50, 45, 40, 25, 20, 15, 10, 5].forEach((y) => hl(y, 0, 65, 0));
    vl(0, 0, 55, 1); vl(7, 30, 55, 1); vl(17, 0, 55, 1); vl(40, 0, 55, 1); vl(55, 0, 55, 1); vl(65, 0, 55, 1); vl(135, 0, 40, 1); vl(150, 20, 40, 1); vl(155, 15, 20, 1); vl(167, 20, 40, 1);
    vl(140, 20, 35, 0); vl(145, 20, 35, 0);
    const c = (t, a, b, y) => P.fit(t, X((a + b) / 2), Y(y), b - a - 1, 1.8);                      // a label in the middle of a cell, row y (its middle)
    c(L.izm, 0, 7, 32.5); c(L.list, 7, 17, 32.5); c(L.ndoc, 17, 40, 32.5); c(L.podp, 40, 55, 32.5); c(L.data, 55, 65, 32.5);
    [[L.razrab, f.developer, 27.5], [L.prov, f.checker, 22.5], [L.tkontr, f.tcontrol, 17.5], ["", "", 12.5], [L.nkontr, f.ncontrol, 7.5], [L.utv, f.approver, 2.5]].forEach((r) => {
        P.fit(r[0], X(0.7), Y(r[2]), 16, 1.8, "start"); P.fit(r[1], X(17.7), Y(r[2]), 22, 2, "start");
    });
    if (f.date) P.fit(f.date, X(60), Y(27.5), 9.4, 1.6);
    P.fit(f.number, X(125), Y(47.5), 116, 5);                                                       // graph 2: the designation
    const name = [f.title, f.docName].filter(Boolean);                                             // graph 1: the product, then the document
    name.forEach((t, i) => P.fit(t, X(100), Y(27.5 + (name.length - 1) * 3.5 - i * 7), 62, i ? 3 : 3.5));
    c(L.lit, 135, 150, 37.5); c(L.massa, 150, 167, 37.5); c(L.masshtab, 167, 185, 37.5);
    String(f.lit || "").slice(0, 3).split("").forEach((ch, i) => P.text(ch, X(137.5 + 5 * i), Y(27.5), 2.5));
    P.fit(f.mass, X(158.5), Y(27.5), 16, 2.5); P.fit(f.scale, X(176), Y(27.5), 17, 2.5);
    P.fit(L.list + " " + sheet, X(145), Y(17.5), 19, 1.8); if (sheet === 1) P.fit(L.listov + " " + sheets, X(170), Y(17.5), 29, 1.8);
    P.fit(f.org, X(160), Y(7.5), 48, 3);                                                             // graph 9
}
/* form 2a (185 × 15): the following sheets of a drawing or a text document */
function gostForm2a(P, x0, y0, L, f, sheet) {
    const H = 15, X = (x) => x0 + x, Y = (y) => y0 + H - y, hl = (y, a, b, t) => P.line(X(a), Y(y), X(b), Y(y), t), vl = (x, a, b, t) => P.line(X(x), Y(a), X(x), Y(b), t);
    hl(15, 0, 185, 1); hl(8, 175, 185, 1); hl(5, 0, 65, 1); hl(10, 0, 65, 0);
    [0, 7, 17, 40, 55, 65, 175].forEach((x) => vl(x, 0, 15, 1));
    const c = (t, a, b, y) => P.fit(t, X((a + b) / 2), Y(y), b - a - 1, 1.8);
    c(L.izm, 0, 7, 2.5); c(L.list, 7, 17, 2.5); c(L.ndoc, 17, 40, 2.5); c(L.podp, 40, 55, 2.5); c(L.data, 55, 65, 2.5);
    P.fit(f.number, X(120), Y(7.5), 106, 5); c(L.list, 175, 185, 11.5); P.text(String(sheet), X(180), Y(4), 2.5);
}
/* form 2 (185 × 40): the first sheet of a text document (the list of elements) */
function gostForm2(P, x0, y0, L, f, sheet, sheets) {
    const H = 40, X = (x) => x0 + x, Y = (y) => y0 + H - y, hl = (y, a, b, t) => P.line(X(a), Y(y), X(b), Y(y), t), vl = (x, a, b, t) => P.line(X(x), Y(a), X(x), Y(b), t);
    hl(40, 0, 185, 1); hl(30, 0, 65, 1); hl(25, 0, 185, 1); hl(20, 135, 185, 1); hl(15, 135, 185, 1);
    [35, 20, 15, 10, 5].forEach((y) => hl(y, 0, 65, 0));
    vl(0, 0, 40, 1); vl(7, 25, 40, 1); [17, 40, 55, 65].forEach((x) => vl(x, 0, 40, 1)); vl(135, 0, 25, 1); vl(140, 15, 20, 1); vl(145, 15, 20, 1); vl(150, 15, 25, 1); vl(165, 15, 25, 1);
    const c = (t, a, b, y) => P.fit(t, X((a + b) / 2), Y(y), b - a - 1, 1.8);
    c(L.izm, 0, 7, 27.5); c(L.list, 7, 17, 27.5); c(L.ndoc, 17, 40, 27.5); c(L.podp, 40, 55, 27.5); c(L.data, 55, 65, 27.5);
    [[L.razrab, f.developer, 22.5], [L.prov, f.checker, 17.5], ["", "", 12.5], [L.nkontr, f.ncontrol, 7.5], [L.utv, f.approver, 2.5]].forEach((r) => {
        P.fit(r[0], X(0.7), Y(r[2]), 16, 1.8, "start"); P.fit(r[1], X(17.7), Y(r[2]), 22, 2, "start");
    });
    P.fit(f.number, X(125), Y(32.5), 116, 5);
    const name = [f.title, f.docName].filter(Boolean);
    name.forEach((t, i) => P.fit(t, X(100), Y(12.5 + (name.length - 1) * 3.5 - i * 7), 62, i ? 3 : 3.5));
    c(L.lit, 135, 150, 22.5); c(L.list, 150, 165, 22.5); c(L.listov, 165, 185, 22.5);
    String(f.lit || "").slice(0, 3).split("").forEach((ch, i) => P.text(ch, X(137.5 + 5 * i), Y(17.5), 2.5));
    P.text(String(sheet), X(157.5), Y(17.5), 2.5); P.text(String(sheets), X(175), Y(17.5), 2.5);
    P.fit(f.org, X(160), Y(7.5), 48, 3);
}
/* the extra columns 19–23 on the left margin (12 × 145 mm, from the bottom of the frame up) */
function gostExtraColumns(P, inner, L) {
    const x0 = 8, x1 = 13, x2 = 20, bottom = inner.y2, parts = [[25, L.invPodl], [35, L.podpData], [25, L.vzamInv], [25, L.invDubl], [35, L.podpData]];
    let y = bottom; P.line(x0, bottom - 145, x0, bottom, 1); P.line(x1, bottom - 145, x1, bottom, 1); P.line(x0, bottom, x2, bottom, 1);
    parts.forEach((p) => { const top = y - p[0]; P.line(x0, top, x2, top, 1); P.fit(p[1], (x0 + x1) / 2 + 0.6, (y + top) / 2, p[0] - 2, 1.8, "middle", { turn: -90 }); y = top; });
}
/* the ISO 7200 title block (180 × 36): eleven fields with small labels */
function isoBlock(P, x0, y0, L, f, sheet, sheets) {
    const W = 180, rows = [0, 9, 18, 27, 36], X = (x) => x0 + x, Y = (y) => y0 + y;
    P.line(X(0), Y(0), X(W), Y(0), 1); P.line(X(0), Y(0), X(0), Y(36), 1);
    const cell = (a, b, r1, r2, label, value, big) => {
        P.line(X(a), Y(rows[r1]), X(a), Y(rows[r2]), 0); P.line(X(a), Y(rows[r2]), X(b), Y(rows[r2]), 0); P.line(X(a), Y(rows[r1]), X(b), Y(rows[r1]), 0);
        P.fit(label, X(a + 1), Y(rows[r1] + 2), b - a - 2, 1.4, "start", { italic: false });
        if (value) P.fit(value, X(a + 1.5), Y((rows[r1] + rows[r2]) / 2 + 1.6), b - a - 3, big ? 3.5 : 2.2, "start", { italic: false });
    };
    cell(0, 60, 0, 1, L.isoOwner, f.org); cell(60, W, 0, 2, L.isoTitle, [f.title, f.docName].filter(Boolean).join(" — "), true);
    cell(0, 30, 1, 2, L.isoCreated, f.developer); cell(30, 60, 1, 2, L.isoApproved, f.approver);
    cell(0, 60, 2, 3, L.isoType, f.docType); cell(60, 120, 2, 3, L.isoNumber, f.number, true); cell(120, 135, 2, 3, L.isoRev, f.rev); cell(135, 165, 2, 3, L.isoDate, f.date);
    cell(165, W, 2, 4, L.isoSheet, sheet + "/" + sheets, true);
    cell(0, 30, 3, 4, L.isoDept, f.dept); cell(30, 60, 3, 4, L.isoTechRef, f.techRef); cell(60, 120, 3, 4, L.isoStatus, f.status); cell(120, 135, 3, 4, L.isoLang, f.lang); cell(135, 165, 3, 4, L.isoScale, f.scale);
}
function framePrims(sh, sheet, sheets, L, form, ink) {
    const P = prim(ink), s = sheetSize(sh), r = sheetInner(sh), f = sh.fields;
    P.line(r.x1, r.y1, r.x2, r.y1, 1); P.line(r.x2, r.y1, r.x2, r.y2, 1); P.line(r.x2, r.y2, r.x1, r.y2, 1); P.line(r.x1, r.y2, r.x1, r.y1, 1);
    if (sh.frame === "iso") isoBlock(P, r.x2 - 180, r.y2 - 36, L, f, sheet, sheets);
    else {
        if (form === "2") gostForm2(P, r.x2 - 185, r.y2 - 40, L, f, sheet, sheets);
        else if (sheet === 1) gostForm1(P, r.x2 - 185, r.y2 - 55, L, f, sheet, sheets);
        else gostForm2a(P, r.x2 - 185, r.y2 - 15, L, f, sheet);
        if (sh.extraColumns) gostExtraColumns(P, r, L);
    }
    return { prims: P.out, box: { x: 0, y: 0, w: s[0] * MM, h: s[1] * MM, mm: s } };
}
function sheetDecor(d) {
    const x = sheetState.project; if (!x) return null;
    const sh = sheetOf(x); if (sh.frame === "none") return null;
    const pi = x.pages.findIndex((p) => p.diagram === d || (p.diagram.nodes === d.nodes && p.diagram.edges === d.edges)); if (pi < 0) return null;   // a copy for a picture keeps the arrays
    return framePrims(sh, pi + 1, x.pages.length, sheetState.labels, null, "auto");
}
D.setDecorations(sheetDecor);
/* moves the drawing of every page into its frame's working area when it does not fit there; returns the pages moved */
function fitToSheet(x) {
    const sh = sheetOf(x); if (sh.frame === "none") return 0;
    let moved = 0;
    diagramsOf(x).forEach((d, i) => {
        const b = D.bounds(d); if (!b) return;
        const a = sheetWorkArea(sh, i === 0), inside = b.x >= a.x && b.y >= a.y && b.x + b.w <= a.x + a.w && b.y + b.h <= a.y + a.h;
        if (inside) return;
        D.move(d, d.nodes.map((n) => n.id).concat(d.edges.map((e) => e.id)), D.snap(d, a.x + 40 - b.x), D.snap(d, a.y + 40 - b.y)); moved++;
    });
    return moved;
}
/* ----- the list of elements (GOST 2.701): A4 sheets, the table 20 + 110 + 10 + 45 mm, rows of 8 mm -----
   opts: { labels, nameOf(type), groupOf(prefix) }. Parts in reference order, grouped by their letters (a heading for a
   group of several), equal consecutive ones in one row (R1, R2 / R3…R5) with their quantity. */
function pe3Rows(x, opts) {
    const rows = [], list = components(x).filter((c) => c.ref);
    const letters = (r) => (REF.exec(r) || [0, r])[1];
    const groups = []; list.forEach((c) => { const g = letters(c.ref); if (!groups.length || groups[groups.length - 1].letters !== g) groups.push({ letters: g, items: [] }); groups[groups.length - 1].items.push(c); });
    const nameOf = (c, headed) => { const f = c.fields || {}, base = headed ? "" : opts.nameOf(c.type) + " "; return (base + [f.MPN, c.value].filter(Boolean).join(" ")).trim() || opts.nameOf(c.type); };
    groups.forEach((g) => {
        const headed = g.items.length > 1 && !!opts.groupOf(g.letters, g.items[0].type);
        if (headed) { if (rows.length) rows.push({ blank: true }); rows.push({ heading: opts.groupOf(g.letters, g.items[0].type) }); }
        let run = null;
        g.items.forEach((c) => {
            const key = c.type + "\u0000" + nameOf(c, headed) + "\u0000" + ((c.fields || {}).Note || ""), num = +(REF.exec(c.ref) || [0, 0, NaN])[2];
            if (run && run.key === key && num === run.last + 1) { run.refs.push(c.ref); run.last = num; return; }
            run = { key: key, refs: [c.ref], last: num, name: nameOf(c, headed), note: (c.fields || {}).Note || "" }; rows.push(run);
        });
        if (headed) rows.push({ blank: true });
    });
    while (rows.length && rows[rows.length - 1].blank) rows.pop();
    return rows.map((r) => r.refs ? { ref: r.refs.length > 2 ? r.refs[0] + "…" + r.refs[r.refs.length - 1] : r.refs.join(", "), name: r.name, qty: r.refs.length, note: r.note } : r);
}
function pe3Sheets(x, opts) {
    const L = opts.labels || {}, rows = pe3Rows(x, opts), sh = Object.assign({}, sheetOf(x), { frame: "gost", size: "A4", orient: "portrait" });
    const f = Object.assign({}, sh.fields, { number: (sh.fields.number || "").replace(/\s*[\u042d\u0415E]\d\s*$/i, "") + (sh.fields.number && L.pe3Code ? " " + L.pe3Code : ""), docName: L.pe3Name || "" });
    const first = Math.floor((292 - 5 - 40 - 15) / 8), next = Math.floor((292 - 5 - 15 - 15) / 8), pages = [];
    let i = 0; while (i < rows.length || !pages.length) { const n = pages.length ? next : first; pages.push(rows.slice(i, i + n)); i += n; }
    return pages.map((part, k) => {
        const fr = framePrims(Object.assign({}, sh, { fields: f }), k + 1, pages.length, L, k ? "2a" : "2"), P = prim(), x0 = 20, y0 = 5;
        const xs = [x0, x0 + 20, x0 + 130, x0 + 140, x0 + 185], bottom = k ? 292 - 15 : 292 - 40, rowsN = k ? next : first;
        P.line(x0, y0 + 15, x0 + 185, y0 + 15, 1); xs.slice(1, 4).forEach((xx) => P.line(xx, y0, xx, bottom, 1));
        for (let r = 1; r <= rowsN; r++) P.line(x0, y0 + 15 + r * 8, x0 + 185, y0 + 15 + r * 8, 0);
        const hd = [L.pe3Pos, L.pe3Name2, L.pe3Qty, L.pe3Note];
        hd.forEach((t, c) => { const parts = String(t || "").split("\n"); parts.forEach((ln, j) => P.fit(ln, (xs[c] + xs[c + 1]) / 2, y0 + 7.5 + (j - (parts.length - 1) / 2) * 4, xs[c + 1] - xs[c] - 2, 2.5)); });
        part.forEach((r, j) => {
            const y = y0 + 15 + j * 8 + 4.5;
            if (r.heading) { P.fit(r.heading, (xs[1] + xs[2]) / 2, y, 106, 2.5, "middle", { underline: true }); return; }
            if (r.blank) return;
            P.fit(r.ref, xs[0] + 1.5, y, 17, 2.5, "start"); P.fit(r.name, xs[1] + 1.5, y, 107, 2.5, "start"); P.text(String(r.qty), (xs[2] + xs[3]) / 2, y, 2.5); P.fit(r.note, xs[3] + 1.5, y, 42, 2.5, "start");
        });
        return { prims: fr.prims.concat(P.out), box: fr.box };
    });
}

/* ===== logic simulation (in JavaScript: ngspice here has no digital models) =====
   Values 0, 1, X (unknown or a conflict) and Z (nothing drives the net). Drivers: gate outputs, logic inputs
   (lgInput: its state is node.closed), clocks (lgClock: value "2 Hz"), power symbols (GND, 0 V: 0; VCC, +5 V …: 1);
   a resistor to a power net is a weak pull-up / pull-down; a closed switch or button joins its two nets. Gates (both
   styles), D flip-flops (rising edge of C), SR latches, the 74HC00 and 74HC04 parts. Every gate takes one step:
   settle() repeats steps until nothing changes (or reports an oscillation). */
const GATES = { lgAnd: "and", lgAndIec: "and", lgNand: "nand", lgNandIec: "nand", lgOr: "or", lgOrIec: "or", lgNor: "nor", lgNorIec: "nor",
    lgXor: "xor", lgXorIec: "xor", lgXnor: "xnor", lgNot: "not", lgNotIec: "not", lgBuffer: "buf" };
const LOGIC_UNITS = { "part:74HC00": { fn: "nand", units: [1, 2, 3, 4] }, "part:74HC04": { fn: "not", units: [1, 2, 3, 4, 5, 6] } };
function gateFn(fn, ins) {
    const has = (v) => ins.indexOf(v) >= 0, known = !has("X") && !has("Z");
    const and = has(0) ? 0 : known ? 1 : "X", or = has(1) ? 1 : known ? 0 : "X";
    const xor = known ? ins.reduce((s, v) => s ^ v, 0) : "X", inv = (v) => (v === "X" ? "X" : 1 - v);
    return { and: and, nand: inv(and), or: or, nor: inv(or), xor: xor, xnor: inv(xor), not: inv(ins[0] === "Z" ? "X" : ins[0]), buf: ins[0] === "Z" ? "X" : ins[0] }[fn];
}
function logicModel(x) {
    const N = nets(x), ds = diagramsOf(x), parent = N.nets.map((_, i) => i), devices = [], drive = {}, pull = {};
    const root = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
    const net = (page, n, pin) => { const k = N.byPin[page + ":" + n.id + ":" + pin]; return k == null ? -1 : k; };
    const level = (g) => { const nm = g.powerNames[0]; if (!nm) return null; const v = powerVolts(nm); return /^(GND|GNDA|0V|Earth|VSS)$/i.test(nm) || v === 0 || (v != null && v < 0) ? 0 : 1; };
    ds.forEach((d, pi) => d.nodes.forEach((n) => {                                      // closed switches join nets
        if (/^(elSwitch|elPushButton|elContactNO|elContactNC)$/.test(n.type) && isClosed(n)) { const a = net(pi, n, 0), b = net(pi, n, 1); if (a >= 0 && b >= 0) parent[root(a)] = root(b); }
        if (n.type === "elSwitchSpdt") { const a = net(pi, n, 0), b = net(pi, n, isClosed(n) ? 2 : 1); if (a >= 0 && b >= 0) parent[root(a)] = root(b); }
    }));
    N.nets.forEach((g, i) => { const v = level(g); if (v != null) (drive[root(i)] = drive[root(i)] || []).push({ v: v, by: "power" }); });
    ds.forEach((d, pi) => d.nodes.forEach((n) => {
        const t = like(n.type), P = (k) => { const v = net(pi, n, k); return v < 0 ? -1 : root(v); };
        if (GATES[t]) { const one = GATES[t] === "not" || GATES[t] === "buf"; devices.push({ id: pi + ":" + n.id, kind: "gate", fn: GATES[t], ins: one ? [P(0)] : [P(0), P(1)], outs: [P(one ? 1 : 2)], ref: n.ref, node: n.id, page: pi }); }
        else if (t === "lgDff") devices.push({ id: pi + ":" + n.id, kind: "dff", ins: [P(0), P(1)], outs: [P(2), P(3)], ref: n.ref, node: n.id, page: pi });
        else if (t === "lgSrLatch") devices.push({ id: pi + ":" + n.id, kind: "sr", ins: [P(0), P(1)], outs: [P(2), P(3)], ref: n.ref, node: n.id, page: pi });
        else if (LOGIC_UNITS[t]) {
            const u = LOGIC_UNITS[t], pins = SYMBOLS[t].pins, idx = (name) => pins.findIndex((p) => p.name === name);
            u.units.forEach((k) => devices.push({ id: pi + ":" + n.id + ":" + k, kind: "gate", fn: u.fn, ins: u.fn === "not" ? [P(idx(k + "A"))] : [P(idx(k + "A")), P(idx(k + "B"))], outs: [P(idx(k + "Y"))], ref: n.ref, node: n.id, page: pi }));
        } else if (t === "lgInput") devices.push({ id: pi + ":" + n.id, kind: "input", outs: [P(0)], on: n.closed === true, node: n.id, page: pi });
        else if (t === "lgClock") { const f = spiceNumber(n.value) || { value: 1 }; devices.push({ id: pi + ":" + n.id, kind: "clock", outs: [P(0)], hz: Math.max(0.1, Math.min(50, f.value)), node: n.id, page: pi }); }
        else if (/^(elResistor|elResistorUS)$/.test(t)) {                                // a resistor to a power net: a weak pull
            const a = P(0), b = P(1), la = a >= 0 && drive[a] && drive[a].some((q) => q.by === "power"), lb = b >= 0 && drive[b] && drive[b].some((q) => q.by === "power");
            if (la && !lb && b >= 0) (pull[b] = pull[b] || []).push(drive[a][0].v); else if (lb && !la && a >= 0) (pull[a] = pull[a] || []).push(drive[b][0].v);
        }
    }));
    return { N: N, root: root, devices: devices, drive: drive, pull: pull, groups: N.nets.map((_, i) => root(i)) };
}
function logicState(model, prev) {
    const st = { out: {}, clk: {}, time: prev ? prev.time : 0 };
    model.devices.forEach((dv) => {
        const keep = prev && prev.out[dv.id] && prev.out[dv.id].length === dv.outs.length;
        st.out[dv.id] = keep ? prev.out[dv.id].slice() : dv.kind === "dff" || dv.kind === "sr" ? [0, 1] : dv.outs.map(() => "X");
        st.clk[dv.id] = prev && prev.clk[dv.id] != null ? prev.clk[dv.id] : null;   // unknown until the first settle: a clock already high at the start is no edge
    });
    return st;
}
/* the value of every net group from what drives it */
function resolve(model, st) {
    const val = {}, src = {};
    const put = (g, v) => { if (g < 0) return; (src[g] = src[g] || []).push(v); };
    Object.keys(model.drive).forEach((g) => model.drive[g].forEach((q) => put(+g, q.v)));
    model.devices.forEach((dv) => {
        if (dv.kind === "input") put(dv.outs[0], dv.on ? 1 : 0);
        else if (dv.kind === "clock") put(dv.outs[0], Math.floor(st.time * dv.hz * 2) % 2);
        else dv.outs.forEach((g, k) => put(g, st.out[dv.id][k]));
    });
    model.groups.forEach((g) => {
        if (val[g] != null) return;
        const s = (src[g] || []).filter((v) => v !== "Z" && v != null);
        if (!s.length) { const p = model.pull[g]; val[g] = p && p.length ? (p.every((v) => v === p[0]) ? p[0] : "X") : "Z"; return; }
        val[g] = s.every((v) => v === s[0]) ? s[0] : "X";
    });
    return val;
}
/* settles the circuit at time st.time: steps until nothing changes; flip-flops on rising clock edges */
function logicSettle(model, st) {
    let val = resolve(model, st), steps = 0;
    for (; steps < 64; steps++) {
        let changed = false;
        model.devices.forEach((dv) => {
            const ins = (dv.ins || []).map((g) => (g < 0 ? "Z" : val[g])), old = st.out[dv.id];
            let nw = old;
            if (dv.kind === "gate") nw = [gateFn(dv.fn, ins)];
            else if (dv.kind === "sr") { const S = ins[0], R = ins[1]; nw = S === 1 && R === 1 ? [0, 0] : S === 1 ? [1, 0] : R === 1 ? [0, 1] : old[0] === old[1] ? [0, 1] : old; }
            else if (dv.kind === "dff") { const C = ins[1]; if (C === 1 && st.clk[dv.id] === 0) { const D = ins[0]; nw = D === 1 ? [1, 0] : D === 0 ? [0, 1] : ["X", "X"]; } if (C === 0 || C === 1) st.clk[dv.id] = C; }
            if (nw.some((v, k) => v !== old[k])) { st.out[dv.id] = nw; changed = true; }
        });
        val = resolve(model, st);
        if (!changed) break;
    }
    return { values: val, oscillating: steps >= 64 };
}

/* ===== starting circuits =====
   template(name, texts): texts are the words in the page language (the library has no interface texts). */
const wire = (d, a, ap, b, bp, p) => D.addEdge(d, a.id, b.id, Object.assign({ fromPin: ap, toPin: bp, endArrow: "none" }, p));
function build(T, fn) {
    const p = D.createProject(), d = p.pages[0].diagram;
    const C = (type, x, y, props) => addComponent(p, d, type, x, y, props);
    fn(d, C, T);
    return d;
}
const TEMPLATES = {
    circuitLed: { texts: [], build: (T) => build(T, (d, C) => {
        const bat = C("elBattery", 60, 120, { rot: 90, w: 40, h: 60 }), sw = C("elSwitch", 140, 60), r = C("elResistor", 280, 70, { value: "470 Ω" }), led = C("elLed", 400, 120, { rot: 90, w: 40, h: 60 });
        wire(d, bat, 0, sw, 0); wire(d, sw, 1, r, 0); wire(d, r, 1, led, 0); wire(d, led, 1, bat, 1);
    }) },
    transistorSwitch: { texts: ["In"], build: (T) => build(T, (d, C) => {
        const vcc = C("elVcc", 300, 20, { text: "+12 V" }), lamp = C("elLamp", 300, 80, { rot: 90, w: 40, h: 60 }), q = C("elNpn", 280, 170), gnd = C("elGround", 300, 280),
            r = C("elResistor", 160, 190, { value: "1 kΩ" }), inp = C("elTerminal", 95, 195, { text: T[0] });
        wire(d, vcc, 0, lamp, 0); wire(d, lamp, 1, q, 1); wire(d, q, 2, gnd, 0); wire(d, r, 1, q, 0); wire(d, inp, 1, r, 0);
    }) },
    halfAdder: { texts: ["A", "B", "S (sum)", "C (carry)"], build: (T) => build(T, (d, C) => {
        const a = C("elTerminal", 55, 55, { text: T[0] }), b = C("elTerminal", 55, 95, { text: T[1] }), x = C("lgXor", 200, 40), g = C("lgAnd", 200, 160),
            j1 = C("elJunction", 115, 55), j2 = C("elJunction", 145, 95), s = C("elTerminal", 345, 65, { text: T[2] }), c = C("elTerminal", 345, 185, { text: T[3] });
        wire(d, a, 1, j1, 3); wire(d, j1, 1, x, 0); wire(d, j1, 2, g, 0); wire(d, b, 1, j2, 3); wire(d, j2, 1, x, 1); wire(d, j2, 2, g, 1);
        wire(d, x, 2, s, 3); wire(d, g, 2, c, 3);
    }) },
    invertingAmp: { texts: ["In", "Out"], build: (T) => build(T, (d, C) => {
        const inp = C("elTerminal", 35, 75, { text: T[0] }), r1 = C("elResistor", 80, 70, { value: "10 kΩ" }), j = C("elJunction", 195, 75), op = C("elOpAmp", 240, 60),
            r2 = C("elResistor", 230, 0, { value: "100 kΩ" }), j2 = C("elJunction", 345, 85), out = C("elTerminal", 395, 85, { text: T[1] }), gnd = C("elGround", 200, 130);
        wire(d, inp, 1, r1, 0); wire(d, r1, 1, j, 3); wire(d, j, 1, op, 0); wire(d, j, 0, r2, 0); wire(d, r2, 1, j2, 0); wire(d, op, 2, j2, 3); wire(d, j2, 1, out, 3); wire(d, op, 1, gnd, 0);
    }) },
    powerSupply: { texts: ["230 V", "+5 V"], build: (T) => build(T, (d, C) => {
        const ac = C("elTerminal", -5, 45, { text: T[0] }), ac2 = C("elTerminal", -5, 105), tr = C("elTransformer", 40, 40, { value: "230/9 V" }), d1 = C("elDiode", 170, 30, { value: "1N4007" }),
            c1 = C("elCapPolar", 260, 70, { rot: 90, w: 40, h: 60, value: "1000 µF" }), reg = C("elRegulator", 360, 40), c2 = C("elCapacitor", 480, 70, { rot: 90, w: 40, h: 60 }),
            out = C("elTerminal", 555, 45, { text: T[1] }), gnd = C("elGround", 380, 170),
            jt = C("elJunction", 275, 45), jo = C("elJunction", 495, 45), ja = C("elJunction", 275, 145), jb = C("elJunction", 395, 145);
        wire(d, ac, 1, tr, 0); wire(d, ac2, 1, tr, 1); wire(d, tr, 2, d1, 0); wire(d, d1, 1, jt, 3); wire(d, jt, 2, c1, 0); wire(d, jt, 1, reg, 0);
        wire(d, reg, 1, jo, 3); wire(d, jo, 2, c2, 0); wire(d, jo, 1, out, 3);
        wire(d, tr, 3, ja, 3); wire(d, c1, 1, ja, 0); wire(d, ja, 1, jb, 3); wire(d, reg, 2, jb, 0); wire(d, jb, 2, gnd, 0); wire(d, c2, 1, jb, 1);
    }) },
    labelsPower: { texts: [], build: (T) => build(T, (d, C) => {
        const vcc = C("elVcc", 60, 10, { text: "+5 V" }), r1 = C("elResistor", 70, 60, { rot: 90, w: 20, h: 80 }), j = C("elJunction", 75, 155),
            r2 = C("elResistor", 70, 180, { rot: 90, w: 20, h: 80, value: "4.7 kΩ" }), gnd = C("elGround", 60, 290), lab = C("scNetLabel", 120, 150, { text: "SENSE" }),
            lab2 = C("scNetLabel", 240, 70, { rot: 180, text: "SENSE" }), r3 = C("elResistor", 280, 70, { value: "330 Ω" }), led = C("elLed", 380, 100, { rot: 90, w: 40, h: 60 }),
            gnd2 = C("elGround", 380, 190);
        wire(d, vcc, 0, r1, 0); wire(d, r1, 1, j, 0); wire(d, j, 2, r2, 0); wire(d, r2, 1, gnd, 0); wire(d, j, 1, lab, 0);
        wire(d, lab2, 0, r3, 0); wire(d, r3, 1, led, 0); wire(d, led, 1, gnd2, 0);
    }) },
    logicDemo: { texts: ["A", "B", "Y", "CLK", "Q"], build: (T) => build(T, (d, C) => {
        const ia = C("lgInput", 40, 40, { text: T[0] }), ib = C("lgInput", 40, 100, { text: T[1] }), g = C("lgNand", 140, 50), y = C("lgOutput", 280, 70, { text: T[2] }),
            clk = C("lgClock", 40, 200, { text: T[3] }), ff = C("lgDff", 140, 180), q = C("lgOutput", 280, 190, { text: T[4] });
        wire(d, ia, 0, g, 0); wire(d, ib, 0, g, 1); wire(d, g, 2, y, 0); wire(d, clk, 0, ff, 1); wire(d, ff, 2, q, 0);
        D.addEdge(d, ff.id, ff.id, { fromPin: 3, toPin: 0, endArrow: "none", kind: "elbow", points: [{ x: 240, y: 240 }, { x: 240, y: 280 }, { x: 120, y: 280 }, { x: 120, y: 200 }] });   // Q̄ back to D: it divides by two
    }) },
    rcFilter: { texts: [], build: (T) => build(T, (d, C) => {
        const src = C("elAcSource", 40, 90, { rot: 90, w: 40, h: 60, value: "1 V 1 kHz" }), r = C("elResistor", 120, 40, { value: "1 kΩ" }), j = C("elJunction", 235, 45),
            c = C("elCapacitor", 220, 90, { rot: 90, w: 40, h: 60 }), gnd = C("elGround", 40, 190), gnd2 = C("elGround", 220, 190),
            li = C("scNetLabel", 70, 0, { text: "IN" }), lo = C("scNetLabel", 280, 40, { text: "OUT" });
        wire(d, src, 0, r, 0); wire(d, r, 1, j, 3); wire(d, j, 2, c, 0); wire(d, c, 1, gnd2, 0); wire(d, src, 1, gnd, 0); wire(d, j, 1, lo, 0); wire(d, li, 0, src, 0);
    }) },
    voltageDivider: { texts: [], build: (T) => build(T, (d, C) => {
        const bat = C("elBattery", 20, 110, { rot: 90, w: 40, h: 60 }), r1 = C("elResistor", 90, 60, { rot: 90, w: 20, h: 80 }), j = C("elJunction", 95, 155),
            r2 = C("elResistor", 90, 180, { rot: 90, w: 20, h: 80, value: "4.7 kΩ" }), gnd = C("elGround", 80, 300), gnd2 = C("elGround", 20, 200), out = C("scNetLabel", 140, 150, { text: "OUT" });
        wire(d, bat, 0, r1, 0); wire(d, r1, 1, j, 0); wire(d, j, 2, r2, 0); wire(d, r2, 1, gnd, 0); wire(d, bat, 1, gnd2, 0); wire(d, j, 1, out, 0);
    }) },
    multivibrator: { texts: [], build: (T) => build(T, (d, C) => {
        const P = (x) => C("elVcc", x, 0, { text: "+9 V" }), V = (x, y, value) => C("elResistor", x, y, { rot: 90, w: 20, h: 80, value: value });
        const v1 = P(120), v2 = P(420), v3 = P(20), v4 = P(320);
        const led1 = C("elLed", 120, 50, { rot: 90, w: 40, h: 60 }), rc1 = V(130, 130, "470 Ω"), jk1 = C("elJunction", 135, 225), q1 = C("elNpn", 100, 260), g1 = C("elGround", 120, 340);
        const led2 = C("elLed", 420, 50, { rot: 90, w: 40, h: 60 }), rc2 = V(430, 130, "470 Ω"), jk2 = C("elJunction", 435, 225), q2 = C("elNpn", 400, 260), g2 = C("elGround", 420, 340);
        const rb1 = V(30, 130, "47 kΩ"), jb1 = C("elJunction", 35, 285), rb2 = V(330, 130, "47 kΩ"), jb2 = C("elJunction", 335, 285);
        const c1 = C("elCapPolar", 200, 210, { value: "10 µF" }), c2 = C("elCapPolar", 240, 400, { rot: 180, value: "10 µF" });
        wire(d, v1, 0, led1, 0); wire(d, led1, 1, rc1, 0); wire(d, rc1, 1, jk1, 0); wire(d, jk1, 2, q1, 1); wire(d, q1, 2, g1, 0);
        wire(d, v2, 0, led2, 0); wire(d, led2, 1, rc2, 0); wire(d, rc2, 1, jk2, 0); wire(d, jk2, 2, q2, 1); wire(d, q2, 2, g2, 0);
        wire(d, v3, 0, rb1, 0); wire(d, rb1, 1, jb1, 0); wire(d, jb1, 1, q1, 0); wire(d, v4, 0, rb2, 0); wire(d, rb2, 1, jb2, 0); wire(d, jb2, 1, q2, 0);
        wire(d, jk1, 1, c1, 0); D.addEdge(d, c1.id, jb2.id, { fromPin: 1, toPin: 3, endArrow: "none", kind: "straight", points: [{ x: 300, y: 230 }, { x: 300, y: 290 }] });   // C1: Q1's collector to Q2's base
        D.addEdge(d, jk2.id, c2.id, { fromPin: 1, toPin: 0, endArrow: "none", kind: "straight", points: [{ x: 470, y: 230 }, { x: 470, y: 420 }] });                       // C2: Q2's collector to Q1's base
        wire(d, c2, 1, jb1, 2, { kind: "straight", points: [{ x: 40, y: 420 }] });
    }) },
    bridgeRectifier: { texts: [], build: (T) => build(T, (d, C) => {
        const L = (name, x, y, rot) => C("scNetLabel", x, y, { text: name, rot: rot || 0 });
        const src = C("elAcSource", -40, 100, { rot: 90, w: 40, h: 60, value: "12 V 50 Hz" }), a1 = L("AC1", 120, 90), a2 = L("AC2", 120, 150), pa = L("AC1", 80, 20), pr1 = C("scProbe", 120, 20);
        wire(d, src, 0, a1, 0); wire(d, src, 1, a2, 0); wire(d, pa, 0, pr1, 0);
        const D4 = (x, y, from, to) => { const di = C("elDiode", x, y, { value: "1N4007" }), l = L(from, x - 30, y + 10, 180), r = L(to, x + 90, y + 10); wire(d, l, 0, di, 0); wire(d, di, 1, r, 0); return di; };
        D4(220, 20, "AC1", "P"); D4(220, 90, "AC2", "P"); D4(220, 160, "N", "AC1"); D4(220, 230, "N", "AC2");
        const pc = L("P", 440, 50, 180), c = C("elCapPolar", 460, 80, { rot: 90, w: 40, h: 60, value: "470 µF" }), r = C("elResistor", 550, 60, { rot: 90, w: 20, h: 80, value: "1 kΩ" }),
            jp = C("elJunction", 475, 55), jn = C("elJunction", 475, 165), jn2 = C("elJunction", 555, 165), jp2 = C("elJunction", 555, 55), nl = L("N", 440, 160, 180), gnd = C("elGround", 460, 200),
            pr2 = C("scProbe", 590, 50);
        wire(d, pc, 0, jp, 3); wire(d, jp, 2, c, 0); wire(d, jp, 1, jp2, 3); wire(d, jp2, 2, r, 0); wire(d, c, 1, jn, 0); wire(d, r, 1, jn2, 0); wire(d, jn, 1, jn2, 3); wire(d, nl, 0, jn, 3); wire(d, jn, 2, gnd, 0);
        wire(d, jp2, 1, pr2, 0);
    }) },
    lm317: { texts: [], build: (T) => build(T, (d, C) => {
        const bat = C("elBattery", 0, 110, { rot: 90, w: 40, h: 60, value: "12 V" }), g0 = C("elGround", 0, 220), reg = C("part:LM317", 100, 60),
            cin = C("elCapacitor", 60, 120, { rot: 90, w: 40, h: 60 }), g1 = C("elGround", 60, 220),
            r1 = C("elResistor", 230, 110, { rot: 90, w: 20, h: 80, value: "240 Ω" }), j = C("elJunction", 235, 205), r2 = C("elResistor", 230, 230, { rot: 90, w: 20, h: 80, value: "720 Ω" }),
            g2 = C("elGround", 220, 330), jo = C("elJunction", 235, 75), cout = C("elCapPolar", 300, 110, { rot: 90, w: 40, h: 60 }), g3 = C("elGround", 300, 210), out = C("scNetLabel", 360, 70, { text: "OUT" }),
            jv = C("elJunction", 75, 75), jo2 = C("elJunction", 315, 75);
        wire(d, bat, 0, jv, 0); wire(d, jv, 1, reg, 0); wire(d, jv, 2, cin, 0); wire(d, cin, 1, g1, 0); wire(d, bat, 1, g0, 0);
        wire(d, reg, 1, jo, 3); wire(d, jo, 2, r1, 0); wire(d, r1, 1, j, 0); wire(d, j, 2, r2, 0); wire(d, r2, 1, g2, 0); wire(d, reg, 2, j, 3);
        wire(d, jo, 1, jo2, 3); wire(d, jo2, 2, cout, 0); wire(d, cout, 1, g3, 0); wire(d, jo2, 1, out, 0);
    }) },
    nonInvertingAmp: { texts: [], build: (T) => build(T, (d, C) => {
        const gen = C("elFuncGen", 60, 200, { rot: 90, w: 40, h: 60, value: "sine 0.5 V 1 kHz" }), g0 = C("elGround", 60, 290), op = C("part:LM358/1", 200, 80),
            pw = C("part:LM358/p", 400, 40), vp = C("elVcc", 400, 0, { text: "+12 V" }), vn = C("elVcc", 400, 130, { rot: 180, text: "-12 V" }),
            jm = C("elJunction", 165, 95), r1 = C("elResistor", 20, 90, { value: "10 kΩ" }), g1 = C("elGround", 0, 110), r2 = C("elResistor", 200, 20, { value: "20 kΩ" }),
            jo = C("elJunction", 305, 105), jp = C("elJunction", 115, 115), pr1 = C("scProbe", 130, 140), pr2 = C("scProbe", 330, 130);
        wire(d, gen, 0, jp, 3); wire(d, jp, 1, op, 1); wire(d, gen, 1, g0, 0); wire(d, op, 0, jm, 1); wire(d, jm, 3, r1, 1); wire(d, r1, 0, g1, 0); wire(d, jm, 0, r2, 0); wire(d, r2, 1, jo, 0); wire(d, op, 2, jo, 3);
        wire(d, vp, 0, pw, 0); wire(d, pw, 1, vn, 0); wire(d, jp, 2, pr1, 0); wire(d, jo, 2, pr2, 0);
    }) },
    integrator: { texts: [], build: (T) => build(T, (d, C) => {
        const gen = C("elFuncGen", 0, 160, { rot: 90, w: 40, h: 60, value: "square ±1 V 1 kHz" }), g0 = C("elGround", 0, 250), jin = C("elJunction", 55, 115), r = C("elResistor", 100, 110),
            jm = C("elJunction", 195, 115), jt = C("elJunction", 195, 55), cf = C("elCapacitor", 230, 40), rf = C("elResistor", 220, -10, { value: "1 MΩ" }),
            op = C("elOpAmp", 240, 100), jo = C("elJunction", 335, 125), jt2 = C("elJunction", 335, 55), g1 = C("elGround", 200, 160), pr1 = C("scProbe", 70, 70), pr2 = C("scProbe", 360, 140);
        wire(d, gen, 0, jin, 3); wire(d, jin, 1, r, 0); wire(d, gen, 1, g0, 0); wire(d, r, 1, jm, 3); wire(d, jm, 1, op, 0); wire(d, jm, 0, jt, 2); wire(d, jt, 1, cf, 0); wire(d, jt, 0, rf, 0);
        wire(d, op, 2, jo, 3); wire(d, jo, 0, jt2, 2); wire(d, jt2, 3, cf, 1); wire(d, jt2, 0, rf, 1); wire(d, op, 1, g1, 0); wire(d, jin, 0, pr1, 0); wire(d, jo, 1, pr2, 0);
    }) },
    srLatch: { texts: [], build: (T) => build(T, (d, C) => {
        const s = C("lgInput", 40, 40, { text: "S̄" }), r = C("lgInput", 40, 220, { text: "R̄" }), g1 = C("lgNand", 140, 30), g2 = C("lgNand", 140, 190),
            jq = C("elJunction", 235, 55), jqb = C("elJunction", 235, 215), q = C("lgOutput", 300, 50, { text: "Q" }), qb = C("lgOutput", 300, 210, { text: "Q̄" });
        r.closed = true;                                                                          // S̄ = 0, R̄ = 1: Q = 1 to start from
        wire(d, s, 0, g1, 0); wire(d, r, 0, g2, 1); wire(d, g1, 2, jq, 3); wire(d, jq, 1, q, 0); wire(d, g2, 2, jqb, 3); wire(d, jqb, 1, qb, 0);
        D.addEdge(d, jq.id, g2.id, { fromPin: 2, toPin: 0, endArrow: "none", kind: "straight", points: [{ x: 240, y: 130 }, { x: 125, y: 130 }, { x: 125, y: 210 }] });   // the cross-coupling
        D.addEdge(d, jqb.id, g1.id, { fromPin: 0, toPin: 1, endArrow: "none", kind: "straight", points: [{ x: 240, y: 160 }, { x: 115, y: 160 }, { x: 115, y: 70 }] });
    }) },
    counter2: { texts: [], build: (T) => build(T, (d, C) => {
        const clk = C("lgClock", 40, 90, { text: "CLK" }), f1 = C("lgDff", 140, 40), f2 = C("lgDff", 340, 40), q0 = C("lgOutput", 260, 50, { text: "Q0" }), q1 = C("lgOutput", 470, 50, { text: "Q1" });
        wire(d, clk, 0, f1, 1); wire(d, f1, 2, q0, 0); wire(d, f1, 3, f2, 1); wire(d, f2, 2, q1, 0);
        D.addEdge(d, f1.id, f1.id, { fromPin: 3, toPin: 0, endArrow: "none", kind: "straight", points: [{ x: 240, y: 100 }, { x: 240, y: 150 }, { x: 120, y: 150 }, { x: 120, y: 60 }] });   // Q̄ back to D: each flip-flop divides by two
        D.addEdge(d, f2.id, f2.id, { fromPin: 3, toPin: 0, endArrow: "none", kind: "straight", points: [{ x: 440, y: 100 }, { x: 440, y: 150 }, { x: 320, y: 150 }, { x: 320, y: 60 }] });
    }) },
    relayDriver: { texts: [], build: (T) => build(T, (d, C) => {
        const v5 = C("elVcc", 40, 170, { text: "+5 V" }), sw = C("elSwitch", 60, 220), rb = C("elResistor", 160, 230, { value: "1 kΩ" }), q = C("elNpn", 280, 210), g1 = C("elGround", 300, 290),
            v12 = C("elVcc", 300, 0, { text: "+12 V" }), ja = C("elJunction", 315, 45), k = C("elRelay", 300, 100, { value: "12 V" }), jb = C("elJunction", 315, 185),
            dd = C("elDiode", 200, 90, { rot: 270, w: 40, h: 60, value: "1N4007" }), lamp = C("elLamp", 400, 210, { rot: 90, w: 40, h: 60, value: "12 V" }), g2 = C("elGround", 400, 290);
        wire(d, v5, 0, sw, 0); wire(d, sw, 1, rb, 0); wire(d, rb, 1, q, 0); wire(d, q, 2, g1, 0);
        wire(d, v12, 0, ja, 0); wire(d, ja, 2, k, 0); wire(d, ja, 3, dd, 1); wire(d, k, 1, jb, 0); wire(d, jb, 2, q, 1); wire(d, jb, 3, dd, 0);
        wire(d, ja, 1, k, 2); wire(d, k, 3, lamp, 0); wire(d, lamp, 1, g2, 0);
    }) },
    attinyBlink: { texts: [], build: (T) => build(T, (d, C) => {
        const mcu = C("part:ATtiny85", 200, 80), v1 = C("elVcc", 230, 20, { text: "+5 V" }), g1 = C("elGround", 230, 220),
            v2 = C("elVcc", -40, 20, { text: "+5 V" }), cd = C("elCapacitor", -40, 60, { rot: 90, w: 40, h: 60 }), g2 = C("elGround", -40, 140),
            v3 = C("elVcc", 100, -10, { text: "+5 V" }), rr = C("elResistor", 110, 40, { rot: 90, w: 20, h: 80 }),
            rl = C("elResistor", 320, 110, { value: "330 Ω" }), led = C("elLed", 400, 130, { rot: 90, w: 40, h: 60 }), g3 = C("elGround", 400, 220);
        wire(d, v1, 0, mcu, 6); wire(d, mcu, 7, g1, 0); wire(d, v2, 0, cd, 0); wire(d, cd, 1, g2, 0); wire(d, v3, 0, rr, 0); wire(d, rr, 1, mcu, 0);
        wire(d, mcu, 3, rl, 0); wire(d, rl, 1, led, 0); wire(d, led, 1, g3, 0);
        [[190, 130], [190, 150], [290, 130], [290, 150]].forEach((p) => C("scNoConnect", p[0], p[1]));   // PB3, PB4, PB1, PB2 left free on purpose
        [[mcu, "Package_DIP:DIP-8_W7.62mm"], [cd, FP.c[0]], [rr, FP.r[0]], [rl, FP.r[0]], [led, FP.led[0]]].forEach((q) => { q[0].fields = { Footprint: q[1] }; });   // ready for a board in KiCad
    }) }
};
/* A starting circuit; its references follow the style given ("iec" default). */
function template(name, texts, style) {
    const T = TEMPLATES[name]; if (!T) throw new Error("schematic-editor: unknown template " + name);
    const labels = T.texts.map((t, i) => (texts && texts[i] ? String(texts[i]) : t));
    const d = D.normalize(T.build(labels));
    if (style === "gost") { const p = { pages: [{ diagram: d }] }; renumber(p, "gost"); } else d.page.refStyle = "iec";
    return d;
}
/* instruments of the simulation (the schematic editor's own shapes): a function generator, an oscilloscope probe */
D.registerShape("elFuncGen", D.electricShape(60, 40, { body: "M14 20A16 16 0 1 1 46 20A16 16 0 1 1 14 20Z", lines: "M0 20H14M46 20H60M20 15H24V25H28V15M31 20Q33.5 13 36 20Q38.5 27 41 20" }));   // its text: above it, beside it when turned
D.registerShape("scProbe", D.electricShape(40, 20, { body: "M12 4H34L38 10L34 16H12Z", lines: "M0 10H12M16 7H30", pins: [[0, 10, "left"]], label: "above" }));
const SHAPE_SETS = { electrical: D.SHAPE_SETS.electrical, logic: ["lgInput", "lgClock", "lgOutput"].concat(D.SHAPE_SETS.logic),
    instruments: ["elFuncGen", "scProbe", "elVoltmeter", "elAmmeter", "elDcSource", "elAcSource", "elCurrentSource", "elBattery", "lgInput", "lgClock", "lgOutput"],
    nets: ["scNetLabel", "scGlobalLabel", "elVcc", "scPowerArrow", "elGround", "scGndSignal", "scGndChassis", "scNoConnect", "scBusEntry", "elJunction", "elTerminal", "text"],
    parts: ["part:NE555", "part:LM317", "part:74HC00", "part:74HC04", "part:ATtiny85", "part:CONN2", "part:CONN3", "part:CONN4", "part:CONN6", "part:CONN8", "part:CONN2x5"],
    custom: [] };

/* ===== own components and the parts library =====
   A component of one's own is a definition: { name, prefix, prefixGost, value, subckt, kicad, pins: [{ num, name, side,
   type }] } (side: left | right | top | bottom; type: passive, input, output, bidir, power_in, power_out, nc). The
   symbol is drawn from it: a box with the pins on its sides, 20 px apart, names inside, numbers on the leads.
   A project keeps its own in project.extra.symbols (id -> definition; type "sym:<id>"); the parts library PARTS
   (type "part:<key>") comes with the editor. Both are registered as shapes before a project is read (the hook below),
   so their nodes survive normalizing, undo, saving and loading. */
const PIN_SIDES = ["left", "right", "top", "bottom"];
const PIN_TYPES = ["passive", "input", "output", "bidir", "power_in", "power_out", "nc"];
const SYMBOLS = {};                                                                    // type -> definition (normalized)
const pin = (num, name, side, type) => ({ num: String(num), name: name, side: side, type: type || "passive" });
const conn = (n) => ({ name: "Conn_01x" + String(n).padStart(2, "0"), prefix: "J", prefixGost: "X", value: "Conn_01x" + String(n).padStart(2, "0"),
    kicad: "Connector_Generic:Conn_01x" + String(n).padStart(2, "0"), tags: "connector", pins: Array.from({ length: n }, (_, i) => pin(i + 1, "Pin_" + (i + 1), "left")) });
/* ----- the parts library -----
   A row: [name, "IEC letters/GOST letters", "KiCad library:symbol", pins or units, power unit, tags].
   Pins of a box by side: "L: 14 SER i, 11 SRCLK i | R: 15 QA o | T: 16 VCC w | B: 8 GND w" — number, name, and a
   letter for the type (i input, o output, b bidirectional, w power in, W power out, n not connected; none: passive).
   Units (parts of one package, each drawn on its own: DD1.1, DD1.2 …): "nand 1 2 3; nand 4 5 6" — the kind (a
   standard symbol: its pins in that symbol's order) and the package pin numbers, or "box L: … | R: …" for a unit
   drawn as a box. The power unit (a box with the supply pins) is one more unit. A part of one unit of a kind
   ("npn 2 1 3": BC547) is the standard symbol with the real pin numbers. Tags: the words the page finds a part by
   (their texts are in the page's language files). */
const KINDS = { nand: "lgNand", and: "lgAnd", or: "lgOr", nor: "lgNor", xor: "lgXor", not: "lgNot", buf: "lgBuffer", opamp: "elOpAmp", cmp: "elOpAmp", npn: "elNpn", pnp: "elPnp", nmos: "elMosfet", diode: "elDiode" };
const KINDS_RECT = { nand: "lgNandIec", and: "lgAndIec", or: "lgOrIec", nor: "lgNorIec", xor: "lgXorIec", not: "lgNotIec" };   // the same gates as rectangles (GOST style)
const KIND_PINS = { nand: "iio", and: "iio", or: "iio", nor: "iio", xor: "iio", not: "io", buf: "io", opamp: "iio", cmp: "iio" };
const PIN_LETTER = { i: "input", o: "output", b: "bidir", w: "power_in", W: "power_out", n: "nc" }, SIDE_LETTER = { L: "left", R: "right", T: "top", B: "bottom" };
function pinSpec(spec) {
    const out = [];
    String(spec).split("|").forEach((part) => {
        const m = /^\s*([LRTB]):(.*)$/.exec(part); if (!m) return;
        m[2].split(",").forEach((s) => { const w = s.trim().split(/\s+/); if (w[0]) out.push(pin(w[0], w[1] || "", SIDE_LETTER[m[1]], PIN_LETTER[w[2]])); });
    });
    return out;
}
const P14 = "T: 14 VCC w | B: 7 GND w", P16 = "T: 16 VCC w | B: 8 GND w", D14 = "T: 14 VDD w | B: 7 VSS w", V84 = "T: 8 V+ w | B: 4 V- w", V411 = "T: 4 V+ w | B: 11 V- w";
const G4 = (k) => `${k} 1 2 3; ${k} 4 5 6; ${k} 9 10 8; ${k} 12 13 11`, C4 = (k) => `${k} 1 2 3; ${k} 5 6 4; ${k} 8 9 10; ${k} 12 13 11`;
const N6 = "not 1 2; not 3 4; not 5 6; not 9 8; not 11 10; not 13 12", OA2 = "opamp 2 3 1; opamp 6 5 7", OA4 = OA2 + "; opamp 9 10 8; opamp 13 12 14";
const seq = (from, to, name, type, n0) => { const out = [], step = from <= to ? 1 : -1; for (let i = from, k = n0 || 0; i !== to + step; i += step, k++) out.push(i + " " + name + k + (type ? " " + type : "")); return out.join(", "); };
const LIB = [
    // logic, 74HC
    ["74HC02", "U/DD", "74xx:74HC02", "nor 2 3 1; nor 5 6 4; nor 8 9 10; nor 11 12 13", P14, "logic nor"],
    ["74HC08", "U/DD", "74xx:74LS08", G4("and"), P14, "logic and"],
    ["74HC14", "U/DD", "74xx:74HC14", N6, P14, "logic not schmitt"],
    ["74HC32", "U/DD", "74xx:74LS32", G4("or"), P14, "logic or"],
    ["74HC86", "U/DD", "74xx:74HC86", G4("xor"), P14, "logic xor"],
    ["74HC74", "U/DD", "74xx:74HC74", "box L: 2 D i, 3 C i, 4 ~S i, 1 ~R i | R: 5 Q o, 6 ~Q o; box L: 12 D i, 11 C i, 10 ~S i, 13 ~R i | R: 9 Q o, 8 ~Q o", P14, "logic flipflop"],
    ["74HC125", "U/DD", "74xx:74LS125", "box L: 2 A i, 1 ~OE i | R: 3 Y o; box L: 5 A i, 4 ~OE i | R: 6 Y o; box L: 9 A i, 10 ~OE i | R: 8 Y o; box L: 12 A i, 13 ~OE i | R: 11 Y o", P14, "logic buffer"],
    ["74HC138", "U/DD", "74xx:74HC138", "L: 1 A0 i, 2 A1 i, 3 A2 i, 4 ~E1 i, 5 ~E2 i, 6 E3 i | R: 15 ~Y0 o, 14 ~Y1 o, 13 ~Y2 o, 12 ~Y3 o, 11 ~Y4 o, 10 ~Y5 o, 9 ~Y6 o, 7 ~Y7 o | " + P16, "", "logic decoder"],
    ["74HC139", "U/DD", "74xx:74LS139", "box L: 2 A0 i, 3 A1 i, 1 ~E i | R: 4 ~Y0 o, 5 ~Y1 o, 6 ~Y2 o, 7 ~Y3 o; box L: 14 A0 i, 13 A1 i, 15 ~E i | R: 12 ~Y0 o, 11 ~Y1 o, 10 ~Y2 o, 9 ~Y3 o", P16, "logic decoder"],
    ["74HC161", "U/DD", "74xx:74LS161", "L: 3 D0 i, 4 D1 i, 5 D2 i, 6 D3 i, 2 CP i, 7 CEP i, 10 CET i, 9 ~PE i, 1 ~MR i | R: 14 Q0 o, 13 Q1 o, 12 Q2 o, 11 Q3 o, 15 TC o | " + P16, "", "logic counter"],
    ["74HC164", "U/DD", "74xx:74HC164", "L: 1 A i, 2 B i, 8 CP i, 9 ~MR i | R: 3 Q0 o, 4 Q1 o, 5 Q2 o, 6 Q3 o, 10 Q4 o, 11 Q5 o, 12 Q6 o, 13 Q7 o | " + P14, "", "logic shiftreg"],
    ["74HC165", "U/DD", "74xx:74HC165", "L: 10 DS i, 11 D0 i, 12 D1 i, 13 D2 i, 14 D3 i, 3 D4 i, 4 D5 i, 5 D6 i, 6 D7 i, 1 ~PL i, 2 CP i, 15 ~CE i | R: 9 Q7 o, 7 ~Q7 o | " + P16, "", "logic shiftreg"],
    ["74HC244", "U/DD", "74xx:74HC244", "L: 2 1A0 i, 4 1A1 i, 6 1A2 i, 8 1A3 i, 1 ~1OE i, 11 2A0 i, 13 2A1 i, 15 2A2 i, 17 2A3 i, 19 ~2OE i | R: 18 1Y0 o, 16 1Y1 o, 14 1Y2 o, 12 1Y3 o, 9 2Y0 o, 7 2Y1 o, 5 2Y2 o, 3 2Y3 o | T: 20 VCC w | B: 10 GND w", "", "logic buffer"],
    ["74HC245", "U/DD", "74xx:74HC245", "L: " + seq(2, 9, "A", "b") + ", 1 DIR i, 19 ~OE i | R: " + seq(18, 11, "B", "b") + " | T: 20 VCC w | B: 10 GND w", "", "logic buffer"],
    ["74HC393", "U/DD", "74xx:74LS393", "box L: 1 CP i, 2 MR i | R: 3 Q0 o, 4 Q1 o, 5 Q2 o, 6 Q3 o; box L: 13 CP i, 12 MR i | R: 11 Q0 o, 10 Q1 o, 9 Q2 o, 8 Q3 o", P14, "logic counter"],
    ["74HC573", "U/DD", "74xx:74LS573", "L: " + seq(2, 9, "D", "i") + ", 11 LE i, 1 ~OE i | R: " + seq(19, 12, "Q", "o") + " | T: 20 VCC w | B: 10 GND w", "", "logic latch"],
    ["74HC574", "U/DD", "74xx:74HCT574", "L: " + seq(2, 9, "D", "i") + ", 11 CP i, 1 ~OE i | R: " + seq(19, 12, "Q", "o") + " | T: 20 VCC w | B: 10 GND w", "", "logic flipflop"],
    ["74HC595", "U/DD", "74xx:74HC595", "L: 14 SER i, 11 SRCLK i, 12 RCLK i, 10 ~SRCLR i, 13 ~OE i | R: 15 QA o, 1 QB o, 2 QC o, 3 QD o, 4 QE o, 5 QF o, 6 QG o, 7 QH o, 9 QH' o | " + P16, "", "logic shiftreg"],
    ["74HC4051", "U/DD", "74xx:74HC4051", "L: 13 Y0, 14 Y1, 15 Y2, 12 Y3, 1 Y4, 5 Y5, 2 Y6, 4 Y7, 11 S0 i, 10 S1 i, 9 S2 i, 6 ~E i | R: 3 Z | T: 16 VCC w | B: 8 GND w, 7 VEE w", "", "logic mux"],
    // logic, CD4000
    ["CD4001", "U/DD", "4xxx:4001", C4("nor"), D14, "logic nor"],
    ["CD4011", "U/DD", "4xxx:4011", C4("nand"), D14, "logic nand"],
    ["CD4013", "U/DD", "4xxx:4013", "box L: 5 D i, 3 C i, 6 S i, 4 R i | R: 1 Q o, 2 ~Q o; box L: 9 D i, 11 C i, 8 S i, 10 R i | R: 13 Q o, 12 ~Q o", D14, "logic flipflop"],
    ["CD4017", "U/DD", "4xxx:4017", "L: 14 CLK i, 13 CKEN i, 15 RST i | R: 3 Q0 o, 2 Q1 o, 4 Q2 o, 7 Q3 o, 10 Q4 o, 1 Q5 o, 5 Q6 o, 6 Q7 o, 9 Q8 o, 11 Q9 o, 12 CO o | T: 16 VDD w | B: 8 VSS w", "", "logic counter"],
    ["CD4040", "U/DD", "4xxx:4040", "L: 10 CLK i, 11 RST i | R: 9 Q1 o, 7 Q2 o, 6 Q3 o, 5 Q4 o, 3 Q5 o, 2 Q6 o, 4 Q7 o, 13 Q8 o, 12 Q9 o, 14 Q10 o, 15 Q11 o, 1 Q12 o | T: 16 VDD w | B: 8 VSS w", "", "logic counter"],
    ["CD4051", "U/DD", "4xxx:4051", "L: 13 X0, 14 X1, 15 X2, 12 X3, 1 X4, 5 X5, 2 X6, 4 X7, 11 A i, 10 B i, 9 C i, 6 INH i | R: 3 X | T: 16 VDD w | B: 8 VSS w, 7 VEE w", "", "logic mux"],
    ["CD4060", "U/DD", "4xxx:4060", "L: 11 CLKI i, 12 RST i | R: 10 ~CLKO o, 9 CLKO o, 7 Q4 o, 5 Q5 o, 4 Q6 o, 6 Q7 o, 14 Q8 o, 13 Q9 o, 15 Q10 o, 1 Q12 o, 2 Q13 o, 3 Q14 o | T: 16 VDD w | B: 8 VSS w", "", "logic counter"],
    ["CD4066", "U/DD", "4xxx:4066", "box L: 1 A, 13 C i | R: 2 B; box L: 4 A, 5 C i | R: 3 B; box L: 8 A, 6 C i | R: 9 B; box L: 11 A, 12 C i | R: 10 B", D14, "logic switch"],
    ["CD4069", "U/DD", "4xxx:4069", N6, D14, "logic not"],
    ["CD4070", "U/DD", "4xxx:4070", C4("xor"), D14, "logic xor"],
    ["CD4071", "U/DD", "4xxx:4071", C4("or"), D14, "logic or"],
    ["CD4081", "U/DD", "4xxx:4081", C4("and"), D14, "logic and"],
    // amplifiers and comparators
    ["LM358", "U/DA", "Amplifier_Operational:LM358", OA2, V84, "analog opamp"],
    ["LM324", "U/DA", "Amplifier_Operational:LM324", OA4, V411, "analog opamp"],
    ["TL072", "U/DA", "Amplifier_Operational:TL072", OA2, V84, "analog opamp"],
    ["TL074", "U/DA", "Amplifier_Operational:TL074", OA4, V411, "analog opamp"],
    ["NE5532", "U/DA", "Amplifier_Operational:NE5532", OA2, V84, "analog opamp audio"],
    ["MCP6002", "U/DA", "Amplifier_Operational:MCP6002-xP", OA2, V84, "analog opamp"],
    ["LM741", "U/DA", "Amplifier_Operational:LM741", "opamp 2 3 6", "T: 7 V+ w | B: 4 V- w | L: 1 NULL, 5 NULL | R: 8 NC n", "analog opamp"],
    ["TL071", "U/DA", "Amplifier_Operational:TL071", "opamp 2 3 6", "T: 7 V+ w | B: 4 V- w | L: 1 NULL, 5 NULL | R: 8 NC n", "analog opamp"],
    ["OP07", "U/DA", "Amplifier_Operational:OP07", "opamp 2 3 6", "T: 7 V+ w | B: 4 V- w | L: 1 VOS, 8 VOS | R: 5 NC n", "analog opamp"],
    ["LM393", "U/DA", "Comparator:LM393", "cmp 2 3 1; cmp 6 5 7", V84, "analog comparator"],
    ["LM339", "U/DA", "Comparator:LM339", "cmp 4 5 2; cmp 6 7 1; cmp 8 9 14; cmp 10 11 13", "T: 3 V+ w | B: 12 GND w", "analog comparator"],
    ["LM311", "U/DA", "Comparator:LM311", "L: 2 + i, 3 - i, 5 BAL, 6 STRB | R: 7 OUT o, 1 GND w | T: 8 V+ w | B: 4 V- w", "", "analog comparator"],
    ["LM386", "U/DA", "Amplifier_Audio:LM386", "L: 3 + i, 2 - i, 1 GAIN, 8 GAIN, 7 BYPASS | R: 5 OUT o | T: 6 VS w | B: 4 GND w", "", "analog audio"],
    ["TDA2030", "U/DA", "Amplifier_Audio:TDA2030", "L: 1 + i, 2 - i | R: 4 OUT o | T: 5 +VS w | B: 3 -VS w", "", "analog audio"],
    // power
    ["L7805", "U/DA", "Regulator_Linear:L7805", "L: 1 IN w | R: 3 OUT W | B: 2 GND w", "", "power regulator"],
    ["L7812", "U/DA", "Regulator_Linear:L7812", "L: 1 IN w | R: 3 OUT W | B: 2 GND w", "", "power regulator"],
    ["L7905", "U/DA", "Regulator_Linear:L7905", "L: 2 IN w | R: 3 OUT W | B: 1 GND w", "", "power regulator"],
    ["LM337", "U/DA", "Regulator_Linear:LM337_TO220", "L: 2 VI w | R: 3 VO W | B: 1 ADJ i", "", "power regulator"],
    ["AMS1117-3.3", "U/DA", "Regulator_Linear:AMS1117-3.3", "L: 3 VI w | R: 2 VO W | B: 1 GND w", "", "power regulator"],
    ["AMS1117-5.0", "U/DA", "Regulator_Linear:AMS1117-5.0", "L: 3 VI w | R: 2 VO W | B: 1 GND w", "", "power regulator"],
    ["LM1117-3.3", "U/DA", "Regulator_Linear:LM1117T-3.3", "L: 3 VI w | R: 2 VO W | B: 1 GND w", "", "power regulator"],
    ["MCP1700-3302E", "U/DA", "Regulator_Linear:MCP1700x-330xxTO", "L: 2 VI w | R: 3 VO W | B: 1 GND w", "", "power regulator"],
    ["AP2112K-3.3", "U/DA", "Regulator_Linear:AP2112K-3.3", "L: 1 VIN w, 3 EN i | R: 5 VOUT W, 4 NC n | B: 2 GND w", "", "power regulator"],
    ["LM2596S-5", "U/DA", "Regulator_Switching:LM2596S-5", "L: 1 VIN w, 5 ~ON/OFF i | R: 2 OUT o, 4 FB i | B: 3 GND w", "", "power converter"],
    ["LM2596S-ADJ", "U/DA", "Regulator_Switching:LM2596S-ADJ", "L: 1 VIN w, 5 ~ON/OFF i | R: 2 OUT o, 4 FB i | B: 3 GND w", "", "power converter"],
    ["MC34063", "U/DA", "Regulator_Switching:MC34063AP", "L: 6 VCC w, 7 IPK i, 8 DC, 3 TC | R: 1 SC, 2 SE, 5 CII i | B: 4 GND w", "", "power converter"],
    ["MT3608", "U/DA", "Regulator_Switching:MT3608", "L: 5 IN w, 4 EN i | R: 1 SW, 3 FB i, 6 NC n | B: 2 GND w", "", "power converter"],
    ["TP4056", "U/DA", "Battery_Management:TP4056-42-ESOP8", "L: 4 VCC w, 8 CE i, 1 TEMP i, 2 PROG | R: 5 BAT W, 7 ~CHRG o, 6 ~STDBY o | B: 3 GND w, 9 EPAD", "", "power battery"],
    ["TL431", "U/DA", "Reference_Voltage:TL431LP", "L: 1 REF i | T: 3 K | B: 2 A", "", "power reference"],
    // drivers
    ["ULN2003A", "U/DA", "Transistor_Array:ULN2003A", "L: " + seq(1, 7, "I", "i", 1) + " | R: " + seq(16, 10, "O", "o", 1) + " | T: 9 COM | B: 8 GND w", "", "driver"],
    ["ULN2803A", "U/DA", "Transistor_Array:ULN2803A", "L: " + seq(1, 8, "I", "i", 1) + " | R: " + seq(18, 11, "O", "o", 1) + " | T: 10 COM | B: 9 GND w", "", "driver"],
    ["L293D", "U/DA", "Driver_Motor:L293D", "L: 2 IN1 i, 7 IN2 i, 1 EN1-2 i, 10 IN3 i, 15 IN4 i, 9 EN3-4 i | R: 3 OUT1 o, 6 OUT2 o, 11 OUT3 o, 14 OUT4 o | T: 16 VCC1 w, 8 VCC2 w | B: 4 GND w, 5 GND w, 12 GND w, 13 GND w", "", "driver motor"],
    ["L298N", "U/DA", "Driver_Motor:L298N", "L: 5 IN1 i, 7 IN2 i, 6 ENA i, 10 IN3 i, 12 IN4 i, 11 ENB i | R: 2 OUT1 o, 3 OUT2 o, 13 OUT3 o, 14 OUT4 o, 1 SENSA, 15 SENSB | T: 9 VSS w, 4 VS w | B: 8 GND w", "", "driver motor"],
    ["A4988", "U/DA", "Driver_Motor:Pololu_Breakout_A4988", "L: 9 ~EN i, 10 MS1 i, 11 MS2 i, 12 MS3 i, 13 ~RST i, 14 ~SLP i, 15 STEP i, 16 DIR i | R: 4 1A o, 3 1B o, 5 2A o, 6 2B o | T: 2 VDD w, 8 VMOT w | B: 1 GND w, 7 GND w", "", "driver motor module"],
    ["IR2104", "U/DA", "Driver_FET:IR2104", "L: 2 IN i, 3 ~SD i | R: 8 VB, 7 HO o, 6 VS, 5 LO o | T: 1 VCC w | B: 4 COM w", "", "driver"],
    // interfaces
    ["MAX232", "U/DD", "Interface_UART:MAX232", "L: 11 T1IN i, 10 T2IN i, 12 R1OUT o, 9 R2OUT o, 1 C1+, 3 C1-, 4 C2+, 5 C2- | R: 14 T1OUT o, 7 T2OUT o, 13 R1IN i, 8 R2IN i, 2 VS+, 6 VS- | T: 16 VCC w | B: 15 GND w", "", "interface uart"],
    ["MAX485", "U/DD", "Interface_UART:MAX485E", "L: 1 RO o, 2 ~RE i, 3 DE i, 4 DI i | R: 6 A b, 7 B b | T: 8 VCC w | B: 5 GND w", "", "interface uart"],
    ["CH340G", "U/DD", "Interface_USB:CH340G", "L: 5 UD+ b, 6 UD- b, 7 XI i, 8 XO o, 4 V3, 15 R232 i | R: 2 TXD o, 3 RXD i, 9 ~CTS i, 10 ~DSR i, 11 ~RI i, 12 ~DCD i, 13 ~DTR o, 14 ~RTS o | T: 16 VCC w | B: 1 GND w", "", "interface usb uart"],
    ["FT232RL", "U/DD", "Interface_USB:FT232RL", "L: 15 USBD+ b, 16 USBD- b, 19 ~RESET i, 27 OSCI i, 28 OSCO o, 17 3V3OUT W, 26 TEST i | R: 1 TXD o, 5 RXD i, 3 ~RTS o, 11 ~CTS i, 2 ~DTR o, 9 ~DSR i, 10 ~DCD i, 6 ~RI i, 23 CBUS0 b, 22 CBUS1 b, 13 CBUS2 b, 14 CBUS3 b, 12 CBUS4 b | T: 20 VCC w, 4 VCCIO w | B: 7 GND w, 18 GND w, 21 GND w, 25 AGND w", "", "interface usb uart"],
    ["MCP2515", "U/DD", "Interface_CAN_LIN:MCP2515-xSO", "L: 13 SCK i, 14 SI i, 15 SO o, 16 ~CS i, 17 ~RESET i, 12 ~INT o, 8 OSC1 i, 7 OSC2 o, 3 CLKOUT o | R: 1 TXCAN o, 2 RXCAN i, 4 ~TX0RTS i, 5 ~TX1RTS i, 6 ~TX2RTS i, 11 ~RX0BF o, 10 ~RX1BF o | T: 18 VDD w | B: 9 VSS w", "", "interface can"],
    ["MCP2551", "U/DD", "Interface_CAN_LIN:MCP2551-I-P", "L: 1 TXD i, 4 RXD o, 8 RS i, 5 VREF o | R: 7 CANH b, 6 CANL b | T: 3 VDD w | B: 2 VSS w", "", "interface can"],
    ["PCF8574", "U/DD", "Interface_Expansion:PCF8574", "L: 15 SDA b, 14 SCL i, 13 ~INT o, 1 A0 i, 2 A1 i, 3 A2 i | R: 4 P0 b, 5 P1 b, 6 P2 b, 7 P3 b, 9 P4 b, 10 P5 b, 11 P6 b, 12 P7 b | T: 16 VDD w | B: 8 VSS w", "", "interface i2c expander"],
    ["MCP23017", "U/DD", "Interface_Expansion:MCP23017_SP", "L: 13 SDA b, 12 SCK i, 15 A0 i, 16 A1 i, 17 A2 i, 18 ~RESET i, 20 INTA o, 19 INTB o, 11 NC n, 14 NC n | R: " + seq(21, 28, "GPA", "b") + ", " + seq(1, 8, "GPB", "b") + " | T: 9 VDD w | B: 10 VSS w", "", "interface i2c expander"],
    // memory, clocks, sensors, converters
    ["24LC256", "U/DD", "Memory_EEPROM:24LC256", "L: 1 A0 i, 2 A1 i, 3 A2 i, 7 WP i | R: 5 SDA b, 6 SCL i | T: 8 VCC w | B: 4 GND w", "", "memory i2c"],
    ["W25Q32", "U/DD", "Memory_Flash:W25Q32JVSS", "L: 1 ~CS i, 6 CLK i, 5 DI b, 2 DO b | R: 3 ~WP b, 7 ~HOLD b | T: 8 VCC w | B: 4 GND w", "", "memory spi"],
    ["DS1307", "U/DD", "Timer_RTC:DS1307+", "L: 1 X1, 2 X2, 3 VBAT w | R: 5 SDA b, 6 SCL i, 7 SQW/OUT o | T: 8 VCC w | B: 4 GND w", "", "clock i2c"],
    ["DS3231", "U/DD", "Timer_RTC:DS3231M", "L: 14 VBAT w, 4 ~RST b | R: 15 SDA b, 16 SCL i, 3 ~INT/SQW o, 1 32KHZ o | T: 2 VCC w | B: 13 GND w, " + [5, 6, 7, 8, 9, 10, 11, 12].map((k) => k + " GND").join(", "), "", "clock i2c"],
    ["DS18B20", "U/DA", "Sensor_Temperature:DS18B20", "R: 2 DQ b | T: 3 VDD w | B: 1 GND w", "", "sensor temperature"],
    ["LM35", "U/DA", "Sensor_Temperature:LM35-LP", "R: 2 VOUT o | T: 1 +VS w | B: 3 GND w", "", "sensor temperature"],
    ["DHT11", "U/DA", "Sensor:DHT11", "R: 2 DATA b, 3 NC n | T: 1 VDD w | B: 4 GND w", "", "sensor temperature humidity"],
    ["LM75", "U/DA", "Sensor_Temperature:LM75B", "L: 1 SDA b, 2 SCL i, 3 OS o | R: 7 A0 i, 6 A1 i, 5 A2 i | T: 8 VCC w | B: 4 GND w", "", "sensor temperature i2c"],
    ["BME280", "U/DA", "Sensor:BME280", "L: 4 SCK i, 3 SDI b, 5 SDO b, 2 CSB i | T: 8 VDD w, 6 VDDIO w | B: 1 GND w, 7 GND w", "", "sensor temperature humidity pressure i2c"],
    ["ACS712", "U/DA", "Sensor_Current:ACS712xLCTR-05B", "L: 1 IP+, 2 IP+, 3 IP-, 4 IP- | R: 7 VIOUT o, 6 FILTER | T: 8 VCC w | B: 5 GND w", "", "sensor current"],
    ["INA219", "U/DA", "Sensor_Energy:INA219AxD", "L: 8 IN+ i, 7 IN- i, 2 A0 i, 1 A1 i | R: 3 SDA b, 4 SCL i | T: 5 VS w | B: 6 GND w", "", "sensor current i2c"],
    ["MCP3008", "U/DA", "Analog_ADC:MCP3008", "L: " + seq(1, 8, "CH", "i") + " | R: 13 CLK i, 12 DOUT o, 11 DIN i, 10 ~CS i, 15 VREF i | T: 16 VDD w | B: 14 AGND w, 9 DGND w", "", "adc spi"],
    ["ADS1115", "U/DA", "Analog_ADC:ADS1115IDGS", "L: 4 AIN0 i, 5 AIN1 i, 6 AIN2 i, 7 AIN3 i, 1 ADDR i | R: 9 SDA b, 10 SCL i, 2 ALERT o | T: 8 VDD w | B: 3 GND w", "", "adc i2c"],
    ["MCP4725", "U/DA", "Analog_DAC:MCP4725xxx-xCH", "L: 4 SDA b, 5 SCL i, 6 A0 i | R: 1 VOUT o | T: 3 VDD w | B: 2 VSS w", "", "dac i2c"],
    ["HX711", "U/DA", "Analog_ADC:HX711", "L: 8 INA+ i, 7 INA- i, 10 INB+ i, 9 INB- i, 6 VBG, 4 VFB i, 2 BASE o, 15 RATE i, 14 XI i, 13 XO | R: 12 DOUT o, 11 PD_SCK i | T: 16 DVDD w, 3 AVDD w, 1 VSUP w | B: 5 AGND w", "", "adc sensor"],
    // optocouplers, displays
    ["4N25", "U/U", "Isolator:4N25", "L: 1 A, 2 K | R: 5 C, 4 E, 6 B, 3 NC n", "", "opto"],
    ["MOC3021", "U/U", "Relay_SolidState:MOC3021M", "L: 1 A, 2 K | R: 6 MT, 4 MT, 3 NC n, 5 NC n", "", "opto triac"],
    ["6N137", "U/U", "Isolator:6N137", "L: 2 A, 3 K | R: 6 VO o, 7 EN i, 1 NC n, 4 NC n | T: 8 VCC w | B: 5 GND w", "", "opto"],
    ["LCD1602", "DS/HG", "Display_Character:WC1602A", "L: 4 RS i, 5 R/W i, 6 E i, " + seq(7, 14, "D", "b") + ", 3 VO i | R: 15 LED+, 16 LED- | T: 2 VDD w | B: 1 VSS w", "", "display"],
    ["MAX7219", "U/DD", "Driver_LED:MAX7219", "L: 1 DIN i, 13 CLK i, 12 LOAD i, 18 ISET i | R: 2 DIG0 o, 11 DIG1 o, 6 DIG2 o, 7 DIG3 o, 3 DIG4 o, 10 DIG5 o, 5 DIG6 o, 8 DIG7 o, 14 SEGA o, 16 SEGB o, 20 SEGC o, 23 SEGD o, 21 SEGE o, 15 SEGF o, 17 SEGG o, 22 SEGDP o, 24 DOUT o | T: 19 V+ w | B: 4 GND w, 9 GND w", "", "display driver spi"],
    ["WS2812B", "D/HL", "LED:WS2812B", "L: 4 DIN i | R: 2 DOUT o | T: 1 VDD w | B: 3 VSS w", "", "display led"],
    // transistors and diodes with their real pins
    ["BC547", "Q/VT", "Transistor_BJT:BC547", "npn 2 1 3", "", "transistor npn"],
    ["BC337", "Q/VT", "Transistor_BJT:BC337", "npn 2 1 3", "", "transistor npn"],
    ["2N3904", "Q/VT", "Transistor_BJT:2N3904", "npn 2 3 1", "", "transistor npn"],
    ["PN2222A", "Q/VT", "Transistor_BJT:PN2222A", "npn 2 3 1", "", "transistor npn"],
    ["S8050", "Q/VT", "Transistor_BJT:S8050", "npn 2 3 1", "", "transistor npn"],
    ["BD139", "Q/VT", "Transistor_BJT:BD139", "npn 3 2 1", "", "transistor npn"],
    ["TIP41C", "Q/VT", "Transistor_BJT:TIP41C", "npn 1 2 3", "", "transistor npn"],
    ["TIP120", "Q/VT", "Transistor_BJT:TIP120", "npn 1 2 3", "", "transistor npn darlington"],
    ["BC557", "Q/VT", "Transistor_BJT:BC557", "pnp 2 1 3", "", "transistor pnp"],
    ["BC327", "Q/VT", "Transistor_BJT:BC327", "pnp 2 1 3", "", "transistor pnp"],
    ["2N3906", "Q/VT", "Transistor_BJT:2N3906", "pnp 2 3 1", "", "transistor pnp"],
    ["2N7000", "Q/VT", "Transistor_FET:2N7000", "nmos 2 3 1", "", "transistor mosfet"],
    ["BS170", "Q/VT", "Transistor_FET:BS170", "nmos 2 1 3", "", "transistor mosfet"],
    ["IRF540N", "Q/VT", "Transistor_FET:IRF540N", "nmos 1 2 3", "", "transistor mosfet"],
    ["IRLZ44N", "Q/VT", "Transistor_FET:IRLZ44N", "nmos 1 2 3", "", "transistor mosfet"],
    ["IRF3205", "Q/VT", "Transistor_FET:IRF3205", "nmos 1 2 3", "", "transistor mosfet"],
    ["AO3400A", "Q/VT", "Transistor_FET:AO3400A", "nmos 1 3 2", "", "transistor mosfet"],
    ["BSS138", "Q/VT", "Transistor_FET:BSS138", "nmos 1 3 2", "", "transistor mosfet"],
    ["1N4148", "D/VD", "Diode:1N4148", "diode 2 1", "", "diode"],
    ["1N4007", "D/VD", "Diode:1N4007", "diode 2 1", "", "diode"],
    ["1N5819", "D/VD", "Diode:1N5819", "diode 2 1", "", "diode schottky"],
    ["Bridge", "D/VD", "Device:D_Bridge_+-AA", "L: 3 ~, 4 ~ | R: 1 +, 2 -", "", "diode bridge"],
    // microcontrollers and modules
    ["ATmega328P", "U/DD", "MCU_Microchip_ATmega:ATmega328P-P", "L: 1 ~RESET b, 9 XTAL1 b, 10 XTAL2 b, 21 AREF, 23 PC0 b, 24 PC1 b, 25 PC2 b, 26 PC3 b, 27 PC4 b, 28 PC5 b | R: 2 PD0 b, 3 PD1 b, 4 PD2 b, 5 PD3 b, 6 PD4 b, 11 PD5 b, 12 PD6 b, 13 PD7 b, 14 PB0 b, 15 PB1 b, 16 PB2 b, 17 PB3 b, 18 PB4 b, 19 PB5 b | T: 7 VCC w, 20 AVCC w | B: 8 GND w, 22 GND w", "", "mcu avr"],
    ["ATmega8A", "U/DD", "MCU_Microchip_ATmega:ATmega8A-P", "L: 1 ~RESET b, 9 XTAL1 b, 10 XTAL2 b, 21 AREF, 23 PC0 b, 24 PC1 b, 25 PC2 b, 26 PC3 b, 27 PC4 b, 28 PC5 b | R: 2 PD0 b, 3 PD1 b, 4 PD2 b, 5 PD3 b, 6 PD4 b, 11 PD5 b, 12 PD6 b, 13 PD7 b, 14 PB0 b, 15 PB1 b, 16 PB2 b, 17 PB3 b, 18 PB4 b, 19 PB5 b | T: 7 VCC w, 20 AVCC w | B: 8 GND w, 22 GND w", "", "mcu avr"],
    ["ATtiny13A", "U/DD", "MCU_Microchip_ATtiny:ATtiny13A-P", "L: 1 PB5 b, 2 PB3 b, 3 PB4 b | R: 5 PB0 b, 6 PB1 b, 7 PB2 b | T: 8 VCC w | B: 4 GND w", "", "mcu avr"],
    ["ATtiny2313A", "U/DD", "MCU_Microchip_ATtiny:ATtiny2313A-P", "L: 1 ~RESET b, 5 XTAL1 b, 4 XTAL2 b, 2 PD0 b, 3 PD1 b, 6 PD2 b, 7 PD3 b, 8 PD4 b, 9 PD5 b, 11 PD6 b | R: " + seq(12, 19, "PB", "b") + " | T: 20 VCC w | B: 10 GND w", "", "mcu avr"],
    ["ATtiny84A", "U/DD", "MCU_Microchip_ATtiny:ATtiny84A-P", "L: 2 PB0 b, 3 PB1 b, 5 PB2 b, 4 PB3 b | R: " + seq(13, 6, "PA", "b") + " | T: 1 VCC w | B: 14 GND w", "", "mcu avr"],
    ["PIC12F675", "U/DD", "MCU_Microchip_PIC12:PIC12F675-xP", "L: 7 GP0 b, 6 GP1 b, 5 GP2 b | R: 4 GP3 i, 3 GP4 b, 2 GP5 b | T: 1 VDD w | B: 8 VSS w", "", "mcu pic"],
    ["PIC16F628A", "U/DD", "MCU_Microchip_PIC16:PIC16F628A-IP", "L: 17 RA0 b, 18 RA1 b, 1 RA2 b, 2 RA3 b, 3 RA4 b, 4 RA5 i, 15 RA6 b, 16 RA7 b | R: " + seq(6, 13, "RB", "b") + " | T: 14 VDD w | B: 5 VSS w", "", "mcu pic"],
    ["STM32F103C8", "U/DD", "MCU_ST_STM32F1:STM32F103C8Tx", "L: 7 NRST i, 44 BOOT0 i, 5 PD0 b, 6 PD1 b, 2 PC13 b, 3 PC14 b, 4 PC15 b, " + seq(18, 20, "PB", "b") + ", " + seq(39, 43, "PB", "b", 3) + ", 45 PB8 b, 46 PB9 b, 21 PB10 b, 22 PB11 b, " + seq(25, 28, "PB", "b", 12) +
        " | R: " + seq(10, 17, "PA", "b") + ", " + seq(29, 34, "PA", "b", 8) + ", 37 PA14 b, 38 PA15 b | T: 1 VBAT w, 24 VDD w, 36 VDD w, 48 VDD w, 9 VDDA w | B: 23 VSS w, 35 VSS w, 47 VSS w, 8 VSSA w", "", "mcu stm32"],
    ["Arduino Nano", "A/A", "MCU_Module:Arduino_Nano_v3.x", "L: 1 D1/TX b, 2 D0/RX b, 3 ~RESET i, 5 D2 b, 6 D3 b, 7 D4 b, 8 D5 b, 9 D6 b, 10 D7 b, 11 D8 b, 12 D9 b, 13 D10 b, 14 D11 b, 15 D12 b, 16 D13 b | R: 18 AREF i, 19 A0 b, 20 A1 b, 21 A2 b, 22 A3 b, 23 A4 b, 24 A5 b, 25 A6 i, 26 A7 i, 28 ~RESET i | T: 30 VIN w, 27 +5V W, 17 3V3 W | B: 4 GND w, 29 GND w", "", "mcu module arduino"],
    ["Arduino UNO", "A/A", "MCU_Module:Arduino_UNO_R3", "L: 3 ~RESET i, 2 IOREF o, 30 AREF i, 9 A0 b, 10 A1 b, 11 A2 b, 12 A3 b, 13 A4 b, 14 A5 b, 31 SDA b, 32 SCL b, 1 NC n | R: 15 D0/RX b, 16 D1/TX b, " + seq(17, 28, "D", "b", 2) + " | T: 8 VIN w, 5 +5V W, 4 3V3 W | B: 6 GND w, 7 GND w, 29 GND w", "", "mcu module arduino"],
    ["ESP32-WROOM-32", "U/DD", "RF_Module:ESP32-WROOM-32", "L: 3 EN i, 4 VP i, 5 VN i, 6 IO34 i, 7 IO35 i, 8 IO32 b, 9 IO33 b, 10 IO25 b, 11 IO26 b, 12 IO27 b, 13 IO14 b, 14 IO12 b, 16 IO13 b, 17 SD2 b, 18 SD3 b, 19 CMD b, 20 CLK b, 21 SD0 b, 22 SD1 b | R: 37 IO23 b, 36 IO22 b, 35 TXD0 b, 34 RXD0 b, 33 IO21 b, 32 NC n, 31 IO19 b, 30 IO18 b, 29 IO5 b, 28 IO17 b, 27 IO16 b, 26 IO4 b, 25 IO0 b, 24 IO2 b, 23 IO15 b | T: 2 VDD w | B: 1 GND w, 15 GND w, 38 GND w, 39 GND w", "", "mcu module esp wifi"],
    ["ESP-12F", "U/DD", "RF_Module:ESP-12F", "L: 1 RST i, 3 EN i, 2 ADC i, 4 GPIO16 b, 5 GPIO14 b, 6 GPIO12 b, 7 GPIO13 b, 9 CS0 b, 10 MISO b, 11 GPIO9 b, 12 GPIO10 b, 13 MOSI b, 14 SCLK b | R: 22 TXD b, 21 RXD b, 20 GPIO5 b, 19 GPIO4 b, 18 GPIO0 b, 17 GPIO2 b, 16 GPIO15 b | T: 8 VCC w | B: 15 GND w", "", "mcu module esp wifi"],
    ["WeMos D1 mini", "A/A", "MCU_Module:WeMos_D1_mini", "L: 1 ~RST i, 2 A0 i, 3 D0 b, 4 D5 b, 5 D6 b, 6 D7 b, 7 D8 b | R: 16 TX b, 15 RX b, 14 D1 b, 13 D2 b, 12 D3 b, 11 D4 b | T: 9 5V w, 8 3V3 W | B: 10 GND w", "", "mcu module esp wifi"],
    ["NRF24L01", "U/DD", "RF:NRF24L01_Breakout", "L: 3 CE i, 4 ~CSN i, 5 SCK i, 6 MOSI i, 7 MISO o, 8 IRQ o | T: 2 VCC w | B: 1 GND w", "", "module radio spi"],
    // connectors and electromechanical parts
    ["USB Micro-B", "J/X", "Connector:USB_B_Micro", "R: 1 VBUS W, 3 D+ b, 2 D- b, 4 ID | B: 5 GND w, 6 Shield", "", "connector usb"],
    ["USB A", "J/X", "Connector:USB_A", "R: 1 VBUS W, 3 D+ b, 2 D- b | B: 4 GND w, 5 Shield", "", "connector usb"],
    ["USB-C", "J/X", "Connector:USB_C_Receptacle_USB2.0_16P", "R: A4 VBUS W, A9 VBUS W, B4 VBUS W, B9 VBUS W, A5 CC1 b, B5 CC2 b, A6 D+ b, A7 D- b, B6 D+ b, B7 D- b, A8 SBU1 b, B8 SBU2 b | B: A1 GND w, A12 GND w, B1 GND w, B12 GND w, S1 SHIELD", "", "connector usb"],
    ["Barrel jack", "J/X", "Connector:Barrel_Jack_Switch", "R: 1 +, 3 SW, 2 -", "", "connector power"],
    ["Audio jack", "J/X", "Connector_Audio:AudioJack3", "R: T T, R R, S S", "", "connector audio"],
    ["microSD", "J/X", "Connector:Micro_SD_Card", "L: 1 DAT2 b, 2 DAT3/CD b, 3 CMD b, 5 CLK i, 7 DAT0 b, 8 DAT1 b | T: 4 VDD w | B: 6 VSS w, 9 SHIELD", "", "connector memory"],
    ["DB9", "J/X", "Connector:DE9_Receptacle", "L: 1 1, 2 2, 3 3, 4 4, 5 5 | R: 6 6, 7 7, 8 8, 9 9", "", "connector uart"],
    ["Screw terminal 2", "J/X", "Connector:Screw_Terminal_01x02", "L: 1 Pin_1, 2 Pin_2", "", "connector"],
    ["Screw terminal 3", "J/X", "Connector:Screw_Terminal_01x03", "L: 1 Pin_1, 2 Pin_2, 3 Pin_3", "", "connector"],
    ["AVR ISP", "J/X", "Connector:AVR-ISP-6", "L: 1 MISO, 3 SCK, 5 ~RST | R: 2 VCC, 4 MOSI, 6 GND", "", "connector avr"],
    ["Raspberry Pi", "J/X", "Connector:Raspberry_Pi_2_3", "L: 3 GPIO2 b, 5 GPIO3 b, 7 GPIO4 b, 29 GPIO5 b, 31 GPIO6 b, 26 GPIO7 b, 24 GPIO8 b, 21 GPIO9 b, 19 GPIO10 b, 23 GPIO11 b, 32 GPIO12 b, 33 GPIO13 b, 8 GPIO14 b, 10 GPIO15 b | R: 36 GPIO16 b, 11 GPIO17 b, 12 GPIO18 b, 35 GPIO19 b, 38 GPIO20 b, 40 GPIO21 b, 15 GPIO22 b, 16 GPIO23 b, 18 GPIO24 b, 22 GPIO25 b, 37 GPIO26 b, 13 GPIO27 b, 27 ID_SD b, 28 ID_SC b | T: 2 5V w, 4 5V w, 1 3V3 w, 17 3V3 w | B: 6 GND w, 9 GND w, 14 GND w, 20 GND w, 25 GND w, 30 GND w, 34 GND w, 39 GND w", "", "connector module"],
    ["Relay SRD", "K/K", "Relay:SANYOU_SRD_Form_C", "L: 2 A1, 5 A2 | R: 1 COM, 3 NO, 4 NC", "", "relay"],
    ["Encoder", "S/SA", "Device:RotaryEncoder_Switch", "L: A A, C C, B B | R: S1 S1, S2 S2", "", "switch encoder"]
];
const PARTS = {
    NE555: { tags: "analog timer", name: "NE555", prefix: "U", prefixGost: "DA", value: "NE555", kicad: "Timer:NE555P", pins: [pin(2, "TR", "left", "input"), pin(6, "THR", "left", "input"), pin(5, "CV", "left", "input"), pin(4, "R", "left", "input"),
        pin(3, "Q", "right", "output"), pin(7, "DIS", "right", "passive"), pin(8, "VCC", "top", "power_in"), pin(1, "GND", "bottom", "power_in")] },
    LM317: { tags: "power regulator", name: "LM317", prefix: "U", prefixGost: "DA", value: "LM317", subckt: "LM317", kicad: "Regulator_Linear:LM317_TO-220",
        pins: [pin(3, "VI", "left", "power_in"), pin(2, "VO", "right", "power_out"), pin(1, "ADJ", "bottom", "input")] },
    "74HC00": { tags: "logic nand", unitSpec: G4("nand"), powerSpec: P14, name: "74HC00", prefix: "U", prefixGost: "DD", value: "74HC00", kicad: "74xx:74HC00",
        pins: [pin(1, "1A", "left", "input"), pin(2, "1B", "left", "input"), pin(4, "2A", "left", "input"), pin(5, "2B", "left", "input"), pin(9, "3A", "left", "input"), pin(10, "3B", "left", "input"),
            pin(12, "4A", "left", "input"), pin(13, "4B", "left", "input"), pin(3, "1Y", "right", "output"), pin(6, "2Y", "right", "output"), pin(8, "3Y", "right", "output"), pin(11, "4Y", "right", "output"),
            pin(14, "VCC", "top", "power_in"), pin(7, "GND", "bottom", "power_in")] },
    "74HC04": { tags: "logic not", unitSpec: N6, powerSpec: P14, name: "74HC04", prefix: "U", prefixGost: "DD", value: "74HC04", kicad: "74xx:74HC04",
        pins: [pin(1, "1A", "left", "input"), pin(3, "2A", "left", "input"), pin(5, "3A", "left", "input"), pin(9, "4A", "left", "input"), pin(11, "5A", "left", "input"), pin(13, "6A", "left", "input"),
            pin(2, "1Y", "right", "output"), pin(4, "2Y", "right", "output"), pin(6, "3Y", "right", "output"), pin(8, "4Y", "right", "output"), pin(10, "5Y", "right", "output"), pin(12, "6Y", "right", "output"),
            pin(14, "VCC", "top", "power_in"), pin(7, "GND", "bottom", "power_in")] },
    ATtiny85: { tags: "mcu avr", name: "ATtiny85", prefix: "U", prefixGost: "DD", value: "ATtiny85-20P", kicad: "MCU_Microchip_ATtiny:ATtiny85-20P",
        pins: [pin(1, "PB5", "left", "bidir"), pin(2, "PB3", "left", "bidir"), pin(3, "PB4", "left", "bidir"), pin(5, "PB0", "right", "bidir"), pin(6, "PB1", "right", "bidir"), pin(7, "PB2", "right", "bidir"),
            pin(8, "VCC", "top", "power_in"), pin(4, "GND", "bottom", "power_in")] },
    CONN2: conn(2), CONN3: conn(3), CONN4: conn(4), CONN5: conn(5), CONN6: conn(6), CONN8: conn(8), CONN10: conn(10),
    CONN2x5: { tags: "connector", name: "Conn_02x05", prefix: "J", prefixGost: "X", value: "Conn_02x05", kicad: "Connector_Generic:Conn_02x05_Odd_Even",
        pins: [1, 3, 5, 7, 9].map((k) => pin(k, "Pin_" + k, "left")).concat([2, 4, 6, 8, 10].map((k) => pin(k, "Pin_" + k, "right"))) }
};
/* a row of LIB -> a definition: pins (the whole package as one box), units and the power unit when it has them */
const UNIT_NAMES = { opamp: ["-", "+", "O"], cmp: ["-", "+", "O"], npn: ["B", "C", "E"], pnp: ["B", "C", "E"], nmos: ["G", "D", "S"], diode: ["A", "K"] };
function unitList(spec) { return String(spec).split(";").map((u) => { u = u.trim(); if (/^box\s/.test(u)) return { pins: pinSpec(u.slice(4)) }; const w = u.split(/\s+/); return { kind: w[0], nums: w.slice(1) }; }); }
function kindPins(u, k, many) {
    return u.nums.map((num, i) => { const out = (KIND_PINS[u.kind] || "")[i] === "o", nm = UNIT_NAMES[u.kind] ? UNIT_NAMES[u.kind][i] : out ? "Y" : String.fromCharCode(65 + i);
        return pin(num, (many ? k + 1 : "") + nm, out ? "right" : "left", (KIND_PINS[u.kind] || "")[i] === "i" ? "input" : out ? "output" : "passive"); });
}
function withUnits(def) {
    if (!def.unitSpec) return def;
    def.units = unitList(def.unitSpec); if (def.powerSpec) def.power = pinSpec(def.powerSpec);
    if (!def.pins) def.pins = def.units.reduce((all, u, k) => all.concat(u.kind ? kindPins(u, k, def.units.length > 1) : u.pins), []).concat(def.power || []);
    return def;
}
LIB.forEach((r) => {
    const pre = r[1].split("/"), box = /^\s*[LRTB]:/.test(r[3]), def = { name: r[0], prefix: pre[0], prefixGost: pre[1], value: r[0], kicad: r[2], tags: r[5] || "" };
    if (box) def.pins = pinSpec(r[3]); else { def.unitSpec = r[3]; def.powerSpec = r[4]; }
    PARTS[r[0].replace(/[^A-Za-z0-9]/g, "_")] = def;
});
Object.keys(PARTS).forEach((k) => withUnits(PARTS[k]));
const S2 = (v, max) => (v == null ? "" : String(v)).trim().slice(0, max);
function normalizeSymbol(def) {
    def = def || {};
    const prefix = /^[A-Z]{1,4}$/.test(S2(def.prefix, 4)) ? S2(def.prefix, 4) : "U", ident = (v) => (/^[A-Za-z_][\w.+-]*$/.test(S2(v, 60)) ? S2(v, 60) : "");
    const pins = (Array.isArray(def.pins) ? def.pins : []).slice(0, 64).map((p, i) => ({ num: S2(p && p.num, 6) || String(i + 1), name: S2(p && p.name, 16),
        side: PIN_SIDES.indexOf(p && p.side) >= 0 ? p.side : "left", type: PIN_TYPES.indexOf(p && p.type) >= 0 ? p.type : "passive" }));
    return { name: S2(def.name, 40) || "Part", prefix: prefix, prefixGost: /^[A-Z]{1,4}$/.test(S2(def.prefixGost, 4)) ? S2(def.prefixGost, 4) : prefix,
        value: S2(def.value, 60), subckt: ident(def.subckt), kicad: /^[\w.+-]+:[\w.+-]+$/.test(S2(def.kicad, 100)) ? S2(def.kicad, 100) : "", pins: pins.length ? pins : [pin(1, "", "left")] };
}
/* the drawing of a definition: a box (as wide as the pin names need), 20 px between pins, leads 20 px long */
function symbolGeometry(d) {
    const by = { left: [], right: [], top: [], bottom: [] }; d.pins.forEach((p, i) => by[p.side].push(i));
    const L = by.left.length, R = by.right.length, T = by.top.length, B = by.bottom.length, ch = 5.6;
    const longest = (list) => list.reduce((m, i) => Math.max(m, d.pins[i].name.length), 0);
    const nameW = (longest(by.left) + longest(by.right)) * ch + 16 + (L && R ? 8 : 0);
    const bw = Math.max(40, Math.ceil(Math.max(nameW, (Math.max(T, B) + 1) * 20) / 20) * 20), bh = Math.max(40, (Math.max(L, R) + 1) * 20);
    const x0 = L ? 20 : 0, y0 = T ? 20 : 0, x1 = x0 + bw, y1 = y0 + bh, W = x1 + (R ? 20 : 0), H = y1 + (B ? 20 : 0);
    const pins = new Array(d.pins.length), glyphs = []; let lines = "";
    by.left.forEach((i, k) => { const y = y0 + 20 * (k + 1), p = d.pins[i]; pins[i] = [0, y, "left"]; lines += `M0 ${y}H${x0}`; if (p.name) glyphs.push([p.name, x0 + 3, y, 9, "start"]); glyphs.push([p.num, 10, y - 5, 7, "middle"]); });
    by.right.forEach((i, k) => { const y = y0 + 20 * (k + 1), p = d.pins[i]; pins[i] = [W, y, "right"]; lines += `M${x1} ${y}H${W}`; if (p.name) glyphs.push([p.name, x1 - 3, y, 9, "end"]); glyphs.push([p.num, x1 + 10, y - 5, 7, "middle"]); });
    const tx = (k, n) => x0 + Math.round((bw - (n - 1) * 20) / 2 / 10) * 10 + 20 * k;   // top and bottom pins in the middle of their side
    by.top.forEach((i, k) => { const x = tx(k, T), p = d.pins[i]; pins[i] = [x, 0, "top"]; lines += `M${x} 0V${y0}`; if (p.name) glyphs.push([p.name, x, y0 + 8, 8, "middle"]); glyphs.push([p.num, x + 4, 8, 7, "start"]); });
    by.bottom.forEach((i, k) => { const x = tx(k, B), p = d.pins[i]; pins[i] = [x, H, "bottom"]; lines += `M${x} ${y1}V${H}`; if (p.name) glyphs.push([p.name, x, y1 - 8, 8, "middle"]); glyphs.push([p.num, x + 4, H - 8, 7, "start"]); });
    const free = bw - nameW;                                                         // the name of the part in the middle, when it fits
    if (d.name && free >= d.name.length * 6.5 && bh >= 40) glyphs.push([d.name, x0 + bw / 2, y0 + bh / 2 + (L > 1 && L % 2 ? 10 : 0), 10, "middle"]);
    return { W: W, H: H, pins: pins, body: `M${x0} ${y0}H${x1}V${y1}H${x0}Z`, lines: lines, glyphs: glyphs };
}
function defineSymbol(type, def) {
    const d = normalizeSymbol(def), g = symbolGeometry(d);
    SYMBOLS[type] = d;
    const sh = D.registerShape(type, D.electricShape(g.W, g.H, { body: g.body, lines: g.lines, pins: g.pins, glyphs: g.glyphs, label: "above" }));
    const short = d.name.slice(0, 8);
    sh.iconGlyphs = (w, h) => [[short, w / 2, h / 2, Math.min(12, (w * 0.9) / Math.max(1, short.length * 0.62)), "middle"]];   // the symbol card shows the name
    PREFIX[type] = P(d.prefix, d.prefixGost);
    if (d.value) DEFAULT_VALUES[type] = d.value; else delete DEFAULT_VALUES[type];
    if (def && def.tags) d.tags = String(def.tags);
    return d;
}
/* ----- units -----
   A part with units has one more shape per unit: type "<package type>/<k>" (k = 1 …; "p": the power unit). A unit of
   a kind is the standard symbol of that kind (a gate in the project's style: distinctive shapes for IEC, rectangles
   for GOST) with the package's pin numbers at its pins, and behaves as that symbol (logic, simulation); other units
   are boxes. SYMBOLS[unit type]: the part's data with the pins of this unit, unitOf (the package type), unit, units
   (how many), multi (more than one unit: the reference gets the unit's letter), sig (units with the same sig are
   alike: one can take another's place). */
const LIKE = {};                                                                        // unit type -> the standard symbol it behaves as
const like = (type) => LIKE[type] || type;
let styleHint = "iec";
const gostNow = () => (sheetState.project ? styleOf(sheetState.project) : styleHint) === "gost";
function defineUnits(base, def) {
    const whole = SYMBOLS[base], count = def.units.length, multi = count + (def.power ? 1 : 0) > 1;
    const common = { name: whole.name, prefix: whole.prefix, prefixGost: whole.prefixGost, value: whole.value, subckt: whole.subckt, kicad: whole.kicad, tags: whole.tags, unitOf: base, units: count, multi: multi, hasPower: !!def.power };
    const short = whole.name.slice(0, 8), nameIcon = (w, h) => [[short, w / 2, h / 2, Math.min(12, (w * 0.9) / Math.max(1, short.length * 0.62)), "middle"]];
    const put = (unit, kind, pins, shape, sig) => {
        const type = base + "/" + unit, sh = D.registerShape(type, shape);
        SYMBOLS[type] = Object.assign({}, common, { unit: unit, kind: kind, pins: pins, sig: sig });
        PREFIX[type] = P(whole.prefix, whole.prefixGost); if (whole.value) DEFAULT_VALUES[type] = whole.value;
        return sh;
    };
    const box = (pins, name) => { const g = symbolGeometry({ name: name, pins: pins }); return D.electricShape(g.W, g.H, { body: g.body, lines: g.lines, pins: g.pins, glyphs: g.glyphs, label: "above" }); };
    def.units.forEach((u, k) => {
        if (!u.kind) { put(k + 1, "box", u.pins, box(u.pins, multi ? "" : whole.name), "box:" + u.pins.map((q) => q.side + q.name + q.type).join(",")).iconGlyphs = nameIcon; return; }
        const std = D.SHAPES[KINDS[u.kind]], rect = KINDS_RECT[u.kind] ? D.SHAPES[KINDS_RECT[u.kind]] : null, now = () => (rect && gostNow() ? rect : std), W = std.size[0], H = std.size[1];
        const raw = std.pins(W, H), nums = raw.map((q, i) => [u.nums[i], q[2] === "left" ? q[0] + 8 : q[2] === "right" ? q[0] - 8 : q[0] + 6, q[2] === "top" ? q[1] + 7 : q[2] === "bottom" ? q[1] - 7 : q[1] - 6, 7, "middle"]);
        const shape = Object.assign({}, std, { path: (w, h) => now().path(w, h), extra: (w, h) => (now().extra ? now().extra(w, h) : ""), solid: (w, h) => (now().solid ? now().solid(w, h) : ""),
            glyphs: (w, h) => (now().glyphs ? now().glyphs(w, h) : []).concat(nums.map((g) => [g[0], g[1] * w / W, g[2] * h / H, g[3] * Math.min(w / W, h / H), g[4]])), label: std.label === "below" ? "above" : std.label });
        const pins = kindPins(u, 0, false).map((q, i) => Object.assign(q, { side: raw[i][2] }));
        put(k + 1, u.kind, pins, shape, u.kind).iconGlyphs = (w, h) => (now().glyphs ? now().glyphs(w, h) : []);   // the card: the symbol without the pin numbers
        if (u.kind !== "cmp") LIKE[base + "/" + (k + 1)] = KINDS[u.kind];
    });
    if (def.power) put("p", "power", def.power, box(def.power, ""), "power").iconGlyphs = nameIcon;
}
Object.keys(PARTS).forEach((k) => { defineSymbol("part:" + k, PARTS[k]); if (PARTS[k].units) defineUnits("part:" + k, PARTS[k]); });
const PART_ORDER = ["logic", "analog", "power", "driver", "interface", "memory", "clock", "sensor", "adc", "dac", "opto", "display", "transistor", "diode", "mcu", "module", "connector", "relay", "switch"];
SHAPE_SETS.parts.splice(0, SHAPE_SETS.parts.length, ...Object.keys(PARTS).map((k, i) => ({ t: "part:" + k + (PARTS[k].units ? "/1" : ""), o: PART_ORDER.indexOf(String(PARTS[k].tags || "").split(" ")[0]) * 1000 + i }))
    .sort((a, b) => a.o - b.o).map((q) => q.t));                                       // the card lists the parts kind by kind
/* the unit of a node: { base, unit, units, multi } or null */
function unitOf(n) { const s = n && SYMBOLS[n.type]; return s && s.unitOf ? s : null; }
/* what the unit adds to the reference on the drawing: "A" (U1A; IEC) or ".1" (DD1.1; GOST); the power unit is the last */
function unitTag(type, style) {
    const s = SYMBOLS[type]; if (!s || !s.unitOf || !s.multi) return "";
    const k = s.unit === "p" ? s.units + 1 : s.unit;
    return style === "gost" ? "." + k : String.fromCharCode(64 + k);
}
function unitRef(n, style) { return n.ref ? n.ref + unitTag(n.type, style || (gostNow() ? "gost" : "iec")) : ""; }
D.setRefText((n) => unitRef(n));
/* the packages of a part in the project: reference -> { unit: node } */
function packagesOf(x, base) {
    const out = {};
    diagramsOf(x).forEach((d) => d.nodes.forEach((n) => { const s = SYMBOLS[n.type]; if (s && s.unitOf === base && n.ref) (out[n.ref] || (out[n.ref] = {}))[s.unit] = n; }));
    return out;
}
/* the other placed units of a node's package */
function siblings(x, n) {
    const s = unitOf(n); if (!s || !n.ref) return [];
    const pk = packagesOf(x, s.unitOf)[n.ref] || {};
    return Object.keys(pk).map((k) => pk[k]).filter((m) => m !== n);
}
/* where a new unit goes: the first package (by reference) with a free unit like the wanted one, else a new package */
function freeUnit(x, type) {
    const s = SYMBOLS[type], base = s.unitOf, pk = packagesOf(x, base), refs = Object.keys(pk).sort(cmpRef);
    const alike = s.unit === "p" ? ["p"] : Array.from({ length: s.units }, (_, i) => i + 1).filter((k) => SYMBOLS[base + "/" + k].sig === s.sig);
    for (let i = 0; i < refs.length; i++) {
        const u = (pk[refs[i]][s.unit] ? alike : [s.unit].concat(alike)).find((k) => !pk[refs[i]][k]);
        if (u != null) { const any = pk[refs[i]]; return { ref: refs[i], unit: u, from: any[Object.keys(any)[0]] }; }
    }
    return { ref: null, unit: alike[0], from: null };
}
function setUnitType(n, type) {
    if (n.type === type) return;
    const sz = D.SHAPES[type].size, turned = n.rot % 180;
    n.type = type; n.w = turned ? sz[1] : sz[0]; n.h = turned ? sz[0] : sz[1];
}
/* makes a node another unit of its package (alike units only: its wires stay); the unit that was there takes its place */
function setUnit(x, n, unit) {
    const s = unitOf(n); if (!s || String(s.unit) === String(unit)) return false;
    const to = SYMBOLS[s.unitOf + "/" + unit]; if (!to || to.sig !== s.sig) return false;
    const other = n.ref ? (packagesOf(x, s.unitOf)[n.ref] || {})[to.unit] : null;
    if (other && other !== n) setUnitType(other, n.type);
    setUnitType(n, s.unitOf + "/" + unit);
    return true;
}
/* places the power unit of a node's package next to it (when the part has one and it is not placed); returns it */
function addPowerUnit(x, d, n) {
    const s = unitOf(n); if (!s || !s.hasPower || !n.ref || (packagesOf(x, s.unitOf)[n.ref] || {}).p) return null;
    const p = D.addNode(d, s.unitOf + "/p", D.snap(d, n.x + n.w + 40), D.snap(d, n.y), { ref: n.ref, value: n.value });
    if (n.fields) p.fields = Object.assign({}, n.fields);
    return p;
}
/* the units of a node's package for the page: [{ unit, tag, placed, self, alike }] and whether the power unit is placed */
function unitsOf(x, n, style) {
    const s = unitOf(n); if (!s) return null;
    const pk = n.ref ? packagesOf(x, s.unitOf)[n.ref] || {} : {}, st = style || styleOf(x);
    const list = Array.from({ length: s.units }, (_, i) => i + 1).map((k) => ({ unit: k, tag: unitTag(s.unitOf + "/" + k, st), placed: !!pk[k], self: pk[k] === n || (!n.ref && s.unit === k), alike: SYMBOLS[s.unitOf + "/" + k].sig === s.sig }));
    return { units: list, multi: s.multi, hasPower: s.hasPower, powerPlaced: !!pk.p, isPower: s.unit === "p" };
}
/* a project's own components, registered whenever a project is read */
function useProjectSymbols(p) {
    const pg = p && p.pages && p.pages[0] && p.pages[0].diagram && p.pages[0].diagram.page; if (pg) styleHint = pg.refStyle === "gost" ? "gost" : "iec";
    const s = p && p.extra && p.extra.symbols;
    if (s && typeof s === "object") Object.keys(s).forEach((id) => { if (/^[A-Za-z0-9_-]{1,40}$/.test(id)) defineSymbol("sym:" + id, s[id]); });
}
D.setProjectHook((p) => { useProjectSymbols(p); useProjectKicad(p); });
D.setCornerJoins(true);                                                                 // wires meet at their bends too, as in KiCad
const symbolOf = (type) => SYMBOLS[type] || null;
function symbolName(type) { return SYMBOLS[type] ? SYMBOLS[type].name : null; }
function projectSymbols(x) { const s = x && x.extra && x.extra.symbols; return s && typeof s === "object" ? Object.keys(s).map((id) => "sym:" + id) : []; }
/* the "custom" set of the symbol card follows the project (kept as the same array) */
function refreshCustomSet(x) { const list = projectSymbols(x).filter((t) => SYMBOLS[t]); SHAPE_SETS.custom.splice(0, SHAPE_SETS.custom.length, ...list); return list; }
function symbolUses(x, type) { return diagramsOf(x).reduce((s, d) => s + d.nodes.filter((n) => n.type === type).length, 0); }
/* adds a definition to the project; returns its type */
function addSymbol(x, def) {
    if (!x.extra) x.extra = {}; if (!x.extra.symbols) x.extra.symbols = {};
    let i = 1; while (x.extra.symbols["s" + i]) i++;
    x.extra.symbols["s" + i] = normalizeSymbol(def); defineSymbol("sym:s" + i, x.extra.symbols["s" + i]); refreshCustomSet(x);
    return "sym:s" + i;
}
/* changes a definition: every placed copy takes the new drawing (its size; wires stay on their pins by number) */
function updateSymbol(x, type, def) {
    const id = type.replace(/^sym:/, ""); if (!x.extra || !x.extra.symbols || !x.extra.symbols[id]) return false;
    const old = SYMBOLS[type], d = normalizeSymbol(def); x.extra.symbols[id] = d; defineSymbol(type, d);
    const size = D.SHAPES[type].size, byNum = {}; d.pins.forEach((p, i) => { byNum[p.num] = i; });
    diagramsOf(x).forEach((dg) => {
        dg.nodes.forEach((n) => { if (n.type !== type) return; const c = { x: n.x + n.w / 2, y: n.y + n.h / 2 }; const sw = n.rot % 180 ? [size[1], size[0]] : size; n.w = sw[0]; n.h = sw[1]; n.x = D.snap(dg, c.x - n.w / 2); n.y = D.snap(dg, c.y - n.h / 2); });
        dg.edges.forEach((e) => ["from", "to"].forEach((k) => {                           // a wire keeps the pin with the same number
            const n = typeof e[k] === "string" ? dg.nodes.find((m) => m.id === e[k]) : null; if (!n || n.type !== type || !old) return;
            const pi = e[k + "Pin"], num = old.pins[pi] && old.pins[pi].num; e[k + "Pin"] = num != null && byNum[num] != null ? byNum[num] : -1;
        }));
    });
    refreshCustomSet(x); return true;
}
function removeSymbol(x, type) {
    const id = type.replace(/^sym:/, ""); if (!x.extra || !x.extra.symbols || !x.extra.symbols[id] || symbolUses(x, type)) return false;
    delete x.extra.symbols[id]; refreshCustomSet(x); return true;
}
/* a DIP layout: pins 1 .. n/2 down the left side, the rest up the right side */
function dipPins(n) {
    n = Math.max(2, Math.min(64, Math.round(n / 2) * 2)); const k = n / 2, out = [];
    for (let i = 1; i <= k; i++) out.push(pin(i, "", "left"));
    for (let i = n; i > k; i--) out.push(pin(i, "", "right"));
    return out;
}
/* Puts a symbol with its first pin on a point (the Wire tool's keys: L label, Q no connection, G ground): a label on
   the middle of a wire splits it with a junction there; a no-connection flag goes onto the nearest pin. */
function placeAt(x, d, type, p) {
    let at = { x: p.x, y: p.y };
    if (type === "scNoConnect") {
        let best = null, m = 12;
        d.nodes.forEach((n) => { if (isComponent(n)) D.pins(n).forEach((q) => { const dd = Math.hypot(q.x - p.x, q.y - p.y); if (dd < m) { m = dd; best = q; } }); });
        if (!best) return null; at = { x: best.x, y: best.y };
    } else {
        const hitPin = d.nodes.some((n) => D.pins(n).some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 1));
        const wp = hitPin ? null : D.wirePoint(d, p.x, p.y, 6);
        if (wp) { const j = D.splitWire(d, wp.edge, wp.x, wp.y); if (j) at = { x: j.x + j.w / 2, y: j.y + j.h / 2 }; }
        else at = { x: D.snap(d, p.x), y: D.snap(d, p.y) };
    }
    const sh = D.SHAPES[type], off = sh.pins(sh.size[0], sh.size[1])[0];
    return addComponent(x, d, type, at.x - off[0], at.y - off[1]);
}
/* the picture of a definition (SVG markup), for the editor's preview */
function symbolPreview(def) {
    const d = defineSymbol("sym:__preview", def), dg = D.normalize({ page: { grid: false, transparent: true }, nodes: [{ type: "sym:__preview", x: 0, y: 0, ref: d.prefix + "?", value: d.value }] });
    return D.toSVG(dg);
}
function pinType(type, i) { const s = SYMBOLS[type]; return s && s.pins[i] ? s.pins[i].type : null; }

/* ===== the schematic for KiCad (.kicad_sch, KiCad 7 and later) =====
   Every page becomes a sheet: the drawing is kept as it is (20 px between pins = 2.54 mm, so the pins sit on KiCad's
   grid). The symbols carry their own drawing (lib_symbols in the file: KiCad needs no library to open it), with the
   KiCad pin numbers of KICAD (or of an own component), so a board laid out from it gets the pads right. Wires,
   junctions, buses and bus entries, local and global labels, power symbols (each name its own power symbol),
   no-connection flags and free texts go across; Reference, Value, Footprint, Datasheet and the own fields too; the
   title block takes the fields of the sheet. More pages: the first page is the root sheet, the others are sheets of
   it (files "<name>-2.kicad_sch" …), so local labels stay on their page as here.
   opts: { name (file name without .kicad_sch), date, pageNames (the sheet names), uuid (a function giving uuids: tests) }.
   Returns [{ name, text }] — one file per page. */
const KI = 0.127, KI_VERSION = "20230121";
function kicadSchematic(x, opts) {
    opts = opts || {};
    const ds = diagramsOf(x), base = String(opts.name || "schematic").replace(/[^\w.+-]/g, "_") || "schematic";
    let seed = 0x9e3779b9 ^ ds.reduce((s, d) => s + d.nodes.length * 31 + d.edges.length, 7);
    const uuid = typeof opts.uuid === "function" ? opts.uuid : () => {               // repeatable unless the page passes its own
        const h = []; for (let i = 0; i < 4; i++) { seed = (Math.imul(seed ^ (seed >>> 15), 2246822519) + 0x6d2b79f5) >>> 0; h.push(seed.toString(16).padStart(8, "0")); }
        const s = h.join(""); return s.slice(0, 8) + "-" + s.slice(8, 12) + "-4" + s.slice(13, 16) + "-a" + s.slice(17, 20) + "-" + s.slice(20, 32);
    };
    const r4 = (v) => { const r = Math.round(v * 1e4) / 1e4; return Object.is(r, -0) ? 0 : r; };
    const font = (size, more) => "(effects (font (size " + size + " " + size + "))" + (more || "") + ")";
    const F127 = font(1.27), HIDE = font(1.27, " hide");
    const stroke = "(stroke (width 0) (type default))";
    const lib = {}, libOrder = [], rootId = uuid(), sheetIds = ds.map((_, i) => (i ? uuid() : rootId));
    const pinNo = (type, i) => { if (SYMBOLS[type]) return SYMBOLS[type].pins[i] ? SYMBOLS[type].pins[i].num : String(i + 1); const k = KICAD[type]; return String(k && k[1][i] != null ? k[1][i] : i + 1); };
    const symName = (type) => {
        if (KICAD[type]) return KICAD[type][0].split(":")[1];
        if (SYMBOLS[type]) {
            const nm = (SYMBOLS[type].kicad ? SYMBOLS[type].kicad.split(":")[1] : SYMBOLS[type].name).replace(/[^\w.+-]/g, "_");
            return SYMBOLS[type].imported && /[xy]$/.test(type) ? nm + "_" + type.split("/")[1] : nm;   // an imported mirrored symbol: a library symbol of its own
        }
        return type.replace(/^(el|lg|sc)/, "").replace(/[^\w.+-]/g, "_");
    };
    const KTYPE = { passive: "passive", input: "input", output: "output", bidir: "bidirectional", power_in: "power_in", power_out: "power_out", nc: "no_connect" };
    const pinKind = (type, i, count) => {
        if (SYMBOLS[type]) return KTYPE[SYMBOLS[type].pins[i] && SYMBOLS[type].pins[i].type] || "passive";
        if (GATES[type]) return i === count - 1 ? "output" : "input";
        if (type === "lgDff" || type === "lgSrLatch") return i < 2 ? "input" : "output";
        if (type === "lgInput" || type === "lgClock") return "output";
        if (type === "lgOutput") return "input";
        return "passive";
    };
    /* the drawing of a shape (its own coordinates: the middle of its box, y upwards) */
    function graphics(sh, w, h) {
        const out = [], X = (v) => r4((v - w / 2) * KI), Y = (v) => r4(-(v - h / 2) * KI), xy = (p) => "(xy " + X(p[0]) + " " + Y(p[1]) + ")";
        const poly = (pts, fill) => { if (pts.length > 1) out.push("(polyline (pts " + pts.map(xy).join(" ") + ") " + stroke + " (fill (type " + fill + ")))"); };
        const path = (dd, fill) => {
            if (!dd) return;
            const tok = dd.match(/[A-Za-z]|-?\d*\.?\d+(?:e-?\d+)?/g) || [];
            let i = 0, cmd = "", cur = [0, 0], start = [0, 0], segs = [];
            const num = () => +tok[i++];
            const end = (closed) => {
                if (!segs.length) return;
                const arcs = segs.filter((s) => s.a), c0 = arcs[0], first = segs[0].a ? segs[0].p0 : segs[0].pts[0], lastS = segs[segs.length - 1], last = lastS.a ? lastS.p1 : lastS.pts[lastS.pts.length - 1];
                const shut = closed || (Math.abs(first[0] - last[0]) < 0.01 && Math.abs(first[1] - last[1]) < 0.01);
                if (shut && arcs.length === segs.length && arcs.every((s) => Math.abs(s.cx - c0.cx) < 0.05 && Math.abs(s.cy - c0.cy) < 0.05 && Math.abs(s.r - c0.r) < 0.05)) {
                    out.push("(circle (center " + X(c0.cx) + " " + Y(c0.cy) + ") (radius " + r4(c0.r * KI) + ") " + stroke + " (fill (type " + fill + ")))");
                } else {
                    let run = [];
                    const flush = (f) => { poly(run, f); run = []; };
                    const onlyLines = !arcs.length;
                    segs.forEach((s) => {
                        if (s.a) { flush("none"); out.push("(arc (start " + X(s.p0[0]) + " " + Y(s.p0[1]) + ") (mid " + X(s.mid[0]) + " " + Y(s.mid[1]) + ") (end " + X(s.p1[0]) + " " + Y(s.p1[1]) + ") " + stroke + " (fill (type none)))"); return; }
                        if (!run.length) run.push(s.pts[0]); s.pts.slice(1).forEach((p) => run.push(p));
                    });
                    if (closed && onlyLines && run.length > 2 && (run[0][0] !== run[run.length - 1][0] || run[0][1] !== run[run.length - 1][1])) run.push(run[0]);
                    flush(onlyLines && closed ? fill : "none");
                }
                segs = [];
            };
            while (i < tok.length) {
                if (/[A-Za-z]/.test(tok[i])) cmd = tok[i++].toUpperCase();
                if (cmd === "Z") { if (cur[0] !== start[0] || cur[1] !== start[1]) segs.push({ pts: [cur, start] }); cur = start; end(true); cmd = ""; continue; }
                if (!cmd || i >= tok.length) { i++; continue; }
                if (cmd === "M") { end(false); cur = start = [num(), num()]; cmd = "L"; continue; }
                if (cmd === "L") { const p = [num(), num()]; segs.push({ pts: [cur, p] }); cur = p; continue; }
                if (cmd === "H") { const p = [num(), cur[1]]; segs.push({ pts: [cur, p] }); cur = p; continue; }
                if (cmd === "V") { const p = [cur[0], num()]; segs.push({ pts: [cur, p] }); cur = p; continue; }
                if (cmd === "Q" || cmd === "C") {
                    const c = cmd === "Q" ? [cur, [num(), num()], [num(), num()]] : [cur, [num(), num()], [num(), num()], [num(), num()]], pts = [];
                    for (let k = 0; k <= 8; k++) { const t = k / 8, u = 1 - t; pts.push(c.length === 3 ? [u * u * c[0][0] + 2 * u * t * c[1][0] + t * t * c[2][0], u * u * c[0][1] + 2 * u * t * c[1][1] + t * t * c[2][1]]
                        : [u * u * u * c[0][0] + 3 * u * u * t * c[1][0] + 3 * u * t * t * c[2][0] + t * t * t * c[3][0], u * u * u * c[0][1] + 3 * u * u * t * c[1][1] + 3 * u * t * t * c[2][1] + t * t * t * c[3][1]]); }
                    segs.push({ pts: pts }); cur = pts[pts.length - 1]; continue;
                }
                if (cmd === "A") {                                                      // the SVG arc by its centre (endpoint parametrisation)
                    let rx = Math.abs(num()), ry = Math.abs(num()); num(); const large = num(), sweep = num(), p1 = [num(), num()], p0 = cur;
                    const dx = (p0[0] - p1[0]) / 2, dy = (p0[1] - p1[1]) / 2, lam = (dx * dx) / (rx * rx || 1) + (dy * dy) / (ry * ry || 1);
                    if (lam > 1) { rx *= Math.sqrt(lam); ry *= Math.sqrt(lam); }
                    const sg = large === sweep ? -1 : 1, num2 = rx * rx * ry * ry - rx * rx * dy * dy - ry * ry * dx * dx, co = sg * Math.sqrt(Math.max(0, num2 / (rx * rx * dy * dy + ry * ry * dx * dx || 1)));
                    const cx = co * (rx * dy) / ry + (p0[0] + p1[0]) / 2, cy = co * -(ry * dx) / rx + (p0[1] + p1[1]) / 2;
                    const a0 = Math.atan2((p0[1] - cy) / ry, (p0[0] - cx) / rx); let da = Math.atan2((p1[1] - cy) / ry, (p1[0] - cx) / rx) - a0;
                    if (sweep && da < 0) da += 2 * Math.PI; if (!sweep && da > 0) da -= 2 * Math.PI;
                    const at = (t) => [cx + rx * Math.cos(a0 + da * t), cy + ry * Math.sin(a0 + da * t)];
                    if (Math.abs(rx - ry) < 0.05) segs.push({ a: true, p0: p0, p1: p1, mid: at(0.5), cx: cx, cy: cy, r: rx });
                    else { const pts = []; for (let k = 0; k <= 12; k++) pts.push(at(k / 12)); segs.push({ pts: pts }); }
                    cur = p1; continue;
                }
                i++;
            }
            end(false);
        };
        if (!sh.plain && !sh.container && !sh.image) {
            path(sh.path(w, h), sh.noStroke ? "outline" : "background");
            if (sh.solid) path(sh.solid(w, h), "outline");
            if (sh.extra) path(sh.extra(w, h), "none");
        }
        if (sh.glyphs) sh.glyphs(w, h).forEach((g) => {
            const s = r4(Math.max(0.6, g[3] * KI));
            out.push("(text " + kq(g[0]) + " (at " + X(g[1]) + " " + Y(g[2]) + " 0) " + font(s, g[4] === "start" ? " (justify left)" : g[4] === "end" ? " (justify right)" : "") + ")");
        });
        return out;
    }
    const ANG = { left: 0, right: 180, top: 270, bottom: 90 };
    /* a package with units: one library symbol with a sub-symbol per unit (the power unit is the last); the node is one of them */
    function unitSymbol(n, us) {
        const base = us.unitOf, name = symName(base), id = "Schematic-Editor:" + name, keys = Array.from({ length: us.units }, (_, i) => i + 1).concat(us.hasPower ? ["p"] : []);
        const place = (type) => { const sh = D.SHAPES[type], w = sh.size[0], h = sh.size[1]; return sh.pins(w, h).map((q) => [r4((q[0] - w / 2) * KI), r4(-(q[1] - h / 2) * KI), q[2]]); };
        if (!lib[id]) {
            const subs = keys.map((k, i) => {
                const type = base + "/" + k, sh = D.SHAPES[type], pp = place(type);
                return "      (symbol " + kq(name + "_" + (i + 1) + "_1") + "\n        " + graphics(sh, sh.size[0], sh.size[1]).concat(pp.map((q, j) => "(pin " + pinKind(type, j, pp.length) + " line (at " + q[0] + " " + q[1] + " " + ANG[q[2]] + ") (length 0)" +
                    " (name " + kq(SYMBOLS[type].pins[j].name || "~") + " " + F127 + ") (number " + kq(SYMBOLS[type].pins[j].num) + " " + F127 + "))")).join("\n        ") + "\n      )";
            });
            lib[id] = "    (symbol " + kq(id) + " (pin_numbers hide) (pin_names (offset 0) hide) (in_bom yes) (on_board yes)\n" +
                "      (property \"Reference\" " + kq(refPrefix(n.type, "iec")) + " (at 0 0 0) " + HIDE + ")\n      (property \"Value\" " + kq(name) + " (at 0 0 0) " + HIDE + ")\n" +
                "      (property \"Footprint\" \"\" (at 0 0 0) " + HIDE + ")\n      (property \"Datasheet\" \"\" (at 0 0 0) " + HIDE + ")\n" + subs.join("\n") + "\n    )";
        }
        if (libOrder.indexOf(id) < 0) libOrder.push(id);
        return { id: id, pins: place(n.type), unit: keys.indexOf(us.unit) + 1, nums: SYMBOLS[n.type].pins.map((q) => q.num) };
    }
    /* the library symbol of a node (made once per kind and size); returns its id and the place of each pin */
    function libSymbol(n) {
        const sh = D.SHAPES[n.type], l = n.rot % 180 ? [n.h, n.w] : [n.w, n.h], w = l[0], h = l[1], power = POWER[n.type];
        const us = SYMBOLS[n.type] && SYMBOLS[n.type].unitOf ? SYMBOLS[n.type] : null;
        if (us && !/[xy]$/.test(n.type) && Math.abs(w - sh.size[0]) < 0.01 && Math.abs(h - sh.size[1]) < 0.01) return unitSymbol(n, us);
        const imp = SYMBOLS[n.type] && SYMBOLS[n.type].imported;                        // a power symbol read from KiCad keeps its drawing: KPWR_, not ours
        let name = power ? (imp ? "KPWR_" : "PWR_") + labelName(n).replace(/[^\w.+-]/g, "_") + (n.type === "elVcc" || n.type === "elGround" ? "" : "_" + symName(n.type)) : symName(n.type);
        if (Math.abs(w - sh.size[0]) > 0.01 || Math.abs(h - sh.size[1]) > 0.01) name += "_" + Math.round(w) + "x" + Math.round(h);
        const id = "Schematic-Editor:" + name, raw = sh.pins(w, h), pins = raw.map((p) => [r4((p[0] - w / 2) * KI), r4(-(p[1] - h / 2) * KI)]);
        if (!lib[id]) {
            const ang = ANG, pref = power ? "#PWR" : PREFIX[n.type] ? refPrefix(n.type, "iec") : "#SE";
            const body = graphics(sh, w, h), seen = {};
            const pinList = raw.map((p, i) => {
                const num = power ? "1" : pinNo(n.type, i), nm = power ? labelName(n) : SYMBOLS[n.type] && SYMBOLS[n.type].pins[i].name ? SYMBOLS[n.type].pins[i].name : "~";
                const stacked = seen[num + "@" + pins[i]]; seen[num + "@" + pins[i]] = true; if (stacked) return null;   // a terminal's four pins in one point
                const glob = !power && SYMBOLS[n.type] && SYMBOLS[n.type].pins[i] && SYMBOLS[n.type].pins[i].global;   // an imported hidden power pin: hidden again, so KiCad joins it by its name
                return "(pin " + (power || glob ? "power_in" : pinKind(n.type, i, raw.length)) + " line (at " + pins[i][0] + " " + pins[i][1] + " " + ang[p[2]] + ") (length 0)" + (power || glob ? " hide" : "") +
                    " (name " + kq(nm) + " " + F127 + ") (number " + kq(num) + " " + F127 + "))";
            }).filter(Boolean);
            const value = power ? labelName(n) : symName(n.type);
            lib[id] = "    (symbol " + kq(id) + (power ? " (power)" : "") + " (pin_numbers hide) (pin_names (offset 0) hide) (in_bom " + (power || !isComponent(n) ? "no" : "yes") + ") (on_board " + (power || !isComponent(n) ? "no" : "yes") + ")\n" +
                "      (property \"Reference\" " + kq(pref) + " (at 0 0 0) " + HIDE + ")\n      (property \"Value\" " + kq(value) + " (at 0 0 0) " + HIDE + ")\n" +
                "      (property \"Footprint\" \"\" (at 0 0 0) " + HIDE + ")\n      (property \"Datasheet\" \"\" (at 0 0 0) " + HIDE + ")\n" +
                "      (symbol " + kq(name + "_0_1") + "\n        " + body.join("\n        ") + "\n      )\n" +
                "      (symbol " + kq(name + "_1_1") + "\n        " + pinList.join("\n        ") + "\n      )\n    )";
        }
        if (libOrder.indexOf(id) < 0) libOrder.push(id);
        return { id: id, pins: pins };
    }
    const PAPERS = [["A4", 297, 210], ["A3", 420, 297], ["A2", 594, 420], ["A1", 841, 594], ["A0", 1189, 841]];
    const sh0 = sheetOf(x), tb = sh0.fields, files = [];
    let pwr = 0, virt = 0;
    const refOf = (n) => { if (POWER[n.type]) return "#PWR" + String(++pwr).padStart(2, "0"); if (!isComponent(n)) return "#SE" + (++virt); return n.ref || refPrefix(n.type, "iec") + "?"; };
    ds.forEach((d, pi) => {
        const items = [], path = pi ? "/" + rootId + "/" + sheetIds[pi] : "/" + rootId, pinAt = [];
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        const grow = (px, py) => { minX = Math.min(minX, px); minY = Math.min(minY, py); maxX = Math.max(maxX, px); maxY = Math.max(maxY, py); };
        d.nodes.forEach((n) => { grow(n.x, n.y); grow(n.x + n.w, n.y + n.h); });
        const routes = d.edges.map((e) => D.route(d, e));
        routes.forEach((r) => { if (r) r.points.forEach((p) => grow(p.x, p.y)); });
        if (minX === Infinity) { minX = minY = 0; maxX = maxY = 100; }
        const ox = 200 - Math.floor(minX / 10) * 10, oy = 200 - Math.floor(minY / 10) * 10;     // the drawing 25.4 mm from the corner, on the grid
        const mm = (v, o) => r4((v + o) * KI), X = (v) => mm(v, ox), Y = (v) => mm(v, oy);
        const wMm = (maxX + ox) * KI + 25.4, hMm = (maxY + oy) * KI + 25.4, tall = hMm > wMm;
        const paper = PAPERS.find((p) => (tall ? p[2] >= wMm && p[1] >= hMm + 40 : p[1] >= wMm && p[2] >= hMm + 40)) || PAPERS[PAPERS.length - 1];
        /* a point where a wire ends: the exact place of a pin there, when there is one (no rounding gap) */
        const at = (p) => { const q = [X(p.x), Y(p.y)], hit = pinAt.find((s) => Math.abs(s[0] - q[0]) < 0.0015 && Math.abs(s[1] - q[1]) < 0.0015); return hit || q; };
        const syms = [], labels = [];
        d.nodes.forEach((n) => {
            const sh = D.SHAPES[n.type];
            if (!sh.pins) {
                if (n.text && n.text.trim() && (sh.plain || n.type === "text" || n.type === "note")) items.push("  (text " + kq(n.text) + " (at " + X(n.x + 4) + " " + Y(n.y + n.h / 2) + " 0) " + font(1.27, " (justify left)") + " (uuid " + uuid() + "))");
                return;
            }
            const P = D.pins(n);
            if (n.type === "elJunction") { items.push("  (junction (at " + X(P[0].x) + " " + Y(P[0].y) + ") (diameter 0) (color 0 0 0 0) (uuid " + uuid() + "))"); return; }
            if (n.type === NO_CONNECT) { items.push("  (no_connect (at " + X(P[0].x) + " " + Y(P[0].y) + ") (uuid " + uuid() + "))"); return; }
            if (n.type === BUS_ENTRY) { const a = [X(P[0].x), Y(P[0].y)], b = [X(P[1].x), Y(P[1].y)]; items.push("  (bus_entry (at " + a[0] + " " + a[1] + ") (size " + r4(b[0] - a[0]) + " " + r4(b[1] - a[1]) + ") " + stroke + " (uuid " + uuid() + "))"); return; }
            if (LABELS[n.type]) {
                if (!n.text.trim()) return;
                const ang = { left: 0, right: 180, top: 270, bottom: 90 }[P[0].side], j = ang === 180 || ang === 90 ? "right" : "left";
                labels.push(LABELS[n.type] === "local" ? "  (label " + kq(n.text.trim()) + " (at " + X(P[0].x) + " " + Y(P[0].y) + " " + ang + ") (fields_autoplaced) " + font(1.27, " (justify " + j + " bottom)") + " (uuid " + uuid() + "))"
                    : "  (global_label " + kq(n.text.trim()) + " (shape passive) (at " + X(P[0].x) + " " + Y(P[0].y) + " " + ang + ") (fields_autoplaced) " + font(1.27, " (justify " + j + ")") + " (uuid " + uuid() + ")\n" +
                    "    (property \"Intersheetrefs\" \"${INTERSHEET_REFS}\" (at " + X(P[0].x) + " " + Y(P[0].y) + " 0) " + HIDE + "))");
                return;
            }
            const L = libSymbol(n), cx = X(n.x + n.w / 2), cy = Y(n.y + n.h / 2), rot = (360 - n.rot) % 360;
            const turn = (p) => { const a = n.rot / 90; let dx = p[0], dy = -p[1]; for (let k = 0; k < a; k++) { const t = dx; dx = -dy; dy = t; } return [r4(cx + dx), r4(cy + dy)]; };   // y down, a quarter clockwise each
            L.pins.forEach((p) => pinAt.push(turn(p)));
            const ref = refOf(n), f = n.fields || {}, lp = D.labelPlace(n), lh = (n.fontSize || 12) * 1.25;
            const tx = lp ? X(lp.align === "left" ? lp.x : lp.x) : cx, just = lp && lp.align === "left" ? " (justify left)" : "";
            const line = (k) => (lp ? Y(lp.top + lh * (k + 0.5)) : cy);
            const power = POWER[n.type], value = power ? labelName(n) : n.value || symName(n.type);
            const props = [["Reference", ref, !power && isComponent(n) && !!n.ref, 0], ["Value", value, power ? true : !!n.value, power ? 0 : n.ref ? 1 : 0],
                ["Footprint", f.Footprint || "", false], ["Datasheet", f.Datasheet || "", false]];
            Object.keys(f).forEach((k) => { if (k !== "Footprint" && k !== "Datasheet") props.push([k, f[k], false]); });
            const seenPin = {};
            syms.push("  (symbol (lib_id " + kq(L.id) + ") (at " + cx + " " + cy + " " + rot + ") (unit " + (L.unit || 1) + ")\n    (in_bom " + (power || !isComponent(n) ? "no" : "yes") + ") (on_board " + (power || !isComponent(n) ? "no" : "yes") + ") (dnp no)\n    (uuid " + uuid() + ")\n" +
                props.map((q) => "    (property " + kq(q[0]) + " " + kq(q[1]) + " (at " + (q[2] ? tx + " " + line(q[3]) : cx + " " + cy) + " " + (n.rot % 180 ? 90 : 0) + ") " + font(1.27, (q[2] ? just : "") + (q[2] ? "" : " hide")) + ")").join("\n") + "\n" +
                L.pins.map((p, i) => { const num = power ? "1" : L.nums ? L.nums[i] : pinNo(n.type, i); if (seenPin[num]) return null; seenPin[num] = true; return "    (pin " + kq(num) + " (uuid " + uuid() + "))"; }).filter(Boolean).join("\n") + "\n" +
                "    (instances (project " + kq(base) + " (path " + kq(path) + " (reference " + kq(ref) + ") (unit " + (L.unit || 1) + "))))\n  )");
        });
        /* wires and buses: each straight piece one KiCad wire, cut where a free wire end meets its middle (joined
           here; KiCad joins only the ends of pieces); a dot there */
        const lines = [];
        d.edges.forEach((e, k) => { const r = routes[k]; if (r) lines.push({ e: e, pts: r.points.map(at) }); });
        const wiresOnly = lines.filter((w) => !w.e.bus), cuts = new Map();
        const inside = (p, a, b) => (a[0] === b[0] && Math.abs(p[0] - a[0]) < 0.002 && p[1] > Math.min(a[1], b[1]) + 0.002 && p[1] < Math.max(a[1], b[1]) - 0.002) ||
            (a[1] === b[1] && Math.abs(p[1] - a[1]) < 0.002 && p[0] > Math.min(a[0], b[0]) + 0.002 && p[0] < Math.max(a[0], b[0]) - 0.002) ||
            (a[0] !== b[0] && a[1] !== b[1] && Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) / Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.002 &&
                (p[0] - a[0]) * (p[0] - b[0]) < 0 && (p[1] - a[1]) * (p[1] - b[1]) < 0);
        const dots = {}, dot = (p) => { const s2 = p[0] + "," + p[1]; if (!dots[s2]) { dots[s2] = true; items.push("  (junction (at " + p[0] + " " + p[1] + ") (diameter 0) (color 0 0 0 0) (uuid " + uuid() + "))"); } };
        wiresOnly.forEach((w) => [w.pts[0], w.pts[w.pts.length - 1]].forEach((p, k) => wiresOnly.forEach((o) => {
            if (o === w || typeof w.e[k ? "to" : "from"] === "string") return;            // a free end (on a pin it is not joined: as in KiCad)
            for (let j = 1; j < o.pts.length; j++) if (inside(p, o.pts[j - 1], o.pts[j])) { const key = o.pts; if (!cuts.has(key)) cuts.set(key, []); cuts.get(key).push({ j: j, p: p }); dot(p); }
        })));
        lines.forEach((w) => {
            const cut = cuts.get(w.pts) || [];
            for (let j = 1; j < w.pts.length; j++) {
                const a = w.pts[j - 1], b = w.pts[j], dl = Math.hypot(b[0] - a[0], b[1] - a[1]);
                if (!dl) continue;
                const stops = cut.filter((c) => c.j === j).map((c) => c.p).sort((p, q) => Math.hypot(p[0] - a[0], p[1] - a[1]) - Math.hypot(q[0] - a[0], q[1] - a[1]));
                [a].concat(stops).forEach((s1, k, list) => {
                    const s2 = list[k + 1] || b; if (s1[0] === s2[0] && s1[1] === s2[1]) return;
                    items.push("  (" + (w.e.bus ? "bus" : "wire") + " (pts (xy " + s1[0] + " " + s1[1] + ") (xy " + s2[0] + " " + s2[1] + ")) " + stroke + " (uuid " + uuid() + "))");
                });
            }
        });
        D.junctions(d).forEach((j) => dot(at(j)));
        /* the other pages: sheets of the root, side by side under the drawing */
        const sheets = [];
        if (!pi) ds.forEach((_, k) => {
            if (!k) return;
            const sx = r4(25.4 + (k - 1) * 30.48), sy = r4(Math.min(paper[tall ? 1 : 2] - 45, hMm + 5.08)), file = base + "-" + (k + 1) + ".kicad_sch", title = (opts.pageNames && opts.pageNames[k]) || (x.pages && x.pages[k] && x.pages[k].name) || "Page " + (k + 1);
            sheets.push("  (sheet (at " + sx + " " + sy + ") (size 25.4 12.7) (fields_autoplaced) (stroke (width 0.1524) (type solid)) (fill (color 0 0 0 0.0000)) (uuid " + sheetIds[k] + ")\n" +
                "    (property \"Sheetname\" " + kq(title) + " (at " + sx + " " + r4(sy - 0.7116) + " 0) " + font(1.27, " (justify left bottom)") + ")\n" +
                "    (property \"Sheetfile\" " + kq(file) + " (at " + sx + " " + r4(sy + 13.2846) + " 0) " + font(1.27, " (justify left top)") + ")\n" +
                "    (instances (project " + kq(base) + " (path " + kq("/" + rootId) + " (page " + kq(String(k + 1)) + "))))\n  )");
        });
        const tbl = [["title", tb.title || tb.docName], ["date", tb.date || opts.date], ["rev", tb.rev], ["company", tb.org]].filter((q) => q[1]).map((q) => "(" + q[0] + " " + kq(q[1]) + ")");
        [tb.number, tb.docName && tb.title ? tb.docName : "", tb.developer, tb.checker || tb.approver].forEach((v, k) => { if (v) tbl.push("(comment " + (k + 1) + " " + kq(v) + ")"); });
        files.push({ name: base + (pi ? "-" + (pi + 1) : "") + ".kicad_sch", lib: libOrder.slice(), body: items.concat(labels, syms, sheets),
            head: "(kicad_sch (version " + KI_VERSION + ") (generator schematic_editor)\n\n  (uuid " + (pi ? uuid() : rootId) + ")\n\n  (paper " + kq(paper[0]) + (tall ? " portrait" : "") + ")\n" + (tbl.length ? "\n  (title_block\n    " + tbl.join("\n    ") + "\n  )\n" : ""),
            tail: pi ? "" : "\n  (sheet_instances\n    (path \"/\" (page \"1\"))\n  )\n" });
        libOrder.length = 0;
    });
    return files.map((f) => ({ name: f.name, text: f.head + "\n  (lib_symbols\n" + f.lib.map((id) => lib[id]).join("\n") + "\n  )\n\n" + f.body.join("\n") + "\n" + f.tail + ")\n" }));
}
/* ===== a KiCad schematic read (.kicad_sch, KiCad 6 and later) =====
   kicadImport(text | [{ name, text }], opts) -> a project: one page per file. The symbols keep KiCad's own drawing:
   every library symbol of the file becomes a shape (type "ks:<key>/<unit>", mirrored ones "…x" / "…y"), kept in
   project.extra.kicad so the project needs nothing else. Our own files come back as our own symbols ("Schematic-
   Editor:<name>"). Wires become wires (a chain of pieces: one wire with bends; an end on a pin is attached to it),
   labels, global labels, power symbols (their value is the net), no-connection flags, buses and bus entries, texts,
   the paper and the title block are taken; hierarchical labels become local labels and sheets are not followed
   (each file is a page). Standard parts (Device:R, C, L, D, LED, Q_NPN_BCE …) simulate as ours. */
function sexpr(text) {
    const re = /"((?:\\.|[^"\\])*)"|([()])|([^\s()"]+)/g, top = [], stack = [top]; let m;
    while ((m = re.exec(text))) {
        if (m[2] === "(") { const l = []; stack[stack.length - 1].push(l); stack.push(l); }
        else if (m[2] === ")") { if (stack.length > 1) stack.pop(); }
        else stack[stack.length - 1].push(m[1] != null ? m[1].replace(/\\(.)/g, (_, c) => (c === "n" ? "\n" : c)) : m[3]);
    }
    return top[0];
}
const kAll = (l, name) => l.filter((x) => Array.isArray(x) && x[0] === name), kOne = (l, name) => l.find((x) => Array.isArray(x) && x[0] === name);
const kNum = (v) => { const n = parseFloat(v); return isFinite(n) ? n : 0; }, kU = (mm) => Math.round(kNum(mm) / KI * 100) / 100;
const K_PIN = { input: "input", output: "output", bidirectional: "bidir", tri_state: "output", passive: "passive", free: "passive", unspecified: "passive", power_in: "power_in", power_out: "power_out",
    open_collector: "output", open_emitter: "output", no_connect: "nc" };
const K_ALIAS = { "Device:R_Small": "elResistor", "Device:R_US": "elResistorUS", "Device:R_Small_US": "elResistorUS", "Device:C_Small": "elCapacitor", "Device:C_Polarized": "elCapPolar", "Device:C_Polarized_Small": "elCapPolar",
    "Device:CP": "elCapPolar", "Device:CP_Small": "elCapPolar", "Device:L_Small": "elInductor", "Device:D_Small": "elDiode", "Device:LED_Small": "elLed", "Device:D_Zener_Small": "elZener", "Device:Battery_Cell": "elBattery" };
const K_ORDER = { elCapPolar: [1, 2], elBattery: [1, 2], elZener: [2, 1] };
/* a library symbol of the file -> { id, name, ref, value, power, units, hideNames, hideNums, u: { unit: { g: graphics, p: pins } } } (lengths in our units, y down) */
function kicadSymbolDef(sym) {
    const prop = (n) => { const p = kAll(sym, "property").find((q) => q[1] === n); return p ? String(p[2]) : ""; }, name = String(sym[1]), bare = name.replace(/^.*:/, "");
    const hidden = (l) => !!l && (l.indexOf("hide") >= 0 || kAll(l, "hide").some((h) => h[1] === "yes"));
    const def = { id: name, name: bare, ref: prop("Reference"), value: prop("Value"), power: !!kOne(sym, "power"), units: 1, hideNames: hidden(kOne(sym, "pin_names")), hideNums: hidden(kOne(sym, "pin_numbers")), u: {} };
    const xy = (l) => [kU(l[1]), -kU(l[2])];
    kAll(sym, "symbol").forEach((sub) => {
        const m = /_(\d+)_(\d+)$/.exec(String(sub[1])); if (!m || +m[2] > 1) return;                 // the second drawing (De Morgan) is not used
        const unit = +m[1], slot = def.u[unit] || (def.u[unit] = { g: [], p: [] }); def.units = Math.max(def.units, unit);
        sub.forEach((e) => {
            if (!Array.isArray(e)) return;
            const fl = kOne(e, "fill"), fill = fl ? (kOne(fl, "type") || [])[1] : "none", f = fill === "background" ? "b" : fill === "outline" ? "s" : "n";
            if (e[0] === "polyline") { const pts = kAll(kOne(e, "pts") || [], "xy").map(xy); if (pts.length > 1) slot.g.push(["p", f, pts]); }
            else if (e[0] === "rectangle") { const a = xy(kOne(e, "start")), b = xy(kOne(e, "end")); slot.g.push(["p", f, [a, [b[0], a[1]], b, [a[0], b[1]], a]]); }
            else if (e[0] === "circle") slot.g.push(["c", f, xy(kOne(e, "center")), kU(kOne(e, "radius")[1])]);
            else if (e[0] === "arc" && kOne(e, "mid")) slot.g.push(["a", f, xy(kOne(e, "start")), xy(kOne(e, "mid")), xy(kOne(e, "end"))]);
            else if (e[0] === "bezier") { const pts = kAll(kOne(e, "pts") || [], "xy").map(xy); if (pts.length === 4) slot.g.push(["z", f, pts]); }
            else if (e[0] === "text") { const at = kOne(e, "at"), sz = kOne(kOne(kOne(e, "effects") || [], "font") || [], "size"); if (!hidden(kOne(e, "effects"))) slot.g.push(["t", String(e[1]), xy(at), sz ? kU(sz[1]) : 10]); }
            else if (e[0] === "pin") {
                const at = kOne(e, "at"), len = kU((kOne(e, "length") || [0, 0])[1]), nm = kOne(e, "name"), no = kOne(e, "number");
                slot.p.push({ x: kU(at[1]), y: -kU(at[2]), a: ((Math.round(kNum(at[3]) / 90) * 90) % 360 + 360) % 360, len: len, num: no ? String(no[1]) : "", name: nm && nm[1] !== "~" ? String(nm[1]).replace(/~\{([^}]*)\}/g, "~$1") : "",
                    type: K_PIN[e[1]] || "passive", bubble: /inverted/.test(String(e[2])), hide: hidden(e) });
            }
        });
    });
    return def;
}
/* the shape of a unit of a definition, mirrored ("" | "x": top and bottom change places | "y": left and right) */
function kicadUnitShape(def, unit, mirror) {
    const parts = [def.u[0], def.u[unit]].filter(Boolean), T = (p) => [mirror === "y" ? -p[0] : p[0], mirror === "x" ? -p[1] : p[1]];
    const DIR = { 0: [1, 0], 90: [0, -1], 180: [-1, 0], 270: [0, 1] };                 // where a pin's line goes from its connection point (y down)
    const pins = [];
    parts.forEach((s) => s.p.forEach((q) => { const d0 = DIR[q.a], d = T(d0), at = T([q.x, q.y]); pins.push(Object.assign({}, q, { at: at, d: d, end: [at[0] + d[0] * q.len, at[1] + d[1] * q.len], side: d[0] > 0 ? "left" : d[0] < 0 ? "right" : d[1] > 0 ? "top" : "bottom" })); }));
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const grow = (p) => { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); };
    parts.forEach((s) => s.g.forEach((g) => { if (g[0] === "p" || g[0] === "z") g[2].forEach((p) => grow(T(p))); else if (g[0] === "c") { const c = T(g[2]); grow([c[0] - g[3], c[1] - g[3]]); grow([c[0] + g[3], c[1] + g[3]]); } else if (g[0] === "a") [g[2], g[3], g[4]].forEach((p) => grow(T(p))); }));
    pins.forEach((q) => { grow(q.at); grow(q.end); });
    if (x0 === Infinity) { x0 = y0 = -10; x1 = y1 = 10; }
    x0 = Math.floor(x0 / 10) * 10; y0 = Math.floor(y0 / 10) * 10;                       // the box on the grid, so the pins are
    const W = Math.max(10, Math.ceil((x1 - x0) / 10) * 10), H = Math.max(10, Math.ceil((y1 - y0) / 10) * 10), L = (p) => { const q = T(p); return [r2k(q[0] - x0), r2k(q[1] - y0)]; }, pt = (p) => p[0] + " " + p[1];
    let body = "", lines = "", solid = ""; const glyphs = [];
    const put = (f, d, closed) => { if (f === "b") body += d + (closed ? "Z" : ""); else if (f === "s") solid += d + "Z"; else lines += d + (closed ? "Z" : ""); };
    parts.forEach((s) => s.g.forEach((g) => {
        if (g[0] === "p") { const pts = g[2].map(L), shut = pts.length > 2 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]; put(g[1], "M" + (shut ? pts.slice(0, -1) : pts).map(pt).join("L"), shut); }
        else if (g[0] === "c") { const c = L(g[2]), r = r2k(g[3]); put(g[1], "M" + (c[0] - r) + " " + c[1] + "A" + r + " " + r + " 0 1 1 " + (c[0] + r) + " " + c[1] + "A" + r + " " + r + " 0 1 1 " + (c[0] - r) + " " + c[1], true); }
        else if (g[0] === "z") { const p = g[2].map(L); put(g[1], "M" + pt(p[0]) + "C" + pt(p[1]) + " " + pt(p[2]) + " " + pt(p[3]), false); }
        else if (g[0] === "a") {                                                        // the circle through the three points
            const a = L(g[2]), b = L(g[3]), c = L(g[4]), dd = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1]));
            if (Math.abs(dd) < 1e-6) { put("n", "M" + pt(a) + "L" + pt(c), false); return; }
            const ux = ((a[0] * a[0] + a[1] * a[1]) * (b[1] - c[1]) + (b[0] * b[0] + b[1] * b[1]) * (c[1] - a[1]) + (c[0] * c[0] + c[1] * c[1]) * (a[1] - b[1])) / dd;
            const uy = ((a[0] * a[0] + a[1] * a[1]) * (c[0] - b[0]) + (b[0] * b[0] + b[1] * b[1]) * (a[0] - c[0]) + (c[0] * c[0] + c[1] * c[1]) * (b[0] - a[0])) / dd;
            const r = r2k(Math.hypot(a[0] - ux, a[1] - uy)), cross = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), sweep = cross > 0 ? 1 : 0;
            const side = (c[0] - a[0]) * (uy - a[1]) - (c[1] - a[1]) * (ux - a[0]), large = (side > 0) === (cross > 0) ? 0 : 1;   // the centre and the middle point on the same side of the chord: the long way round
            put(g[1] === "n" ? "n" : g[1], "M" + pt(a) + "A" + r + " " + r + " 0 " + large + " " + sweep + " " + pt(c), g[1] !== "n");
        } else if (g[0] === "t") { const p = L(g[2]); glyphs.push([g[1], p[0], p[1], Math.max(5, Math.min(12, g[3])), "middle"]); }
    }));
    const out = [];
    pins.forEach((q) => {
        const a = [r2k(q.at[0] - x0), r2k(q.at[1] - y0)], e = [r2k(q.end[0] - x0), r2k(q.end[1] - y0)];
        if (!q.hide && q.len > 0) { if (q.bubble) { const c = [e[0] - q.d[0] * 4, e[1] - q.d[1] * 4]; lines += "M" + pt(a) + "L" + (c[0] - q.d[0] * 4) + " " + (c[1] - q.d[1] * 4) + "M" + (c[0] - 4) + " " + c[1] + "A4 4 0 1 1 " + (c[0] + 4) + " " + c[1] + "A4 4 0 1 1 " + (c[0] - 4) + " " + c[1]; } else lines += "M" + pt(a) + "L" + pt(e); }
        const horizontal = q.d[1] === 0;
        if (!q.hide && !def.hideNums && !def.power && q.num && q.len >= 10) glyphs.push([q.num, (a[0] + e[0]) / 2 + (horizontal ? 0 : 5), (a[1] + e[1]) / 2 - (horizontal ? 5 : 0), 7, "middle"]);
        if (!q.hide && !def.hideNames && !def.power && q.name) glyphs.push([q.name, e[0] + q.d[0] * 3 + (horizontal ? 0 : 0), e[1] + q.d[1] * (horizontal ? 0 : 8), 8, horizontal ? (q.d[0] > 0 ? "start" : "end") : "middle"]);
        out.push({ x: a[0], y: a[1], side: q.side, num: q.num, name: q.name, type: q.type, global: q.hide && q.type === "power_in" && !def.power && q.name ? q.name : "" });   // a hidden power input: on the net of its name
    });
    return { W: W, H: H, ox: -x0, oy: -y0, body: body, lines: lines, solid: solid, glyphs: glyphs, pins: out };
}
const r2k = (v) => Math.round(v * 100) / 100;
const KS = {};                                                                          // "ks:<key>/<unit><mirror>" -> its geometry (the origin inside the box, the pins)
/* registers the shapes of an imported definition (every unit, plain and mirrored) */
function defineKicad(key, def) {
    const letters = String(def.ref).replace(/[?*\d]+$/, ""), base = "ks:" + key, multi = def.units > 1, pre = /^[A-Z]{1,4}$/i.test(letters) ? letters.toUpperCase() : /^#/.test(def.ref) || def.power ? null : "U", comp = !!pre && !def.power;   // "U?", "R*": the letters; none at all: a part still
    const mine = KICAD_BACK[def.id] || K_ALIAS[def.id] || null, order = mine ? K_ORDER[mine] || (KICAD[mine] ? KICAD[mine][1] : null) : null;
    for (let unit = 1; unit <= def.units; unit++) ["", "x", "y"].forEach((mirror) => {
        const g = kicadUnitShape(def, unit, mirror), type = base + "/" + unit + mirror;
        let pins = g.pins;
        if (order && !multi && order.length === pins.length && order.every((n) => pins.some((q) => q.num === String(n)))) { pins = order.map((n) => pins.find((q) => q.num === String(n))); LIKE[type] = mine; }   // a standard part: its pins in our order, so it simulates
        const sh = D.registerShape(type, D.electricShape(g.W, g.H, { body: g.body, lines: g.lines, solid: g.solid, pins: pins.map((q) => [q.x, q.y, q.side]), glyphs: g.glyphs, label: def.power ? "below" : "above" }));
        const short = def.name.slice(0, 8); sh.iconGlyphs = (w, h) => [[short, w / 2, h / 2, 8, "middle"]];
        KS[type] = { ox: g.ox, oy: g.oy, W: g.W, H: g.H, pins: pins };
        SYMBOLS[type] = Object.assign({ name: def.name, prefix: pre || "U", prefixGost: pre || "U", value: "", subckt: "", kicad: /^[\w.+-]+:[\w.+-]+$/.test(def.id) ? def.id : "", pins: pins.map((q) => (q.global ? { num: q.num, name: q.name, side: q.side, type: q.type, global: q.global } : { num: q.num, name: q.name, side: q.side, type: q.type })), imported: true },
            multi ? { unitOf: base, unit: unit, units: def.units, multi: true, hasPower: false, sig: "u" + unit } : null);
        PREFIX[type] = comp ? P(pre, pre) : null;
        const pp = pins.find((q) => q.type === "power_in");
        if (def.power && pp) POWER[type] = (def.byPin && pp.name) || def.value || def.name; else delete POWER[type];   // a power symbol names its net (a PWR_FLAG, with a power output, does not)
        delete DEFAULT_VALUES[type];
    });
    if (multi) { SYMBOLS[base] = Object.assign({}, SYMBOLS[base + "/1"], { unitOf: undefined, pins: [].concat.apply([], Array.from({ length: def.units }, (_, i) => SYMBOLS[base + "/" + (i + 1)].pins)) }); D.registerShape(base, Object.assign({}, D.SHAPES[base + "/1"])); PREFIX[base] = PREFIX[base + "/1"]; }
}
const KICAD_BACK = {}; Object.keys(KICAD).forEach((t) => { if (!KICAD_BACK[KICAD[t][0]]) KICAD_BACK[KICAD[t][0]] = t; });
function useProjectKicad(p) { const k = p && p.extra && p.extra.kicad; if (k && typeof k === "object") Object.keys(k).forEach((key) => { if (/^[A-Za-z0-9_]{1,12}$/.test(key) && k[key] && k[key].u) { try { defineKicad(key, k[key]); } catch (_) {} } }); }
/* our own symbol for a "Schematic-Editor:<name>" of a file we wrote: [type, the power name] or null */
function nativeType(id, unit, units, def) {
    const r = nativeGuess(id, unit, units); if (!r || !D.SHAPES[r[0]] || !def) return r;
    const sh = D.SHAPES[r[0]], W = sh.size[0], H = sh.size[1], ours = sh.pins(W, H).map((q) => [q[0] - W / 2, q[1] - H / 2]);   // only when the pins lie where ours do (a symbol drawn by KiCad stays KiCad's)
    const theirs = [].concat(def.u[0] ? def.u[0].p : [], def.u[unit] ? def.u[unit].p : []).map((q) => [q.x, q.y]);
    const near = (a, b) => Math.abs(a[0] - b[0]) < 0.6 && Math.abs(a[1] - b[1]) < 0.6;
    return theirs.length && theirs.every((t) => ours.some((o) => near(o, t))) && ours.every((o) => theirs.some((t) => near(o, t))) ? r : null;
}
function nativeGuess(id, unit, units) {
    const m = /^Schematic-Editor:(.+)$/.exec(id); if (!m) return null;
    const name = m[1], pw = /^PWR_(.+?)(?:_(PowerArrow|GndSignal|GndChassis))?$/.exec(name);
    if (pw) return [pw[2] ? "sc" + pw[2] : /^(GND|GNDA|GNDD|0V|VSS|Earth)$/i.test(pw[1]) ? "elGround" : "elVcc", pw[1]];
    const kt = Object.keys(KICAD).find((t) => KICAD[t][0].split(":")[1] === name); if (kt) return [kt];
    const st = Object.keys(SYMBOLS).find((t) => /^part:[^/]+$/.test(t) && (SYMBOLS[t].kicad ? SYMBOLS[t].kicad.split(":")[1] : SYMBOLS[t].name).replace(/[^\w.+-]/g, "_") === name);
    if (st) return [PARTS[st.slice(5)].units ? st + "/" + (unit <= PARTS[st.slice(5)].units.length ? unit : "p") : st];
    const dt = ["el", "lg", "sc"].map((p) => p + name).find((t) => D.SHAPES[t] && D.SHAPES[t].electric); return dt ? [dt] : null;
}
/* a definition's key: from its content, so two schematics read in one session never take each other's symbols */
function kicadKey(def) { const t = JSON.stringify(def); let h = 0x811c9dc5; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return "k" + h.toString(36); }
function kicadImport(input, opts) {
    opts = opts || {};
    const files = (Array.isArray(input) ? input : [{ name: opts.name || "", text: input }]).map((f) => ({ name: f.name || "", tree: sexpr(String(f.text)) }));
    if (!files.length || files.some((f) => !Array.isArray(f.tree) || f.tree[0] !== "kicad_sch")) throw Object.assign(new Error("schematic-editor: the file is not a KiCad schematic"), { code: "notKicad" });
    const kicad = {}, keyOf = {}, pages = []; let nid = 0, sheetExtra = null;
    const id = (p) => p + (++nid);
    /* the sheets: a page for every use of a file (the root first, then each sheet where it is used, in order); a sheet's
       pins and the hierarchical labels inside it become global labels named by the sheet's path ("/Power/VIN") */
    const base = (n) => String(n).replace(/^.*[\\/]/, "").toLowerCase(), byName = {}; files.forEach((f) => { byName[base(f.name)] = f; });
    const used = {}; files.forEach((f) => kAll(f.tree, "sheet").forEach((sh) => { const p = kAll(sh, "property").find((q) => q[1] === "Sheetfile"); if (p) used[base(p[2])] = true; }));
    const root = files.find((f) => !used[base(f.name)]) || files[0], jobs = [], uuidOf = (t) => String((kOne(t, "uuid") || [0, ""])[1]);
    const walk = (file, path, upath, title, depth) => {
        jobs.push({ file: file, path: path, upath: upath, title: title });
        if (depth > 8 || jobs.length > 60) return;
        kAll(file.tree, "sheet").forEach((sh) => {
            const pr = (n) => { const p = kAll(sh, "property").find((q) => q[1] === n); return p ? String(p[2]) : ""; }, child = byName[base(pr("Sheetfile"))];
            if (child) walk(child, path + "/" + pr("Sheetname"), upath + "/" + uuidOf(sh), pr("Sheetname"), depth + 1);
        });
    };
    walk(root, "", "/" + uuidOf(root.tree), root.name.replace(/^.*[\\/]/, "").replace(/\.kicad_sch$/i, ""), 0);
    files.forEach((f) => { if (!jobs.some((j) => j.file === f)) walk(f, "/" + f.name.replace(/\.kicad_sch$/i, ""), "", f.name.replace(/\.kicad_sch$/i, ""), 9); });   // a file no sheet uses: a page of its own
    const legacy = {};                                                                  // KiCad 6: the references of every use, in the root file (symbol_instances)
    kAll(kOne(root.tree, "symbol_instances") || [], "path").forEach((q) => { const r = kOne(q, "reference"), v = kOne(q, "value"), u = kOne(q, "unit"); legacy[String(q[1])] = { ref: r ? String(r[1]) : "", value: v ? String(v[1]) : "", unit: u ? +u[1] : 0 }; });
    jobs.forEach((job, fi) => {
        const file = job.file, tree = file.tree, nodes = [], edges = [], libs = {};
        kAll(kOne(tree, "lib_symbols") || [], "symbol").forEach((s) => { libs[String(s[1])] = s; });
        const v8 = kNum((kOne(tree, "version") || [0, 0])[1]) >= 20231120;
        const libKey = (libId) => { if (!keyOf[libId]) { if (!libs[libId]) return null; const df = Object.assign(kicadSymbolDef(libs[libId]), v8 ? {} : { byPin: true }); keyOf[libId] = kicadKey(df); kicad[keyOf[libId]] = df; defineKicad(keyOf[libId], kicad[keyOf[libId]]); } return keyOf[libId]; };
        const spots = {}, at = (x, y) => Math.round(x * 10) / 10 + "," + Math.round(y * 10) / 10;   // a point -> the pin there: [node id, pin index, a component]
        const rot = (a) => (360 - ((Math.round(kNum(a) / 90) * 90) % 360 + 360) % 360) % 360;
        const turn = (p, r) => { let x = p[0], y = p[1]; for (let k = 0; k < r / 90; k++) { const t = x; x = -y; y = t; } return [x, y]; };   // a quarter clockwise each (y down)
        const pinsOf = (n, local, W, H) => local.map((q) => { const v = turn([q[0] - W / 2, q[1] - H / 2], n.rot); return [n.x + n.w / 2 + v[0], n.y + n.h / 2 + v[1]]; });
        const place = (type, X, Y, r, ox, oy, W, H, more) => {                           // a node whose point (ox, oy) of the unturned box is at (X, Y)
            const c = turn([W / 2 - ox, H / 2 - oy], r), w = r % 180 ? H : W, h = r % 180 ? W : H;
            const n = Object.assign({ id: id("n"), type: type, x: r2k(X + c[0] - w / 2), y: r2k(Y + c[1] - h / 2), w: w, h: h, rot: r }, more); nodes.push(n); return n;
        };
        const note = (n, local, W, H, comp) => pinsOf(n, local, W, H).forEach((p, i) => { const k = at(p[0], p[1]); if (!spots[k] || (comp && !spots[k][2])) spots[k] = [n.id, i, comp]; });
        const std = (type, X, Y, r, more, pin) => {                                     // one of our own symbols with its pin (default: the first) at (X, Y)
            const sh = D.SHAPES[type], W = sh.size[0], H = sh.size[1], local = sh.pins(W, H), q = local[pin || 0], n = place(type, X, Y, r, q[0], q[1], W, H, more);
            note(n, local, W, H, false); return n;
        };
        tree.forEach((e) => {
            if (!Array.isArray(e)) return;
            const a = kOne(e, "at"), X = a ? kU(a[1]) : 0, Y = a ? kU(a[2]) : 0;
            if (e[0] === "symbol" && kOne(e, "lib_id")) {
                const libId = String(kOne(e, "lib_id")[1]), unit = +((kOne(e, "unit") || [0, 1])[1]) || 1, mir = kOne(e, "mirror"), mirror = mir ? String(mir[1]) : "";
                const props = {}; kAll(e, "property").forEach((p) => { props[String(p[1])] = String(p[2] == null ? "" : p[2]); });
                const paths = [].concat.apply([], kAll(kOne(e, "instances") || [], "project").map((pj) => kAll(pj, "path"))), inst = paths.find((q) => String(q[1]) === job.upath) || paths[0];
                const old6 = legacy[job.upath.replace(/^\/[^/]*/, "") + "/" + uuidOf(e)];       // KiCad 6 keeps the path without the root
                if (old6 && old6.value && !props.Value) props.Value = old6.value;
                const ref = inst && kOne(inst, "reference") ? String(kOne(inst, "reference")[1]) : old6 && old6.ref ? old6.ref : props.Reference || "";   // the reference of this use of the sheet
                const fields = {}; Object.keys(props).forEach((k) => { if (!/^(Reference|Value|ki_|Sim\.|Sheetname|Sheetfile|Intersheetrefs)/.test(k) && props[k] && props[k] !== "~" && Object.keys(fields).length < 20) fields[k.slice(0, 30)] = props[k].slice(0, 300); });
                const own = !mirror && libs[libId] ? (() => { const df = kicadSymbolDef(libs[libId]); return nativeType(libId, unit, df.units, df); })() : null, r0 = rot(a[3]), r = mirror && r0 % 180 ? (360 - r0) % 360 : r0;   // KiCad mirrors the turned symbol, we turn the mirrored one
                if (own && D.SHAPES[own[0]]) {
                    const sh = D.SHAPES[own[0]], W = sh.size[0], H = sh.size[1], comp = !!PREFIX[own[0]];
                    const n = place(own[0], X, Y, r, W / 2, H / 2, W, H, own[1] != null ? { text: props.Value || own[1] } : Object.assign({ ref: comp ? ref : "", value: comp && props.Value !== "~" ? props.Value || "" : "" }, Object.keys(fields).length ? { fields: fields } : null));
                    note(n, sh.pins(W, H), W, H, comp); return;
                }
                const key = libKey(libId); if (!key) return;
                const pinNet = kicad[key].byPin && POWER["ks:" + key + "/1"];                    // before KiCad 8 a power symbol's net is its pin's name
                const type = "ks:" + key + "/" + Math.min(unit, kicad[key].units) + (mirror === "x" || mirror === "y" ? mirror : ""), g = KS[type], def = kicad[key], comp = !!PREFIX[type];
                const n = place(type, X, Y, r, g.ox, g.oy, g.W, g.H, POWER[type] ? { text: pinNet || props.Value || def.value } : def.power ? {} : Object.assign({ ref: comp ? ref : "", value: props.Value && props.Value !== "~" ? props.Value : "" }, comp && Object.keys(fields).length ? { fields: fields } : null));
                note(n, g.pins.map((q) => [q.x, q.y]), g.W, g.H, comp);
            } else if (e[0] === "label") {                                                   // in a sheet, a label named as one of its hierarchical labels is that label's net (KiCad joins them)
                const nm = String(e[1]), hier = job.path && kAll(tree, "hierarchical_label").some((h) => String(h[1]) === nm);
                std(hier ? "scGlobalLabel" : "scNetLabel", X, Y, rot(a[3]), { text: hier ? job.path + "/" + nm : nm });
            }
            else if (e[0] === "hierarchical_label") std(job.path ? "scGlobalLabel" : "scNetLabel", X, Y, rot(a[3]), { text: job.path ? job.path + "/" + String(e[1]) : String(e[1]) });
            else if (e[0] === "sheet") {                                                    // a sheet: its box with its name, its pins as global labels of its path
                const sz = kOne(e, "size"), pr = (n) => { const p = kAll(e, "property").find((q) => q[1] === n); return p ? String(p[2]) : ""; }, name = pr("Sheetname") || pr("Sheetfile");
                nodes.push({ id: id("n"), type: "rect", x: X, y: Y, w: Math.max(20, kU(sz[1])), h: Math.max(20, kU(sz[2])), text: name.slice(0, 200), fill: "#f8fafc" });
                kAll(e, "pin").forEach((q) => { const pa = kOne(q, "at"); std("scGlobalLabel", kU(pa[1]), kU(pa[2]), rot(kNum(pa[3]) + 180), { text: job.path + "/" + name + "/" + String(q[1]) }); });
            }
            else if (e[0] === "global_label") std("scGlobalLabel", X, Y, rot(a[3]), { text: String(e[1]) });
            else if (e[0] === "no_connect") std(NO_CONNECT, X, Y, 0, {});
            else if (e[0] === "bus_entry") {
                const sz = kOne(e, "size"), dx = kU(sz[1]), dy = kU(sz[2]), r = dx > 0 && dy < 0 ? 0 : dx > 0 && dy > 0 ? 90 : dx < 0 && dy > 0 ? 180 : 270;
                std(BUS_ENTRY, X, Y, r, {});
            } else if (e[0] === "text" && String(e[1]).trim()) {
                const lines = String(e[1]).split("\n"), w = Math.max(40, Math.max.apply(null, lines.map((l) => l.length)) * 7 + 10), h = lines.length * 15 + 6;
                nodes.push({ id: id("n"), type: "text", x: X, y: Y - h, w: w, h: h, text: String(e[1]).slice(0, 500), align: "left" });
            }
        });
        /* wires: chains of pieces between ends, junctions and pins; an end on a pin is attached to it */
        const segs = [], deg = {}, stop = {}, laid = [];
        tree.forEach((e) => {
            if (!Array.isArray(e) || (e[0] !== "wire" && e[0] !== "bus")) return;
            const pts = kAll(kOne(e, "pts") || [], "xy").map((p) => [kU(p[1]), kU(p[2])]);
            for (let j = 1; j < pts.length; j++) { if (pts[j][0] === pts[j - 1][0] && pts[j][1] === pts[j - 1][1]) continue; segs.push({ a: pts[j - 1], b: pts[j], bus: e[0] === "bus", used: false }); }
        });
        kAll(tree, "junction").forEach((j) => { const a = kOne(j, "at"); stop[at(kU(a[1]), kU(a[2]))] = true; });
        const sheetPins = []; kAll(tree, "sheet").forEach((sh) => kAll(sh, "pin").forEach((q) => sheetPins.push(q)));
        ["label", "global_label", "hierarchical_label"].map((kind) => kAll(tree, kind)).concat([sheetPins]).forEach((list) => list.forEach((l) => {        // a label joins a wire anywhere along it: the wire is cut there
            const a = kOne(l, "at"), p = [kU(a[1]), kU(a[2])]; stop[at(p[0], p[1])] = true;
            for (let i = 0; i < segs.length; i++) {
                const s = segs[i], inside = (s.a[0] === s.b[0] && Math.abs(p[0] - s.a[0]) < 0.05 && p[1] > Math.min(s.a[1], s.b[1]) + 0.05 && p[1] < Math.max(s.a[1], s.b[1]) - 0.05) ||
                    (s.a[1] === s.b[1] && Math.abs(p[1] - s.a[1]) < 0.05 && p[0] > Math.min(s.a[0], s.b[0]) + 0.05 && p[0] < Math.max(s.a[0], s.b[0]) - 0.05);
                if (inside && !s.bus) { segs.push({ a: p, b: s.b, bus: false, used: false }); s.b = p; }
            }
        }));
        segs.forEach((s) => [s.a, s.b].forEach((p) => { const k = at(p[0], p[1]) + (s.bus ? "b" : ""); (deg[k] || (deg[k] = [])).push(s); }));
        const isStop = (p, bus) => { const k = at(p[0], p[1]); return stop[k] || !!spots[k] || (deg[k + (bus ? "b" : "")] || []).length !== 2 || (!bus && (deg[k + "b"] || []).length > 0); };
        const chain = (s, from) => {                                                    // walks from one end through the points where just two pieces meet
            const pts = [from === "a" ? s.a : s.b]; let cur = s, end = from === "a" ? s.b : s.a; s.used = true;
            for (;;) {
                pts.push(end); if (isStop(end, s.bus)) break;
                const next = deg[at(end[0], end[1]) + (s.bus ? "b" : "")].find((o) => o !== cur && !o.used); if (!next) break;
                next.used = true; end = at(next.a[0], next.a[1]) === at(end[0], end[1]) ? next.b : next.a; cur = next;
            }
            return pts;
        };
        const addWire = (pts, bus) => {
            const bends = pts.slice(1, -1).filter((p, i) => { const a = pts[i], b = pts[i + 2]; return Math.abs((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0])) > 0.01; });   // a point on a straight run is no bend
            const end = (p) => { const s = !bus && spots[at(p[0], p[1])]; return s ? { v: s[0], pin: s[1] } : { v: { x: p[0], y: p[1] }, pin: -1 }; }, A = end(pts[0]), B = end(pts[pts.length - 1]);
            if (typeof A.v === "string" && A.v === B.v && A.pin === B.pin) return;
            if (!bus) laid.push({ pts: pts, A: A, B: B });
            edges.push(Object.assign({ id: id("e"), from: A.v, to: B.v, fromPin: A.pin, toPin: B.pin, kind: "straight", startArrow: "none", endArrow: "none", points: bends.map((p) => ({ x: p[0], y: p[1] })) }, bus ? { bus: true, stroke: "#1d4ed8", strokeWidth: 5 } : { stroke: "auto", strokeWidth: 2 }));
        };
        segs.forEach((s) => { if (!s.used && isStop(s.a, s.bus)) addWire(chain(s, "a"), s.bus); });
        segs.forEach((s) => { if (!s.used && isStop(s.b, s.bus)) addWire(chain(s, "b"), s.bus); });
        segs.forEach((s) => { if (!s.used) addWire(chain(s, "a"), s.bus); });                 // a closed loop of plain bends
        /* KiCad joins a wire end on the middle of another wire only with a junction (it cuts the wire there); here a free end
           there is joined: such an end without a junction is moved back by 1 unit (0.127 mm), so the nets stay KiCad's */
        laid.forEach((w) => [["A", 0, 1], ["B", w.pts.length - 1, w.pts.length - 2]].forEach((q) => {
            const end = w[q[0]], p = w.pts[q[1]], prev = w.pts[q[2]]; if (typeof end.v === "string") return;   // (a junction on a wire KiCad has not cut does not join it either)
            const onOther = laid.some((o) => o !== w && o.pts.some((b, j) => j > 0 && (() => { const a = o.pts[j - 1], vx = b[0] - a[0], vy = b[1] - a[1], l = vx * vx + vy * vy; if (!l) return false;
                const t = ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / l; return t > 0.001 && t < 0.999 && Math.hypot(a[0] + t * vx - p[0], a[1] + t * vy - p[1]) < 0.6; })()));
            if (!onOther) return;
            const l = Math.hypot(prev[0] - p[0], prev[1] - p[1]); if (l < 2) return;
            end.v.x = r2k(p[0] + (prev[0] - p[0]) / l); end.v.y = r2k(p[1] + (prev[1] - p[1]) / l);
        }));
        const paper = kOne(tree, "paper"), tb = kOne(tree, "title_block");
        if (!fi && file === root) {
            const f = {}, tv = (n) => { const v = tb && kOne(tb, n); return v ? String(v[1]) : ""; }, cm = {}; if (tb) kAll(tb, "comment").forEach((c) => { cm[c[1]] = String(c[2]); });
            if (tv("title")) f.title = tv("title"); if (tv("date")) f.date = tv("date"); if (tv("rev")) f.rev = tv("rev"); if (tv("company")) f.org = tv("company"); if (cm[1]) f.number = cm[1]; if (cm[3]) f.developer = cm[3];
            sheetExtra = { frame: "none", size: paper && SHEETS[String(paper[1])] ? String(paper[1]) : "A3", orient: paper && paper.indexOf("portrait") > 0 ? "portrait" : "landscape", fields: f };
        }
        pages.push({ id: "p" + (fi + 1), name: job.title.slice(0, 40), diagram: { page: { junctions: true }, nodes: nodes, edges: edges } });
    });
    const extra = { kicad: kicad }; if (sheetExtra) extra.sheet = sheetExtra;
    const project = D.normalizeProject({ pages: pages, current: 0, extra: extra });
    if (Object.keys(kicad).length && !(project.extra && project.extra.kicad)) throw Object.assign(new Error("schematic-editor: the schematic has too many symbols to keep"), { code: "kicadTooBig" });
    return project;
}
/* a project from a file: ours (JSON) or KiCad's (.kicad_sch) */
function parseAny(data) { return typeof data === "string" && /^\s*\(kicad_sch\b/.test(data) ? kicadImport(data) : D.parse(data); }
/* the page's Import: the chosen files (File objects) -> a project. Our .json; one or more .kicad_sch (the root and its
   sheets) or a .zip of them (opts.unzip(blob) -> [{ name, text }], given by the page). */
async function readFiles(files, opts) {
    const list = [];
    for (const f of files) {
        if (/\.zip$/i.test(f.name) || f.type === "application/zip") { if (!opts || !opts.unzip) throw Object.assign(new Error("schematic-editor: a ZIP cannot be read here"), { code: "noZip" }); (await opts.unzip(f)).forEach((q) => { if (/\.kicad_sch$/i.test(q.name)) list.push(q); }); }
        else list.push({ name: f.name, text: await f.text() });
    }
    const kicad = list.filter((q) => /^\s*\(kicad_sch\b/.test(q.text));
    if (kicad.length) return kicadImport(kicad);
    if (!list.length) throw Object.assign(new Error("schematic-editor: no schematic in the files"), { code: "notKicad" });
    return D.parse(list[0].text);
}

const schematic = { APP, PREFIX, STYLES, DEFAULT_VALUES, LABELS, POWER, SHAPE_SETS, TEMPLATES, isComponent, refPrefix, nextRef, nextLabel, styleOf, setStyle, assignRef, addComponent, refreshRefs, renumber, components,
    labelName, nets, busMembers, buses, erc, spiceValue, spiceNetlist, kicadNetlist, kicadSchematic, bomGrouped, SPICE, KICAD,
    SIM_MODELS, SOURCE_TYPES, spiceNumber, simNetlist, readSim, simErrors, isClosed, powerVolts,
    PARTS, PIN_SIDES, PIN_TYPES, normalizeSymbol, symbolGeometry, symbolOf, symbolName, projectSymbols, refreshCustomSet, symbolUses, addSymbol, updateSymbol, removeSymbol, dipPins, pinType, symbolPreview,
    FIELDS, fieldColumns, footprintsFor, setFieldAll, placeAt,
    kicadImport, parseAny, readFiles, unitOf, unitTag, unitRef, siblings, setUnit, addPowerUnit, unitsOf, like,
    MM, SHEETS, FRAMES, TB_FIELDS, sheetOf, setSheetProject, sheetSize, sheetBox, sheetInner, sheetWorkArea, fitToSheet, pe3Rows, pe3Sheets,
    GATES, gateFn, genWave, logicModel, logicState, logicSettle, template };
/* the diagram library with the schematic parts on top (the page uses this one object) */
const SchematicEditor = Object.assign({}, DiagramEditor, schematic);
export { APP, PREFIX, STYLES, DEFAULT_VALUES, LABELS, POWER, SHAPE_SETS, TEMPLATES, isComponent, refPrefix, nextRef, nextLabel, styleOf, setStyle, assignRef, addComponent, refreshRefs, renumber, components,
    labelName, nets, busMembers, buses, erc, spiceValue, spiceNetlist, kicadNetlist, kicadSchematic, bomGrouped, SPICE, KICAD,
    SIM_MODELS, SOURCE_TYPES, spiceNumber, simNetlist, readSim, simErrors, isClosed, powerVolts,
    PARTS, PIN_SIDES, PIN_TYPES, normalizeSymbol, symbolGeometry, symbolOf, symbolName, projectSymbols, refreshCustomSet, symbolUses, addSymbol, updateSymbol, removeSymbol, dipPins, pinType, symbolPreview,
    FIELDS, fieldColumns, footprintsFor, setFieldAll, placeAt,
    kicadImport, parseAny, readFiles, unitOf, unitTag, unitRef, siblings, setUnit, addPowerUnit, unitsOf, like,
    MM, SHEETS, FRAMES, TB_FIELDS, sheetOf, setSheetProject, sheetSize, sheetBox, sheetInner, sheetWorkArea, fitToSheet, pe3Rows, pe3Sheets,
    GATES, gateFn, genWave, logicModel, logicState, logicSettle, template };
export default SchematicEditor;
