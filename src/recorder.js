// Records the microphone. Nothing leaves the device.
import { MAX_SECONDS, mixToMono } from './audio.js';

// "kind" is one of: unsupported, blocked, missing, failed.
export class RecorderError extends Error {
  constructor(kind) { super(kind); this.kind = kind; }
}

// Starts to record. "name" is the name of the microphone. "done" gives { samples, sampleRate } after stop(), or after MAX_SECONDS.
// onLevel(seconds, level) gives the loudness from 0 to 1 on each frame.
export async function startRecording(ctx, onLevel) {
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new RecorderError('unsupported');
  let stream;
  try {
    // Automatic gain makes each word equally loud, which flattens the waveform.
    stream = await navigator.mediaDevices.getUserMedia({ audio: { autoGainControl: false, echoCancellation: false, noiseSuppression: true } });
  } catch (e) {
    if (e.name === 'NotAllowedError' || e.name === 'SecurityError') throw new RecorderError('blocked');
    if (e.name === 'NotFoundError') throw new RecorderError('missing');
    throw new RecorderError('failed');
  }

  let source;
  let frame;
  let timer;
  const release = () => {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    source?.disconnect();
    stream.getTracks().forEach((t) => t.stop());
  };

  try {
    const recorder = new MediaRecorder(stream);
    const chunks = [];
    recorder.addEventListener('dataavailable', (e) => { if (e.data.size) chunks.push(e.data); });
    const stopped = new Promise((resolve, reject) => {
      recorder.addEventListener('stop', resolve);
      recorder.addEventListener('error', () => reject(new RecorderError('failed')));
    });

    await ctx.resume();
    source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    source.connect(analyser);
    const wave = new Float32Array(analyser.fftSize);
    const stop = () => { if (recorder.state !== 'inactive') recorder.stop(); };

    recorder.start();
    const began = performance.now();
    timer = setTimeout(stop, MAX_SECONDS * 1000);
    const tick = () => {
      analyser.getFloatTimeDomainData(wave);
      const rms = Math.sqrt(wave.reduce((sum, v) => sum + v * v, 0) / wave.length);
      onLevel(Math.min(MAX_SECONDS, (performance.now() - began) / 1000), Math.min(1, rms * 4));
      frame = requestAnimationFrame(tick);
    };
    tick();

    const done = stopped.then(async () => {
      release();
      const audio = await ctx.decodeAudioData(await new Blob(chunks, { type: recorder.mimeType }).arrayBuffer());
      const channels = Array.from({ length: audio.numberOfChannels }, (_, i) => audio.getChannelData(i));
      const samples = mixToMono(channels).slice(0, MAX_SECONDS * audio.sampleRate);
      return { samples, sampleRate: audio.sampleRate };
    }).catch(() => { release(); throw new RecorderError('failed'); });

    const name = stream.getAudioTracks()[0].label || 'your microphone';
    return { stop, done, name };
  } catch {
    release();
    throw new RecorderError('failed');
  }
}
