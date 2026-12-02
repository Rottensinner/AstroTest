import { test } from "node:test";
import assert from "node:assert/strict";
import {
  moleculeGeometry,
  projectGeometry,
  tetrahedralDiagram,
} from "../src/atomia/geometry.ts";
import { ionicNotation } from "../src/atomia/ions.ts";

const atoms = ["O", "H", "H"].map((s, id) => ({ s, id, x: 0, y: 0 }));
const bonds = [
  { a: 0, b: 1, n: 1 },
  { a: 0, b: 2, n: 1 },
];

test("the planar water layout preserves its reference angle in screen pixels", () => {
  const shape = moleculeGeometry(atoms, bonds);
  for (const [width, height] of [
    [320, 600],
    [1000, 490],
  ]) {
    const points = projectGeometry(shape.coordinates, width, height, 0, 0);
    const vectors = [1, 2].map((id) => {
      const p = points.get(id);
      return [((p.x - 50) * width) / 100, ((p.y - 50) * height) / 100];
    });
    const [a, b] = vectors;
    const angle = Math.acos(
      (a[0] * b[0] + a[1] * b[1]) / (Math.hypot(...a) * Math.hypot(...b)),
    );
    assert.ok(Math.abs((angle * 180) / Math.PI - 104.5) < 1e-8);
  }
});
test("ionic notation requires explicit charges and counts repeated ions", () => {
  assert.equal(ionicNotation([{ s: "Ca" }]), null);
  assert.equal(
    ionicNotation([
      { s: "Ca", charge: 2 },
      { s: "Cl", charge: -1 },
      { s: "Cl", charge: -1 },
    ]),
    "Ca²⁺ + 2 Cl⁻",
  );
  assert.equal(ionicNotation([{ s: "Na", charge: -1 }]), null);
});
test("AX4 diagram distinguishes four sites and both out-of-plane directions", () => {
  const pts = tetrahedralDiagram(12, [27, 9, 40, 2], 800, 600);
  assert.equal(
    new Set([...pts.values()].map((p) => [p.x, p.y].join(","))).size,
    5,
  );
  assert.deepEqual(
    [...pts.values()].map((p) => p.depth).sort(),
    [-1, 0, 0, 0, 1],
  );
});

import {
  solidFormula,
  oxideLinkProblem,
  isSolidPair,
} from "../src/atomia/iron-oxides.ts";
test("iron oxides use connected stoichiometry and reject mixed bond models", () => {
  for (const [fe, o, formula] of [
    [1, 1, "FeO"],
    [4, 6, "Fe₂O₃"],
    [3, 4, "Fe₃O₄"],
  ])
    assert.equal(solidFormula(fe, o).formula, formula);
  assert.equal(solidFormula(1, 2), undefined);
  const fe = { id: 1, s: "Fe" },
    o = { id: 2, s: "O" };
  assert.ok(isSolidPair(o, fe));
  assert.equal(oxideLinkProblem(o, fe, []), null);
  assert.ok(oxideLinkProblem(o, fe, [{ a: 2, b: 3, n: 1 }]));
  assert.ok(
    oxideLinkProblem(o, { id: 5, s: "H" }, [{ a: 1, b: 2, n: 1, oxide: true }]),
  );
});
