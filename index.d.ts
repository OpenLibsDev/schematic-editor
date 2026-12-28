// Type definitions for @openlibsdev/schematic-editor 1.1.0: the library (src/schematic-editor.js).
// Made from the library's own exports. Documentation: https://openlibs.dev/en/lib/schematic-editor/

/** Electrical schematics on top of diagram-editor: components with designators and values, nets, buses, power, ERC, bill of materials, GOST and ISO frames, SPICE and KiCad netlists, KiCad import and export, logic simulation, and the netlist and results for an analog SPICE simulator (the engine, eecircuit-engine, is loaded separately). */
declare const SchematicEditor: {
  /** Text alignments: left, center, right. */
  readonly ALIGNS: readonly any[];
  /** Name, version and release date of the library: {name, version, created}. */
  readonly APP: { readonly name: string; readonly version: string; readonly created?: string; readonly [key: string]: any };
  /** Line end markers: arrows, triangles, diamonds, circle and the ER crow's-foot ends. */
  readonly ARROWS: readonly any[];
  /** Height of a container's title band, in pixels. */
  readonly BAND: number;
  /** Line styles: solid, dashed, dotted (as dash patterns). */
  readonly DASHES: Record<string, any>;
  /** Value a new component starts with, by type (10 kΩ, 100 nF, …). */
  readonly DEFAULT_VALUES: Record<string, any>;
  /** Junction dot modes of a line: auto, on, off. */
  readonly DOTS: readonly any[];
  /** Default properties of a new line: ends, kind, arrows, color, width, style, text. */
  readonly EDGE_DEFAULTS: Record<string, any>;
  /** Standard component fields: Footprint, Datasheet, Manufacturer, MPN (they go into the parts list and the KiCad netlist). */
  readonly FIELDS: readonly any[];
  /** Export formats and their MIME types. */
  readonly FORMATS: Record<string, any>;
  /** Drawing frames: none, GOST, ISO. */
  readonly FRAMES: readonly any[];
  /** Logic gates and parts for the logic simulation, with their function and pins. */
  readonly GATES: Record<string, any>;
  /** Largest picture kept in a diagram, in bytes of its data URL (3 MB). */
  readonly IMAGE_LIMIT: number;
  /** KiCad library symbol and pin order of each component type, for the KiCad netlist and schematic. */
  readonly KICAD: Record<string, any>;
  /** Net label types: local (joins wires of its page) and global (of every page). */
  readonly LABELS: Record<string, any>;
  /** Line kinds: straight, elbow (right angles), curved. */
  readonly LINE_KINDS: readonly any[];
  /** Smallest width and height of a shape, in pixels. */
  readonly MIN_SIZE: number;
  /** Pixels per millimetre on a sheet (4). */
  readonly MM: number;
  /** Default properties of a new shape: text, fill, opacity, border, font, alignment. */
  readonly NODE_DEFAULTS: Record<string, any>;
  /** Default page settings: background, transparency, grid, snapping, grid size, margin, junction dots. */
  readonly PAGE_DEFAULTS: Record<string, any>;
  /** Component library. */
  readonly PARTS: Record<string, any>;
  /** Sides a pin of an own symbol can be on: left, right, top, bottom. */
  readonly PIN_SIDES: readonly any[];
  /** Electrical pin types: passive, input, output, bidirectional, power in, power out, not connected. */
  readonly PIN_TYPES: readonly any[];
  /** Power symbols and the net name each one gives: VCC, VDD, GND, GNDA, Earth. */
  readonly POWER: Record<string, any>;
  /** Designator prefix of each component type in the IEC and GOST styles (R, C, VD, …). */
  readonly PREFIX: Record<string, any>;
  /** Shape types. */
  readonly SHAPES: Record<string, any>;
  /** Symbols by set as the editor offers them: electrical, logic, instruments, nets (labels, power, ground), parts, own symbols. */
  readonly SHAPE_SETS: Record<string, any>;
  /** Paper sizes in millimetres: A4, A3, A2, A1. */
  readonly SHEETS: Record<string, any>;
  /** Sides a line can attach to: auto, top, right, bottom, left. */
  readonly SIDES: readonly any[];
  /** SPICE models of the simulator's standard parts (diodes, transistors, op-amp, LM317). */
  readonly SIM_MODELS: Record<string, any>;
  /** Component types that are sources in the simulation: battery, DC, AC, current source, function generator. */
  readonly SOURCE_TYPES: readonly any[];
  /** SPICE element letter, pin order and model of each component type. */
  readonly SPICE: Record<string, any>;
  /** Designation styles: iec, gost. */
  readonly STYLES: readonly any[];
  /** Fields of the title block: title, document name and number, organisation, signatures, date, scale, … */
  readonly TB_FIELDS: readonly any[];
  /** Ready circuits: LED with a switch, transistor switch, half adder, amplifiers, power supply, RC filter, multivibrator, rectifier, latch, relay driver, ATtiny blink and more. */
  readonly TEMPLATES: Record<string, any>;
  /** Adds a bend where the line passes near a point; returns its index, or -1. */
  readonly addBend: (d?: any, e?: any, x?: any, y?: any) => any;
  /** Adds a component with the next designator and a default value. */
  readonly addComponent: (x?: any, d?: any, type?: any, px?: any, py?: any, props?: any) => any;
  /** Connects pins with a wire. */
  readonly addEdge: (d?: any, from?: any, to?: any, props?: any) => any;
  /** Adds a shape at a point. */
  readonly addNode: (d?: any, type?: any, x?: any, y?: any, props?: any) => any;
  /** Places the power unit of a multi-unit part next to the node when it is not placed yet; returns it. */
  readonly addPowerUnit: (x?: any, d?: any, n?: any) => any;
  /** Adds an own symbol definition to the project; returns its type. */
  readonly addSymbol: (x?: any, def?: any) => any;
  /** Aligns items. */
  readonly align: (d?: any, ids?: any, how?: any) => any;
  /** Point in the middle of a side of a shape's outline (taking rotation into account). */
  readonly anchor: (n?: any, side?: any) => any;
  /** Gives a component a designator (and a default value when it has none). */
  readonly assignRef: (x?: any, n?: any, style?: any) => any;
  /** Bill of materials grouped by value. */
  readonly bomGrouped: (x?: any) => any;
  /** Box around the given items (or all of them); null for an empty diagram. */
  readonly bounds: (d?: any, ids?: any) => any;
  /** Signals a bus name stands for: "D[0..7]" → D0…D7, "{SDA SCL}" → SDA, SCL; null when it is not a bus name. */
  readonly busMembers: (name?: any) => any;
  /** Buses of a project: [{page, edge, name, members, used}]. */
  readonly buses: (x?: any) => any;
  /** Deep copy of a diagram. */
  readonly clone: (d?: any) => any;
  /** The colors a shape or line is really drawn with: the "auto" ones worked out for its page — fill, stroke, text color and the color under its text. */
  readonly colorsOf: (d?: any, it?: any, opts?: any) => any;
  /** Components of a project, one row per designator, sorted (R1, R2, R10). */
  readonly components: (x?: any) => any;
  /** Shapes lying inside a container. */
  readonly contents: (d?: any, c?: any) => any;
  /** Creates an empty diagram. */
  readonly createDiagram: () => any;
  /** Creates a schematic project. */
  readonly createProject: () => any;
  /** CSS font string of an item (style, weight, size, family). */
  readonly cssFont: (it?: any) => any;
  /** Box of the page decoration (for example a drawing frame) set with setDecorations, or null. */
  readonly decorationBox: (d?: any) => any;
  /** Pins of a DIP package: 1…n/2 down the left side, the rest up the right side. */
  readonly dipPins: (n?: any) => any;
  /** Distance from a point to a line segment. */
  readonly distToSegment: (p?: any, a?: any, b?: any) => any;
  /** Spaces items evenly. */
  readonly distribute: (d?: any, ids?: any, axis?: any) => any;
  /** Draws primitives (from primitives()) on a canvas 2D context. */
  readonly drawPrimitives: (ctx?: any, prims?: any) => any;
  /** Copies items and pastes them shifted by (dx, dy); returns the new ids. */
  readonly duplicate: (d?: any, ids?: any, dx?: any, dy?: any) => any;
  /** The topmost line passing near a point, or null. */
  readonly edgeAt: (d?: any, x?: any, y?: any, tol?: any) => any;
  /** Where a line really ends: [start, end], each with point, side, pin and whether it is free. */
  readonly edgeEnds: (d?: any, e?: any) => any;
  /** Makes an electrical symbol shape from its size and drawing (lines, pins, label place), for registerShape. */
  readonly electricShape: (W?: any, H?: any, o?: any) => any;
  /** Electrical rules check: a list of problems. */
  readonly erc: (x?: any) => any;
  /** Area to export: the given items with their outside labels, or the whole diagram with its decoration. */
  readonly exportBox: (d?: any, ids?: any) => any;
  /** Copies a part of a diagram (shapes and the lines between them) as a piece to insert elsewhere. */
  readonly extract: (d?: any, ids?: any) => any;
  /** Columns of a parts list: the standard fields, then the own field names in use. */
  readonly fieldColumns: (x?: any) => any;
  /** A shape or a line by its id. */
  readonly find: (d?: any, id?: any) => any;
  /** A line by its id, or null. */
  readonly findEdge: (d?: any, id?: any) => any;
  /** Finds a named color by its name in the given language ("dark blue" → #00008b). */
  readonly findNamedColor: (text?: any, lang?: any) => Promise<any>;
  /** A shape by its id, or null. */
  readonly findNode: (d?: any, id?: any) => any;
  /** Moves the drawing of every page into its frame's working area when it does not fit; returns how many pages moved. */
  readonly fitToSheet: (x?: any) => any;
  /** Suggested KiCad footprints for a component type. */
  readonly footprintsFor: (type?: any) => any;
  /** Output of a logic function for input values 0, 1, X (unknown) and Z (not driven). */
  readonly gateFn: (fn?: any, ins?: any) => any;
  /** Function generator value ("sine 1 V 1 kHz", "pulse 5 V 10 kHz 20%", or a SPICE waveform) → {spice, wave, amp, freq}. */
  readonly genWave: (value?: any) => any;
  /** Groups items. */
  readonly group: (d?: any, ids?: any) => any;
  /** Inserts a piece made by extract, shifted by (dx, dy); groups get new names. Returns the new ids. */
  readonly insert: (d?: any, part?: any, dx?: any, dy?: any) => any;
  /** Whether a switch or contact is closed. */
  readonly isClosed: (n?: any) => any;
  /** Whether a node is a component (has a designator), not a wire, label or drawing. */
  readonly isComponent: (n?: any) => any;
  /** Ids of the shapes and lines entirely inside a rectangle. */
  readonly itemsInRect: (d?: any, box?: any) => any;
  /** Points where junction dots are drawn (T joints and crossings of three or more wires). */
  readonly junctions: (d?: any) => any;
  /** Opens a KiCad schematic. */
  readonly kicadImport: (input?: any, opts?: any) => any;
  /** KiCad netlist. */
  readonly kicadNetlist: (x?: any, opts?: any) => any;
  /** Schematic in KiCad .kicad_sch format. */
  readonly kicadSchematic: (x?: any, opts?: any) => any;
  /** Net name of a label or power symbol. */
  readonly labelName: (n?: any) => any;
  /** Where the outside label of a symbol goes: below, above or to the right. */
  readonly labelPlace: (n?: any) => any;
  /** Text of a symbol's label: designator, value and text, one per line. */
  readonly labelText: (n?: any) => any;
  /** Arranges shapes as a tree. */
  readonly layoutTree: (d?: any, opts?: any) => any;
  /** The standard type a component type is drawn and simulated as. */
  readonly like: (type?: any) => any;
  /** Lists the named colors with their names in the given language. */
  readonly listNamedColors: (lang?: any) => Promise<any>;
  /** Loads the font files of every family the diagram uses, so drawing and measuring use the real fonts. */
  readonly loadFonts: (d?: any) => Promise<any>;
  /** Loads every picture of the diagram before drawing. */
  readonly loadImages: (d?: any) => any;
  /** Model for logic simulation. */
  readonly logicModel: (x?: any) => any;
  /** Settles the logic circuit at a moment: steps until nothing changes; flip-flops switch on rising clock edges. */
  readonly logicSettle: (model?: any, st?: any) => any;
  /** State of the logic simulation: outputs, clocks and time (continuing from the previous state). */
  readonly logicState: (model?: any, prev?: any) => any;
  /** The diagram as SVG elements without the <svg> around them (to put into your own SVG). */
  readonly markup: (d?: any, opts?: any) => any;
  /** Moves items. */
  readonly move: (d?: any, ids?: any, dx?: any, dy?: any) => any;
  /** Moves one segment of a line as it is drawn by (dx, dy). */
  readonly moveSegment: (d?: any, e?: any, k?: any, dx?: any, dy?: any) => any;
  /** Labels of the color field in the given language (the texts of the color picker), English for a missing language. */
  readonly namedColorTexts: (lang?: any) => Promise<any>;
  /** Index of the pin of a shape nearest to a point, or -1. */
  readonly nearestPin: (n?: any, x?: any, y?: any, toward?: any) => any;
  /** Electrical nets of the schematic: {nets: [{name, pins, wires, labels, power}], byEdge, byPin}. */
  readonly nets: (x?: any) => any;
  /** Name for a new net label: NET1, NET2, … (the first one not used in the project). */
  readonly nextLabel: (x?: any) => any;
  /** Next free designator for a prefix in the whole project: R1, R2, … */
  readonly nextRef: (x?: any, prefix?: any) => any;
  /** The topmost shape under a point (a container only on its title band and border). */
  readonly nodeAt: (d?: any, x?: any, y?: any, pad?: any) => any;
  /** Any object → a valid diagram: unknown values replaced by defaults, ids made unique, broken lines removed. */
  readonly normalize: (d?: any) => any;
  /** Any object → a valid project with pages. */
  readonly normalizeProject: (p?: any) => any;
  /** Checks an own symbol definition and fills in what is missing. */
  readonly normalizeSymbol: (def?: any) => any;
  /** Changes the drawing order of shapes: front, back, forward, backward. */
  readonly order: (d?: any, ids?: any, how?: any) => any;
  /** Right-angle polyline from one point through via points to another, leaving and entering along the given sides. */
  readonly orthoThrough: (a?: any, sa?: any, vias?: any, b?: any, sb?: any) => any;
  /** The page’s picture (page.image: {src, fit: cover|contain|stretch|tile, opacity}) as SVG elements filling the given area, to put under the drawing in your own SVG; "" when there is none. toSVG, toCanvas and toBlob draw it themselves. */
  readonly pageImageMarkup: (d?: any, box?: any, id?: any) => any;
  /** JSON → project. */
  readonly parse: (data?: any) => any;
  /** A project from a file: ours (JSON) or KiCad's (.kicad_sch). */
  readonly parseAny: (data?: any) => any;
  /** Rows of the GOST list of elements (PE3). */
  readonly pe3Rows: (x?: any, opts?: any) => any;
  /** The GOST list of elements (PE3) laid out on A4 sheets with frames. */
  readonly pe3Sheets: (x?: any, opts?: any) => any;
  /** Electrical type of a pin of a component type. */
  readonly pinType: (type?: any, i?: any) => any;
  /** Pins of a shape as seen (electrical and logic symbols): [{x, y, side}]. */
  readonly pins: (n?: any) => any;
  /** Puts a symbol with its first pin on a point (a label on a wire splits it with a junction). */
  readonly placeAt: (x?: any, d?: any, type?: any, p?: any) => any;
  /** Voltage given by a power net name: "+5 V" → 5, "3V3" → 3.3; null for VCC, VDD, … */
  readonly powerVolts: (name?: any) => any;
  /** The diagram as a list of drawing primitives (paths, texts, pictures), ready for canvas or SVG. */
  readonly primitives: (d?: any, opts?: any) => any;
  /** Types of the own symbols defined in the project. */
  readonly projectSymbols: (x?: any) => any;
  /** A project from chosen files: our .json, KiCad .kicad_sch (with its sheets) or a .zip of them. */
  readonly readFiles: (files?: any, opts?: any) => Promise<any>;
  /** Simulator result → voltages of nets and currents of parts (for an AC analysis in dB and degrees). */
  readonly readSim: (result?: any, built?: any) => any;
  /** Designator prefix of a component type in a style (IEC or GOST). */
  readonly refPrefix: (type?: any, style?: any) => any;
  /** Updates the "own symbols" set of the editor from the project. */
  readonly refreshCustomSet: (x?: any) => any;
  /** Gives pasted or duplicated components the next free designators. */
  readonly refreshRefs: (x?: any, d?: any, ids?: any) => any;
  /** Adds a shape type. */
  readonly registerShape: (type?: any, shape?: any) => any;
  /** Removes items. */
  readonly remove: (d?: any, ids?: any) => any;
  /** Removes a bend of a line by its index. */
  readonly removeBend: (e?: any, i?: any) => any;
  /** Removes an own symbol definition that is not used; returns whether it was removed. */
  readonly removeSymbol: (x?: any, type?: any) => any;
  /** Renumbers designators by position (GOST or IEC style). */
  readonly renumber: (x?: any, style?: any) => any;
  /** Removes all manual bends of a line (back to automatic routing). */
  readonly resetBends: (e?: any) => any;
  /** Turns shapes by a quarter turn (1: clockwise, -1: counter-clockwise) around their centres. */
  readonly rotate: (d?: any, ids?: any, dir?: any) => any;
  /** Recomputes the path of a connector. */
  readonly route: (d?: any, e?: any) => any;
  /** Scales SVG path data (M L H V Q C A Z) by sx and sy. */
  readonly scalePath: (d?: any, sx?: any, sy?: any) => any;
  /** Project → JSON. */
  readonly serialize: (x?: any) => any;
  /** Turns junction dots at wire corners on or off. */
  readonly setCornerJoins: (on?: any) => any;
  /** Sets a function that draws a page decoration (for example a drawing frame and title block). */
  readonly setDecorations: (fn?: any) => any;
  /** Sets a field on every component of a type (and value); returns how many changed. */
  readonly setFieldAll: (x?: any, type?: any, value?: any, name?: any, text?: any) => any;
  /** Sets a function called on every project being opened (to migrate or complete its data). */
  readonly setProjectHook: (fn?: any) => any;
  /** Sets a function that formats designators in labels. */
  readonly setRefText: (fn?: any) => any;
  /** Sets the project and the texts of the forms the drawing frame and title block are drawn with. */
  readonly setSheetProject: (x?: any, labels?: any) => any;
  /** Sets the designation style of the whole project: IEC or GOST. */
  readonly setStyle: (x?: any, style?: any) => any;
  /** Sets the color a transparent page is seen on — the light or dark background of your page: setTheme({ surface: "#212529" }). The "auto" colors follow it. */
  readonly setTheme: (o?: any) => any;
  /** Makes a node another unit of its package; the unit that was there takes its place. */
  readonly setUnit: (x?: any, n?: any, unit?: any) => any;
  /** Box of a sheet in pixels, with its size in millimetres. */
  readonly sheetBox: (sh?: any) => any;
  /** Inner frame of a sheet in millimetres. */
  readonly sheetInner: (sh?: any) => any;
  /** Sheet settings of a project: size, orientation, frame, title block fields. */
  readonly sheetOf: (x?: any) => any;
  /** How a diagram is cut into A4 sheets at real size: orientation, columns, rows, tile size. */
  readonly sheetPlan: (box?: any) => any;
  /** Paper size of a sheet in millimetres, with its orientation. */
  readonly sheetSize: (sh?: any) => any;
  /** Where the drawing may go on a sheet: the frame without the title block. */
  readonly sheetWorkArea: (sh?: any, first?: any) => any;
  /** The other placed units of a node's package. */
  readonly siblings: (x?: any, n?: any) => any;
  /** Problems the simulator reports (convergence, singular matrix, …) as codes the editor explains. */
  readonly simErrors: (info?: any, errors?: any) => any;
  /** Netlist for the built-in simulator. */
  readonly simNetlist: (x?: any, analysis?: any) => any;
  /** Rounds a coordinate to the grid when snapping is on. */
  readonly snap: (d?: any, v?: any) => any;
  /** SPICE netlist. */
  readonly spiceNetlist: (x?: any, opts?: any) => any;
  /** A number in SPICE notation or with units ("10m", "1 MHz", "4.7k") → {text, value}, or null. */
  readonly spiceNumber: (t?: any) => any;
  /** A component value → SPICE notation: "10 kΩ" → "10k", "1 MΩ" → "1Meg". */
  readonly spiceValue: (v?: any) => any;
  /** Splits a wire at a point with a junction; returns the junction shape, or null. */
  readonly splitWire: (d?: any, edgeId?: any, x?: any, y?: any) => any;
  /** Designation style of a project: "iec" or "gost". */
  readonly styleOf: (x?: any) => any;
  /** Drawing of an own symbol definition: box, pins and leads. */
  readonly symbolGeometry: (d?: any) => any;
  /** Name of a symbol type, or null. */
  readonly symbolName: (type?: any) => any;
  /** Definition of a symbol type, or null. */
  readonly symbolOf: (type?: any) => any;
  /** Picture of an own symbol definition as SVG, for a preview. */
  readonly symbolPreview: (def?: any) => any;
  /** How many times a symbol type is placed in the project. */
  readonly symbolUses: (x?: any, type?: any) => any;
  /** A ready circuit by template name, with your own texts, in the IEC or GOST style. */
  readonly template: (name?: any, texts?: any, style?: any) => any;
  /** Box where a shape's text is placed, with its lines and alignment. */
  readonly textBox: (n?: any) => any;
  /** Data for a text and font block: the font list, loading a font style, adding a font file, the block's labels in a language and the default values. */
  readonly textFontData: Record<string, any>;
  /** Schematic as a file. */
  readonly toBlob: (d?: any, format?: any, opts?: any) => Promise<any>;
  /** Diagram as a <canvas>. */
  readonly toCanvas: (d?: any, opts?: any) => any;
  /** Schematic as SVG. */
  readonly toSVG: (d?: any, opts?: any) => any;
  /** Ungroups the groups of the given items; returns how many shapes left a group. */
  readonly ungroup: (d?: any, ids?: any) => any;
  /** Unit of a node of a multi-unit part: {base, unit, units, multi}, or null. */
  readonly unitOf: (n?: any) => any;
  /** Designator with the unit: U1A (IEC) or DD1.1 (GOST). */
  readonly unitRef: (n?: any, style?: any) => any;
  /** What a unit adds to the designator: "A" (IEC) or ".1" (GOST). */
  readonly unitTag: (type?: any, style?: any) => any;
  /** Units of a node's package for the editor: which are placed, alike, and whether the power unit is placed. */
  readonly unitsOf: (x?: any, n?: any, style?: any) => any;
  /** Changes an own symbol definition; every placed copy takes the new drawing. */
  readonly updateSymbol: (x?: any, type?: any, def?: any) => any;
  /** Everything a shape takes in the picture: its box and an outside label. */
  readonly visualBox: (n?: any) => any;
  /** Point on the nearest wire within a distance, or null (a dropped wire end lands there). */
  readonly wirePoint: (d?: any, x?: any, y?: any, tol?: any, except?: any) => any;
  /** The ids plus the contents of every container among them. */
  readonly withContents: (d?: any, ids?: any) => any;
  /** The ids plus the other members of their groups. */
  readonly withGroups: (d?: any, ids?: any) => any;
  /** Splits text into lines no wider than a width (words kept whole). */
  readonly wrapText: (text?: any, it?: any, maxWidth?: any) => any;
};
export default SchematicEditor;

