import type { Atom, Bond } from "./molecule";

export const notationExamples: Record<
  string,
  { condensed: string; smiles: string }
> = {
  Etanol: { condensed: "CH₃–CH₂–OH", smiles: "CCO" },
  "Eter dimetylowy": { condensed: "CH₃–O–CH₃", smiles: "COC" },
  "Dwutlenek siarki": { condensed: "O=S=O", smiles: "O=S=O" },
  Fluorowodór: { condensed: "H–F", smiles: "F" },
  "Trifluorek boru": { condensed: "BF₃", smiles: "FB(F)F" },
  "Heksafluorek siarki": { condensed: "SF₆", smiles: "FS(F)(F)(F)(F)F" },
  Benzen: { condensed: "C₆H₆", smiles: "c1ccccc1" },
  "Rodnik hydroksylowy": { condensed: "H–O•", smiles: "[OH]" },
  Woda: { condensed: "H–O–H", smiles: "O" },
  Metan: { condensed: "CH₄", smiles: "C" },
  Etan: { condensed: "CH₃–CH₃", smiles: "CC" },
  Eten: { condensed: "CH₂=CH₂", smiles: "C=C" },
  Etyn: { condensed: "CH≡CH", smiles: "C#C" },
  Propan: { condensed: "CH₃–CH₂–CH₃", smiles: "CCC" },
  Amoniak: { condensed: "NH₃", smiles: "N" },
  "Dwutlenek węgla": { condensed: "O=C=O", smiles: "O=C=O" },
  "Nadtlenek wodoru": { condensed: "H–O–O–H", smiles: "OO" },
  Chlorowodór: { condensed: "H–Cl", smiles: "Cl" },
  Tlen: { condensed: "O=O", smiles: "O=O" },
  Azot: { condensed: "N≡N", smiles: "N#N" },
  Wodór: { condensed: "H–H", smiles: "[H][H]" },
};

export function empiricalFormula(
  formula: string,
  atoms: Atom[],
  bonds: Bond[],
) {
  if (!atoms.length || bonds.some((bond) => bond.metallic)) return null;
  const amounts = new Map<string, number>();
  for (const { s } of atoms) amounts.set(s, (amounts.get(s) ?? 0) + 1);
  let divisor = Math.min(...amounts.values());
  while ([...amounts.values()].some((count) => count % divisor !== 0))
    divisor--;
  if (divisor === 1) return formula;
  return (formula.match(/[A-Z][a-z]?/g) ?? [])
    .map((symbol) => {
      const count = (amounts.get(symbol) ?? 1) / divisor;
      return (
        symbol +
        (count === 1
          ? ""
          : String(count).replace(
              /\d/g,
              (digit) => "₀₁₂₃₄₅₆₇₈₉"[Number(digit)],
            ))
      );
    })
    .join("");
}
