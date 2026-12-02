import type { Atom } from "./molecule";

const solidPairs = {
  "Fe:O": ["Fe", "O"],
  "Mg:O": ["Mg", "O"],
  "Al:O": ["Al", "O"],
  "F:Na": ["Na", "F"],
  "Ca:F": ["Ca", "F"],
} as const;
export function solidElements(a: string, b: string) {
  return solidPairs[[a, b].sort().join(":") as keyof typeof solidPairs];
}
// The links identify a fragment of a solid. Their count is not a bond order.
export function isSolidPair(first: Atom, second: Atom) {
  return (
    !first.charge &&
    !second.charge &&
    [first.s, second.s].sort().join(":") in solidPairs
  );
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
  "Fe:O:1:1": {
    iron: 1,
    oxygen: 1,
    formula: "FeO",
    name: "Tlenek żelaza(II)",
    ionic: "Fe²⁺ + O²⁻",
  },
  "Fe:O:2:3": {
    iron: 2,
    oxygen: 3,
    formula: "Fe₂O₃",
    name: "Tlenek żelaza(III)",
    ionic: "2 Fe³⁺ + 3 O²⁻",
  },
  "Fe:O:3:4": {
    iron: 3,
    oxygen: 4,
    formula: "Fe₃O₄",
    name: "Tlenek żelaza(II,III)",
    ionic: "Fe²⁺ + 2 Fe³⁺ + 4 O²⁻",
  },
  "Mg:O:1:1": {
    iron: 1,
    oxygen: 1,
    formula: "MgO",
    name: "Tlenek magnezu",
    ionic: "Mg²⁺ + O²⁻",
  },
  "Al:O:2:3": {
    iron: 2,
    oxygen: 3,
    formula: "Al₂O₃",
    name: "Tlenek glinu",
    ionic: "2 Al³⁺ + 3 O²⁻",
  },
  "Na:F:1:1": {
    iron: 1,
    oxygen: 1,
    formula: "NaF",
    name: "Fluorek sodu",
    ionic: "Na⁺ + F⁻",
  },
  "Ca:F:1:2": {
    iron: 1,
    oxygen: 2,
    formula: "CaF₂",
    name: "Fluorek wapnia",
    ionic: "Ca²⁺ + 2 F⁻",
  },
};
export function solidFormula(
  iron: number,
  oxygen: number,
  metal = "Fe",
  nonmetal = "O",
) {
  if (!iron || !oxygen) return undefined;
  let a = iron,
    b = oxygen;
  while (b) [a, b] = [b, a % b];
  return catalog[`${metal}:${nonmetal}:${iron / a}:${oxygen / a}`];
}
