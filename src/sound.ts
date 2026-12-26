import type { Sound } from './catalog';

let ctx: AudioContext | undefined;
let playing: AudioBufferSourceNode | undefined;
const buffers = new Map<Sound, Promise<AudioBuffer>>();
let pending = 0;

export function stopSound() {
  ++pending;
  playing?.stop();
  playing = undefined;
}

// Called inside the click that enables sound, including on mobile Safari.
export async function enableSound() {
  ctx ??= new AudioContext();
  if (ctx.state !== 'running') await ctx.resume();
}
export async function playSound(sound: Sound) {
  stopSound();
  const request = pending;
  await enableSound();
  const context = ctx!;
  let clip = buffers.get(sound);
  if (!clip) {
    clip = fetch('/sounds/' + sound + '.mp3')
      .then((r) => {
        if (!r.ok) throw new Error('Sound unavailable');
        return r.arrayBuffer();
      })
      .then((data) => context.decodeAudioData(data));
    buffers.set(sound, clip);
  }
  try {
    const data = await clip;
    if (pending !== request) return;
    const node = context.createBufferSource();
    node.buffer = data;
    const gain = context.createGain();
    gain.gain.value = 0.7;
    node.connect(gain).connect(context.destination);
    playing = node;
    node.onended = () => {
      node.disconnect();
      gain.disconnect();
      if (playing === node) playing = undefined;
    };
    node.start();
  } catch (e) {
    buffers.delete(sound);
    throw e;
  }
}
