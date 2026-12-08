import type { MoleculePreview } from "./molecule-preview.js";
import { skeletalLabels } from "./skeletal";
import { examples, type Example } from "./examples";
import { isSolidPair } from "./iron-oxides";
import {
  availableOrder,
  bondingProblem,
  isMetallic,
  metals,
} from "./bond-rules";
import {
  diatomicCoordinates,
  moleculeGeometry,
  projectGeometry,
  tetrahedralDiagram,
  measuredBonds,
  vanDerWaalsRadius,
  electronInfo,
} from "./geometry";
import { chargeText, ionicCharges, ionicNotation } from "./ions";
import { chemicalStatus } from "./validation";
import { empiricalFormula, notationExamples } from "./formula";
import { elementNames } from "./element-names";
import { renderCrystalLattice } from "./crystal-lattice";
import { allotropes } from "./allotropes";
import { atomicWeights, formatMolarMass } from "./atomic-weights";
import { bondLimit, describeValences, getValences } from "./valence";
import {
  summarizeMolecule,
  summarizeMolecularMixture,
  molecularComponents,
  usedValence,
  type Atom,
  type Bond,
} from "./molecule";

let atoms: Atom[] = [],
  bonds: Bond[] = [],
  selected: number | null = null,
  next = 0;
const canvas = document.querySelector<HTMLElement>("#canvas")!;
const layer = document.querySelector<HTMLElement>("#atoms")!;
const set = (id: string, text: string) => {
  document.getElementById(id)!.textContent = text;
};
const svg = document.querySelector<SVGSVGElement>("#bonds")!;
const tool = { value: "bond" };
const bondOrder = document.querySelector<HTMLSelectElement>("#bond-order")!;
const chainOptions = document.querySelector<HTMLElement>(".chain-options")!;
const tools = [
  ...document.querySelectorAll<HTMLButtonElement>(
    ".editor-toolbar [data-tool]",
  ),
];
const undo = document.querySelector<HTMLButtonElement>("#undo")!;
const redo = document.querySelector<HTMLButtonElement>("#redo")!;
const layoutMode = document.querySelector<HTMLSelectElement>("#layout-mode")!;
const atomDisplay = document.querySelector<HTMLSelectElement>("#atom-display")!;
let skeletal = new Map<number, string | null>();
const view = document.querySelector<HTMLSelectElement>("#representation")!;
const layerOptions = [
  ...document.querySelectorAll<HTMLInputElement>("[data-layer]"),
];
const formulaView = document.querySelector<HTMLElement>("#formula-view")!;
const copy = document.querySelector<HTMLButtonElement>("#copy-formula")!;
const contextMenu = document.querySelector<HTMLElement>("#canvas-context")!;
const details =
  document.querySelector<HTMLDetailsElement>("#selection-details")!;
const extraSelected = new Set<number>();
let selectedBond: Bond | null = null;
let zoom = 1,
  panX = 0,
  panY = 0,
  yaw = 0.46;
let componentGeometry: ReturnType<typeof moleculeGeometry>[] = [];
let catalogCoordinates = new Map<number, [number, number, number]>();
let catalogCrystal: Example["crystal"];
let diatomic: ReturnType<typeof diatomicCoordinates> = null;
let geometry: ReturnType<typeof moleculeGeometry> = null;
let projected: ReturnType<typeof projectGeometry> | null = null;
let layoutSignature = "";

let loadedExample: { index: number; signature: string } | undefined;
const structureSignature = () =>
  JSON.stringify([atoms.map(({ id, s, charge }) => [id, s, charge]), bonds]);
type Snapshot = {
  atoms: Atom[];
  bonds: Bond[];
  next: number;
  example?: typeof loadedExample;
};
const past: Snapshot[] = [],
  future: Snapshot[] = [];
const snapshot = (): Snapshot => ({
  atoms: atoms.map((atom) => ({ ...atom })),
  bonds: bonds.map((bond) => ({ ...bond })),
  next,
  example: loadedExample,
});
function remember() {
  past.push(snapshot());
  if (past.length > 100) past.shift();
  future.length = 0;
}
function resetSelection() {
  selected = null;
  extraSelected.clear();
  selectedBond = null;
  details.open = false;
  details.hidden = true;
  contextMenu.hidden = true;
}
function restore(from: Snapshot[], to: Snapshot[]) {
  const state = from.pop();
  if (!state) return;
  to.push(snapshot());
  ({ atoms, bonds, next, example: loadedExample } = state);
  layoutMode.value = "free";
  layoutSignature = "";
  resetSelection();
  render();
}
function updateCamera() {
  for (const element of [layer, svg])
    element.style.transform = `translate(${panX}px,${panY}px) scale(${zoom})`;
  set("zoom-value", `${Math.round(zoom * 100)}%`);
}
function changeZoom(factor: number) {
  zoom = Math.max(0.35, Math.min(3, zoom * factor));
  updateCamera();
}
function centerView(fit: boolean) {
  const points = atoms.map((atom) => projected?.get(atom.id) ?? atom);
  if (!points.length) {
    zoom = 1;
    panX = panY = 0;
    updateCamera();
    return;
  }
  const xs = points.map((point) => point.x),
    ys = points.map((point) => point.y);
  const x = (Math.min(...xs) + Math.max(...xs)) / 2;
  const y = (Math.min(...ys) + Math.max(...ys)) / 2;
  if (fit) {
    zoom = Math.min(
      2,
      78 /
        Math.max(
          20,
          Math.max(...xs) - Math.min(...xs),
          Math.max(...ys) - Math.min(...ys),
        ),
    );
  }
  panX = ((50 - x) * canvas.clientWidth * zoom) / 100;
  panY = ((50 - y) * canvas.clientHeight * zoom) / 100;
  updateCamera();
}
function chooseTool(value: string) {
  tool.value = value;
  resetSelection();
  chainOptions.hidden = value !== "chain";
  canvas.dataset.tool = value;
  for (const button of tools)
    button.setAttribute("aria-pressed", String(button.dataset.tool === value));
  render();
}
function hasLayer(name: string) {
  return layerOptions.some(
    (option) =>
      option.dataset.layer === name && option.checked && !option.disabled,
  );
}

function showContext() {
  contextMenu.hidden = false;
  contextMenu.querySelector("button")?.focus();
}
function deleteSelection() {
  const ids = new Set(extraSelected);
  if (selected !== null) ids.add(selected);
  if (!ids.size && !selectedBond) return;
  remember();
  atoms = atoms.filter((atom) => !ids.has(atom.id));
  bonds = bonds.filter(
    (bond) => bond !== selectedBond && !ids.has(bond.a) && !ids.has(bond.b),
  );
  resetSelection();
  render();
}

