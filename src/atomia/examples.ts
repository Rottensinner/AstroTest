type Example = {
  formula: string;
  name: string;
  atoms: string;
  links?: readonly (readonly [number, number, number?])[];
  charges?: readonly number[];
  note?: string;
  positions?: readonly (readonly [number, number])[];
};

const example = (
  formula: string,
  name: string,
  atoms: string,
  links: Example["links"],
  note?: string,
): Example => ({ formula, name, atoms, links, note });

const ionic = (
  formula: string,
  name: string,
  atoms: string,
  charges: number[],
  links: Example["links"] = [],
): Example => ({
  formula,
  name,
  atoms,
  charges,
  links,
  note: "Jony jednostki formalnej. Położenie na planszy jest umowne.",
});

const aminoAcid = (
  formula: string,
  name: string,
  side: "H" | "CH3" | "CH2OH",
): Example => {
  const links: [number, number, number?][] = [
    [0, 1],
    [0, 2],
    [2, 3, 2],
    [2, 4],
    [4, 5],
    [1, 6],
    [1, 7],
    [0, 8],
    [0, 9],
  ];
  const positions: [number, number][] = [
    [0, 0],
    [-1, 0],
    [0.55, -0.87],
    [1.55, -0.87],
    [0, -1.74],
    [-0.65, -2.14],
    [-1.55, -0.65],
    [-1.55, 0.65],
    [0.55, 0.87],
    [-0.38, 0.7],
  ];
  let atoms = "C N C O O H H H " + (side === "H" ? "H H" : "C H H H H");
  if (side !== "H") {
    links.push([8, 10], [8, 11], [8, 12]);
    positions.push([0.1, 1.66], [0.9, 1.62], [1.55, 0.87]);
  }
  if (side === "CH2OH") {
    atoms = atoms.slice(0, -1) + "O H";
    links.push([12, 13]);
    positions.push([2.12, 1.48]);
  }
  return {
    formula,
    name,
    atoms,
    links,
    positions,
    note: "Szkolny schemat formy neutralnej.",
  };
};

