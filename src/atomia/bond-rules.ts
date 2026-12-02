import { usedValence, type Atom, type Bond } from "./molecule";
import { bondLimit } from "./valence";

// Neutralne szkice kowalencyjne obejmują wybrane niemetale i półmetale.
export const covalentElements = new Set(
  "H B C N O F Si P S Cl Ge As Se Br Kr Sb Te I Xe".split(" "),
);

// Metale reprezentowane jako sieć. Pierwiastki o niepewnej klasyfikacji pomijamy.
export const metals = new Set(
  (
    "Li Be Na Mg Al K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn " +
    "Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi " +
    "Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr"
  ).split(" "),
);
export const isMetallic = (first: Atom, second: Atom) =>
  !first.charge &&
  !second.charge &&
  metals.has(first.s) &&
  metals.has(second.s);

export function bondingProblem(first: Atom, second: Atom) {
  if (first.charge || second.charge)
    return "Model obsługuje wolne jony. Przywróć atom neutralny, aby utworzyć wiązanie.";
  return [first, second].some((atom) => !covalentElements.has(atom.s))
    ? "Ta para wykracza poza model. Aby zbudować schemat stopu, połącz dwa metale, np. Cu i Zn."
    : null;
}

export function availableOrder(
  first: Atom,
  second: Atom,
  currentOrder: number,
  bonds: Bond[],
) {
  const remaining = (atom: Atom) =>
    (bondLimit(atom.s) ?? 0) - usedValence(bonds, atom.id) + currentOrder;
  // Wielokrotne wiązania z wodorem i fluorem nie należą do neutralnego modelu.
  const pairLimit = [first, second].some(
    (atom) => atom.s === "H" || atom.s === "F",
  )
    ? 1
    : 3;
  return Math.min(pairLimit, remaining(first), remaining(second));
}