const elementNumbers = new Map(
  Object.keys(elementNames).map((symbol, index) => [symbol, index + 1]),
);
const elementNumber = document.querySelector<HTMLElement>("#element-number")!;

function inspectElement(symbol: string) {
  const name = elementNames[symbol as keyof typeof elementNames];
  set("element-title", name ? `${symbol} · ${name}` : symbol);
  const number = elementNumbers.get(symbol);
  elementNumber.hidden = number === undefined;
  elementNumber.textContent =
    number === undefined ? "" : `Liczba atomowa: ${number}`;
  set("element-valence", describeValences(symbol));
  const mass = atomicWeights[symbol];
  const variants = allotropes[symbol];
  set(
    "element-mass",
    mass === undefined
      ? `Brak standardowej masy molowej`
      : `Masa molowa atomów: ${formatMolarMass(mass)}`,
  );
  set(
    "element-allotropes",
    variants
      ? `Odmiany alotropowe: ${variants.join(", ")}.`
      : "Brak opisanych odmian w katalogu.",
  );
}

const ionButton = document.querySelector<HTMLButtonElement>("#toggle-ion")!;
function editableIon() {
  const atom = atoms.find((candidate) => candidate.id === selected);
  if (
    !atom ||
    selectedBond ||
    extraSelected.size ||
    !ionicCharges[atom.s] ||
    bonds.some((bond) => bond.a === atom.id || bond.b === atom.id)
  )
    return null;
  return atom;
}
ionButton.addEventListener("click", () => {
  const atom = editableIon();
  if (!atom) return;
  remember();
  if (atom.charge) delete atom.charge;
  else atom.charge = ionicCharges[atom.s];
  render();
});

function removeAtom(id: number) {
  remember();
  atoms = atoms.filter((atom) => atom.id !== id);
  bonds = bonds.filter((bond) => bond.a !== id && bond.b !== id);
  if (selected === id) selected = null;
  render();
}

function findBond(first: Atom, second: Atom) {
  return bonds.find(
    ({ a, b }) =>
      (a === first.id && b === second.id) ||
      (b === first.id && a === second.id),
  );
}

function handleAtomClick(atom: Atom, multiple = false) {
  if (tool.value === "pan" || tool.value === "add") return;
  if (tool.value === "erase") {
    removeAtom(atom.id);
    return;
  }
  inspectElement(atom.s);
  details.hidden = false;
  selectedBond = null;
  if (tool.value === "select") {
    if (multiple) {
      if (extraSelected.has(atom.id)) extraSelected.delete(atom.id);
      else if (selected === atom.id) selected = null;
      else extraSelected.add(atom.id);
    } else {
      extraSelected.clear();
      selected = selected === atom.id ? null : atom.id;
    }
    details.hidden = selected === null && extraSelected.size === 0;
    render();
    return;
  }

  const first = atoms.find((candidate) => candidate.id === selected);
  if (!first || first === atom) {
    selected = first ? null : atom.id;
    render();
    return;
  }

  const bond = findBond(first, atom);
  const oxide = isSolidPair(first, atom);
  if (
    oxide &&
    first.s !== "Fe" &&
    atom.s !== "Fe" &&
    (tool.value === "double" ||
      tool.value === "triple" ||
      (tool.value === "chain" && bondOrder.value !== "1"))
  ) {
    set(
      "status",
      "Użyj pojedynczego połączenia, aby zaznaczyć sąsiedztwo atomów w ciele stałym.",
    );
    return;
  }
  if (isMetallic(first, atom)) {
    remember();
    if (bond) bonds = bonds.filter((candidate) => candidate !== bond);
    else bonds.push({ a: first.id, b: atom.id, n: 1, metallic: true });
    selected = tool.value === "chain" ? atom.id : null;
    render();
    return;
  }
  const maxOrder = availableOrder(first, atom, bond?.n ?? 0, bonds);
  const chainMode = tool.value === "chain";
  const requested = chainMode
    ? Number(bondOrder.value)
    : tool.value === "double"
      ? 2
      : tool.value === "aromatic"
        ? 1.5
        : tool.value === "triple"
          ? 3
          : 1;
  const desired = bond?.n === requested && !chainMode ? 0 : requested;
  const problem =
    requested === 1.5 && (first.s !== "C" || atom.s !== "C")
      ? "W tym edytorze zapis aromatyczny jest dostępny dla par C–C."
      : bondingProblem(first, atom);
  if (desired > 0 && (problem || desired > maxOrder)) {
    if (!chainMode) selected = null;
    render();
    document
      .querySelector(`[data-atom-id="${atom.id}"]`)
      ?.classList.add("invalid");
    set("status", problem ?? "Za mało wolnych wiązań dla wybranej krotności.");
    return;
  }

  if (bond?.n !== desired) remember();
  if (desired === 0) bonds = bonds.filter((candidate) => candidate !== bond);
  else if (bond) bond.n = desired;
  else
    bonds.push({
      a: first.id,
      b: atom.id,
      n: desired,
      ...(oxide ? { oxide: true } : {}),
    });

  selected = chainMode ? atom.id : null;
  render();
}

const previewPanel = document.querySelector<HTMLElement>("#molecule-preview")!;
const previewSurface = document.querySelector<HTMLElement>(
  "#preview-3d-surface",
)!;
const previewStatus =
  document.querySelector<HTMLElement>("#preview-3d-status")!;
const previewToggle = document.querySelector<HTMLButtonElement>("#toggle-3d")!;
let preview: MoleculePreview | undefined;
let previewUnavailable = false;
let previewLoading = false;

function previewCoordinates(): Map<number, [number, number, number]> {
  if (catalogCoordinates.size) {
    // Restore a consistent visual scale for conformers normalized to a unit radius.
    const distances = bonds
      .flatMap(({ a, b }) => {
        const first = catalogCoordinates.get(a);
        const second = catalogCoordinates.get(b);
        return first && second
          ? [
              Math.hypot(
                first[0] - second[0],
                first[1] - second[1],
                first[2] - second[2],
              ),
            ]
          : [];
      })
      .sort((a, b) => a - b);
    const scale = 1 / (distances[Math.floor(distances.length / 2)] || 1);
    return new Map(
      [...catalogCoordinates].map(([id, [x, y, z]]) => [
        id,
        [x * scale, y * scale, z * scale],
      ]),
    );
  }
  if (geometry) return geometry.coordinates;
  if (diatomic) return diatomic;
  const columns = Math.ceil(Math.sqrt(componentGeometry.length));
  return new Map(
    componentGeometry.flatMap((part, index) =>
      [...part!.coordinates].map(
        ([id, [x, y, z]]) =>
          [
            id,
            [x + (index % columns) * 3, y - Math.floor(index / columns) * 3, z],
          ] as [number, [number, number, number]],
      ),
    ),
  );
}

