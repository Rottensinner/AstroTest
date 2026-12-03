import { covalentElements, metals } from "./bond-rules";
import { isSolidPair } from "./iron-oxides";
import { ionicCharges } from "./ions";
import { getValences } from "./valence";
import { usedValence, type Atom, type Bond } from "./molecule";

export function validateStructure(atoms: Atom[], bonds: Bond[]) {
  const ids = new Set(atoms.map((atom) => atom.id));
  if (
    ids.size !== atoms.length ||
    atoms.some((atom) => !Number.isSafeInteger(atom.id) || atom.id < 0)
  )
    return false;
  const byId = new Map(atoms.map((atom) => [atom.id, atom]));
  const pairs = new Set<string>();
  for (const { a, b, n, metallic, oxide } of bonds) {
    const key = [a, b].sort((a, b) => a - b).join(":");
    if (
      a === b ||
      !ids.has(a) ||
      !ids.has(b) ||
      pairs.has(key) ||
      ![1, 1.5, 2, 3].includes(n) ||
      (n === 1.5 &&
        (byId.get(a)?.s !== "C" ||
          byId.get(b)?.s !== "C" ||
          metallic ||
          oxide)) ||
      (metallic && n !== 1) ||
      (oxide && (metallic || !isSolidPair(byId.get(a)!, byId.get(b)!)))
    )
      return false;
    pairs.add(key);
  }
  return true;
}

export function chemicalStatus(
  atoms: Atom[],
  bonds: Bond[],
  recognized: boolean,
  metallic: boolean,
) {
  if (!validateStructure(atoms, bonds))
    return "Potencjalnie niepoprawna struktura";
  const charged = atoms.filter((atom) => atom.charge);
  if (charged.length) {
    if (
      charged.some(
        (atom) =>
          atom.charge !== ionicCharges[atom.s] ||
          bonds.some((bond) => bond.a === atom.id || bond.b === atom.id),
      )
    )
      return "Struktura nieobsługiwana przez silnik";
    return "Układ z wolnymi jonami";
  }
  if (recognized) return "Rozpoznany związek";
  if (metallic) return "Schemat wiązania metalicznego";
  if (
    atoms.some((atom) => !covalentElements.has(atom.s) && !metals.has(atom.s))
  ) {
    return "Struktura nieobsługiwana przez silnik";
  }
  const values = atoms.map((atom) => ({
    allowed: getValences(atom.s),
    used: usedValence(bonds, atom.id),
  }));
  if (values.some(({ allowed }) => !allowed))
    return "Struktura nieobsługiwana przez silnik";
  if (values.some(({ allowed, used }) => used > (allowed?.at(-1) ?? 0)))
    return "Potencjalnie niepoprawna struktura";
  if (
    atoms.length < 2 ||
    atoms.some(
      (atom) => !bonds.some((bond) => bond.a === atom.id || bond.b === atom.id),
    ) ||
    values.some(({ allowed, used }) => !allowed?.includes(used))
  )
    return "Struktura niekompletna";
  return "Wartościowość zgodna z modelem";
}
