import * as THREE from 'three';
import type { Input } from './input';

/** Free-fly camera for exploring the map (replaced by the third-person camera in M3). */
export class DebugCamera {
  yaw: number;
  pitch: number;

  constructor(
    private readonly camera: THREE.PerspectiveCamera,
    position: THREE.Vector3,
    yaw: number,
    pitch: number,
  ) {
    this.yaw = yaw;
    this.pitch = pitch;
    camera.position.copy(position);
    camera.rotation.order = 'YXZ';
    this.apply();
  }

  update(dt: number, input: Input): void {
    const [dx, dy] = input.consumeLook();
    this.yaw -= dx * 0.0022;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * 0.0022, -1.5, 1.5);

    const speed = (input.isDown('ShiftLeft') ? 120 : 30) * dt;
    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(-forward.z, 0, forward.x).negate().multiplyScalar(-1);
    const move = new THREE.Vector3();
    if (input.isDown('KeyW')) move.add(forward);
    if (input.isDown('KeyS')) move.sub(forward);
    if (input.isDown('KeyD')) move.add(right);
    if (input.isDown('KeyA')) move.sub(right);
    if (input.isDown('KeyE')) move.y += 1;
    if (input.isDown('KeyQ')) move.y -= 1;
    if (move.lengthSq() > 0) this.camera.position.addScaledVector(move.normalize(), speed);
    this.camera.position.y = Math.max(1.5, this.camera.position.y);
    this.apply();
  }

  private apply(): void {
    this.camera.rotation.set(this.pitch, this.yaw, 0);
  }
}
