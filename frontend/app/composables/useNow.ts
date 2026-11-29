import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue';

// One shared clock that ticks every second for every countdown on the page (a grid of flash-sale
// cards would otherwise start one timer each). It runs only while something is listening.
const now = ref(Date.now());
let listeners = 0;
let timer: ReturnType<typeof setInterval> | undefined;

export function useNow(): Ref<number> {
  onMounted(() => {
    listeners += 1;
    now.value = Date.now();
    if (!timer) timer = setInterval(() => { now.value = Date.now(); }, 1000);
  });
  onBeforeUnmount(() => {
    listeners -= 1;
    if (listeners <= 0 && timer) {
      clearInterval(timer);
      timer = undefined;
      listeners = 0;
    }
  });
  return now;
}
