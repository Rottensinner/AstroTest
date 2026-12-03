import { solidFormula, solidElements } from "./iron-oxides";
import { atomicWeights } from "./atomic-weights";
import { knownMolecules } from "./known-bonds";
import { getValences } from "./valence";

export type Atom = {
  id: number;
  s: string;
  x: number;
  y: number;
  charge?: number;
};
export type Bond = {
  a: number;
  b: number;
  n: number;
  metallic?: true;
  oxide?: true;
};
export function usedValence(bonds: Bond[], id: number) {
  return bonds.reduce(
    (total, bond) =>
      total +
      (!bond.metallic && !bond.oxide && (bond.a === id || bond.b === id)
        ? bond.n
        : 0),
    0,
  );
}

export function summarizeMolecule(atoms: Atom[], bonds: Bond[]) {
  const visited = new Set<number>();
  const visit = (id: number) => {
    if (visited.has(id)) return;
    visited.add(id);
    bonds
      .filter((b) => b.a === id || b.b === id)
      .forEach((b) => visit(b.a === id ? b.b : b.a));
  };
  const lastNetwork = bonds
    .filter((bond) => bond.oxide || bond.metallic)
    .at(-1);
  if (lastNetwork?.oxide) {
    visit(lastNetwork.a);
    const members = atoms.filter((atom) => visited.has(atom.id));
    const [metal, nonmetal] = solidElements(
      atoms.find((a) => a.id === lastNetwork.a)!.s,
      atoms.find((a) => a.id === lastNetwork.b)!.s,
    )!;
    const iron = members.filter((atom) => atom.s === metal).length;
    const oxygen = members.filter((atom) => atom.s === nonmetal).length;
    const oxide =
      members.length === atoms.length &&
      iron + oxygen === members.length &&
      bonds.every((bond) => bond.oxide)
        ? solidFormula(iron, oxygen, metal, nonmetal)
        : undefined;
    const ironOrder = members
      .filter((atom) => atom.s === "Fe")
      .map((atom) =>
        bonds
          .filter((bond) => bond.a === atom.id || bond.b === atom.id)
          .reduce((sum, bond) => sum + bond.n, 0),
      );
    const exact =
      oxide?.formula === "FeO"
        ? members.length === 2 && bonds.length === 1 && bonds[0].n === 2
        : oxide?.formula === "Fe₂O₃"
          ? members.length === 5 &&
            bonds.length === 4 &&
            ironOrder.every((order) => order === 3) &&
            bonds.filter((bond) => bond.n === 2).length === 2
          : true;
    const match = exact ? oxide : undefined;
    return {
      oxideFragment: {
        oxide: match,
        iron,
        oxygen,
        atomCount: members.length,
        contacts: bonds.filter((bond) => bond.oxide && visited.has(bond.a))
          .length,
      },
      name: match?.name ?? "Fragment ciała stałego",
      formula: match?.formula ?? `${metal}–${nonmetal}`,
      molarMass: match
        ? match.iron * atomicWeights[metal]! +
          match.oxygen * atomicWeights[nonmetal]!
        : null,
      detail:
        `Połączony fragment: ${metal} × ${iron}, ${nonmetal} × ${oxygen}. ` +
        (match
          ? "Wzór jednostki formalnej wynika ze stosunku liczby atomów. Kreski oznaczają sąsiedztwo w schemacie ciała stałego."
          : "Dopasuj skład i krotności wiązań do wzoru związku."),
    };
  }
  const metallicBond = bonds.filter((bond) => bond.metallic).at(-1);
  if (metallicBond) visit(metallicBond.a);
  else if (atoms.length) visit(atoms[0].id);
  if (metallicBond) {
    const counts: Record<string, number> = {};
    for (const atom of atoms) {
      if (visited.has(atom.id)) counts[atom.s] = (counts[atom.s] ?? 0) + 1;
    }
    const order = Object.keys(counts).sort();
    const symbols = order.join("–");
    const name =
      order.length === 1
        ? "Metal · sieć atomów"
        : symbols === "Cu–Zn"
          ? "Mosiądz · stop miedzi i cynku"
          : symbols === "Cu–Sn"
            ? "Brąz cynowy"
            : symbols === "Cu–Ni"
              ? "Miedzionikiel"
              : "Schemat układu metali";
    const ratio = order
      .map((symbol) => `${symbol} × ${counts[symbol]}`)
      .join(", ");
    return {
      formula: symbols,
      molarMass: null,
      metallicComposition: counts,
      massDetail: `Atomy w pokazanej sieci: ${ratio}`,
      name,
      detail:
        "Fragment sieci z wiązaniem metalicznym. Kreski pokazują sąsiedztwo atomów, a elektrony są wspólne dla całej sieci.",
    };
  }

  const counts: Record<string, number> = {};
  atoms.forEach((a) => (counts[a.s] = (counts[a.s] ?? 0) + 1));
  const order = Object.keys(counts).sort((a, b) => {
    if (counts.C) {
      if (a === "C") return -1;
      if (b === "C") return 1;
      if (a === "H") return -1;
      if (b === "H") return 1;
    }
    return a.localeCompare(b);
  });
  const key = order.map((s) => s + (counts[s] > 1 ? counts[s] : "")).join("");
  const formula = key.replace(/\d/g, (d) => "₀₁₂₃₄₅₆₇₈₉"[Number(d)]);
  const connected = atoms.length > 1 && visited.size === atoms.length;
  const complete =
    connected &&
    atoms.every((a) => getValences(a.s)?.includes(usedValence(bonds, a.id)));
  const example = complete ? knownMolecules[key] : undefined;
  const symbols = new Map(atoms.map((atom) => [atom.id, atom.s]));
  const signature = bonds
    .map(
      ({ a, b, n }) =>
        `${[symbols.get(a), symbols.get(b)].sort().join("-")}:${n}`,
    )
    .sort()
    .join(" ");
  const benzene =
    complete &&
    key === "C6H6" &&
    atoms
      .filter((atom) => atom.s === "C")
      .every((atom) => {
        const adjacent = bonds.filter(
          (bond) => bond.a === atom.id || bond.b === atom.id,
        );
        return (
          adjacent.length === 3 &&
          adjacent.filter(
            (bond) => symbols.get(bond.a === atom.id ? bond.b : bond.a) === "C",
          ).length === 2
        );
      });
  const match =
    example?.[2] === signature
      ? example
      : complete &&
          key === "C2H6O" &&
          signature === "C-H:1 C-H:1 C-H:1 C-H:1 C-H:1 C-H:1 C-O:1 C-O:1"
        ? ["Eter dimetylowy", "Atom tlenu pomiędzy dwiema grupami metylowymi."]
        : benzene
          ? [
              "Benzen",
              bonds.some((bond) => bond.n === 1.5)
                ? "Pierścień aromatyczny. Przerywana kreska oznacza delokalizację."
                : "Pierścień aromatyczny. Naprzemienne wiązania przedstawiają zapis Kekulégo.",
            ]
          : connected && key === "HO" && signature === "H-O:1"
            ? [
                "Rodnik hydroksylowy",
                "Jeden niesparowany elektron na atomie tlenu.",
              ]
            : undefined;
  const molarMass =
    order.length && order.every((symbol) => atomicWeights[symbol] !== undefined)
      ? order.reduce(
          (sum, symbol) => sum + counts[symbol] * atomicWeights[symbol]!,
          0,
        )
      : null;
  // Konwencjonalna kolejność symboli w tych związkach wodoru.
  const displayFormula =
    key === "O2S"
      ? "SO₂"
      : key === "FH"
        ? "HF"
        : key === "F6S"
          ? "SF₆"
          : key === "H3N"
            ? "NH₃"
            : key === "ClH"
              ? "HCl"
              : key === "HO" && match
                ? "OH•"
                : formula || "—";
  if (!atoms.length) {
    return {
      formula: displayFormula,
      molarMass,
      name: "Dodaj pierwszy atom",
      detail: "Wybierz pierwiastek z tablicy.",
    };
  }
  if (!connected) {
    return {
      formula: displayFormula,
      molarMass,
      name: atoms.length === 1 ? "Pojedynczy atom" : "Niepołączone atomy",
      detail: "Połącz atomy, aby rozpoznać cząsteczkę.",
    };
  }
  if (match)
    return {
      formula: displayFormula,
      molarMass,
      name: match[0],
      recognizedMolecule: true,
      detail: match[1],
    };

  return {
    formula: displayFormula,
    molarMass,
    name: complete ? "Nierozpoznany szkic" : "Szkic w budowie",
    detail: complete
      ? "Szkic spełnia reguły wartościowości modelu. Istnienie takiej cząsteczki wymaga osobnego potwierdzenia."
      : "Uzupełnij wiązania zgodnie z wartościowością. Rozpoznawanie obejmuje przykłady z katalogu.",
  };
}

