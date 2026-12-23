/*!
 * schematic-editor_ui — the Schematic-Editor PAGE: the diagram editor's page (../diagram-editor/diagram-editor_ui.js,
 * which draws, selects, moves, wires, exports ...) with the schematic library and the schematic's own cards:
 *   Component         reference and value of the selected component, the designation style (IEC / GOST),
 *                     renumbering, the parts list (CSV; one row per part or equal parts together)
 *   Nets and check    the net of the selected wire, label or component pins (its wires are highlighted on the
 *                     drawing), a wire made a bus, the list of all nets, and the electrical rules check (ERC)
 *                     with its findings: a click shows the place, markers on the drawing; it runs again after
 *                     every change once it has been started; the netlist for SPICE (.cir) and for KiCad (.net)
 *   Simulation        ngspice in the page (schematic-editor_simui.js)
 *   own components    the component editor (schematic-editor_symui.js)
 *   Sheet             the frame, title block and list of elements (schematic-editor_sheetui.js)
 *
 *   init({ lang, mount }) -> the same as the diagram editor's init, with the schematic library, its symbol sets and templates
 *
 * License: MIT.
 */
import { init as baseInit } from "@openlibsdev/diagram-editor/ui";
import SchematicEditor from "./schematic-editor.js";
import * as Sim from "./schematic-editor_simui.js";
import * as Sym from "./schematic-editor_symui.js";
import * as Sheet from "./schematic-editor_sheetui.js";

const BUS_STYLE = { stroke: "#1d4ed8", strokeWidth: 5 }, WIRE_STYLE = { stroke: "#1f2937", strokeWidth: 2 };
let N = null, ercOn = false, issues = [], netsOpen = false;

const comp = (a) => { const n = a.selNodes(); return n.length === 1 && !a.selEdges().length && a.D.isComponent(n[0]) ? n[0] : null; };
const nets = (a) => N || (N = a.D.nets(a.project));
const page = (a) => a.project.current;
/* the net shown: the one of the selected wire, or of the selected label / power symbol / junction */
function shownNet(a) {
    const N2 = nets(a), es = a.selEdges(), ns = a.selNodes();
    if (es.length === 1 && !ns.length) { const i = N2.byEdge[page(a) + ":" + es[0].id]; return i == null ? null : N2.nets[i]; }
    if (ns.length === 1 && !es.length && !a.D.isComponent(ns[0])) { const i = N2.byPin[page(a) + ":" + ns[0].id + ":0"]; return i == null ? null : N2.nets[i]; }
    return null;
}
function pinCount(g) { return g.pins.filter(function (q) { return q.component; }).length; }