function refreshPreview() {
  if (previewPanel.hidden) return;
  const coordinates = previewCoordinates();
  if ((catalogCrystal || coordinates.size) && !previewUnavailable) {
    previewSurface.hidden = false;
    try {
      if (!preview) {
        previewStatus.hidden = false;
        previewStatus.textContent = "Wczytywanie podglądu 3D…";
        if (!previewLoading) {
          previewLoading = true;
          void import("./molecule-preview.js")
            .then(({ MoleculePreview }) => {
              preview = new MoleculePreview(previewSurface);
            })
            .catch(() => {
              previewUnavailable = true;
            })
            .finally(() => {
              previewLoading = false;
              refreshPreview();
            });
        }
        return;
      }
      if (catalogCrystal?.structure === "rock-salt") {
        preview.showRockSalt(catalogCrystal.cells);
        previewStatus.textContent = "Sieć NaCl · fioletowy Na⁺ · zielony Cl⁻";
        previewStatus.hidden = false;
      } else {
        preview.show(atoms, bonds, coordinates);
        previewStatus.hidden = true;
      }
      return;
    } catch {
      previewUnavailable = true;
    }
  }
  previewSurface.hidden = true;
  previewStatus.hidden = false;
  previewStatus.textContent = previewUnavailable
    ? "Przeglądarka nie udostępnia WebGL. Możesz dalej pracować na planszy 2D."
    : "Ten szkic nie ma dostępnego modelu przestrzennego.";
}

function togglePreview(open: boolean) {
  previewPanel.hidden = !open;
  previewToggle.setAttribute("aria-expanded", String(open));
  refreshPreview();
}

previewToggle.addEventListener("click", () =>
  togglePreview(previewPanel.hasAttribute("hidden")),
);
document.querySelector("#close-3d")!.addEventListener("click", () => {
  togglePreview(false);
  previewToggle.focus();
});
document.querySelector("#preview-3d-minus")!.addEventListener("click", () => {
  if (!previewSurface.hidden) preview?.zoom(1 / 1.2);
});
document.querySelector("#preview-3d-plus")!.addEventListener("click", () => {
  if (!previewSurface.hidden) preview?.zoom(1.2);
});
document.querySelector("#preview-3d-fit")!.addEventListener("click", () => {
  if (!previewSurface.hidden) preview?.fit();
});

