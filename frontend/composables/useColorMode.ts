type ColorMode = 'dark' | 'light'

const COLOR_MODE_KEY = 'app_color_mode'
const currentMode = ref<ColorMode>('dark')

// Apply color mode to document
const applyMode = (mode: ColorMode) => {
  if (!import.meta.client) return
  const html = document.documentElement
  if (mode === 'dark') {
    html.classList.add('dark')
    html.classList.remove('light')
  } else {
    html.classList.add('light')
    html.classList.remove('dark')
  }
}

// Load saved mode on init
if (import.meta.client) {
  const saved = localStorage.getItem(COLOR_MODE_KEY) as ColorMode | null
  const mode = saved && ['dark', 'light'].includes(saved) ? saved : 'dark'
  currentMode.value = mode
  applyMode(mode)
}

export const useColorMode = () => {
  const setMode = (mode: ColorMode) => {
    currentMode.value = mode
    if (import.meta.client) {
      localStorage.setItem(COLOR_MODE_KEY, mode)
      applyMode(mode)
    }
  }

  const toggle = () => {
    setMode(currentMode.value === 'dark' ? 'light' : 'dark')
  }

  const isDark = computed(() => currentMode.value === 'dark')

  return {
    mode: currentMode,
    isDark,
    setMode,
    toggle,
  }
}
