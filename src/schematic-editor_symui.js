/*!
 * schematic-editor_symui — own components on the Schematic-Editor page: the component editor (a window: name,
 * reference letters, value, simulation subcircuit, KiCad symbol, the pins with number, name, side and type, a DIP
 * layout, a live picture) and the buttons of the Component card (New component, Edit component / Edit a copy).
 * The definitions live in the project (project.extra.symbols), so they are saved, undone and restored with it;
 * the "My components" set of the symbol card lists them.
 *
 * License: MIT.
 */
import { Modal } from "bootstrap";   // the page's import map: the Bootstrap ES module

let editing = null, previewTimer = null, lastList = "";

const modal = () => Modal.getOrCreateInstance(document.getElementById("symModal"));
const selected = (a) => { const n = a.selNodes(); return n.length === 1 && !a.selEdges().length && a.D.symbolOf(n[0].type) ? n[0] : null; };

/* ----- the window ----- */
function pinRow(a, p) {   // the template's piece "pin-row", its lists {sides} and {types}
    const tr = a.piece("pin-row"), D = a.D, f = (k) => tr.querySelector("[data-f=" + k + "]");
    a.fill(tr, { sides: D.PIN_SIDES.map((s) => ({ value: s, text: a.t("side." + s) })), types: D.PIN_TYPES.map((s) => ({ value: s, text: a.t("pin." + s) })) });
    f("num").value = p.num; f("name").value = p.name; f("side").value = p.side; f("type").value = p.type;
    return tr;
}
function readForm(a) {
    const $ = a.$, pins = Array.prototype.map.call($("symPins").querySelectorAll("tr"), (tr) => {
        const v = (f) => tr.querySelector("[data-f=" + f + "]").value; return { num: v("num"), name: v("name"), side: v("side"), type: v("type") };
    });
    return { name: $("symName").value, prefix: $("symPrefix").value.toUpperCase(), prefixGost: $("symPrefixGost").value.toUpperCase(), value: $("symValue").value,
        subckt: $("symSubckt").value, kicad: $("symKicad").value, pins: pins };
}
function fillForm(a, def) {
    const $ = a.$; $("symName").value = def.name || ""; $("symPrefix").value = def.prefix || ""; $("symPrefixGost").value = def.prefixGost || "";
    $("symValue").value = def.value || ""; $("symSubckt").value = def.subckt || ""; $("symKicad").value = def.kicad || "";
    const body = $("symPins"); body.innerHTML = ""; (def.pins || []).forEach((p) => body.appendChild(pinRow(a, p)));
}
function problems(a, def) {
    const out = [];
    if (!def.name.trim()) out.push(a.t("sym.errName"));
    if (!def.pins.length) out.push(a.t("sym.errPins"));
    const nums = def.pins.map((p) => p.num.trim()), dup = nums.filter((n, i) => n && nums.indexOf(n) !== i);
    if (dup.length) out.push(a.t("sym.errDup", { list: dup.filter((v, i, x) => x.indexOf(v) === i).join(", ") }));
    if (nums.some((n) => !n)) out.push(a.t("sym.errNum"));
    return out;
}
function preview(a) {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(() => {
        const def = readForm(a), D = a.D, msg = problems(a, def);
        a.$("symMsg").textContent = msg.join(" ");
        a.$("symSave").disabled = !!msg.length;
        a.$("symPreview").innerHTML = D.symbolPreview(def);
    }, 60);
}
function open(a, mode, type) {
    const $ = a.$, t = a.t, D = a.D;
    editing = { mode: mode, type: type || null };
    const def = mode === "new" ? { name: "", prefix: "U", prefixGost: "DD", value: "", pins: D.dipPins(8) }
        : Object.assign({}, D.symbolOf(type), mode === "copy" ? { name: D.symbolOf(type).name + " " + t("sym.copySuffix") } : null);
    fillForm(a, JSON.parse(JSON.stringify(def)));
    $("symTitle").textContent = t(mode === "edit" ? "sym.titleEdit" : mode === "copy" ? "sym.titleCopy" : "sym.titleNew");
    const uses = mode === "edit" ? D.symbolUses(a.project, type) : 0;
    $("symDelete").classList.toggle("d-none", mode !== "edit");
    $("symDelete").disabled = uses > 0; $("symDelete").title = uses ? t("sym.inUse", { n: uses }) : "";
    $("symUses").textContent = mode === "edit" && uses ? t("sym.editAll", { n: uses }) : "";
    preview(a); modal().show();
}
function save(a) {
    const D = a.D, t = a.t, def = readForm(a); if (problems(a, def).length) return;
    if (editing.mode === "edit") { D.updateSymbol(a.project, editing.type, def); modal().hide(); a.buildShapes(); a.commit(t("logSymEdited", { name: def.name })); return; }
    const type = D.addSymbol(a.project, def), c = a.viewCenter(), sz = D.SHAPES[type].size;
    const n = D.addComponent(a.project, a.doc, type, D.snap(a.doc, c.x - sz[0] / 2), D.snap(a.doc, c.y - sz[1] / 2));
    modal().hide(); showCustomSet(a);
    a.select([n.id]); a.commit(t("logSymAdded", { name: def.name }));
}
function showCustomSet(a) {
    const s = a.$("shapeSet"); a.D.refreshCustomSet(a.project);
    if (s.value !== "custom") { s.value = "custom"; s.dispatchEvent(new Event("change", { bubbles: true })); } else a.buildShapes();
}