function render() {
  update();
  if (layoutMode.value === "auto" && geometry) {
    const signature = geometrySignature();
    if (signature !== layoutSignature) applyGeometry();
  }
  const representation = view.value;
  projected =
    representation === "stereo" && geometry
      ? tetrahedralDiagram(
          geometry.centerId,
          atoms.filter((a) => a.id !== geometry!.centerId).map((a) => a.id),
          canvas.clientWidth,
          canvas.clientHeight,
        )
      : ["vsepr", "calotte"].includes(representation) && geometry
        ? projectGeometry(
            geometry.coordinates,
            canvas.clientWidth,
            canvas.clientHeight,
            yaw,
            Math.PI / 6,
            representation === "calotte" ? 0.17 : 0.28,
          )
        : null;
  skeletal =
    representation === "skeletal" ? skeletalLabels(atoms, bonds) : new Map();
  canvas.dataset.view = representation;
  canvas.dataset.atoms = atomDisplay.value;
  canvas.classList.toggle(
    "hide-symbols",
    !hasLayer("symbols") &&
      atomDisplay.value !== "labels" &&
      !["structural", "lewis", "skeletal"].includes(representation),
  );
  const textual = ["sum", "empirical", "condensed", "smiles", "ionic"].includes(
    representation,
  );
  formulaView.hidden = !textual;
  layer.hidden = textual;
  svg.style.visibility = textual ? "hidden" : "visible";
  undo.disabled = !past.length;
  redo.disabled = !future.length;
  canvas.classList.toggle(
    "compact",
    tool.value === "chain" || atoms.length > 12,
  );
  const focusedAtom = layer.contains(document.activeElement)
    ? (document.activeElement as HTMLElement).dataset.atomId
    : undefined;
  layer.replaceChildren();
  for (const a of atoms) {
    if (skeletal.get(a.id) === null) continue;
    const el = document.createElement("button");
    el.className =
      "atom" +
      (selected === a.id || extraSelected.has(a.id) ? " selected" : "");
    const point = projected?.get(a.id) ?? a;
    if (projected)
      el.style.zIndex = String(
        Math.round((projected.get(a.id)!.depth + 1) * 10),
      );
    el.classList.toggle(
      "ready",
      selected !== null &&
        selected !== a.id &&
        ["bond", "double", "triple", "aromatic", "chain"].includes(tool.value),
    );
    const oxideSite = bonds.some(
      (b) => b.oxide && (b.a === a.id || b.b === a.id),
    );
    el.classList.toggle(
      "unsatisfied",
      !oxideSite &&
        !a.charge &&
        !metals.has(a.s) &&
        !getValences(a.s)?.includes(usedValence(bonds, a.id)),
    );
    el.dataset.symbol = a.s;
    el.dataset.atomId = String(a.id);
    el.style.left = point.x + "%";
    el.style.top = point.y + "%";
    const used = usedValence(bonds, a.id);
    const limit = bondLimit(a.s);
    const metallic = metals.has(a.s);
    el.setAttribute(
      "aria-label",
      `${tool.value === "erase" ? "Usuń atom" : "Atom"} ${a.s}, ${oxideSite ? "atom w schemacie ciała stałego" : metallic ? "może dołączyć do sieci metalicznej" : limit === null ? "brak danych o wiązaniach" : `wykorzystane wiązania ${used} z ${limit}`}`,
    );
    if (tool.value !== "erase")
      el.setAttribute(
        "aria-pressed",
        String(selected === a.id || extraSelected.has(a.id)),
      );
    const strong = document.createElement("strong");
    const label = skeletal.get(a.id) ?? a.s;
    el.classList.toggle("implicit-carbon", label === "");
    strong.textContent = label + chargeText(a.charge ?? 0);
    if (representation === "calotte" && measuredBond) {
      const unit =
        (Math.min(canvas.clientWidth, canvas.clientHeight) * 0.17) /
        measuredBond.length;
      const diameter = 2 * unit * vanDerWaalsRadius[a.s]!;
      el.style.width = el.style.height = diameter + "px";
    }
    el.append(strong);
    const info = electronLayersAvailable ? electronInfo(a, bonds) : null;
    const badges = [
      info && hasLayer("electrons") ? `${info.electrons} e⁻` : "",
      info &&
      (representation === "lewis" ||
        representation === "vsepr" ||
        hasLayer("pairs"))
        ? `${"•• ".repeat(info.pairs).trim()}${info.unpaired ? " •" : ""}`.trim()
        : "",
      info && hasLayer("charge") ? "0" : "",
      polarWater && hasLayer("partial") ? (a.s === "O" ? "δ−" : "δ+") : "",
    ].filter(Boolean);
    if (badges.length) {
      const small = document.createElement("small");
      small.textContent = badges.join(" · ");
      el.append(small);
    }
    let startX = 0,
      startY = 0,
      moved = false;
    el.onpointerdown = (e) => {
      if (e.button !== 0 || tool.value === "pan" || projected) return;
      startX = e.clientX;
      startY = e.clientY;
      moved = false;
      el.setPointerCapture(e.pointerId);
    };
    el.onpointermove = (e) => {
      if (!el.hasPointerCapture(e.pointerId)) return;
      if (!moved && Math.hypot(e.clientX - startX, e.clientY - startY) > 5) {
        remember();
        layoutMode.value = "free";
        layoutSignature = "";
        moved = true;
        el.classList.add("dragging");
      }
      if (moved) {
        const r = canvas.getBoundingClientRect();
        a.x = Math.max(
          2,
          Math.min(
            98,
            50 + (((e.clientX - r.left - panX) / r.width - 0.5) * 100) / zoom,
          ),
        );
        a.y = Math.max(
          2,
          Math.min(
            98,
            50 + (((e.clientY - r.top - panY) / r.height - 0.5) * 100) / zoom,
          ),
        );
        el.style.left = a.x + "%";
        el.style.top = a.y + "%";
        draw();
      }
    };
    el.onlostpointercapture = () => {
      el.classList.remove("dragging");
      if (moved) {
        undo.disabled = !past.length;
        redo.disabled = !future.length;
      }
    };
    el.onclick = (event) => {
      if (!moved || event.detail === 0)
        handleAtomClick(a, event.shiftKey || event.ctrlKey || event.metaKey);
    };
    el.oncontextmenu = (event) => {
      event.preventDefault();
      selected = a.id;
      selectedBond = null;
      inspectElement(a.s);
      details.hidden = false;
      render();
      showContext();
    };
    layer.append(el);
  }
  if (focusedAtom !== undefined) {
    const target =
      layer.querySelector<HTMLButtonElement>(
        `[data-atom-id="${focusedAtom}"]`,
      ) ??
      layer.querySelector<HTMLButtonElement>("button") ??
      canvas;
    target.focus({ preventScroll: true });
  }
  draw();
  updateCamera();
  refreshPreview();
}
function draw() {
  svg.replaceChildren();
  if (!formulaView.hidden) return;
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  for (const b of bonds) {
    const first = atoms.find((atom) => atom.id === b.a)!;
    const second = atoms.find((atom) => atom.id === b.b)!;
    if (skeletal.get(first.id) === null || skeletal.get(second.id) === null)
      continue;
    const a = projected?.get(first.id) ?? first;
    const c = projected?.get(second.id) ?? second;
    let wedgeBond = false;
    if (view.value === "stereo" && projected && geometry) {
      const center = first.id === geometry.centerId ? a : c;
      const end = first.id === geometry.centerId ? c : a;
      const outer = first.id === geometry.centerId ? second : first;
      const depth = projected.get(outer.id)!.depth;
      if (Math.abs(depth) > 0.01) {
        const x = (center.x * w) / 100,
          y = (center.y * h) / 100;
        const dx = ((end.x - center.x) * w) / 100,
          dy = ((end.y - center.y) * h) / 100;
        const length = Math.hypot(dx, dy) || 1;
        const nx = (-dy / length) * 7,
          ny = (dx / length) * 7;
        const wedge = document.createElementNS(svg.namespaceURI!, "path");
        const strokes = Array.from({ length: 10 }, (_, index) => {
          const t = (index + 1) / 11;
          return `M${x + (dx - nx) * t} ${y + (dy - ny) * t}l${2 * nx * t} ${2 * ny * t}`;
        });
        wedge.setAttribute(
          "d",
          depth > 0
            ? `M${x} ${y}l${dx - nx} ${dy - ny}l${2 * nx} ${2 * ny}Z`
            : strokes.join(" "),
        );
        wedge.setAttribute("class", depth > 0 ? "solid-wedge" : "hashed-wedge");
        svg.append(wedge);
        wedgeBond = true;
      }
    }
    const dx = ((c.x - a.x) * w) / 100,
      dy = ((c.y - a.y) * h) / 100,
      len = Math.hypot(dx, dy) || 1;
    const lineCount = Math.ceil(b.n);
    const textView =
      ["structural", "skeletal", "lewis", "stereo"].includes(view.value) ||
      atomDisplay.value === "labels";
    const inset = (atom: Atom) =>
      skeletal.get(atom.id) === ""
        ? 0
        : Math.min(
            len * 0.29,
            textView
              ? 9 + (skeletal.get(atom.id)?.length ?? atom.s.length) * 3
              : 6,
          );
    const start = wedgeBond ? 0 : inset(first) / len;
    const end = wedgeBond ? 0 : inset(second) / len;
    for (let i = 0; i < lineCount; i++) {
      const offset = (i - (lineCount - 1) / 2) * (textView ? 5 : 8);
      const line = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "line",
      );
      line.setAttribute(
        "x1",
        String((a.x * w) / 100 + dx * start - (dy / len) * offset),
      );
      line.setAttribute(
        "y1",
        String((a.y * h) / 100 + dy * start + (dx / len) * offset),
      );
      line.setAttribute(
        "x2",
        String((c.x * w) / 100 - dx * end - (dy / len) * offset),
      );
      line.setAttribute(
        "y2",
        String((c.y * h) / 100 - dy * end + (dx / len) * offset),
      );
      line.setAttribute(
        "class",
        `bond${b.oxide && first.s !== "Fe" && second.s !== "Fe" ? " oxide" : b.metallic ? " metallic" : ""}${selectedBond === b ? " bond-selected" : ""}`,
      );
      if (b.n === 1.5 && i === 1) line.classList.add("aromatic");
      if (wedgeBond) line.classList.add("wedge-target");
      if (i === 0) {
        line.setAttribute("tabindex", "0");
        line.setAttribute("role", "button");
        line.setAttribute(
          "aria-label",
          `Wiązanie ${first.s}–${second.s}${b.oxide ? " · sąsiedztwo w ciele stałym" : b.metallic ? " metaliczne" : `, rząd ${b.n}`}`,
        );
        const select = () => {
          if (tool.value === "pan") return;
          resetSelection();
          selectedBond = b;
          details.hidden = false;
          set("element-title", `Wiązanie ${first.s}–${second.s}`);
          elementNumber.hidden = true;
          set("element-mass", "");
          set(
            "element-valence",
            b.oxide
              ? "Sąsiedztwo w schemacie ciała stałego"
              : b.metallic
                ? "Wiązanie metaliczne"
                : `Rząd wiązania: ${b.n}`,
          );
          set("element-allotropes", "");
          if (tool.value === "erase") deleteSelection();
          else {
            draw();
            svg.querySelector<SVGElement>(".bond-selected")?.focus();
          }
        };
        line.addEventListener("click", select);
        line.addEventListener("keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            select();
          }
        });
        line.addEventListener("contextmenu", (event) => {
          event.preventDefault();
          select();
          if (selectedBond) showContext();
        });
      }
      svg.append(line);
    }
  }
  if ((hasLayer("length") && measuredBond) || hasLayer("polarity")) {
    const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
    text.setAttribute("class", "geometry-label");
    text.setAttribute("x", String(w / 2));
    text.setAttribute("y", String(h * 0.79));
    text.textContent = [
      hasLayer("length") && measuredBond
        ? `${measuredBond.label} ${measuredBond.length.toLocaleString("pl-PL")} Å (pomiar)`
        : "",
      hasLayer("polarity") ? "Wiązania O–H polarne · cząsteczka polarna" : "",
    ]
      .filter(Boolean)
      .join(" · ");
    svg.append(text);
  }
  if (
    geometry &&
    (hasLayer("angles") || hasLayer("geometry") || view.value === "vsepr")
  ) {
    const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
    text.setAttribute("class", "geometry-label");
    text.setAttribute("x", String(w / 2));
    text.setAttribute("y", String(h * 0.86));
    text.textContent = [
      hasLayer("geometry") || view.value === "vsepr"
        ? `${geometry.name} · ${geometry.kind}`
        : "",
      hasLayer("angles") ? geometry.angle : "",
    ]
      .filter(Boolean)
      .join(" · ");
    svg.append(text);
  }
}
let electronLayersAvailable = false;
let measuredBond: (typeof measuredBonds)[string];
let polarWater = false;
function update() {
  set("atom-count", String(atoms.length).padStart(2, "0") + " · LICZBA ATOMÓW");
  const messages = {
    bond: "Wybierz dwa atomy.",
    double: "Wybierz dwa atomy do wiązania podwójnego.",
    aromatic:
      "Wybierz dwa atomy węgla w pierścieniu. Linia przerywana oznacza delokalizację.",
    triple: "Wybierz dwa atomy do wiązania potrójnego.",
    select: "Shift + kliknięcie rozszerza zaznaczenie.",
    add: "Wybierz pierwiastek z dolnego paska.",
    pan: "Przeciągnij, aby przesunąć widok.",
    erase: "Kliknij atom, aby usunąć go wraz z wiązaniami.",
    chain:
      selected === null
        ? "Wybierz atom początkowy lub dodaj go z tablicy."
        : "Kliknij kolejny atom lub wybierz pierwiastek z tablicy. Kliknij koniec łańcucha ponownie, aby go odznaczyć.",
  };
  set("status", messages[tool.value as keyof typeof messages]);
  const example =
    loadedExample?.signature === structureSignature()
      ? examples[loadedExample.index]
      : undefined;
  const summary = summarizeMolecule(atoms, bonds);
  const mixture = summarizeMolecularMixture(atoms, bonds);
  const mixtureFormula = mixture?.groups
    .map(({ count, formula }) =>
      count === 1 ? formula : `${count} ${formula}`,
    )
    .join(" + ");
  const { formula, name, detail, molarMass } = summary;
  geometry = moleculeGeometry(atoms, bonds);
  diatomic = diatomicCoordinates(atoms, bonds);
  catalogCoordinates = new Map(
    example?.coordinates3d?.map((point, index) => [index, point]),
  );
  catalogCrystal = example?.crystal;
  const parts =
    !geometry && !catalogCoordinates.size && mixture && !mixture.unknown
      ? molecularComponents(atoms, bonds).map((part) =>
          moleculeGeometry(part.atoms, part.bonds),
        )
      : [];
  componentGeometry = parts.every((part) => part !== null) ? parts : [];
  const notation = Object.hasOwn(notationExamples, name)
    ? notationExamples[name]
    : null;
  const recognized = Boolean(notation);
  polarWater = name === "Woda";
  // NIST CCCBDB, experimental bond length for gas-phase H₂O.
  // https://cccbdb.nist.gov/bondlengthmodel2x.asp?basis=7&method=4
  measuredBond = measuredBonds[name];
  electronLayersAvailable =
    Boolean(geometry || (recognized && name !== "Tlen")) &&
    atoms.every((atom) => Boolean(electronInfo(atom, bonds)));
  const ion = editableIon();
  ionButton.hidden = !ion;
  if (ion)
    ionButton.textContent = ion.charge
      ? "Przywróć atom neutralny"
      : "Utwórz jon " + ion.s + chargeText(ionicCharges[ion.s]!);
  const fragment = summary.oxideFragment;
  const ionic = fragment?.oxide?.ionic ?? ionicNotation(atoms);
  const containsIons = atoms.some((atom) => atom.charge);
  const netCharge = atoms.reduce((sum, atom) => sum + (atom.charge ?? 0), 0);
  const empirical = empiricalFormula(formula, atoms, bonds);
  const available: Record<string, boolean> = {
    ball: true,
    calotte: Boolean(
      geometry && measuredBond && atoms.every((a) => vanDerWaalsRadius[a.s]),
    ),
    structural: true,
    sum:
      Boolean(example) ||
      (fragment
        ? Boolean(fragment.oxide)
        : atoms.length > 0 && !containsIons && !summary.metallicComposition),
    vsepr: Boolean(geometry),
    empirical: fragment
      ? Boolean(fragment.oxide)
      : Boolean(empirical) && !containsIons,
    condensed: recognized,
    smiles: recognized || Boolean(example?.smiles),
    lewis: electronLayersAvailable,
    skeletal:
      atoms.some((atom) => atom.s === "C") &&
      bonds.some((bond) => !bond.oxide && !bond.metallic),
    stereo: geometry?.kind === "AX4",
    ionic: Boolean(ionic),
  };
  for (const option of view.options) {
    if (!option.value || !Object.hasOwn(available, option.value)) continue;
    option.disabled = !available[option.value];
    const label = (option.dataset.label ??= option.textContent!);
    option.textContent = option.disabled ? `${label} · niedostępny` : label;
  }
  if (!available[view.value]) view.value = "ball";
  for (const button of quickViews) {
    const mode = button.dataset.quickView!;
    button.disabled = !available[mode];
    button.setAttribute("aria-pressed", String(mode === view.value));
  }
  for (const layer of layerOptions) {
    const key = layer.dataset.layer;
    layer.disabled =
      key === "angles" || key === "geometry"
        ? !geometry
        : key === "electrons" || key === "charge" || key === "pairs"
          ? !electronLayersAvailable
          : key === "length"
            ? !measuredBond
            : key === "partial" || key === "polarity"
              ? !polarWater
              : key !== "symbols";
    layer.title = layer.disabled
      ? "Brak wiarygodnych danych dla tej struktury"
      : "";
  }
  const values: Record<string, string | undefined> = {
    ionic: ionic ?? undefined,
    sum:
      example?.formula ??
      (mixture && !mixture.unknown ? mixtureFormula : formula),
    empirical: fragment?.oxide?.formula ?? empirical ?? undefined,
    condensed: notation?.condensed,
    smiles: example?.smiles ?? notation?.smiles,
  };
  set("formula-text", values[view.value] ?? "");
  copy.hidden = view.value !== "smiles";
  set(
    "connection-status",
    fragment
      ? fragment.oxide
        ? "Rozpoznany skład ciała stałego"
        : "Skład poza katalogiem"
      : chemicalStatus(
          atoms,
          bonds,
          recognized,
          Boolean(summary.metallicComposition),
        ),
  );
  set(
    "connection-counts",
    fragment
      ? `${fragment.atomCount} atomów · ${fragment.contacts} połączeń w fragmencie`
      : `${atoms.length} atomów · ${bonds.length} wiązań`,
  );
  set(
    "connection-geometry",
    catalogCrystal
      ? "Sieć krystaliczna typu soli kamiennej"
      : geometry
        ? `${geometry.name} · ${geometry.kind} (przewidywana)`
        : catalogCoordinates.size
          ? "Konformacja obliczeniowa · ETKDG / MMFF"
          : diatomic
            ? "Cząsteczka dwuatomowa · model schematyczny"
            : componentGeometry.length
              ? "Przewidywana geometria osobnych cząsteczek"
              : "Brak danych geometrycznych",
  );
  set(
    "connection-charge",
    fragment
      ? fragment.oxide
        ? "0 · jednostka formalna"
        : "—"
      : containsIons
        ? String(netCharge)
        : electronLayersAvailable
          ? "0 · model neutralny"
          : "—",
  );
  set(
    "connection-type",
    fragment
      ? "Schemat ciała stałego"
      : containsIons
        ? "Układ z jonami"
        : summary.metallicComposition
          ? "Układ metaliczny"
          : recognized
            ? "Cząsteczka kowalencyjna"
            : "Szkic",
  );
  document.querySelector<HTMLElement>("#crystal-panel")!.hidden =
    !summary.metallicComposition;
  renderCrystalLattice(summary.metallicComposition);
  set("connection-formula", fragment ? formula : (ionic ?? formula));
  set(
    "connection-name",
    !fragment && ionic
      ? atoms.length === 1
        ? "Jon jednoatomowy"
        : "Wolne jony"
      : name,
  );
  set(
    "connection-detail",
    !fragment && containsIons
      ? "Ładunki nadano pojedynczym atomom. Model nie wyznacza struktury sieci jonowej."
      : detail,
  );
  const massLabel =
    formula === "—"
      ? "—"
      : molarMass === null
        ? "brak danych"
        : formatMolarMass(molarMass);
  set(
    "connection-mass",
    summary.massDetail ?? `Masa molowa składu: ${massLabel}`,
  );
  if (mixture && mixtureFormula) {
    set(
      "connection-name",
      mixture.groups.length === 1 && !mixture.unknown
        ? mixture.groups[0].name
        : "Cząsteczki na planszy",
    );
    set("connection-formula", mixtureFormula);
    set(
      "connection-status",
      mixture.unknown ? "Rozpoznano część szkicu" : "Rozpoznano cząsteczki",
    );
    const descriptions = mixture.groups.map(
      ({ name, count }) => `${name} × ${count}`,
    );
    if (mixture.unknown)
      descriptions.push(
        `Nierozpoznane fragmenty lub wolne atomy: ${mixture.unknown}`,
      );
    set("connection-detail", descriptions.join(" · "));
    set(
      "connection-type",
      mixture.groups.length > 1
        ? "Mieszanina cząsteczek"
        : "Oddzielne fragmenty",
    );
    set("connection-mass", "—");
  }
  if (example) {
    set("connection-name", example.name);
    set("connection-formula", example.formula);
    set("connection-status", "Przykład z katalogu");
    if (example.note) set("connection-detail", example.note);
  }
}

