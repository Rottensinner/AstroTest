export const knownMolecules: Readonly<
  Partial<Record<string, readonly [string, string, string]>>
> = {
  C2H6O: [
    "Etanol",
    "Grupa hydroksylowa na końcu dwuwęglowego łańcucha.",
    "C-C:1 C-H:1 C-H:1 C-H:1 C-H:1 C-H:1 C-O:1 H-O:1",
  ],
  O2S: [
    "Dwutlenek siarki",
    "Dwa atomy tlenu przy atomie siarki.",
    "O-S:2 O-S:2",
  ],
  FH: ["Fluorowodór", "Pojedyncze wiązanie H–F.", "F-H:1"],
  BF3: [
    "Trifluorek boru",
    "Trzy atomy fluoru przy atomie boru.",
    "B-F:1 B-F:1 B-F:1",
  ],
  F6S: [
    "Heksafluorek siarki",
    "Sześć atomów fluoru przy atomie siarki.",
    "F-S:1 F-S:1 F-S:1 F-S:1 F-S:1 F-S:1",
  ],
  H2O: [
    "Woda",
    "Dwa pojedyncze wiązania między tlenem a wodorem.",
    "H-O:1 H-O:1",
  ],
  O2: ["Tlen", "Dwa atomy tlenu połączone wiązaniem podwójnym.", "O-O:2"],
  CO2: [
    "Dwutlenek węgla",
    "Węgiel połączony z tlenem dwoma wiązaniami podwójnymi.",
    "C-O:2 C-O:2",
  ],
  C2H6: [
    "Etan",
    "Dwa atomy węgla połączone pojedynczym wiązaniem, z trzema atomami wodoru przy każdym.",
    "C-C:1 C-H:1 C-H:1 C-H:1 C-H:1 C-H:1 C-H:1",
  ],
  C3H8: [
    "Propan",
    "Prosty łańcuch trzech atomów węgla z ośmioma atomami wodoru.",
    "C-C:1 C-C:1 C-H:1 C-H:1 C-H:1 C-H:1 C-H:1 C-H:1 C-H:1 C-H:1",
  ],
  C2H4: [
    "Eten",
    "Dwa atomy węgla łączy wiązanie podwójne.",
    "C-C:2 C-H:1 C-H:1 C-H:1 C-H:1",
  ],
  C2H2: [
    "Etyn",
    "Dwa atomy węgla łączy wiązanie potrójne.",
    "C-C:3 C-H:1 C-H:1",
  ],
  CH4: [
    "Metan",
    "Węgiel połączony z czterema atomami wodoru.",
    "C-H:1 C-H:1 C-H:1 C-H:1",
  ],
  H2: ["Wodór", "Dwa atomy wodoru połączone wiązaniem pojedynczym.", "H-H:1"],
  N2: ["Azot", "Dwa atomy azotu połączone wiązaniem potrójnym.", "N-N:3"],
  H3N: [
    "Amoniak",
    "Azot połączony z trzema atomami wodoru.",
    "H-N:1 H-N:1 H-N:1",
  ],
  ClH: [
    "Chlorowodór",
    "Wodór połączony z chlorem wiązaniem pojedynczym.",
    "Cl-H:1",
  ],
  H2O2: [
    "Nadtlenek wodoru",
    "Dwa połączone atomy tlenu, każdy związany z wodorem.",
    "H-O:1 H-O:1 O-O:1",
  ],
};
