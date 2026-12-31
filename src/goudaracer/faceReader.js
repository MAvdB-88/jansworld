/**
 * Reads the look on your face from the front camera, with MediaPipe's Face Landmarker. All of it happens on the
 * device: no picture is stored or sent anywhere, and the program and its model come from our own site. The camera
 * is only on between start() and stop().
 *
 * Keep @mediapipe/tasks-vision at 0.10.21: newer versions (1.x) send usage metrics to Google.
 */

import wasmLoaderPath from '../../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js?url';
import wasmBinaryPath from '../../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm?url';

const MODEL = `${import.meta.env.BASE_URL}goudaracer/face_landmarker.task`;
const LOOK_EVERY = 70; // milliseconds between two looks, so an iPad keeps drawing smoothly

let loading = null;
/** Loads the program (about 13 MB, once); asks for it again after a failure */
export function prepareFaceReader() {
  loading ||= import('@mediapipe/tasks-vision')
    .then(({ FaceLandmarker }) => FaceLandmarker.createFromOptions({ wasmLoaderPath, wasmBinaryPath }, {
      baseOptions: { modelAssetPath: MODEL, delegate: 'CPU' },
      runningMode: 'VIDEO',
      numFaces: 1,
      outputFaceBlendshapes: true
    }))
    .catch((err) => {
      loading = null;
      throw err;
    });
  return loading;
}

export class FaceReader {
  constructor(video) {
    this.video = video;
    this.stream = null;
    this.turn = 0; // counts starts and stops, so a slow start does not switch the camera on after a stop
    this.lastLook = 0;
  }

  /** Turns the camera on; true when it runs. Throws the error of the browser when the camera is not allowed */
  async start() {
    this.stop();
    const turn = this.turn;
    if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('No camera', 'NotFoundError');
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }
    });
    if (turn !== this.turn) {
      for (const track of stream.getTracks()) track.stop();
      return false;
    }
    this.stream = stream;
    this.video.srcObject = stream;
    await this.video.play();
    const landmarker = await prepareFaceReader();
    if (turn !== this.turn) return false;
    this.landmarker = landmarker;
    return true;
  }

  stop() {
    this.turn++;
    for (const track of this.stream?.getTracks() || []) track.stop();
    this.stream = null;
    this.landmarker = null;
    this.video.srcObject = null;
  }

  /** The face right now: { mouthSmileLeft: 0.8, ... }, null when there is none, undefined when it is too soon to look */
  look(now) {
    if (!this.landmarker || this.video.readyState < 2 || now - this.lastLook < LOOK_EVERY) return undefined;
    const shapes = this.landmarker.detectForVideo(this.video, now).faceBlendshapes[0];
    this.lastLook = performance.now(); // after looking, so a slow device gets time to draw as well
    return shapes ? Object.fromEntries(shapes.categories.map((c) => [c.categoryName, c.score])) : null;
  }
}
