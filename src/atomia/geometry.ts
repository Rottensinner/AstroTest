import type { Atom, Bond } from "./molecule";

type Point = [number, number, number];
const planar = (degrees: number): Point => {
  const rad = (degrees * Math.PI) / 180;
  return [Math.sin(rad), -Math.cos(rad), 0];
};
const tetrahedral: Point[] = [
  [1, 1, 1],
  [1, -1, -1],
  [-1, 1, -1],
  [-1, -1, 1],
].map((point) => point.map((value) => value / Math.sqrt(3)) as Point);
const axial: Point[] = [
  [0, 0, 1],
  [0, 0, -1],
];
const equatorial = [0, 120, 240].map(planar);
const square = [0, 90, 180, 270].map(planar);
const shapes: Record<string, { name: string; points: Point[]; angle: string }> =
  {
    "2:0": {
      name: "Liniowa",
      points: [planar(-90), planar(90)],
      angle: "180°",
    },
    "3:0": { name: "Trygonalna płaska", points: equatorial, angle: "120°" },
    "4:0": { name: "Tetraedryczna", points: tetrahedral, angle: "109,5°" },
    "3:1": {
      name: "Piramida trygonalna",
      points: tetrahedral.slice(0, 3),
      angle: "< 109,5°",
    },
    "2:2": {
      name: "Kątowa",
      points: [planar(-52), planar(52)],
      angle: "< 109,5°",
    },
    "5:0": {
      name: "Bipiramida trygonalna",
      points: [...equatorial, ...axial],
      angle: "90°, 120°, 180°",
    },
    "6:0": {
      name: "Oktaedryczna",
      points: [...square, ...axial],
      angle: "90°, 180°",
    },
    "4:1": {
      name: "Huśtawkowa",
      points: [...equatorial.slice(0, 2), ...axial],
      angle: "zależne od struktury",
    },
    "3:2": {
      name: "W kształcie litery T",
      points: [equatorial[0], ...axial],
      angle: "≈ 90°, 180°",
    },
    "4:2": { name: "Kwadratowa płaska", points: square, angle: "90°, 180°" },
    "2:3": { name: "Liniowa", points: axial, angle: "180°" },
    "5:1": {
      name: "Piramida kwadratowa",
      points: [...square, axial[0]],
      angle: "≈ 90°, 180°",
    },
  };

export const valenceElectrons: Readonly<Partial<Record<string, number>>> = {
  H: 1,
  B: 3,
  C: 4,
  N: 5,
  O: 6,
  F: 7,
  Si: 4,
  P: 5,
  S: 6,
  Cl: 7,
  Br: 7,
  I: 7,
  Xe: 8,
};
export function electronInfo(atom: Atom, bonds: Bond[]) {
  const electrons = valenceElectrons[atom.s];
  if (electrons === undefined) return null;
  const order = bonds.reduce(
    (sum, bond) =>
      sum +
      (!bond.metallic && (bond.a === atom.id || bond.b === atom.id)
        ? bond.n
        : 0),
    0,
  );
  const remaining = electrons - order;
  if (remaining < 0) return null;
  return {
    electrons,
    order,
    pairs: Math.floor(remaining / 2),
    unpaired: remaining % 2,
    charge: 0,
  };
}

// Jawna lista układów, dla których model neutralny ma ustaloną interpretację VSEPR.
const environments = new Set([
  "C O2 O2",
  "B F1 F1 F1",
  "C H1 H1 H1 H1",
  "Si H1 H1 H1 H1",
  "N H1 H1 H1",
  "P H1 H1 H1",
  "O H1 H1",
  "S O2 O2",
  "P Cl1 Cl1 Cl1 Cl1 Cl1",
  "S F1 F1 F1 F1 F1 F1",
  "S F1 F1 F1 F1",
  "Cl F1 F1 F1",
  "Xe F1 F1 F1 F1",
  "Xe F1 F1",
  "Br F1 F1 F1 F1 F1",
]);

const diatomicBonds = new Set([
  "H-H:1",
  "N-N:3",
  "O-O:2",
  "Cl-Cl:1",
  "Cl-H:1",
  "F-H:1",
]);

