import { computed, ref } from 'vue';

// "Add to home screen": Chrome/Android hands over an install prompt; iPhone Safari has none, so we
// show how to do it by hand. Hidden once installed, or for 30 days after the user closes it.

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'talatlao.install-dismissed';
const DISMISS_DAYS = 30;

const deferred = ref<InstallPromptEvent | null>(null);
const installed = ref(false);
const dismissed = ref(false);
const isIos = ref(false);
let listening = false;

function readDismissed() {
  try {
    const at = Number(localStorage.getItem(DISMISS_KEY) || 0);
    return at > 0 && Date.now() - at < DISMISS_DAYS * 86_400_000;
  } catch {
    return false;
  }
}

export function useInstallApp() {
  if (import.meta.client && !listening) {
    listening = true;
    const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
    installed.value = standalone;
    dismissed.value = readDismissed();
    isIos.value = /iphone|ipad|ipod/i.test(navigator.userAgent) && !/crios|fxios/i.test(navigator.userAgent);
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferred.value = e as InstallPromptEvent;
    });
    window.addEventListener('appinstalled', () => {
      installed.value = true;
      deferred.value = null;
    });
  }

  const canPrompt = computed(() => !!deferred.value);
  const visible = computed(() => !installed.value && !dismissed.value && (canPrompt.value || isIos.value));

  async function install() {
    const e = deferred.value;
    if (!e) return;
    await e.prompt();
    const { outcome } = await e.userChoice;
    deferred.value = null;
    if (outcome === 'accepted') installed.value = true;
  }

  function dismiss() {
    dismissed.value = true;
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // Private mode: hidden for this visit only.
    }
  }

  return { visible, canPrompt, isIos, install, dismiss };
}