const toggleTable = document.querySelector<HTMLButtonElement>("#toggle-table")!;
const periodicTable = document.querySelector<HTMLElement>("#periodic-table")!;
toggleTable.addEventListener("click", () => {
  const collapsed = toggleTable.getAttribute("aria-expanded") === "true";
  periodicTable.classList.toggle("collapsed", collapsed);
  if (collapsed && periodicTable.contains(document.activeElement))
    toggleTable.focus();
  periodicTable.inert = collapsed;
  if (!collapsed)
    periodicTable
      .querySelector<HTMLInputElement>("input")
      ?.focus({ preventScroll: true });
  toggleTable.setAttribute("aria-expanded", String(!collapsed));
  toggleTable.textContent = collapsed ? "Układ okresowy ↑" : "Zwiń tablicę ↓";
});

for (const button of tools)
  button.addEventListener("click", () => chooseTool(button.dataset.tool!));
atomDisplay.addEventListener("change", render);
const quickViews = [
  ...document.querySelectorAll<HTMLButtonElement>("[data-quick-view]"),
];
for (const button of quickViews) {
  button.addEventListener("click", () => {
    view.value = button.dataset.quickView!;
    render();
  });
}
view.addEventListener("change", render);
for (const option of layerOptions) option.addEventListener("change", render);
undo.addEventListener("click", () => restore(past, future));
redo.addEventListener("click", () => restore(future, past));
document
  .querySelector("#zoom-in")!
  .addEventListener("click", () => changeZoom(1.2));
