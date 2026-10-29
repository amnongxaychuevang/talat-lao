import { onBeforeUnmount, ref } from 'vue';

/**
 * The search box every list page has: `input` follows the keyboard, `search`
 * settles 300 ms after the last key and is what pages send to the API.
 */
export function useSearch(onChange: (value: string) => void, delay = 300) {
  const input = ref('');
  const search = ref('');
  let timer: ReturnType<typeof setTimeout> | null = null;

  const settle = () => {
    const value = input.value.trim();
    if (value === search.value) return;
    search.value = value;
    onChange(value);
  };

  const onInput = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(settle, delay);
  };

  const clear = () => {
    input.value = '';
    if (timer) clearTimeout(timer);
    settle();
  };

  onBeforeUnmount(() => timer && clearTimeout(timer));
  return { input, search, onInput, clear };
}
