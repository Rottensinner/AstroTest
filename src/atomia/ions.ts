import type { Atom } from "./molecule";

// Jawnie wybierane jony jednoatomowe. Neutralny atom nie staje się jonem po dodaniu.
export const ionicCharges: Readonly<Partial<Record<string, number>>> = {
  Li: 1,
  Na: 1,
  K: 1,
  Mg: 2,
  Ca: 2,
  Al: 3,
  O: -2,
  F: -1,
  Cl: -1,
  Br: -1,
  I: -1,
};
export function chargeText(charge: number) {
  if (!charge) return "";
  const magnitude = Math.abs(charge);
  return (
    (magnitude === 1
      ? ""
      : String(magnitude).replace(/\d/g, (d) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(d)])) +
    (charge > 0 ? "⁺" : "⁻")
  );
}
export function ionicNotation(atoms: Atom[]) {
  if (
    !atoms.length ||
    !atoms.every((atom) => atom.charge && ionicCharges[atom.s] === atom.charge)
  )
    return null;
  const counts = new Map<string, number>();
  for (const atom of atoms) {
    const symbol = atom.s + chargeText(atom.charge!);
    counts.set(symbol, (counts.get(symbol) ?? 0) + 1);
  }
  return [...counts]
    .map(([symbol, count]) => (count > 1 ? count + " " : "") + symbol)
    .join(" + ");
}
