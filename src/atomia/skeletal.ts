import type { Atom, Bond } from "./molecule";

// Fold terminal hydrogens into labels. Carbon remains implicit at line vertices.
export function skeletalLabels(atoms: Atom[], bonds: Bond[]) {
  const hidden = new Set<number>();
  const hydrogens = new Map<number, number>();
  const carbons = new Set<number>();
  const byId = new Map(atoms.map((atom) => [atom.id, atom]));
  for (const { a, b } of bonds) {
    if (byId.get(a)?.s !== "H" && byId.get(b)?.s !== "H") {
      carbons.add(a);
      carbons.add(b);
    }
  }
  for (const atom of atoms) {
    if (atom.s !== "H" || atom.charge) continue;
    const links = bonds.filter(
      (bond) => bond.a === atom.id || bond.b === atom.id,
    );
    if (
      links.length !== 1 ||
      links[0].n !== 1 ||
      links[0].metallic ||
      links[0].oxide
    )
      continue;
    const bond = links[0];
    const neighbor = bond.a === atom.id ? bond.b : bond.a;
    if (byId.get(neighbor)?.s === "H") continue;
    hidden.add(atom.id);
    hydrogens.set(neighbor, (hydrogens.get(neighbor) ?? 0) + 1);
  }
  return new Map(
    atoms.map((atom) => {
      const count = hydrogens.get(atom.id) ?? 0;
      const h = count
        ? "H" +
          (count > 1
            ? String(count).replace(
                /\d/g,
                (digit) => "₀₁₂₃₄₅₆₇₈₉"[Number(digit)],
              )
            : "")
        : "";
      const label =
        atom.s === "C" && !atom.charge && carbons.has(atom.id)
          ? ""
          : atom.s + h;
      return [atom.id, hidden.has(atom.id) ? null : label];
    }),
  );
}
