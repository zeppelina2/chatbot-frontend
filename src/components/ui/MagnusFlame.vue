<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";

const canvas = ref<HTMLCanvasElement | null>(null);
const burning = ref(false);

// Один символ — один пиксель спрайта. Верхние строки оставлены для вспышки.
const flame = [
  ".......r.....",
  "......rr.....",
  ".....ror.....",
  ".....ror.....",
  "....roofr..r.",
  ".r..rooffr.r.",
  ".r.rooyofr.rr",
  ".rrfoyyyoorro",
  "rroofyyyofror",
  "roofywyyofoor",
  "rooyywwyyyoor",
  ".foyywwwyyof.",
  ".rfoywwwyofr.",
  "..rfoywyofr..",
  "....rrfrr....",
];
const palette: Record<string, string> = {
  r: "#c52c42", f: "#f44925", o: "#ff8125", y: "#ffcf45", w: "#fff9c2",
};

let timer: number | undefined;

const draw = (frame = 0, heat = 0) => {
  const ctx = canvas.value?.getContext("2d");

  if (!ctx) return;

  ctx.clearRect(0, 0, 19, 23);

  flame.forEach((row, y) => {
    const tip = (1 - y / 14) ** 2;
    const wave = frame * 0.83 + y * 0.59;
    const sway = Math.round(heat * tip * 2.3 * Math.sin(wave));
    const lift = Math.round(heat * tip * (3 + 1.6 * Math.cos(frame * 0.66)));
    const nextLift = Math.round(heat * ((13 - y) / 14) ** 2 * (3 + 1.6 * Math.cos(frame * 0.66)));

    for (const [x, pixel] of [...row].entries()) {
      if (pixel === ".") continue;
      const pulse = heat * (1 + Math.sin(wave + x * 0.48));
      let color = pixel;
      if (pixel === "o" && pulse > 1.28) color = "y";
      if (pixel === "y" && pulse > 1.6) color = "w";
      if (pixel === "r" && pulse > 0.68) color = "f";
      ctx.fillStyle = palette[color]!;
      ctx.fillRect(3 + x + sway, 6 + y - lift, 1, 1 + lift - nextLift);
    }
  });

  if (!heat) return;

  for (let i = 0; i < 6; i++) {
    const age = (frame + i * 5) % 13;
    const x = 9 + (i % 2 ? 1 : -1) * (4 + i % 3) + Math.round(Math.sin(age + i));
    ctx.globalAlpha = heat * (1 - age / 15);
    ctx.fillStyle = age < 6 ? "#ffdf65" : "#ff7527";
    ctx.fillRect(x, 13 - age, 1, 1);
  }

  ctx.globalAlpha = 1;
}

const ignis = () => {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  window.clearTimeout(timer);

  burning.value = true;

  const start = performance.now();

  const tick = () => {
    const elapsed = performance.now() - start;
    const remaining = 3000 - elapsed;

    if (remaining <= 0) {
      burning.value = false;
      draw();
      return;
    }

    draw(Math.floor(elapsed / 80), Math.min(1, (elapsed + 80) / 320, remaining / 560));
    timer = window.setTimeout(tick, Math.min(80, remaining));
  };

  tick();
};

onMounted(() => draw());
onBeforeUnmount(() => window.clearTimeout(timer));
</script>

<template>
  <button type="button" class="magnus-flame" :class="{ burning }"
    aria-label="Разжечь огонь Магнуса" @click="ignis">
    <canvas ref="canvas" width="19" height="23" aria-hidden="true"></canvas>
  </button>
</template>

<style scoped>
.magnus-flame {
  position: relative;
  flex: 0 0 38px;
  width: 38px;
  height: 38px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  cursor: pointer;
  background: var(--magnus-flame-background);
  box-shadow: inset 0 0 0 1px var(--magnus-flame-border), var(--avatar-main-shadow, 0 2px 5px #180f2333);
}
.magnus-flame:focus-visible {
  outline: 2px solid #f98a32;
  outline-offset: 3px;
}
canvas {
  position: absolute;
  left: 0;
  bottom: 0;
  width: 38px;
  height: 46px;
  pointer-events: none;
  image-rendering: pixelated;
  transition: filter 180ms;
}
.burning canvas {
  filter: drop-shadow(0 0 5px #ff6916b3);
}
.magnus-flame:active {
  box-shadow: inset 0 0 0 2px #ffce67;
}
</style>