function wire(a) {
    const $ = a.$, D = a.D, t = a.t;
    $("symNew").addEventListener("click", () => open(a, "new"));
    $("symEdit").addEventListener("click", () => { const n = selected(a); if (!n) return; open(a, /^sym:/.test(n.type) ? "edit" : "copy", D.symbolOf(n.type).unitOf || n.type); });   // a unit: a copy of its whole package
    $("symAddPin").addEventListener("click", () => {
        const rows = $("symPins").querySelectorAll("tr"), nums = Array.prototype.map.call(rows, (r) => parseInt(r.querySelector("[data-f=num]").value, 10) || 0);
        $("symPins").appendChild(pinRow(a, { num: String(Math.max(0, ...nums) + 1), name: "", side: rows.length % 2 ? "right" : "left", type: "passive" })); preview(a);
    });
    $("symDip").addEventListener("click", () => {
        const n = Math.max(2, Math.min(64, parseInt($("symDipCount").value, 10) || 8)), old = readForm(a).pins;
        const pins = D.dipPins(n).map((p) => { const was = old.find((q) => q.num === p.num); return was ? Object.assign(p, { name: was.name, type: was.type }) : p; });
        fillForm(a, Object.assign(readForm(a), { pins: pins })); preview(a);
    });
    $("symPins").addEventListener("click", (e) => { const b = e.target.closest("[data-remove]"); if (b) { b.closest("tr").remove(); preview(a); } });
    $("symModal").addEventListener("input", () => preview(a));
    $("symModal").addEventListener("change", () => preview(a));
    $("symSave").addEventListener("click", () => save(a));
    $("symDelete").addEventListener("click", () => {
        if (!editing || editing.mode !== "edit") return;
        const name = D.symbolOf(editing.type).name;
        if (D.removeSymbol(a.project, editing.type)) { modal().hide(); a.buildShapes(); a.commit(t("logSymRemoved", { name: name })); }
    });
}
/* the Component card: Edit component (own) or Edit a copy (library part) for a selected one */
function sync(a) {
    const n = selected(a), b = a.$("symEdit");
    b.classList.toggle("d-none", !n);
    if (n) a.$("symEditLabel").textContent = a.t(/^sym:/.test(n.type) ? "btn.symEdit" : "btn.symCopy");
}
/* after a change of the project (undo, loading ...): "My components" follows it */
function changed(a) {
    const list = a.D.refreshCustomSet(a.project).join(",");
    if (list !== lastList) { lastList = list; if (a.$("shapeSet").value === "custom") a.buildShapes(); }
}
function text(a) { changed(a); }
export { wire, sync, changed, text };
