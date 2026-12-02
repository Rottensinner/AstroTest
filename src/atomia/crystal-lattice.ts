import { atomicWeights } from "./atomic-weights";

const palette = [
  "#a66a42",
  "#4c758e",
  "#6f8650",
  "#8e618a",
  "#967833",
  "#4c8276",
];
const svgNamespace = "http://www.w3.org/2000/svg";
type Point = [number, number, number];

function svgElement(
  tag: "path" | "circle" | "text",
  attributes: Record<string, string | number>,
) {
  const element = document.createElementNS(svgNamespace, tag);
  for (const [name, value] of Object.entries(attributes))
    element.setAttribute(name, String(value));
  return element;
}

export function crystalPattern(composition: Readonly<Record<string, number>>) {
  const entries = Object.entries(composition).sort(([a], [b]) =>
    a.localeCompare(b),
  );
  const isBrass =
    entries.length === 2 && composition.Cu > 0 && composition.Zn > 0;
  const zincMass = isBrass
    ? (composition.Zn * atomicWeights.Zn!) /
      (composition.Cu * atomicWeights.Cu! + composition.Zn * atomicWeights.Zn!)
    : 0;
  // Przyjmujemy konserwatywny zakres dla przykładowego mosiądzu fazy α.
  const alphaBrass = isBrass && zincMass <= 0.325;
  const fcc = alphaBrass || (entries.length === 1 && entries[0][0] === "Cu");
  const size: Point = fcc ? [2, 2, 2] : [3, 3, 2];
  const points: Point[] = [];
  for (let x = 0; x <= size[0] * 2; x++) {
    for (let y = 0; y <= size[1] * 2; y++) {
      for (let z = 0; z <= size[2] * 2; z++) {
        const onSite = fcc
          ? (x + y + z) % 2 === 0
          : x % 2 === 0 && y % 2 === 0 && z % 2 === 0;
        if (onSite) points.push([x / 2, y / 2, z / 2]);
      }
    }
  }

  // Rozdziel miejsca w sieci według udziałów atomowych, z metodą największych reszt.
  const total = entries.reduce((sum, [, count]) => sum + count, 0);
  const quotas = entries.map(([symbol, count], index) => {
    const exact = (count * points.length) / total;
    return { symbol, index, slots: Math.floor(exact), remainder: exact % 1 };
  });
  const unassigned =
    points.length - quotas.reduce((sum, quota) => sum + quota.slots, 0);
  [...quotas]
    .sort((a, b) => b.remainder - a.remainder)
    .slice(0, unassigned)
    .forEach((quota) => quota.slots++);

  const occupants = quotas.flatMap(({ symbol, index, slots }) =>
    Array.from({ length: slots }, () => ({ symbol, index })),
  );
  // Stały układ dla danego składu, żeby atomy nie zmieniały miejsc podczas edycji widoku.
  let seed = 41;
  for (let i = occupants.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [occupants[i], occupants[j]] = [occupants[j], occupants[i]];
  }

  return {
    entries,
    size,
    sites: points.map((point, index) => ({ point, ...occupants[index] })),
    alphaBrass,
    fcc,
    isBrass,
  };
}

export function renderCrystalLattice(
  composition?: Readonly<Record<string, number>>,
) {
  const figure = document.querySelector<HTMLElement>("#crystal-lattice")!;
  figure.hidden = !composition;
  if (!composition) return;

  const svg = document.querySelector<SVGSVGElement>("#crystal-diagram")!;
  const title = document.querySelector("#crystal-title")!;
  const description = document.querySelector("#crystal-description")!;
  const legend = document.querySelector("#crystal-legend")!;
  const { entries, size, sites, alphaBrass, fcc, isBrass } =
    crystalPattern(composition);
  title.textContent = alphaBrass
    ? "Mosiądz α · sieć FCC"
    : fcc
      ? "Miedź · sieć FCC"
      : "Schemat miejsc w sieci";
  description.textContent = alphaBrass
    ? "Atomy cynku zajmują część miejsc miedzi w narożach i na środkach ścian komórek."
    : fcc
      ? "Atomy miedzi zajmują naroża i środki ścian komórek."
      : isBrass
        ? "Ten skład wykracza poza przyjęty zakres mosiądzu α. Komórki pokazują rozmieszczenie składników w schemacie poglądowym."
        : "Komórki pokazują schemat rozmieszczenia składników. Typ sieci zależy od fazy i warunków.";

  const total = entries.reduce((sum, [, count]) => sum + count, 0);
  const percent = new Intl.NumberFormat("pl-PL", {
    style: "percent",
    maximumFractionDigits: 1,
  });
  const color = (index: number) => palette[index % palette.length];
  legend.replaceChildren(
    ...entries.map(([symbol, count], index) => {
      const item = document.createElement("li");
      item.style.setProperty("--site-color", color(index));
      item.textContent = `${symbol} ${percent.format(count / total)} at.`;
      return item;
    }),
  );

  const scale = fcc ? 78 : 57;
  const project = ([x, y, z]: Point) => [
    250 + (x - y + (z - 1) * 0.22) * scale,
    155 + (x + y - size[0]) * scale * 0.39 - (z - 0.75) * scale * 0.82,
  ];
  const edges: string[] = [];
  for (let x = 0; x <= size[0]; x++) {
    for (let y = 0; y <= size[1]; y++) {
      for (let z = 0; z <= size[2]; z++) {
        const start: Point = [x, y, z];
        for (const axis of [0, 1, 2] as const) {
          if (start[axis] >= size[axis]) continue;
          const end: Point = [...start];
          end[axis]++;
          edges.push(`M${project(start).join(",")} L${project(end).join(",")}`);
        }
      }
    }
  }
  svg.replaceChildren(
    svgElement("path", { d: edges.join(" "), class: "crystal-edges" }),
  );
  const depth = ([x, y, z]: Point) => x + y + 0.75 * z;
  sites.sort((a, b) => depth(a.point) - depth(b.point));
  for (const { point, symbol, index } of sites) {
    const [x, y] = project(point);
    const circle = svgElement("circle", {
      cx: x,
      cy: y,
      r: 8,
      fill: color(index),
      class: "crystal-site",
    });
    const text = svgElement("text", { x, y, class: "crystal-symbol" });
    text.textContent = symbol;
    svg.append(circle, text);
  }
}
