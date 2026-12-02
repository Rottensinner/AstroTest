import type { Atom, Bond } from "./molecule";

// The links identify a fragment of a solid. Their count is not a bond order.
export function isIronOxygen(first: Atom, second: Atom) {
  return (
    !first.charge &&
    !second.charge &&
    ((first.s === "Fe" && second.s === "O") ||
      (first.s === "O" && second.s === "Fe"))
  );
}
export function oxideLinkProblem(first: Atom, second: Atom, bonds: Bond[]) {
  const oxide = isIronOxygen(first, second);
  const mixed = bonds.some(
    (bond) =>
      (bond.a === first.id ||
        bond.b === first.id ||
        bond.a === second.id ||
        bond.b === second.id) &&
      Boolean(bond.oxide) !== oxide,
  );
  return mixed
    ? "Fragment tlenku wymaga osobnych atomów Fe i O. Najpierw usuń połączenie z innym układem."
    : null;
}
const catalog: Readonly<
  Partial<
    Record<
      string,
      {
        iron: number;
        oxygen: number;
        formula: string;
        name: string;
        ionic: string;
      }
    >
  >
> = {
  "1:1": {
    iron: 1,
    oxygen: 1,
    formula: "FeO",
    name: "Tlenek żelaza(II)",
    ionic: "Fe²⁺ + O²⁻",
  },
  "2:3": {
    iron: 2,
    oxygen: 3,
    formula: "Fe₂O₃",
    name: "Tlenek żelaza(III)",
    ionic: "2 Fe³⁺ + 3 O²⁻",
  },
  "3:4": {
    iron: 3,
    oxygen: 4,
    formula: "Fe₃O₄",
    name: "Tlenek żelaza(II,III)",
    ionic: "Fe²⁺ + 2 Fe³⁺ + 4 O²⁻",
  },
};
export function ironOxide(iron: number, oxygen: number) {
  if (!iron || !oxygen) return undefined;
  let a = iron,
    b = oxygen;
  while (b) [a, b] = [b, a % b];
  return catalog[iron / a + ":" + oxygen / a];
}
