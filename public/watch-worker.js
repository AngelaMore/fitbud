// Finds the body in a camera picture, away from the page so that the clock and the drawings never wait for it.
// Everything it needs is in vendor/pose, and nothing it sees leaves this file except the points: 33 joints as [x, y, z, how sure].
self.exports = {}; importScripts('/vendor/pose/vision.js');
{ // the library fills the outer scope with short names, so ours stay in here
const at = '/vendor/pose/'; let finder = null, last = 0, blind = 0;
const flat = (list, sure) => list.map((p, i) => [p.x, p.y, p.z, sure[i].visibility ?? 1]);
const ready = self.exports.PoseLandmarker.createFromOptions({ wasmLoaderPath: at + 'vision_wasm_internal.js', wasmBinaryPath: at + 'vision_wasm_internal.wasm' },
  { baseOptions: { modelAssetPath: at + 'pose_lite.task', delegate: 'CPU' }, runningMode: 'VIDEO', numPoses: 1 });
ready.then(f => { finder = f; postMessage({ t: 'ready' }); }, e => postMessage({ t: 'failed', why: String(e?.message ?? e) }));
onmessage = ({ data: { frame, now } }) => {
  let body = null;
  try { last = Math.max(last + 1, now); const r = finder.detectForVideo(frame, last), p = r.landmarks[0]; if (p) body = { flat: flat(p, p), real: flat(r.worldLandmarks[0], p), wide: frame.width / frame.height }; }
  catch (e) { console.warn('Josh lost sight of you:', e?.message); }
  frame.close(); postMessage({ t: 'body', body, now });
  // It follows whatever it found first. If that has hardly looked like a body for a few seconds, it may be a chair, so it searches afresh.
  blind = body && [11, 12, 23, 24, 25, 26, 27, 28].filter(i => body.flat[i][3] > 0.5).length < 5 ? blind + 1 : 0;
  if (blind > 35) { blind = 0; finder.setOptions({ numPoses: 1 }).catch(() => {}); }
};
}