export function diatomicCoordinates(atoms: Atom[], bonds: Bond[]) {
  if (atoms.length !== 2 || bonds.length !== 1) return null;
  const [first, second] = atoms;
  const [bond] = bonds;
  if (
    first.charge ||
    second.charge ||
    bond.metallic ||
    bond.oxide ||
    first.id === second.id ||
    ![first.id, second.id].every((id) => bond.a === id || bond.b === id)
  )
    return null;
  const pair = [first.s, second.s].sort().join("-");
  if (!diatomicBonds.has(`${pair}:${bond.n}`)) return null;
  return new Map<number, Point>([
    [first.id, [-0.5, 0, 0]],
    [second.id, [0.5, 0, 0]],
  ]);
}

export function moleculeGeometry(atoms: Atom[], bonds: Bond[]) {
  if (
    atoms.length < 3 ||
    bonds.length !== atoms.length - 1 ||
    bonds.some((bond) => bond.metallic)
  )
    return null;
  const center = atoms.find((atom) =>
    bonds.every((bond) => bond.a === atom.id || bond.b === atom.id),
  );
  if (!center) return null;
  const neighbors = bonds.map((bond) => ({
    atom: atoms.find(
      (atom) => atom.id === (bond.a === center.id ? bond.b : bond.a),
    )!,
    order: bond.n,
  }));
  const key = [
    center.s,
    ...neighbors.map(({ atom, order }) => atom.s + order).sort(),
  ].join(" ");
  const info = electronInfo(center, bonds);
  if (!info || info.unpaired || !environments.has(key)) return null;
  const shape = shapes[`${neighbors.length}:${info.pairs}`];
  if (!shape) return null;
  // NIST CCCBDB, gazowa woda: https://cccbdb.nist.gov/expgeom2x.asp?casno=7732185
  const water = key === "O H1 H1";
  const points = water ? [planar(-52.25), planar(52.25)] : shape.points;
  return {
    ...shape,
    centerId: center.id,
    angle: water ? "104,5° (pomiar)" : shape.angle,
    kind: `AX${neighbors.length}${info.pairs ? "E" + info.pairs : ""}`,
    coordinates: new Map<number, Point>([
      [center.id, [0, 0, 0]],
      ...neighbors.map(({ atom }, index): [number, Point] => [
        atom.id,
        points[index],
      ]),
    ]),
  };
}

export function projectGeometry(
  coordinates: Map<number, Point>,
  width: number,
  height: number,
  yaw = 0.46,
  tilt = Math.PI / 6,
  scale = 0.28,
) {
  const radius = Math.max(1, Math.min(width, height) * scale);
  return new Map(
    [...coordinates].map(([id, [x, y, z]]) => {
      const horizontal = x * Math.cos(yaw) + z * Math.sin(yaw);
      const depth = z * Math.cos(yaw) - x * Math.sin(yaw);
      return [
        id,
        {
          x: 50 + (horizontal * radius * 100) / Math.max(1, width),
          y:
            50 +
            ((y * Math.cos(tilt) + depth * Math.sin(tilt)) * radius * 100) /
              Math.max(1, height),
          depth: depth * Math.cos(tilt) - y * Math.sin(tilt),
        },
      ];
    }),
  );
}

// Klin i kreskowanie pokazują kierunek dwóch wiązań w konwencjonalnym rysunku AX4.
export function tetrahedralDiagram(
  center: number,
  neighbors: number[],
  width: number,
  height: number,
) {
  const size = Math.min(width, height) * 0.26;
  const offsets = [
    [-0.8, -0.75, 0],
    [0.8, -0.75, 0],
    [-0.48, 0.9, 1],
    [0.48, 0.9, -1],
  ];
  const points = new Map([[center, { x: 50, y: 50, depth: 0 }]]);
  neighbors.forEach((id, i) => {
    const [x, y, depth] = offsets[i];
    points.set(id, {
      x: 50 + (100 * x * size) / Math.max(1, width),
      y: 50 + (100 * y * size) / Math.max(1, height),
      depth,
    });
  });
  return points;
}

// Promienie Bondiego w Å (doi:10.1021/j100785a001).
export const vanDerWaalsRadius: Readonly<Partial<Record<string, number>>> = {
  H: 1.2,
  C: 1.7,
  N: 1.55,
  O: 1.52,
};
// Długości z gazowych struktur doświadczalnych NIST CCCBDB (expgeom2x.asp).
export const measuredBonds: Readonly<
  Partial<Record<string, { label: string; length: number }>>
> = {
  Woda: { label: "O–H", length: 0.958 },
  Metan: { label: "C–H", length: 1.087 },
  Amoniak: { label: "N–H", length: 1.012 },
  "Dwutlenek węgla": { label: "C–O", length: 1.162 },
};
