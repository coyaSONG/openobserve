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
import OIcon from "@/lib/core/Icon/OIcon.vue";
import OSwitch from "@/lib/forms/Switch/OSwitch.vue";
import OSelect from "@/lib/forms/Select/OSelect.vue";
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
  /** RUM events (action/view/error) with `relativeTime` — rendered as timeline markers. */
  events?: any[];
}>();

const { t } = useI18n();

// Skip gaps longer than this (ms) when "Skip inactivity" is on.
const SKIP_THRESHOLD_MS = 1500;
const SKIP_SECONDS = 10;
const speedOptions = [
  { label: "0.5x", value: 0.5 },
  { label: "1x", value: 1 },
  { label: "2x", value: 2 },
  { label: "4x", value: 4 },
  { label: "8x", value: 8 },
];

const timeline = computed(() => buildMobileTimeline(props.segments ?? []));

const playhead = ref(0); // ms offset from timeline.startTime
const playing = ref(false);
const speed = ref<number>(1);
const skipInactivity = ref(false);
const stageRef = ref<HTMLElement | null>(null);
const stageWidth = ref(0);

const currentTime = computed(() => timeline.value.startTime + playhead.value);
const viewport = computed(() => viewportAt(timeline.value.records, currentTime.value));
const currentWireframes = computed<Wireframe[]>(() =>
  wireframesAt(timeline.value.records, currentTime.value),
);
const hasReplay = computed(() => timeline.value.records.length > 0);
const progressPct = computed(() =>
  timeline.value.duration > 0 ? (playhead.value / timeline.value.duration) * 100 : 0,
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

function fmt(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function imageSrc(w: Wireframe): string | undefined {
  return w.base64 ? `data:image/png;base64,${w.base64}` : undefined;
}

// ---- event timeline markers (error highlight) ----------------------------
function markerLeftPct(event: any): number {
  const rel = Number(event?.relativeTime ?? 0);
  const pct = timeline.value.duration > 0 ? (rel / timeline.value.duration) * 100 : 0;
  return Math.max(0, Math.min(100, pct));
}
function markerColor(event: any): string {
  if (event?.frustration_types?.length) return "#fb923c"; // frustration
  if (event?.type === "error") return "#ef4444"; // error → highlighted red
  return "#14b8a6"; // action / view
}
function markerTooltip(event: any): string {
  const name = String(event?.name ?? event?.type ?? "");
  const label = name.length > 100 ? `${name.slice(0, 100)}…` : name;
  if (event?.frustration_types?.length) {
    return `⚠️ FRUSTRATION: ${event.frustration_types.join(", ")}\n${label}`;
  }
  return event?.type === "error" ? `⛔ ERROR: ${label}` : label;
}

// ---- playback loop -------------------------------------------------------
let rafId: number | null = null;
let lastTs = 0;

function nextRecordAfter(absTime: number): number | null {
  for (const r of timeline.value.records) {
    if (r.timestamp > absTime) return r.timestamp;
  }
  return null;
}

function tick(ts: number) {
  if (!playing.value) return;
  const delta = lastTs ? ts - lastTs : 0;
  lastTs = ts;
  playhead.value = Math.min(timeline.value.duration, playhead.value + delta * speed.value);

  if (skipInactivity.value) {
    const abs = timeline.value.startTime + playhead.value;
    const next = nextRecordAfter(abs);
    if (next != null && next - abs > SKIP_THRESHOLD_MS) {
      playhead.value = Math.min(timeline.value.duration, next - timeline.value.startTime);
    }
  }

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
function seekTo(ms: number) {
  playhead.value = Math.max(0, Math.min(timeline.value.duration, ms));
  lastTs = 0;
}
function skip(direction: "forward" | "backward") {
  seekTo(playhead.value + (direction === "forward" ? 1 : -1) * SKIP_SECONDS * 1000);
}
function onBarClick(e: MouseEvent) {
  const bar = e.currentTarget as HTMLElement;
  const rect = bar.getBoundingClientRect();
  const ratio = rect.width > 0 ? (e.clientX - rect.left) / rect.width : 0;
  seekTo(ratio * timeline.value.duration);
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

      <!-- Controls, matching the browser session player. -->
      <div class="oo-mobile-replay__controls-container">
        <div
          class="oo-mobile-replay__bar"
          data-test="rum-mobile-replay-playback-bar"
          @click="onBarClick"
        >
          <div class="oo-mobile-replay__bar-fill" :style="{ width: `${progressPct}%` }" />
          <div class="oo-mobile-replay__bar-cursor" :style="{ left: `${progressPct}%` }" />
          <div
            v-for="(event, i) in props.events ?? []"
            :key="event.id ?? i"
            data-test="rum-mobile-replay-event-marker"
            class="oo-mobile-replay__marker"
            :class="{ 'oo-mobile-replay__marker--frustration': event.frustration_types?.length }"
            :style="{ left: `${markerLeftPct(event)}%`, background: markerColor(event) }"
            :title="markerTooltip(event)"
          />
        </div>

        <div class="oo-mobile-replay__controls">
          <div class="oo-mobile-replay__controls-left">
            <OIcon
              name="replay-10"
              size="md"
              class="oo-mobile-replay__icon"
              :aria-label="t('rum.seek')"
              data-test="rum-mobile-replay-back-btn"
              @click="skip('backward')"
            />
            <OIcon
              :name="playing ? 'pause-circle-filled' : 'play-circle-filled'"
              size="lg"
              class="oo-mobile-replay__icon"
              :aria-label="playing ? t('common.pause') : t('common.play')"
              data-test="rum-mobile-replay-play-btn"
              @click="togglePlay"
            />
            <OIcon
              name="forward-10"
              size="md"
              class="oo-mobile-replay__icon"
              :aria-label="t('rum.seek')"
              data-test="rum-mobile-replay-forward-btn"
              @click="skip('forward')"
            />
            <span class="oo-mobile-replay__time" data-test="rum-mobile-replay-time">
              {{ fmt(playhead) }} / {{ fmt(timeline.duration) }}
            </span>
          </div>

          <div class="oo-mobile-replay__controls-right">
            <OSwitch
              v-model="skipInactivity"
              :label="t('rum.skipInactivity')"
              data-test="rum-mobile-replay-skip-inactive"
              class="oo-mobile-replay__switch"
            />
            <OSelect
              v-model="speed"
              :options="speedOptions"
              :searchable="false"
              data-test="rum-mobile-replay-speed-select"
            />
          </div>
        </div>
      </div>
    </template>
  </section>
</template>

<style scoped lang="scss">
.oo-mobile-replay {
  display: flex;
  flex-direction: column;
  height: 100%;

  &__stage {
    position: relative;
    flex: 1;
    min-height: 0;
    overflow: hidden;
    background: var(--o2-card-background);
    border-bottom: 1px solid var(--o2-border-color);
  }

  &__canvas {
    position: absolute;
    top: 0;
    left: 0;
    background: #ffffff;
  }

  &__controls-container {
    padding: 0.5rem 0.75rem 0.75rem;
  }

  &__bar {
    position: relative;
    width: 100%;
    height: 0.3125rem;
    margin: 0.5rem 0 0.75rem;
    background: var(--o2-border-color);
    cursor: pointer;
  }

  &__bar-fill {
    position: absolute;
    top: 0;
    left: 0;
    height: 100%;
    background: var(--o2-primary-color);
    transition: width 0.1s linear;
  }

  &__bar-cursor {
    position: absolute;
    bottom: -0.3125rem;
    width: 2px;
    height: 0.9375rem;
    margin-left: -1px;
    background: var(--o2-primary-color);
    transition: left 0.1s linear;
  }

  &__marker {
    position: absolute;
    bottom: -0.3125rem;
    width: 2px;
    height: 0.9375rem;
    margin-left: -1px;
    cursor: pointer;

    &--frustration {
      width: 3px;
      height: 1.125rem;
      box-shadow: 0 0 4px rgba(251, 146, 60, 0.6);
    }
  }

  &__controls {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  &__controls-left,
  &__controls-right {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  &__icon {
    cursor: pointer;
    color: var(--o2-text-body);

    &:hover {
      color: var(--o2-primary-color);
    }
  }

  &__time {
    margin-left: 0.5rem;
    color: var(--o2-text-body);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  &__switch {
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
