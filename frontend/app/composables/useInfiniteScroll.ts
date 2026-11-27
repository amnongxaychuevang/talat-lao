import { onBeforeUnmount, onMounted, watch, type Ref } from 'vue';

/**
 * Triggers `onLoad` automatically whenever `sentinel` scrolls near the viewport
 * while `canLoad()` is true (infinite scroll for product lists).
 */
export function useInfiniteScroll(
  sentinel: Ref<HTMLElement | null>,
  canLoad: () => boolean,
  onLoad: () => void,
) {
  let observer: IntersectionObserver | null = null;

  const observe = () => {
    observer?.disconnect();
    if (!import.meta.client || !sentinel.value || typeof IntersectionObserver === 'undefined') return;
    observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) && canLoad()) {
          onLoad();
        }
      },
      { rootMargin: '250px' },
    );
    observer.observe(sentinel.value);
  };

  onMounted(observe);
  watch(sentinel, observe);
  onBeforeUnmount(() => observer?.disconnect());
}