export declare const APP: typeof SchematicEditor["APP"];
export declare const DEFAULT_VALUES: typeof SchematicEditor["DEFAULT_VALUES"];
export declare const FIELDS: typeof SchematicEditor["FIELDS"];
export declare const FRAMES: typeof SchematicEditor["FRAMES"];
export declare const GATES: typeof SchematicEditor["GATES"];
export declare const KICAD: typeof SchematicEditor["KICAD"];
export declare const LABELS: typeof SchematicEditor["LABELS"];
export declare const MM: typeof SchematicEditor["MM"];
export declare const PARTS: typeof SchematicEditor["PARTS"];
export declare const PIN_SIDES: typeof SchematicEditor["PIN_SIDES"];
export declare const PIN_TYPES: typeof SchematicEditor["PIN_TYPES"];
export declare const POWER: typeof SchematicEditor["POWER"];
export declare const PREFIX: typeof SchematicEditor["PREFIX"];
export declare const SHAPE_SETS: typeof SchematicEditor["SHAPE_SETS"];
export declare const SHEETS: typeof SchematicEditor["SHEETS"];
export declare const SIM_MODELS: typeof SchematicEditor["SIM_MODELS"];
export declare const SOURCE_TYPES: typeof SchematicEditor["SOURCE_TYPES"];
export declare const SPICE: typeof SchematicEditor["SPICE"];
export declare const STYLES: typeof SchematicEditor["STYLES"];
export declare const TB_FIELDS: typeof SchematicEditor["TB_FIELDS"];
export declare const TEMPLATES: typeof SchematicEditor["TEMPLATES"];
export declare const addComponent: typeof SchematicEditor["addComponent"];
export declare const addPowerUnit: typeof SchematicEditor["addPowerUnit"];
export declare const addSymbol: typeof SchematicEditor["addSymbol"];
export declare const assignRef: typeof SchematicEditor["assignRef"];
export declare const bomGrouped: typeof SchematicEditor["bomGrouped"];
export declare const busMembers: typeof SchematicEditor["busMembers"];
export declare const buses: typeof SchematicEditor["buses"];
export declare const components: typeof SchematicEditor["components"];
export declare const dipPins: typeof SchematicEditor["dipPins"];
export declare const erc: typeof SchematicEditor["erc"];
export declare const fieldColumns: typeof SchematicEditor["fieldColumns"];
export declare const fitToSheet: typeof SchematicEditor["fitToSheet"];
export declare const footprintsFor: typeof SchematicEditor["footprintsFor"];
export declare const gateFn: typeof SchematicEditor["gateFn"];
export declare const genWave: typeof SchematicEditor["genWave"];
export declare const isClosed: typeof SchematicEditor["isClosed"];
export declare const isComponent: typeof SchematicEditor["isComponent"];
export declare const kicadImport: typeof SchematicEditor["kicadImport"];
export declare const kicadNetlist: typeof SchematicEditor["kicadNetlist"];
export declare const kicadSchematic: typeof SchematicEditor["kicadSchematic"];
export declare const labelName: typeof SchematicEditor["labelName"];
export declare const like: typeof SchematicEditor["like"];
export declare const logicModel: typeof SchematicEditor["logicModel"];
export declare const logicSettle: typeof SchematicEditor["logicSettle"];
export declare const logicState: typeof SchematicEditor["logicState"];
export declare const nets: typeof SchematicEditor["nets"];
export declare const nextLabel: typeof SchematicEditor["nextLabel"];
export declare const nextRef: typeof SchematicEditor["nextRef"];
export declare const normalizeSymbol: typeof SchematicEditor["normalizeSymbol"];
export declare const parseAny: typeof SchematicEditor["parseAny"];
export declare const pe3Rows: typeof SchematicEditor["pe3Rows"];
export declare const pe3Sheets: typeof SchematicEditor["pe3Sheets"];
export declare const pinType: typeof SchematicEditor["pinType"];
export declare const placeAt: typeof SchematicEditor["placeAt"];
export declare const powerVolts: typeof SchematicEditor["powerVolts"];
export declare const projectSymbols: typeof SchematicEditor["projectSymbols"];
export declare const readFiles: typeof SchematicEditor["readFiles"];
export declare const readSim: typeof SchematicEditor["readSim"];
export declare const refPrefix: typeof SchematicEditor["refPrefix"];
export declare const refreshCustomSet: typeof SchematicEditor["refreshCustomSet"];
export declare const refreshRefs: typeof SchematicEditor["refreshRefs"];
export declare const removeSymbol: typeof SchematicEditor["removeSymbol"];
export declare const renumber: typeof SchematicEditor["renumber"];
export declare const setFieldAll: typeof SchematicEditor["setFieldAll"];
export declare const setSheetProject: typeof SchematicEditor["setSheetProject"];
export declare const setStyle: typeof SchematicEditor["setStyle"];
export declare const setUnit: typeof SchematicEditor["setUnit"];
export declare const sheetBox: typeof SchematicEditor["sheetBox"];
export declare const sheetInner: typeof SchematicEditor["sheetInner"];
export declare const sheetOf: typeof SchematicEditor["sheetOf"];
export declare const sheetSize: typeof SchematicEditor["sheetSize"];
export declare const sheetWorkArea: typeof SchematicEditor["sheetWorkArea"];
export declare const siblings: typeof SchematicEditor["siblings"];
export declare const simErrors: typeof SchematicEditor["simErrors"];
export declare const simNetlist: typeof SchematicEditor["simNetlist"];
export declare const spiceNetlist: typeof SchematicEditor["spiceNetlist"];
export declare const spiceNumber: typeof SchematicEditor["spiceNumber"];
export declare const spiceValue: typeof SchematicEditor["spiceValue"];
export declare const styleOf: typeof SchematicEditor["styleOf"];
export declare const symbolGeometry: typeof SchematicEditor["symbolGeometry"];
export declare const symbolName: typeof SchematicEditor["symbolName"];
export declare const symbolOf: typeof SchematicEditor["symbolOf"];
export declare const symbolPreview: typeof SchematicEditor["symbolPreview"];
export declare const symbolUses: typeof SchematicEditor["symbolUses"];
export declare const template: typeof SchematicEditor["template"];
export declare const unitOf: typeof SchematicEditor["unitOf"];
export declare const unitRef: typeof SchematicEditor["unitRef"];
export declare const unitTag: typeof SchematicEditor["unitTag"];
export declare const unitsOf: typeof SchematicEditor["unitsOf"];
export declare const updateSymbol: typeof SchematicEditor["updateSymbol"];
