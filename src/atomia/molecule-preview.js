import {
  AmbientLight,
  Box3,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  SphereGeometry,
  Vector3,
  WebGLRenderer,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { rockSaltSites } from "./rock-salt";

const colors = {
  H: 0xf2f2f2,
  C: 0x394252,
  N: 0x3477ed,
  O: 0xe94c49,
  F: 0x91ce50,
  Cl: 0x39aa70,
  S: 0xe6b42f,
  P: 0xf37c39,
  Fe: 0xa8684e,
};
const radius = {
  H: 0.11,
  C: 0.22,
  N: 0.22,
  O: 0.21,
  F: 0.21,
  Cl: 0.24,
  S: 0.25,
  P: 0.25,
};

export class MoleculePreview {
  /** @param {HTMLElement} host */
  constructor(host) {
    this.host = host;
    this.scene = new Scene();
    this.scene.background = new Color(0xf5f8f6);
    this.model = new Group();
    this.camera = new PerspectiveCamera(38, 1, 0.01, 1000);
    this.renderer = new WebGLRenderer({ antialias: true });
    const surface = this.renderer.domElement;
    surface.tabIndex = 0;
    surface.setAttribute("aria-label", "Podgląd cząsteczki 3D");
    host.append(surface);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.controls = new OrbitControls(this.camera, surface);
    this.controls.listenToKeyEvents(surface);
    this.controls.addEventListener("change", () => this.draw());
    const light = new DirectionalLight(0xffffff, 3);
    light.position.set(3, 5, 6);
    this.scene.add(this.model, light, new AmbientLight(0xffffff, 1.3));
    this.sphere = new SphereGeometry(1, 32, 20);
    this.rod = new CylinderGeometry(1, 1, 1, 18);
    this.axis = new Vector3(0, 1, 0);
    this.materials = new Map();
    new ResizeObserver(() => this.resize()).observe(host);
    surface.addEventListener("webglcontextrestored", () => this.draw());
  }

  resize() {
    const { clientWidth: width, clientHeight: height } = this.host;
    if (!width || !height) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.draw();
  }

  draw() {
    if (this.host.clientWidth && this.host.clientHeight) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  material(color) {
    if (!this.materials.has(color)) {
      this.materials.set(
        color,
        new MeshStandardMaterial({ color, roughness: 0.55 }),
      );
    }
    return this.materials.get(color);
  }

  clearModel() {
    for (const mesh of this.model.children) {
      if (mesh instanceof InstancedMesh) mesh.dispose();
    }
    this.model.clear();
  }

  /** @param {number} cells */
  showRockSalt(cells) {
    this.resize();
    const signature = `rock-salt:${cells}`;
    if (signature === this.signature) return;
    this.signature = signature;
    this.clearModel();
    this.renderer.domElement.setAttribute("aria-label", "Sieć krystaliczna NaCl w 3D");
    const { sodium, chloride } = rockSaltSites(cells);
    const ions = [
      { sites: sodium, color: 0x883dcb, radius: 0.36 },
      { sites: chloride, color: 0x36bc35, radius: 0.64 },
    ];
    for (const { sites, color, radius } of ions) {
      const spheres = new InstancedMesh(this.sphere, this.material(color), sites.length);
      const matrix = new Matrix4().makeScale(radius, radius, radius);
      sites.forEach(([x, y, z], index) => {
        spheres.setMatrixAt(index, matrix.setPosition(x, y, z));
      });
      spheres.instanceMatrix.needsUpdate = true;
      this.model.add(spheres);
    }
    this.fit();
  }

  /** @param {import("./molecule").Atom[]} atoms
   * @param {import("./molecule").Bond[]} bonds
   * @param {Map<number, [number, number, number]>} coordinates */
  show(atoms, bonds, coordinates) {
    this.resize();
    const signature = JSON.stringify([
      atoms.map(({ id, s }) => [id, s]),
      bonds,
      [...coordinates],
    ]);
    if (signature === this.signature) return;
    this.signature = signature;
    this.clearModel();
    this.renderer.domElement.setAttribute("aria-label", "Podgląd cząsteczki 3D");
    const positions = new Map();
    for (const atom of atoms) {
      const point = coordinates.get(atom.id);
      if (!point) continue;
      const position = new Vector3(...point);
      positions.set(atom.id, position);
      const sphere = new Mesh(
        this.sphere,
        this.material(colors[atom.s] ?? 0xa7b9b1),
      );
      sphere.position.copy(position);
      sphere.scale.setScalar(radius[atom.s] ?? 0.23);
      this.model.add(sphere);
    }
    for (const bond of bonds) {
      const start = positions.get(bond.a);
      const end = positions.get(bond.b);
      if (!start || !end) continue;
      const direction = end.clone().sub(start);
      const length = direction.length();
      if (length < 0.001) continue;
      direction.normalize();
      const perpendicular = new Vector3()
        .crossVectors(
          direction,
          Math.abs(direction.y) > 0.9 ? new Vector3(1, 0, 0) : this.axis,
        )
        .normalize();
      const count = Math.ceil(bond.n);
      for (let index = 0; index < count; index++) {
        const rod = new Mesh(this.rod, this.material(0x82948b));
        const fraction = bond.n === 1.5 && index === 1 ? 0.55 : 1;
        rod.scale.set(0.054, length * fraction, 0.054);
        rod.quaternion.setFromUnitVectors(this.axis, direction);
        rod.position
          .copy(start)
          .lerp(end, 0.5)
          .addScaledVector(perpendicular, (index - (count - 1) / 2) * 0.13);
        this.model.add(rod);
      }
    }
    this.fit();
  }

  zoom(factor) {
    const offset = this.camera.position.clone().sub(this.controls.target);
    offset.setLength(
      Math.min(
        this.controls.maxDistance,
        Math.max(this.controls.minDistance, offset.length() / factor),
      ),
    );
    this.camera.position.copy(this.controls.target).add(offset);
    this.controls.update();
    this.draw();
  }

  fit() {
    const box = new Box3().setFromObject(this.model);
    if (box.isEmpty()) return;
    const center = box.getCenter(new Vector3());
    const radius = box.getSize(new Vector3()).length() / 2;
    const vertical = (this.camera.fov * Math.PI) / 360;
    const angle = Math.min(
      vertical,
      Math.atan(Math.tan(vertical) * this.camera.aspect),
    );
    const distance = (radius / Math.sin(angle)) * 1.1;
    this.controls.target.copy(center);
    this.controls.minDistance = radius * 0.35;
    this.controls.maxDistance = distance * 10;
    this.camera.position
      .copy(center)
      .add(new Vector3(0.45, 0.32, 1).setLength(distance));
    this.controls.update();
    this.draw();
  }
}