export function molecularComponents(atoms: Atom[], bonds: Bond[]) {
  const byId = new Map(atoms.map((atom) => [atom.id, atom]));
  const incident = new Map(atoms.map((atom) => [atom.id, [] as Bond[]]));
  for (const bond of bonds) {
    incident.get(bond.a)?.push(bond);
    incident.get(bond.b)?.push(bond);
  }
  const seen = new Set<number>();
  const components: { atoms: Atom[]; bonds: Bond[] }[] = [];
  for (const atom of atoms) {
    if (seen.has(atom.id)) continue;
    const ids = [atom.id];
    const links = new Set<Bond>();
    seen.add(atom.id);
    for (const id of ids) {
      for (const bond of incident.get(id)!) {
        links.add(bond);
        const neighbor = bond.a === id ? bond.b : bond.a;
        if (seen.has(neighbor) || !byId.has(neighbor)) continue;
        seen.add(neighbor);
        ids.push(neighbor);
      }
    }
    components.push({
      atoms: ids.map((id) => byId.get(id)!),
      bonds: [...links],
    });
  }
  return components;
}

export function summarizeMolecularMixture(atoms: Atom[], bonds: Bond[]) {
  // Ionic and lattice sketches keep their existing interpretation.
  if (
    !bonds.length ||
    atoms.some((atom) => atom.charge) ||
    bonds.some((bond) => bond.metallic || bond.oxide)
  )
    return null;

  const groups = new Map<
    string,
    { name: string; formula: string; count: number }
  >();
  const parts = molecularComponents(atoms, bonds);
  let unknown = 0;

  for (const component of parts) {
    const part = summarizeMolecule(component.atoms, component.bonds);
    if (!part.recognizedMolecule) {
      unknown++;
      continue;
    }
    const key = JSON.stringify([part.name, part.formula]);
    const group = groups.get(key);
    if (group) group.count++;
    else groups.set(key, { name: part.name, formula: part.formula, count: 1 });
  }
  if (parts.length < 2 || !groups.size) return null;
  return { groups: [...groups.values()], components: parts.length, unknown };
}
