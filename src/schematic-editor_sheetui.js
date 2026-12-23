/*!
 * schematic-editor_sheetui — the Sheet card of the Schematic-Editor page: the frame (none, GOST 2.104, ISO 7200), the
 * paper (A4 … A1, upright or lying), the extra columns 19–23, the fields of the title block, "Fit into the frame",
 * and the list of elements (PE3, GOST 2.701) as a PDF of A4 sheets. The frame is drawn by the library under the
 * drawing on screen, in every picture and PDF and when printing; its texts come from the page's language files.
 *
 * License: MIT.
 */
const LABELS = ["izm", "list", "ndoc", "podp", "data", "razrab", "prov", "tkontr", "nkontr", "utv", "lit", "massa", "masshtab", "listov", "invPodl", "podpData", "vzamInv", "invDubl",
    "isoOwner", "isoTitle", "isoCreated", "isoApproved", "isoType", "isoNumber", "isoRev", "isoDate", "isoSheet", "isoDept", "isoTechRef", "isoStatus", "isoLang", "isoScale",
    "pe3Code", "pe3Name", "pe3Pos", "pe3Name2", "pe3Qty", "pe3Note"];
const FIELDS = { gost: ["title", "docName", "number", "org", "developer", "checker", "tcontrol", "ncontrol", "approver", "date", "lit", "mass", "scale"],
    iso: ["title", "docName", "number", "org", "developer", "approver", "date", "docType", "status", "rev", "dept", "techRef", "lang", "scale"] };

function labels(a) { const L = {}; LABELS.forEach((k) => { L[k] = a.t("tb." + k).replace(/\\n/g, "\n"); }); return L; }
function sheet(a) { const p = a.project; if (!p.extra) p.extra = {}; if (!p.extra.sheet) p.extra.sheet = {}; if (!p.extra.sheet.fields) p.extra.sheet.fields = {}; return p.extra.sheet; }
function useProject(a) { a.D.setSheetProject(a.project, labels(a)); }

function fill(a) {
    const $ = a.$, D = a.D, sh = D.sheetOf(a.project), set = (id, v) => { if (document.activeElement !== $(id)) $(id).value = v; };
    set("sheetFrame", sh.frame); set("sheetSize", sh.size); set("sheetOrient", sh.orient); $("sheetExtra").checked = sh.extraColumns;
    const on = sh.frame !== "none";
    document.querySelectorAll("[data-sheet]").forEach((el) => el.classList.toggle("d-none", !on || (el.dataset.sheet === "gost" && sh.frame !== "gost")));
    $("sheetOrient").disabled = sh.frame === "gost" && sh.size === "A4";
    const box = $("sheetFields"), list = FIELDS[sh.frame] || [];
    if (box.dataset.frame !== sh.frame) {                                               // the inputs of this frame's title block
        box.dataset.frame = sh.frame; box.replaceChildren();
        list.forEach((k) => {   // the template's piece "tb-field": wide for the title, document, number, organization
            const col = a.state(a.piece("tb-field"), k === "title" || k === "docName" || k === "number" || k === "org" ? "wide" : "half"), id = "tbf-" + k;
            const lab = col.querySelector("label"), inp = col.querySelector("input");
            lab.textContent = a.t("tbf." + k); lab.htmlFor = id; inp.id = id; inp.dataset.field = k;
            box.appendChild(col);
        });
    }
    list.forEach((k) => { const el = $("tbf-" + k); if (el && document.activeElement !== el) el.value = sh.fields[k] || ""; });
}
function setSheet(a, key, value, msg) {
    const s = sheet(a), was = a.D.sheetOf(a.project).frame; s[key] = value;
    if (key === "frame" && value !== "none" && !s.fields.docName && value === "gost") s.fields.docName = a.t("tb.docNameDefault");
    useProject(a);
    const moved = key === "frame" && was === "none" && value !== "none" ? a.D.fitToSheet(a.project) : 0;
    a.commit(a.t(msg || "logSheet")); if (key !== "extraColumns") a.fitView(); if (moved) a.log("action", a.t("logSheetFit", { n: moved }));
}
async function pe3Pdf(a) {
    const D = a.D, L = labels(a), groupOf = (letters) => { const k = "pe3.g." + letters; return a.I18N[k] != null ? a.t(k) : null; };
    const sheets = D.pe3Sheets(a.project, { labels: L, nameOf: a.shapeNameOf, groupOf: groupOf });
    await D.loadFonts(D.normalize({ nodes: [{ text: "x", italic: true }, { text: "x" }] }));
    const { jsPDF } = await import("jspdf"), pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" }), k = 2.5;
    sheets.forEach((s, i) => {
        const c = document.createElement("canvas"); c.width = Math.round(s.box.w * k); c.height = Math.round(s.box.h * k);
        const ctx = c.getContext("2d"); ctx.scale(k, k); ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, s.box.w, s.box.h); D.drawPrimitives(ctx, s.prims);
        if (i) pdf.addPage("a4", "portrait"); pdf.addImage(c.toDataURL("image/png"), "PNG", 0, 0, 210, 297);
    });
    a.saveFile(pdf.output("blob"), "pe3.pdf"); a.log("action", a.t("logPe3", { n: sheets.length, rows: D.pe3Rows(a.project, { nameOf: a.shapeNameOf, groupOf: groupOf }).filter((r) => r.ref).length }));
}
function wire(a) {
    const $ = a.$;
    $("sheetFrame").addEventListener("change", function () { setSheet(a, "frame", this.value); fill(a); });
    $("sheetSize").addEventListener("change", function () { setSheet(a, "size", this.value); fill(a); });
    $("sheetOrient").addEventListener("change", function () { setSheet(a, "orient", this.value); fill(a); });
    $("sheetExtra").addEventListener("change", function () { setSheet(a, "extraColumns", this.checked); });
    $("sheetFields").addEventListener("input", function (e) { const k = e.target.dataset.field; if (!k) return; sheet(a).fields[k] = e.target.value.slice(0, 200); useProject(a); a.render(); a.scheduleSnapshot(); });
    $("sheetFields").addEventListener("change", function (e) { if (e.target.dataset.field) { a.snapshot(); a.log("action", a.t("logSheetField", { name: a.t("tbf." + e.target.dataset.field) })); } });
    $("sheetFit").addEventListener("click", function () { useProject(a); const n = a.D.fitToSheet(a.project); a.commit(a.t("logSheetFit", { n: n })); a.fitView(); });
    $("pe3Btn").addEventListener("click", function () { pe3Pdf(a).catch(function (e) { a.status("danger", String(e && e.message || e)); }); });
}
function text(a) {
    // the template's lists {frames} {sizes} {orients}, in the current language (fill() shows the project's choice)
    const $ = a.$, opt = (id, name, list, pre) => { a.refill($(id), { [name]: list.map((x) => ({ value: x, text: pre ? a.t(pre + x) : x })) }); };
    opt("sheetFrame", "frames", a.D.FRAMES, "frame."); opt("sheetSize", "sizes", Object.keys(a.D.SHEETS)); opt("sheetOrient", "orients", ["landscape", "portrait"], "orient.");
    $("sheetFields").dataset.frame = ""; useProject(a); fill(a);
}
function changed(a) { useProject(a); fill(a); }
export { wire, text, changed, useProject };
