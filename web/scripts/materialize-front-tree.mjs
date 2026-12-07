// Extract only the user-provided, SHA256-verified GLB. Never execute ZIP scripts.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { unzipSync } from 'three/examples/jsm/libs/fflate.module.js';

const source = new URL('../asset-sources/lembah-asri-patch-pohon-depan-rumah.zip', import.meta.url);
const target = new URL('../public/models/environment/pohon_besar_depan_rumah.glb', import.meta.url);
const expected = '91c4a08bc22694e3afaf069a1c235ec13d5723e879a1cc3c489d387f7af20bfd';
const files = unzipSync(new Uint8Array(readFileSync(source)), { filter: entry => entry.name === 'pohon_besar_depan_rumah.glb' });
const glb = files['pohon_besar_depan_rumah.glb'];
if (!glb || createHash('sha256').update(glb).digest('hex') !== expected) throw new Error('Front tree GLB missing or checksum mismatch');
const view = new DataView(glb.buffer, glb.byteOffset, glb.byteLength);
if (view.getUint32(0,true)!==0x46546c67 || view.getUint32(4,true)!==2 || view.getUint32(8,true)!==glb.length) throw new Error('Invalid GLB header');
mkdirSync(new URL('.', target), { recursive:true });
writeFileSync(target, glb);
console.log('Verified front courtyard tree:', glb.length, 'bytes');
