// Stream the long track, decode only the short effects into memory.
export function createRideAudio() {
  const context = new AudioContext();
  const music = new Audio();
  music.loop = true;
  music.preload = "none";
  music.src = "/ride/audio/coastal.mp3";
  const backing = context.createGain();
  backing.gain.value = .25;
  context.createMediaElementSource(music).connect(backing).connect(context.destination);

  const buffers = new Map();
  const playing = new Map();
  const controller = new AbortController();
  for (const name of ["jump", "coin", "crash", "again"]) {
    fetch(`/ride/audio/${name}.mp3`, {signal: controller.signal})
      .then(response => response.arrayBuffer())
      .then(bytes => context.decodeAudioData(bytes))
      .then(buffer => buffers.set(name, buffer))
      .catch(() => {}); // Missing audio must not block a run.
  }

  function play(name) {
    const buffer = buffers.get(name);
    if (!buffer || document.hidden) return;
    playing.get(name)?.stop();
    const source = context.createBufferSource();
    source.buffer = buffer;
    const gain = context.createGain();
    gain.gain.value = name === "coin" ? .42 : .68;
    source.connect(gain).connect(context.destination);
    playing.set(name, source);
    source.onended = () => {
      if (playing.get(name) !== source) return;
      playing.delete(name);
      if (name === "crash") play("again");
    };
    source.start();
  }

  function stop() {
    music.pause();
    for (const source of playing.values()) source.stop();
    playing.clear();
  }
  function hide() {
    if (document.hidden) stop();
  }
  document.addEventListener("visibilitychange", hide);
  return {
    play, stop,
    resume(restart = false) {
      if (restart) {
        stop();
        music.currentTime = 0;
      }
      context.resume().catch(() => {});
      music.play().catch(() => {});
    },
    crash() {
      stop();
      play(buffers.has("crash") ? "crash" : "again");
    },
    dispose() {
      stop();
      document.removeEventListener("visibilitychange", hide);
      controller.abort();
      music.removeAttribute("src");
      music.load();
      context.close().catch(() => {});
    },
  };
}
