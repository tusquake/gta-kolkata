import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { AssetLoader, isGlb } from './assetLoader';

/** Builds a minimal valid GLB in memory: one triangle (3 x vec3 float positions). */
function triangleGlb(): ArrayBuffer {
  const bin = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]);
  const json = {
    asset: { version: '2.0' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name: 'tri' }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: 3,
        type: 'VEC3',
        min: [0, 0, 0],
        max: [1, 1, 0],
      },
    ],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: bin.byteLength }],
    buffers: [{ byteLength: bin.byteLength }],
  };
  let jsonText = JSON.stringify(json);
  while (jsonText.length % 4) jsonText += ' ';
  const jsonBytes = new TextEncoder().encode(jsonText);
  const total = 12 + 8 + jsonBytes.byteLength + 8 + bin.byteLength;
  const out = new ArrayBuffer(total);
  const dv = new DataView(out);
  dv.setUint32(0, 0x46546c67, true);
  dv.setUint32(4, 2, true);
  dv.setUint32(8, total, true);
  dv.setUint32(12, jsonBytes.byteLength, true);
  dv.setUint32(16, 0x4e4f534a, true); // JSON
  new Uint8Array(out, 20, jsonBytes.byteLength).set(jsonBytes);
  const o = 20 + jsonBytes.byteLength;
  dv.setUint32(o, bin.byteLength, true);
  dv.setUint32(o + 4, 0x004e4942, true); // BIN
  new Uint8Array(out, o + 8, bin.byteLength).set(new Uint8Array(bin.buffer));
  return out;
}

const response = (body: ArrayBuffer | string, status: number, type: string): Response =>
  new Response(body, { status, headers: { 'content-type': type } });

const fallbackObj = () => new THREE.Group();

describe('AssetLoader', () => {
  it('recognises a GLB header', () => {
    expect(isGlb(triangleGlb())).toBe(true);
    expect(isGlb(new TextEncoder().encode('<!doctype html>').buffer as ArrayBuffer)).toBe(false);
  });

  it('parses a tiny in-memory GLB', async () => {
    const loader = new AssetLoader({
      fetchFn: (async () => response('', 404, '')) as typeof fetch,
    });
    const obj = await loader.parse(triangleGlb());
    let meshes = 0;
    obj.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        meshes++;
        expect(o.geometry.getAttribute('position').count).toBe(3);
        expect(o.castShadow).toBe(true);
      }
    });
    expect(meshes).toBe(1);
  });

  it('loads /models/<name>.glb through fetch', async () => {
    let asked = '';
    const loader = new AssetLoader({
      fetchFn: (async (u: string) => {
        asked = u;
        return response(triangleGlb(), 200, 'model/gltf-binary');
      }) as unknown as typeof fetch,
    });
    const r = await loader.loadModel('taxi', fallbackObj);
    expect(asked).toBe('/models/taxi.glb');
    expect(r.fromFile).toBe(true);
  });

  it('falls back on 404', async () => {
    const loader = new AssetLoader({
      fetchFn: (async () => response('nope', 404, 'text/plain')) as typeof fetch,
    });
    const r = await loader.loadModel('taxi', fallbackObj);
    expect(r.fromFile).toBe(false);
    expect(r.reason).toContain('404');
  });

  it('falls back when the dev server answers with index.html', async () => {
    const loader = new AssetLoader({
      fetchFn: (async () =>
        response('<!doctype html><html></html>', 200, 'text/html')) as typeof fetch,
    });
    const r = await loader.loadModel('bus', fallbackObj);
    expect(r.fromFile).toBe(false);
    expect(r.reason).toContain('HTML');
  });

  it('falls back when the body is not a GLB, or fetch throws', async () => {
    const bad = new AssetLoader({
      fetchFn: (async () => response('hello', 200, 'application/octet-stream')) as typeof fetch,
    });
    expect((await bad.loadModel('x', fallbackObj)).fromFile).toBe(false);
    const boom = new AssetLoader({
      fetchFn: (async () => {
        throw new Error('offline');
      }) as typeof fetch,
    });
    const r = await boom.loadModel('x', fallbackObj);
    expect(r.fromFile).toBe(false);
    expect(r.reason).toBe('offline');
  });
});
