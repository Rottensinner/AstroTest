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
  return {
    ...shape,
    kind: `AX${neighbors.length}${info.pairs ? "E" + info.pairs : ""}`,
    coordinates: new Map<number, Point>([
      [center.id, [0, 0, 0]],
      ...neighbors.map(({ atom }, index): [number, Point] => [
        atom.id,
        shape.points[index],
      ]),
    ]),
  };
}

export function projectGeometry(coordinates: Map<number, Point>, yaw = 0.46) {
  return new Map(
    [...coordinates].map(([id, [x, y, z]]) => {
      const horizontal = x * Math.cos(yaw) + z * Math.sin(yaw);
      const depth = z * Math.cos(yaw) - x * Math.sin(yaw);
      return [
        id,
        {
          x: 50 + horizontal * 24,
          y: 50 + (y * 0.86 + depth * 0.5) * 32,
          depth,
        },
      ];
    }),
  );
}