document
  .querySelector("#zoom-out")!
  .addEventListener("click", () => changeZoom(1 / 1.2));
document
  .querySelector("#center")!
  .addEventListener("click", () => centerView(false));
document
  .querySelector("#fit")!
  .addEventListener("click", () => centerView(true));
document.querySelector("#context-delete")!.addEventListener("click", () => {
  deleteSelection();
  canvas.focus();
});
document.querySelector("#context-close")!.addEventListener("click", () => {
  contextMenu.hidden = true;
  canvas.focus();
});
document.querySelector("#context-inspect")!.addEventListener("click", () => {
  contextMenu.hidden = true;
  details.open = true;
  details.querySelector("summary")?.focus();
});
copy.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(
      document.querySelector("#formula-text")!.textContent ?? "",
    );
    set("status", "Skopiowano SMILES.");
  } catch {
    set("status", "Zaznacz tekst zapisu SMILES, aby go skopiować.");
  }
});
function geometrySignature() {
  return JSON.stringify([
    canvas.clientWidth,
    canvas.clientHeight,
    ...(geometry?.coordinates ?? []),
  ]);
}
function applyGeometry() {
  if (!geometry) return;
  const planar = [...geometry.coordinates.values()].every(
    (point) => point[2] === 0,
  );
  const positions = projectGeometry(
    geometry.coordinates,
    canvas.clientWidth,
    canvas.clientHeight,
    planar ? 0 : 0.46,
    planar ? 0 : Math.PI / 6,
  );
  for (const atom of atoms) {
    const { x, y } = positions.get(atom.id)!;
    atom.x = x;
    atom.y = y;
  }
  layoutSignature = geometrySignature();
}
layoutMode.addEventListener("change", () => {
  if (layoutMode.value === "free") {
    layoutSignature = "";
    return;
  }
  if (geometry) document.querySelector<HTMLButtonElement>("#layout")!.click();
  else
    set(
      "status",
      "Automatyczny układ zostanie zastosowany, gdy struktura uzyska obsługiwaną geometrię.",
    );
});
document.querySelector("#layout")!.addEventListener("click", () => {
  if (!atoms.length) return;
  remember();
  if (geometry) applyGeometry();
  else
    atoms.forEach((atom, index) => {
      const angle = (2 * Math.PI * index) / atoms.length;
      atom.x = 50 + Math.sin(angle) * (atoms.length > 1 ? 36 : 0);
      atom.y = 50 - Math.cos(angle) * (atoms.length > 1 ? 32 : 0);
    });
  const previous = new Map(
    [...layer.querySelectorAll<HTMLElement>(".atom")].map((node) => [
      node.dataset.atomId,
      node.getBoundingClientRect(),
    ]),
  );
  render();
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    for (const node of layer.querySelectorAll<HTMLElement>(".atom")) {
      const old = previous.get(node.dataset.atomId);
      if (!old) continue;
      const position = node.getBoundingClientRect();
      node.animate(
        [
          {
            translate: `${(old.left - position.left) / zoom}px ${(old.top - position.top) / zoom}px`,
          },
          { translate: "0px 0px" },
        ],
        { duration: 180, easing: "ease-out" },
      );
    }
  }
  set(
    "status",
    geometry
      ? "Zastosowano przewidywany układ VSEPR."
      : "Ułożono atomy poglądowo. Geometria VSEPR jest niedostępna.",
  );
});
let pointer: { id: number; x: number; y: number } | null = null;
let elementToPlace: string | null = null;
canvas.addEventListener("pointerdown", (event) => {
  if (
    event.button !== 0 ||
    (event.target instanceof Element &&
      Boolean(event.target.closest("#formula-view button"))) ||
    (tool.value !== "pan" && event.target !== canvas && event.target !== svg)
  )
    return;
  pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener("pointermove", (event) => {
  if (!pointer || pointer.id !== event.pointerId) return;
  panX += event.clientX - pointer.x;
  panY += event.clientY - pointer.y;
  updateCamera();
  pointer.x = event.clientX;
  pointer.y = event.clientY;
});
canvas.addEventListener("lostpointercapture", () => {
  pointer = null;
});
canvas.addEventListener(
  "wheel",
  (event) => {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    changeZoom(event.deltaY > 0 ? 1 / 1.1 : 1.1);
  },
  { passive: false },
);
canvas.addEventListener("click", (event) => {
  if (tool.value !== "add" || !elementToPlace || event.target !== canvas)
    return;
  placeAt(elementToPlace, event.clientX, event.clientY);
});
canvas.addEventListener("dragover", (event) => {
  if (event.dataTransfer?.types.includes("application/x-atomia-element"))
    event.preventDefault();
});
canvas.addEventListener("drop", (event) => {
  const symbol = event.dataTransfer?.getData("application/x-atomia-element");
  if (!symbol || !Object.hasOwn(elementNames, symbol)) return;
  event.preventDefault();
  placeAt(symbol, event.clientX, event.clientY);
});
function placeAt(symbol: string, x: number, y: number) {
  const rect = canvas.getBoundingClientRect();
  addAtom(symbol, {
    x: Math.max(
      2,
      Math.min(
        98,
        50 + (((x - rect.left - panX) / rect.width - 0.5) * 100) / zoom,
      ),
    ),
    y: Math.max(
      2,
      Math.min(
        98,
        50 + (((y - rect.top - panY) / rect.height - 0.5) * 100) / zoom,
      ),
    ),
  });
}

const examplesDialog = document.querySelector<HTMLDialogElement>("#examples")!;
document
  .querySelector("#open-examples")!
  .addEventListener("click", () => examplesDialog.showModal());
document
  .querySelectorAll<HTMLButtonElement>("[data-example]")
  .forEach((button) => {
    button.addEventListener("click", () => {
      const index = Number(button.dataset.example);
      const example = examples[index];
      remember();
      const symbols = example.atoms.split(" ");
      bonds = (example.links ?? []).map(([a, b, n = 1]) => ({
        a,
        b,
        n,
        ...(["FeO", "Fe₂O₃"].includes(example.formula)
          ? { oxide: true as const }
          : {}),
      }));
      const depths = new Map<number, number>();
      for (let root = 0; root < symbols.length; root++) {
        if (depths.has(root)) continue;
        depths.set(root, 0);
        const queue = [root];
        for (const id of queue) {
          for (const bond of bonds) {
            const neighbor =
              bond.a === id ? bond.b : bond.b === id ? bond.a : -1;
            if (neighbor < 0 || depths.has(neighbor)) continue;
            depths.set(neighbor, depths.get(id)! + 1);
            queue.push(neighbor);
          }
        }
      }
      const lastColumn = Math.max(...depths.values());
      const width = Math.max(1, canvas.clientWidth);
      const height = Math.max(1, canvas.clientHeight);
      const extentX = Math.max(
        1.5,
        ...(example.positions ?? []).map(([x]) => Math.abs(x)),
      );
      const extentY = Math.max(
        1.5,
        ...(example.positions ?? []).map(([, y]) => Math.abs(y)),
      );
      const step = Math.min(
        64,
        (width * 0.41) / extentX,
        (height * 0.4) / extentY,
        (width * 0.76) / Math.max(3, lastColumn),
        height * 0.17,
      );
      atoms = symbols.map((s, id) => {
        const column = depths.get(id)!;
        const columnIds = [...depths]
          .filter(([, depth]) => depth === column)
          .map(([id]) => id);
        const [x, y] = example.positions?.[id] ?? [
          column - lastColumn / 2,
          columnIds.indexOf(id) - (columnIds.length - 1) / 2,
        ];
        return {
          id,
          s,
          charge: example.charges?.[id] || undefined,
          x: 50 + (x * step * 100) / width,
          y: example.positions
            ? 50 + (y * step * 100) / height
            : 50 +
              (y *
                Math.min(
                  step,
                  (height * 0.74) / Math.max(1, columnIds.length - 1),
                ) *
                100) /
                height,
        };
      });
      next = atoms.length;
      loadedExample = { index, signature: structureSignature() };
      layoutMode.value = "free";
      layoutSignature = "";
      view.value = example.positions ? "skeletal" : "ball";
      zoom = 1;
      panX = panY = 0;
      examplesDialog.close();
      chooseTool("select");
      canvas.focus();
    });
  });

function initialize() {
  atoms = [
    { id: 0, s: "O", x: 50, y: 42 },
    { id: 1, s: "H", x: 33, y: 67 },
    { id: 2, s: "H", x: 67, y: 67 },
  ];
  bonds = [
    { a: 0, b: 1, n: 1 },
    { a: 0, b: 2, n: 1 },
  ];
  next = 3;
  geometry = moleculeGeometry(atoms, bonds);
  applyGeometry();
  render();
}
// Szukaj wolnego miejsca, zaczynając od sąsiedztwa końca łańcucha.
function findPosition(anchor?: Atom) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const columns = Math.max(2, Math.floor(width / 58));
  const rows = Math.max(2, Math.floor(height / 58));
  const distance = (a: { x: number; y: number }, b: { x: number; y: number }) =>
    Math.hypot(((a.x - b.x) * width) / 100, ((a.y - b.y) * height) / 100);
  const candidates = Array.from({ length: columns * rows }, (_, index) => ({
    x: (((index % columns) + 0.5) * 100) / columns,
    y: ((Math.floor(index / columns) + 0.5) * 100) / rows,
  }));
  const origin = anchor ?? { x: 50, y: 50 };
  candidates.sort((a, b) => distance(a, origin) - distance(b, origin));
  const spacing = (position: { x: number; y: number }) =>
    Math.min(...atoms.map((atom) => distance(position, atom)));

  return (
    candidates.find(
      (position) => spacing(position) >= (tool.value === "chain" ? 51 : 84),
    ) ??
    candidates.reduce((best, position) =>
      spacing(position) > spacing(best) ? position : best,
    )
  );
}

const elementSymbol = (target: EventTarget | null) =>
  target instanceof Element
    ? target.closest<HTMLButtonElement>("button[data-symbol]")?.dataset.symbol
    : undefined;
for (const picker of [
  periodicTable,
  document.querySelector("#quick-elements")!,
]) {
  picker.addEventListener("click", (event) => {
    const symbol = elementSymbol(event.target);
    if (!symbol) return;
    elementToPlace = symbol;
    addAtom(symbol);
  });
  picker.addEventListener("dragstart", (event) => {
    const symbol = elementSymbol(event.target);
    if (symbol && event instanceof DragEvent)
      event.dataTransfer?.setData("application/x-atomia-element", symbol);
  });
}
function addAtom(symbol: string, position?: { x: number; y: number }) {
  inspectElement(symbol);
  details.hidden = false;

  const chainMode = tool.value === "chain";
  const limit = 36;
  if (atoms.length >= limit) {
    set(
      "status",
      `Limit tego trybu: ${limit} atomów. Usuń atom lub wyczyść obszar.`,
    );
    return;
  }

  const anchor = chainMode
    ? atoms.find((atom) => atom.id === selected)
    : undefined;
  const order = Number(bondOrder.value);
  const atom = { id: next, s: symbol, ...(position ?? findPosition(anchor)) };
  const metallic = anchor && isMetallic(anchor, atom);
  const oxide = anchor && isSolidPair(anchor, atom);
  if (oxide && anchor?.s !== "Fe" && symbol !== "Fe" && order !== 1) {
    set("status", "Ustaw krotność 1 dla schematu ciała stałego.");
    return;
  }
  const problem = anchor && bondingProblem(anchor, atom);
  if (
    anchor &&
    !metallic &&
    (problem || order > availableOrder(anchor, atom, 0, bonds))
  ) {
    set(
      "status",
      problem ??
        "Nie dodano atomu. Zmień krotność lub wybierz inny koniec łańcucha.",
    );
    return;
  }

  remember();
  next++;
  atoms.push(atom);
  if (anchor) {
    bonds.push(
      oxide
        ? { a: anchor.id, b: atom.id, n: order, oxide: true }
        : metallic
          ? { a: anchor.id, b: atom.id, n: 1, metallic: true }
          : { a: anchor.id, b: atom.id, n: order },
    );
  }
  selected = chainMode ? atom.id : null;
  render();
}
document.querySelector("#clear")!.addEventListener("click", () => {
  if (!atoms.length) return;
  remember();
  atoms = [];
  bonds = [];
  resetSelection();
  render();
});
document.addEventListener("keydown", (event) => {
  if (
    examplesDialog.open ||
    (event.target instanceof Node && previewPanel.contains(event.target))
  )
    return;
  if (
    event.target instanceof HTMLElement &&
    (event.target.matches("input,textarea,select") ||
      event.target.isContentEditable)
  )
    return;
  const key = event.key.toLowerCase();
  if ((event.ctrlKey || event.metaKey) && (key === "z" || key === "y")) {
    event.preventDefault();
    if (key === "y" || event.shiftKey) restore(future, past);
    else restore(past, future);
    return;
  }
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (key === "escape") {
    resetSelection();
    render();
    return;
  }
  if (
    (key === "delete" || key === "backspace") &&
    (selected !== null || selectedBond || extraSelected.size)
  ) {
    event.preventDefault();
    deleteSelection();
    return;
  }
  const shortcut: Record<string, string> = {
    v: "select",
    a: "add",
    h: "pan",
    e: "erase",
    "1": "bond",
    "2": "double",
    "3": "triple",
    "4": "aromatic",
  };
  if (shortcut[key]) chooseTool(shortcut[key]);
  if (event.target === canvas && key.startsWith("arrow")) {
    event.preventDefault();
    panX += key === "arrowleft" ? -24 : key === "arrowright" ? 24 : 0;
    panY += key === "arrowup" ? -24 : key === "arrowdown" ? 24 : 0;
    updateCamera();
  }
});
new ResizeObserver(render).observe(canvas);
initialize();
