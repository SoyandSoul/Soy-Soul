// Fisch-KI: das neuronale Netz läuft in einem eigenen Hintergrund-Prozess, damit die Seite bedienbar bleibt.
import * as ort from './ort.wasm.min.mjs';
ort.env.wasm.wasmPaths = new URL('.', import.meta.url).href; ort.env.wasm.numThreads = 1; ort.env.logLevel = 'error';
let s = null;
onmessage = async ({ data: { id, model, x, N } }) => {
  try {
    if (model) { s = await ort.InferenceSession.create(new Uint8Array(model), { executionProviders: ['wasm'], graphOptimizationLevel: 'all' }); return postMessage({ id }); }
    const a = new Float32Array((await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, N, N]) }))[s.outputNames[0]].data); postMessage({ id, a }, [a.buffer]);
  } catch (e) { postMessage({ id, err: String(e && e.message || e) }); }
};
