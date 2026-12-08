export function rockSaltSites(cells: number) {
  const sodium: [number, number, number][] = [];
  const chloride: [number, number, number][] = [];
  // Two sites per conventional cell edge, spaced at half the lattice constant.
  const side = cells * 2;
  for (let x = 0; x < side; x++) {
    for (let y = 0; y < side; y++) {
      for (let z = 0; z < side; z++) {
        const sites = (x + y + z) % 2 === 0 ? chloride : sodium;
        sites.push([x, y, z]);
      }
    }
  }
  return { sodium, chloride };
}