export const exampleGroups: Record<string, Example[]> = {
  "Pierwiastki i woda": [
    example("H₂", "Wodór", "H H", [[0, 1]]),
    example("N₂", "Azot", "N N", [[0, 1, 3]]),
    example("O₂", "Tlen", "O O", [[0, 1, 2]]),
    example("Cl₂", "Chlor", "Cl Cl", [[0, 1]]),
    example("H₂O", "Woda", "H O H", [
      [0, 1],
      [1, 2],
    ]),
  ],
  Tlenki: [
    example("CO₂", "Tlenek węgla(IV)", "O C O", [
      [0, 1, 2],
      [1, 2, 2],
    ]),
    example(
      "SO₂",
      "Tlenek siarki(IV)",
      "O S O",
      [
        [0, 1, 2],
        [1, 2, 2],
      ],
      "Uproszczony wzór strukturalny.",
    ),
    example(
      "FeO",
      "Tlenek żelaza(II)",
      "Fe O",
      [[0, 1, 2]],
      "Szkolny schemat składu ciała stałego.",
    ),
    example(
      "Fe₂O₃",
      "Tlenek żelaza(III)",
      "O Fe O Fe O",
      [
        [0, 1, 2],
        [1, 2],
        [2, 3],
        [3, 4, 2],
      ],
      "Szkolny schemat składu ciała stałego.",
    ),
    ionic("CaO", "Tlenek wapnia", "Ca O", [2, -2]),
    ionic("Al₂O₃", "Tlenek glinu", "Al Al O O O", [3, 3, -2, -2, -2]),
  ],
  Aminokwasy: [
    aminoAcid("C₂H₅NO₂", "Glicyna", "H"),
    aminoAcid("C₃H₇NO₂", "Alanina", "CH3"),
    aminoAcid("C₃H₇NO₃", "Seryna", "CH2OH"),
  ],
  Kwasy: [
    example(
      "HCl",
      "Kwas chlorowodorowy (solny)",
      "H Cl",
      [[0, 1]],
      "Schemat pokazuje cząsteczkę chlorowodoru. Kwas solny to jego roztwór wodny.",
    ),
    example(
      "H₂S",
      "Kwas siarkowodorowy",
      "H S H",
      [
        [0, 1],
        [1, 2],
      ],
      "Schemat pokazuje cząsteczkę siarkowodoru.",
    ),
    {
      ...example(
        "HNO₃",
        "Kwas azotowy(V)",
        "H O N O O",
        [
          [0, 1],
          [1, 2],
          [2, 3, 2],
          [2, 4],
        ],
        "Jedna z form rezonansowych.",
      ),
      charges: [0, 0, 1, 0, -1],
    },
    example("H₂SO₃", "Kwas siarkowy(IV)", "S O O O H H", [
      [0, 1, 2],
      [0, 2],
      [0, 3],
      [2, 4],
      [3, 5],
    ]),
    example("H₂SO₄", "Kwas siarkowy(VI)", "S O O O O H H", [
      [0, 1, 2],
      [0, 2, 2],
      [0, 3],
      [0, 4],
      [3, 5],
      [4, 6],
    ]),
    example("H₂CO₃", "Kwas węglowy", "C O O O H H", [
      [0, 1, 2],
      [0, 2],
      [0, 3],
      [2, 4],
      [3, 5],
    ]),
    example("H₃PO₄", "Kwas fosforowy(V)", "P O O O O H H H", [
      [0, 1, 2],
      [0, 2],
      [0, 3],
      [0, 4],
      [2, 5],
      [3, 6],
      [4, 7],
    ]),
  ],
  Wodorotlenki: [
    ionic("NaOH", "Wodorotlenek sodu", "Na O H", [1, -1, 0], [[1, 2]]),
    ionic("KOH", "Wodorotlenek potasu", "K O H", [1, -1, 0], [[1, 2]]),
    ionic(
      "Ca(OH)₂",
      "Wodorotlenek wapnia",
      "Ca O H O H",
      [2, -1, 0, -1, 0],
      [
        [1, 2],
        [3, 4],
      ],
    ),
    ionic(
      "Al(OH)₃",
      "Wodorotlenek glinu",
      "Al O H O H O H",
      [3, -1, 0, -1, 0, -1, 0],
      [
        [1, 2],
        [3, 4],
        [5, 6],
      ],
    ),
    ionic(
      "Cu(OH)₂",
      "Wodorotlenek miedzi(II)",
      "Cu O H O H",
      [2, -1, 0, -1, 0],
      [
        [1, 2],
        [3, 4],
      ],
    ),
  ],
  Sole: [
    ionic("NaCl", "Chlorek sodu", "Na Cl", [1, -1]),
    ionic("NaF", "Fluorek sodu", "Na F", [1, -1]),
    ionic("CaF₂", "Fluorek wapnia", "Ca F F", [2, -1, -1]),
    ionic("KBr", "Bromek potasu", "K Br", [1, -1]),
  ],
  Węglowodory: [
    example("CH₄", "Metan", "C H H H H", [
      [0, 1],
      [0, 2],
      [0, 3],
      [0, 4],
    ]),
    example("C₂H₆", "Etan", "C C H H H H H H", [
      [0, 1],
      [0, 2],
      [0, 3],
      [0, 4],
      [1, 5],
      [1, 6],
      [1, 7],
    ]),
    example("C₂H₄", "Eten", "C C H H H H", [
      [0, 1, 2],
      [0, 2],
      [0, 3],
      [1, 4],
      [1, 5],
    ]),
    example("C₂H₂", "Etyn", "H C C H", [
      [0, 1],
      [1, 2, 3],
      [2, 3],
    ]),
  ],
  "Alkohole i kwasy karboksylowe": [
    example("CH₃OH", "Metanol", "C O H H H H", [
      [0, 1],
      [0, 2],
      [0, 3],
      [0, 4],
      [1, 5],
    ]),
    example("C₂H₅OH", "Etanol", "C C O H H H H H H", [
      [0, 1],
      [1, 2],
      [0, 3],
      [0, 4],
      [0, 5],
      [1, 6],
      [1, 7],
      [2, 8],
    ]),
    example("HCOOH", "Kwas metanowy (mrówkowy)", "C O O H H", [
      [0, 1, 2],
      [0, 2],
      [0, 3],
      [2, 4],
    ]),
    example("CH₃COOH", "Kwas etanowy (octowy)", "C C O O H H H H", [
      [0, 1],
      [1, 2, 2],
      [1, 3],
      [0, 4],
      [0, 5],
      [0, 6],
      [3, 7],
    ]),
  ],
};

export const examples = Object.values(exampleGroups).flat();
