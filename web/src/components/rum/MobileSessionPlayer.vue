<!--
Copyright 2026 OpenObserve Inc.

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.

This program is distributed in the hope that it will be useful
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program.  If not, see <http://www.gnu.org/licenses/>.
-->
<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import OButton from "@/lib/core/Button/OButton.vue";
import OIcon from "@/lib/core/Icon/OIcon.vue";
import {
  buildMobileTimeline,
  wireframesAt,
  viewportAt,
  wireframeStyle,
  type MobileSegment,
  type Wireframe,
} from "@/composables/rum/useMobileSessionReplay";

const props = defineProps<{
  /** Parsed `_sessionreplay` segments (each the decoded wireframe segment JSON). */
  segments: MobileSegment[];
}>();

const { t } = useI18n();

const SPEEDS = [1, 2, 4, 8] as const;

const timeline = computed(() => buildMobileTimeline(props.segments ?? []));

const playhead = ref(0); // ms offset from timeline.startTime
const playing = ref(false);
const speed = ref<number>(1);
const stageRef = ref<HTMLElement | null>(null);
const stageWidth = ref(0);

const currentTime = computed(() => timeline.value.startTime + playhead.value);
const viewport = computed(() => viewportAt(timeline.value.records, currentTime.value));
const currentWireframes = computed<Wireframe[]>(() =>
  wireframesAt(timeline.value.records, currentTime.value),
);

// Scale the dp-based wireframe canvas to fit the available width.
const scale = computed(() =>
  viewport.value.width > 0 && stageWidth.value > 0
    ? stageWidth.value / viewport.value.width
    : 1,
);
const canvasStyle = computed(() => ({
  width: `${viewport.value.width}px`,
  height: `${viewport.value.height}px`,
  transform: `scale(${scale.value})`,
  "transform-origin": "top left",
}));

const hasReplay = computed(() => timeline.value.records.length > 0);

function fmt(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function imageSrc(w: Wireframe): string | undefined {
  return w.base64 ? `data:image/png;base64,${w.base64}` : undefined;
}

// ---- playback loop -------------------------------------------------------
let rafId: number | null = null;
let lastTs = 0;

function tick(ts: number) {
  if (!playing.value) return;
  const delta = lastTs ? ts - lastTs : 0;
  lastTs = ts;
  playhead.value = Math.min(timeline.value.duration, playhead.value + delta * speed.value);
  if (playhead.value >= timeline.value.duration) {
    playing.value = false;
    return;
  }
  rafId = requestAnimationFrame(tick);
}

function play() {
  if (!hasReplay.value) return;
  if (playhead.value >= timeline.value.duration) playhead.value = 0;
  playing.value = true;
  lastTs = 0;
  rafId = requestAnimationFrame(tick);
}
function pause() {
  playing.value = false;
  if (rafId != null) cancelAnimationFrame(rafId);
  rafId = null;
}
function togglePlay() {
  playing.value ? pause() : play();
}
function onSeek() {
  // Seeking while playing just moves the playhead; the loop continues from there.
  lastTs = 0;
}
function cycleSpeed() {
  const i = SPEEDS.indexOf(speed.value as (typeof SPEEDS)[number]);
  speed.value = SPEEDS[(i + 1) % SPEEDS.length];
}

// Measure the stage so we can scale to fit.
let resizeObserver: ResizeObserver | null = null;
watch(stageRef, (el) => {
  resizeObserver?.disconnect();
  if (el) {
    resizeObserver = new ResizeObserver(() => {
      stageWidth.value = el.clientWidth;
    });
    resizeObserver.observe(el);
    stageWidth.value = el.clientWidth;
  }
});

// Reset when a different session's segments load.
watch(
  () => props.segments,
  () => {
    pause();
    playhead.value = 0;
  },
);

onBeforeUnmount(() => {
  pause();
  resizeObserver?.disconnect();
});
</script>

<template>
  <section class="oo-mobile-replay" data-test="rum-mobile-replay-player">
    <div
      v-if="!hasReplay"
      class="oo-mobile-replay__empty"
      data-test="rum-mobile-replay-empty"
    >
      {{ t("rum.noSessionReplay") }}
    </div>

    <template v-else>
      <div ref="stageRef" class="oo-mobile-replay__stage">
        <div class="oo-mobile-replay__canvas" :style="canvasStyle">
          <template v-for="wf in currentWireframes" :key="wf.id">
            <img
              v-if="wf.type === 'image' && imageSrc(wf)"
              :style="wireframeStyle(wf)"
              :src="imageSrc(wf)"
              alt=""
            />
            <!-- text/placeholder text is rendered as a text node (never v-html). -->
            <div v-else :style="wireframeStyle(wf)">
              <template v-if="wf.type === 'text'">{{ wf.text }}</template>
              <template v-else-if="wf.type === 'placeholder'">{{ wf.label }}</template>
            </div>
          </template>
        </div>
      </div>

      <div class="oo-mobile-replay__controls">
        <OButton
          data-test="rum-mobile-replay-play-btn"
          :aria-label="playing ? t('common.pause') : t('common.play')"
          @click="togglePlay"
        >
          <OIcon :name="playing ? 'pause' : 'play-arrow'" size="sm" />
        </OButton>

        <input
          type="range"
          class="oo-mobile-replay__seek"
          data-test="rum-mobile-replay-seek"
          min="0"
          :max="timeline.duration"
          step="1"
          v-model.number="playhead"
          :aria-label="t('rum.seek')"
          @input="onSeek"
        />

        <small class="oo-mobile-replay__time" data-test="rum-mobile-replay-time">
          {{ fmt(playhead) }} / {{ fmt(timeline.duration) }}
        </small>

        <OButton
          data-test="rum-mobile-replay-speed-btn"
          :aria-label="t('rum.playbackSpeed')"
          @click="cycleSpeed"
        >
          {{ speed }}x
        </OButton>
      </div>
    </template>
  </section>
</template>

<style scoped lang="scss">
.oo-mobile-replay {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  height: 100%;

  &__stage {
    position: relative;
    flex: 1;
    min-height: 0;
    overflow: hidden;
    background: var(--o2-card-background);
    border: 1px solid var(--o2-border-color);
    border-radius: 0.5rem;
  }

  &__canvas {
    position: absolute;
    top: 0;
    left: 0;
    background: #ffffff;
  }

  &__controls {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.25rem 0.5rem;
  }

  &__seek {
    flex: 1;
    accent-color: var(--o2-primary-color);
  }

  &__time {
    color: var(--o2-text-caption);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  &__empty {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 100%;
    color: var(--o2-text-secondary);
  }
}
</style>