/* ----- the Component card ----- */
const FIELD_INPUTS = { compFootprint: "Footprint", compDatasheet: "Datasheet", compMfr: "Manufacturer", compMpn: "MPN" };
let fieldsOf = null;                                                                   // the component whose own fields are listed
function syncComponent(a) {
    const $ = a.$, c = comp(a), set = function (id, v) { if (document.activeElement !== $(id)) $(id).value = v; };
    $("compFields").classList.toggle("d-none", !c); $("compHint").classList.toggle("d-none", !!c);
    if (c) {
        set("compRef", c.ref); set("compValue", c.value);
        const f = c.fields || {};
        Object.keys(FIELD_INPUTS).forEach(function (id) { set(id, f[FIELD_INPUTS[id]] || ""); });
        const ds = $("compDatasheet").value.trim(), ok = /^https?:\/\//.test(ds);
        $("compDatasheetOpen").classList.toggle("disabled", !ok); if (ok) $("compDatasheetOpen").href = ds; else $("compDatasheetOpen").removeAttribute("href");
        a.refill($("fpList"), { footprints: a.D.footprintsFor(c.type) });   // the template's list {footprints}
        const own = Object.keys(f).filter(function (k) { return a.D.FIELDS.indexOf(k) < 0; });
        $("compMoreCount").textContent = String(Object.keys(f).filter(function (k) { return k !== "Footprint"; }).length || "");
        const shown = Array.prototype.map.call($("compOwnFields").querySelectorAll("[data-f=name]"), function (i) { return i.dataset.was; }).join("\n");
        if (fieldsOf !== c.id || shown !== own.join("\n")) { fieldsOf = c.id; renderOwnFields(a, c, own); }   // the rows stay while they show these fields (a field being typed keeps its focus)
    }
    syncUnits(a, c);
    $("refStyle").value = a.D.styleOf(a.project);
}
/* the component's own fields: a name and a text each, one row per field */
function renderOwnFields(a, c, own) {   // the template's piece "own-field", one per field
    const box = a.$("compOwnFields"); box.replaceChildren();
    own.forEach(function (k) {
        const g = a.piece("own-field"), n = g.querySelector("[data-f=name]"), v = g.querySelector("[data-f=value]");
        n.value = k; n.dataset.was = k; v.value = c.fields[k];
        g.querySelector("button").dataset.remove = k;
        box.appendChild(g);
    });
}
function setField(c, name, text) {
    const f = Object.assign({}, c.fields || {}); if (text) f[name] = text; else delete f[name];
    if (Object.keys(f).length) c.fields = f; else delete c.fields;
}
/* the component and the other units of its package (a reference, value or field is the package's) */
function pack(a, c) { return [c].concat(a.D.siblings(a.project, c)); }
/* the units of the selected component's package: which one this is, the power unit */
function syncUnits(a, c) {
    const $ = a.$, u = c ? a.D.unitsOf(a.project, c) : null, on = !!(u && u.multi);
    $("compUnitRow").classList.toggle("d-none", !on); if (!on) return;
    const sel = $("compUnit"), ref = c.ref || "?";   // the template's list {units}
    a.refill(sel, { units: u.isPower ? [{ value: "p", text: a.t("unit.power") }]
        : u.units.map(function (q) { return { value: String(q.unit), text: ref + q.tag + (q.placed && !q.self ? " ⇄" : ""), disabled: !q.alike }; }) });
    if (!u.isPower) u.units.forEach(function (q) { if (q.self) sel.value = String(q.unit); });
    sel.disabled = u.isPower;
    $("compPower").classList.toggle("d-none", !u.hasPower || u.powerPlaced);
    const free = u.units.filter(function (q) { return !q.placed; }).length;
    $("compUnitHint").textContent = u.isPower ? a.t("hint.unitPower") : a.t("hint.units", { n: u.units.length, free: free });
}
function wireComponent(a) {
    const $ = a.$, D = a.D, t = a.t;
    ["compRef", "compValue"].forEach(function (id) {
        const key = id === "compRef" ? "ref" : "value";
        $(id).addEventListener("input", function () { const c = comp(a); if (!c) return; const v = this.value.slice(0, key === "ref" ? 20 : 60); pack(a, c).forEach(function (n) { n[key] = v; }); a.render(); a.scheduleSnapshot(); });
        $(id).addEventListener("change", function () { if (comp(a)) { a.snapshot(); a.log("action", t(key === "ref" ? "logRef" : "logValue")); } });
    });
    // fields: footprint (with suggestions and "the same for all equal parts"), datasheet, manufacturer, part number, own ones
    Object.keys(FIELD_INPUTS).forEach(function (id) {
        $(id).addEventListener("input", function () { const c = comp(a); if (!c) return; const v = this.value.trim().slice(0, 300); pack(a, c).forEach(function (n) { setField(n, FIELD_INPUTS[id], v); }); a.scheduleSnapshot(); });
        $(id).addEventListener("change", function () { if (comp(a)) { a.syncPanel(); a.snapshot(); a.log("action", t("logField", { name: t("field." + FIELD_INPUTS[id]) })); } });
    });
    $("fpAll").addEventListener("click", function () {
        const c = comp(a); if (!c) return;
        const n = D.setFieldAll(a.project, c.type, c.value, "Footprint", (c.fields && c.fields.Footprint) || "");
        a.commit(t("logFpAll", { n: n, name: a.shapeNameOf(c.type) + (c.value ? " " + c.value : "") }));
    });
    $("fieldAdd").addEventListener("click", function () {
        const c = comp(a); if (!c) return; let i = 1; while (c.fields && c.fields[t("lbl.fieldNew") + (i > 1 ? " " + i : "")]) i++;
        pack(a, c).forEach(function (n) { setField(n, t("lbl.fieldNew") + (i > 1 ? " " + i : ""), "—"); }); fieldsOf = null; a.commit(t("logField", { name: t("lbl.fieldNew") }));
    });
    $("compOwnFields").addEventListener("change", function (e) {
        const c = comp(a), el = e.target; if (!c || !el.dataset.f) return;
        const row = el.closest(".input-group"), nm = row.querySelector("[data-f=name]"), val = row.querySelector("[data-f=value]"), was = nm.dataset.was;
        const name = nm.value.trim().slice(0, 30);
        if (!name || D.FIELDS.indexOf(name) >= 0) { nm.value = was; return; }
        pack(a, c).forEach(function (n) { if (name !== was) setField(n, was, ""); setField(n, name, val.value.trim().slice(0, 300) || "—"); }); nm.dataset.was = name;
        a.commit(t("logField", { name: name }));                                        // the rows stay (the next field keeps the focus)
    });
    $("compOwnFields").addEventListener("click", function (e) { const b = e.target.closest("[data-remove]"), c = comp(a); if (!b || !c) return; pack(a, c).forEach(function (n) { setField(n, b.dataset.remove, ""); }); fieldsOf = null; a.commit(t("logField", { name: b.dataset.remove })); });
    $("compUnit").addEventListener("change", function () {
        const c = comp(a); if (!c) return;
        if (D.setUnit(a.project, c, +this.value)) a.commit(t("logUnit", { ref: D.unitRef(c, D.styleOf(a.project)) })); else a.syncPanel();
    });
    $("compPower").addEventListener("click", function () {
        const c = comp(a), n = c ? D.addPowerUnit(a.project, a.doc, c) : null; if (!n) return;
        a.select([n.id]); a.commit(t("logUnitPower", { ref: c.ref }));
    });
    const renumber = function (style) { const n = D.renumber(a.project, style); a.syncPanel(); a.render(); a.snapshot(); a.log("action", t("logRenumbered", { n: n })); };
    $("renumberBtn").addEventListener("click", function () { renumber($("refStyle").value); });
    $("refStyle").addEventListener("change", function () { renumber(this.value); });
    $("bomBtn").addEventListener("click", function () {
        const q = function (v) { return '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"'; }, row = function (r) { return r.map(q).join(","); };
        let lines, n;
        const all = D.components(a.project), cols = D.fieldColumns(a.project).filter(function (f) { return all.some(function (c) { return c.fields[f]; }); });   // the fields in use
        const head = cols.map(function (f) { return D.FIELDS.indexOf(f) >= 0 ? t("field." + f) : f; }), vals = function (r) { return cols.map(function (f) { return r.fields[f] || ""; }); };
        if ($("bomGroup").checked) {                                                   // equal parts together: R1, R2 | resistor | 10 kΩ | 2
            const rows = D.bomGrouped(a.project); n = rows.reduce(function (s, r) { return s + r.qty; }, 0);
            lines = [row([t("bom.refs"), t("bom.part"), t("bom.value"), t("bom.qty")].concat(head))].concat(rows.map(function (r) { return row([r.refs.join(", "), a.shapeNameOf(r.type), r.value, r.qty].concat(vals(r))); }));
        } else {
            n = all.length;
            lines = [row([t("bom.ref"), t("bom.part"), t("bom.value"), t("bom.page")].concat(head))].concat(all.map(function (r) { return row([r.ref, a.shapeNameOf(r.type), r.value, a.pageName(r.page)].concat(vals(r))); }));
        }
        a.saveFile(new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv" }), "bom.csv"); a.log("action", t("logBom", { n: n }));
    });
}

/* ----- the Nets and check card ----- */
function syncNets(a) {
    const $ = a.$, t = a.t, D = a.D, info = $("netInfo"), es = a.selEdges(), ns = a.selNodes(), g = shownNet(a), c = comp(a);
    const put = function (name, text) { const el = a.piece(name); el.textContent = text; info.appendChild(el); };   // the template's pieces
    info.replaceChildren();
    if (g) {
        const line = a.piece("net-line");
        line.querySelector("[data-net=name]").textContent = g.name;
        line.querySelector("[data-net=more]").textContent = " · " + t("net.pins", { n: pinCount(g) })
            + (g.pages.length > 1 ? " · " + t("net.pages", { list: g.pages.map(function (p) { return a.pageName(p); }).join(", ") }) : "");
        info.appendChild(line);
        if (g.pins.length) put("net-detail", g.pins.filter(function (q) { return q.component; }).map(function (q) { return q.ref + "." + q.number; }).join(" "));
    } else if (c && D.pins(c).length) {                                                // a component: the net of each pin
        const N2 = nets(a), parts = D.pins(c).map(function (p, i) { const k = N2.byPin[page(a) + ":" + c.id + ":" + i]; return (i + 1) + " — " + (k == null ? "—" : N2.nets[k].name); });
        put("net-plain", t("net.pinsOf", { ref: c.ref || a.shapeNameOf(c.type) })); put("net-detail", parts.join(" · "));
    }
    info.classList.toggle("d-none", !info.childNodes.length);
    $("netHint").classList.toggle("d-none", !!info.childNodes.length);
    const wires = es.length && !ns.length;
    $("busRow").classList.toggle("d-none", !wires);
    if (wires) $("busCheck").checked = es.every(function (e) { return e.bus; });
    const bus = wires && es.length === 1 && es[0].bus ? es[0] : null, bi = $("busInfo");
    bi.classList.toggle("d-none", !bus);
    if (bus) {
        const m = D.busMembers(bus.text), b = D.buses(a.project).find(function (x) { return x.edge === bus.id && x.page === page(a); });
        bi.textContent = !bus.text.trim() ? t("bus.unnamed") : m ? t("bus.members", { list: m.length > 12 ? m.slice(0, 12).join(" ") + " …" : m.join(" "), used: b ? b.used.length : 0, n: m.length }) : t("erc.busName", { name: bus.text.trim() });
    }
}
function renderNetList(a) {
    const $ = a.$, box = $("netList");
    box.classList.toggle("d-none", !netsOpen); $("netsBtn").setAttribute("aria-expanded", netsOpen ? "true" : "false"); $("netsBtn").classList.toggle("active", netsOpen);
    if (!netsOpen) return;
    box.replaceChildren();
    const list = nets(a).nets;
    if (!list.length) { box.appendChild(a.piece("net-empty")); return; }
    list.forEach(function (g) {   // the template's piece "net-item"
        const b = a.piece("net-item"); b.dataset.net = String(g.index);
        b.querySelector("[data-net=name]").textContent = g.name; b.querySelector("[data-net=pins]").textContent = String(pinCount(g));
        box.appendChild(b);
    });
}
function showNet(a, i) {
    const g = nets(a).nets[i]; if (!g) return;
    const p = g.pages.indexOf(page(a)) >= 0 ? page(a) : g.pages[0];
    if (p !== page(a)) a.goPage(p);
    const ids = g.wires.filter(function (w) { return w.page === p; }).map(function (w) { return w.edge; })
        .concat(g.labels.concat(g.power).filter(function (q) { return q.page === p; }).map(function (q) { return q.node; }));
    a.select(ids);
}
function runErc(a) {
    issues = a.D.erc(a.project); ercOn = true; renderErc(a);
}
function renderErc(a) {
    const $ = a.$, t = a.t, box = $("ercList"), sum = $("ercSummary");
    sum.classList.toggle("d-none", !ercOn); box.classList.toggle("d-none", !ercOn || !issues.length);
    if (!ercOn) return;
    const e = issues.filter(function (x) { return x.level === "error"; }).length, w = issues.length - e;
    a.state(sum, e ? "errors" : w ? "warnings" : "ok");
    sum.textContent = issues.length ? t("erc.summary", { e: e, w: w }) : t("erc.ok");
    box.replaceChildren();
    const many = a.project.pages.length > 1;
    issues.forEach(function (x, i) {   // the template's piece "erc-item": its mark by level
        const b = a.piece("erc-item"); b.dataset.issue = String(i); b.dataset.code = x.code;
        a.state(b.querySelector("i"), x.level === "error" ? "error" : "warning");
        b.querySelector("[data-erc=text]").textContent = t("erc." + x.code, x.params) + (many ? " (" + a.pageName(x.page) + ")" : "");
        box.appendChild(b);
    });
}
function showIssue(a, i) {
    const x = issues[i]; if (!x) return;
    if (x.page !== page(a)) a.goPage(x.page);
    a.select(x.ids.filter(function (id) { return a.D.find(a.doc, id); }));
    if (x.x != null) a.centerOn(x.x, x.y);
}
function wireNets(a) {
    const $ = a.$, t = a.t;
    $("busCheck").addEventListener("change", function () {
        const on = this.checked, es = a.selEdges(); if (!es.length) return;
        es.forEach(function (e) { e.bus = on; Object.assign(e, on ? BUS_STYLE : WIRE_STYLE); if (!on) delete e.bus; });
        a.commit(t(on ? "logBus" : "logBusOff"));
    });
    $("ercBtn").addEventListener("click", function () {
        runErc(a); const e = issues.filter(function (x) { return x.level === "error"; }).length;
        a.log(e ? "error" : "action", t("logErc", { e: e, w: issues.length - e })); a.render();
    });
    $("netsBtn").addEventListener("click", function () { netsOpen = !netsOpen; renderNetList(a); });
    $("spiceBtn").addEventListener("click", function () {
        a.saveFile(new Blob([a.D.spiceNetlist(a.project, { title: t("netlist.title") })], { type: "text/plain" }), "schematic.cir");
        a.log("action", t("logSpice", { n: nets(a).nets.length }));
    });
    $("kicadBtn").addEventListener("click", function () {
        const day = new Date(), p2 = function (x) { return String(x).padStart(2, "0"); };
        a.saveFile(new Blob([a.D.kicadNetlist(a.project, { date: day.getFullYear() + "-" + p2(day.getMonth() + 1) + "-" + p2(day.getDate()) })], { type: "text/plain" }), "schematic.net");
        a.log("action", t("logKicad", { n: a.D.components(a.project).length, m: nets(a).nets.length }));
    });
    $("shareBtn").addEventListener("click", function () {                             // a link that carries the schematic
        a.shareLink().then(function (url) {
            const n = url.length, box = $("shareBox"), info = $("shareInfo"); box.classList.remove("d-none");
            if (n > 200000) { $("shareLink").value = ""; info.textContent = t("share.big", { n: n }); a.state(info, "error"); return; }
            $("shareLink").value = url; $("shareLink").select(); a.log("action", t("logShareLink", { n: n }));
            const note = n > 8000 ? t("share.long", { n: n }) : t("share.copied", { n: n });
            (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { info.textContent = note; a.state(info, n > 8000 ? "warning" : "ok"); },
                function () { info.textContent = n > 8000 ? note : ""; a.state(info, "warning"); });
        });
    });
    $("kicadSchBtn").addEventListener("click", function () { kicadSchematic(a).catch(function (e) { a.status("danger", String(e && e.message || e)); }); });
    $("netList").addEventListener("click", function (ev) { const b = ev.target.closest("[data-net]"); if (b) showNet(a, +b.dataset.net); });
    $("ercList").addEventListener("click", function (ev) { const b = ev.target.closest("[data-issue]"); if (b) showIssue(a, +b.dataset.issue); });
}
/* the schematic for KiCad: one .kicad_sch, or a ZIP of the sheets when the project has more pages */
async function kicadSchematic(a) {
    const day = new Date(), p2 = function (x) { return String(x).padStart(2, "0"); };
    const files = a.D.kicadSchematic(a.project, { name: "schematic", date: day.getFullYear() + "-" + p2(day.getMonth() + 1) + "-" + p2(day.getDate()),
        pageNames: a.project.pages.map(function (_, i) { return a.pageName(i); }), uuid: function () { return crypto.randomUUID(); } });
    const symbols = files.reduce(function (s, f) { return s + (f.text.match(/^  \(symbol \(lib_id /gm) || []).length; }, 0);
    if (files.length === 1) a.saveFile(new Blob([files[0].text], { type: "text/plain" }), files[0].name);
    else {
        const JSZip = (await import("jszip")).default, zip = new JSZip();
        files.forEach(function (f) { zip.file(f.name, f.text); });
        a.saveFile(await zip.generateAsync({ type: "blob", compression: "DEFLATE" }), "schematic-kicad.zip");
    }
    a.log("action", a.t("logKicadSch", { n: files.length, m: symbols }));
}
/* the drawing: the shown net's wires and pins, and the markers of the check's findings on this page */
function overlay(a, o, u) {
    const g = shownNet(a), p = page(a);
    if (g) {
        g.wires.forEach(function (w) {
            if (w.page !== p) return; const e = a.D.findEdge(a.doc, w.edge), r = e && a.D.route(a.doc, e); if (!r) return;
            o.insertBefore(a.svgEl("path", { d: r.d, class: "sc-net", "stroke-width": e.strokeWidth + 5 * u }), o.firstChild);
        });
        g.pins.concat(g.labels, g.power).forEach(function (q) { if (q.page === p) o.appendChild(a.svgEl("circle", { cx: q.x, cy: q.y, r: 4 * u, class: "sc-net-pin", "stroke-width": u })); });
    }
    if (ercOn) issues.forEach(function (x) {
        if (x.page !== p || x.x == null) return;
        o.appendChild(a.svgEl("circle", { cx: x.x, cy: x.y, r: 9 * u, class: x.level === "error" ? "sc-erc sc-erc-error" : "sc-erc sc-erc-warning", "stroke-width": 2 * u }));
    });
}

const EXTENSION = {
    wire: function (a) { wireComponent(a); wireNets(a); Sim.wire(a); Sym.wire(a); Sheet.wire(a); },
    text: function (a) {   // the template's list {styles}, in the current language
        const s = a.$("refStyle");
        a.refill(s, { styles: a.D.STYLES.map(function (x) { return { value: x, text: a.t("style." + x) }; }) }); s.value = a.D.styleOf(a.project);
        renderNetList(a); renderErc(a); Sim.text(a); Sym.text(a); Sheet.text(a);
    },
    sync: function (a) { syncComponent(a); syncNets(a); Sim.sync(a); Sym.sync(a); },
    overlay: function (a, o, u) { overlay(a, o, u); Sim.overlay(a, o, u); },
    press: function (a, n, phase) { return Sim.press(a, n, phase); },               // a live schematic's switches
    hover: function (a, p) { return Sim.hover(a, p); },                                // the meter under the pointer (after an operating point)
    find: function (a, type) {                                                         // what the symbol card finds a part by, and shows as its hint: the words of its tags
        const s = a.D.symbolOf(type); if (!s || !s.tags) return "";
        return s.tags.split(" ").map(function (k) { return a.I18N["tag." + k] != null ? a.t("tag." + k) : k; }).join(", ");
    },
    key: function (a, k, p) {                                                          // the Wire tool's keys: L net label, Q no connection, G ground at the pointer
        const type = { l: "scNetLabel", q: "scNoConnect", g: "elGround" }[k]; if (!type) return false;
        const n = a.D.placeAt(a.project, a.doc, type, p); if (!n) return true;
        a.select([n.id]); a.commit(a.t("logAdded", { name: a.shapeNameOf(type) })); return true;
    },
    changed: function (a) { N = null; if (ercOn) issues = a.D.erc(a.project); renderErc(a); renderNetList(a); syncNets(a); Sim.changed(a); Sym.changed(a); Sheet.changed(a); a.render(); }   // the drawing shows the new findings and nets
};

// the schematic editor: the diagram editor's interface with the schematic library, its symbol sets and its templates
const DEFAULTS = {
    lib: SchematicEditor, schematic: true,
    sets: ["electrical", "logic", "nets", "instruments", "parts", "custom"],
    templates: ["circuitLed", "voltageDivider", "transistorSwitch", "labelsPower", "rcFilter", "bridgeRectifier", "powerSupply", "lm317", "invertingAmp",
                "nonInvertingAmp", "integrator", "multivibrator", "relayDriver", "logicDemo", "halfAdder", "srLatch", "counter2", "attinyBlink"]
};
function init(options) {
    // base: this app's folder (locales/, intro, help); template: its own blocks in App-Kit's frame
    return baseInit(Object.assign({ base: new URL("./", import.meta.url), template: new URL("./schematic-editor_tpl.html", import.meta.url) }, DEFAULTS, options, { extension: EXTENSION }));
}
/* this module: the library (all of it, by name and in the default export) and the app's interface, init() */
export * from "./schematic-editor.js";
export default Object.assign({ init: init }, SchematicEditor);
export { init };
