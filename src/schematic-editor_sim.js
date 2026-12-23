/*!
 * schematic-editor_sim — the simulator's worker: runs ngspice (the eecircuit-engine package, WebAssembly) away
 * from the page, so the page never freezes while a circuit is simulated.
 *
 *   post { id, engine, netlist }  engine: the URL of eecircuit-engine's module (the page resolves it from its import
 *                                 map: a worker has no import map), netlist: an ngspice netlist
 *   gets { id, ok, result, errors, info } or { id, ok: false, error, errors }
 *
 * License: MIT.
 */
let sim = null, starting = null;
async function engine(url) {
    if (sim) return sim;
    if (!starting) starting = (async function () { const mod = await import(url); const s = new mod.Simulation(); await s.start(); sim = s; return s; })();
    return starting;
}
self.onmessage = async function (e) {
    const m = e.data || {};
    try {
        const s = await engine(m.engine);
        if (m.netlist == null) { self.postMessage({ id: m.id, ok: true, ready: true }); return; }
        s.setNetList(m.netlist);
        const result = await s.runSim();
        self.postMessage({ id: m.id, ok: true, result: result, errors: s.getError(), info: s.getInfo() });
    } catch (err) {
        self.postMessage({ id: m.id, ok: false, error: String((err && err.message) || err), errors: sim && sim.getError ? sim.getError() : [] });
    }
};
