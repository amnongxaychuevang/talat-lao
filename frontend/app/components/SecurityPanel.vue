<template>
  <div class="flex flex-col gap-5">
    <LoadingSpinner v-if="loading" />
    <ErrorState v-else-if="error" :message="error" retry @retry="load" />
    <template v-else-if="overview">
      <!-- Two-step sign-in -->
      <section class="panel p-5 flex flex-col gap-3">
        <div class="flex flex-wrap items-center gap-2">
          <AppIcon name="shield" class="h-5 w-5 text-primary" />
          <h2 class="font-bold flex-1">{{ $t('security.two_factor') }}</h2>
          <span :class="overview.twoFactor.enabled ? 'badge-success' : 'badge-neutral'">{{ overview.twoFactor.enabled ? $t('security.on') : $t('security.off') }}</span>
        </div>
        <p class="text-sm text-ink-muted">{{ $t('security.two_factor_hint') }}</p>

        <!-- Recovery codes: shown once, right after they are made -->
        <div v-if="freshCodes.length" class="rounded-lg border border-warning-line bg-warning-soft p-4 flex flex-col gap-3">
          <p class="text-sm font-semibold text-warning">{{ $t('security.recovery_save') }}</p>
          <ul class="grid grid-cols-2 gap-2 font-mono text-sm tnum">
            <li v-for="c in freshCodes" :key="c" class="rounded bg-surface border border-line px-2 py-1 text-center">{{ c }}</li>
          </ul>
          <div class="flex flex-wrap gap-2">
            <button type="button" class="btn-secondary" @click="copyCodes"><AppIcon name="copy" class="h-4 w-4" />{{ copied ? $t('payment.copied') : $t('payment.copy') }}</button>
            <button type="button" class="btn-primary" @click="freshCodes = []"><AppIcon name="check" class="h-4 w-4" />{{ $t('security.recovery_saved') }}</button>
          </div>
        </div>

        <!-- Turning it on: scan, then the first code -->
        <form v-else-if="setup" class="flex flex-col sm:flex-row gap-4 items-start" @submit.prevent="enable">
          <img :src="setup.qrDataUrl" :alt="$t('security.qr_alt')" class="w-44 h-44 rounded border border-line bg-white shrink-0">
          <div class="flex-1 min-w-0 flex flex-col gap-2 text-sm">
            <ol class="list-decimal pl-5 space-y-1 text-ink-muted">
              <li>{{ $t('security.setup_step1') }}</li>
              <li>{{ $t('security.setup_step2') }}</li>
              <li>{{ $t('security.setup_step3') }}</li>
            </ol>
            <p class="text-xs text-ink-subtle">{{ $t('security.manual_key') }} <span class="font-mono break-all text-ink">{{ setup.secret }}</span></p>
            <input v-model.trim="code" class="input-field font-mono tnum tracking-widest max-w-[12rem]" inputmode="numeric" maxlength="6" placeholder="000000" autocomplete="one-time-code" :aria-label="$t('security.code')" required>
            <FormError :message="formError" />
            <div class="flex gap-2">
              <button type="submit" class="btn-primary" :disabled="busy"><AppIcon name="check" class="h-4 w-4" />{{ $t('security.turn_on') }}</button>
              <button type="button" class="btn-secondary" @click="setup = null">{{ $t('common.cancel') }}</button>
            </div>
          </div>
        </form>

        <!-- On: new recovery codes, or turn off (both need a current code) -->
        <div v-else-if="overview.twoFactor.enabled" class="flex flex-col gap-3">
          <p class="text-sm">
            {{ $t('security.on_since', { date: f.date(overview.twoFactor.enabledAt) }) }} ·
            <span :class="overview.twoFactor.recoveryCodesLeft <= 2 ? 'text-warning font-semibold' : ''">{{ $t('security.recovery_left', { n: overview.twoFactor.recoveryCodesLeft }) }}</span>
          </p>
          <form v-if="manage" class="flex flex-col gap-2 max-w-sm" @submit.prevent="manage === 'off' ? disable() : regenerate()">
            <PasswordInput v-if="manage === 'off'" v-model="password" required autocomplete="current-password" :placeholder="$t('auth.password')" />
            <input v-model.trim="code" class="input-field font-mono tnum" maxlength="12" :placeholder="$t('security.code')" autocomplete="one-time-code" :aria-label="$t('security.code')" required>
            <FormError :message="formError" />
            <div class="flex gap-2">
              <button type="submit" :class="manage === 'off' ? 'btn-danger' : 'btn-primary'" :disabled="busy">{{ manage === 'off' ? $t('security.turn_off') : $t('security.new_codes') }}</button>
              <button type="button" class="btn-secondary" @click="manage = null">{{ $t('common.cancel') }}</button>
            </div>
          </form>
          <div v-else class="flex flex-wrap gap-2">
            <button type="button" class="btn-secondary" @click="openManage('codes')"><AppIcon name="refresh" class="h-4 w-4" />{{ $t('security.new_codes') }}</button>
            <button type="button" class="btn-secondary text-danger" @click="openManage('off')">{{ $t('security.turn_off') }}</button>
          </div>
        </div>

        <div v-else>
          <FormError :message="formError" />
          <button type="button" class="btn-primary" :disabled="busy" @click="startSetup"><AppIcon name="shield" class="h-4 w-4" />{{ $t('security.turn_on') }}</button>
        </div>
      </section>

      <!-- Signed-in devices -->
      <section class="panel overflow-hidden">
        <div class="flex flex-wrap items-center justify-between gap-2 px-5 pt-4 pb-2">
          <h2 class="font-bold">{{ $t('security.devices') }}</h2>
          <button v-if="overview.sessions.length > 1" type="button" class="btn-secondary text-danger h-8 text-xs" @click="signOutOthers">{{ $t('security.sign_out_others') }}</button>
        </div>
        <ul class="divide-y divide-line">
          <li v-for="s in overview.sessions" :key="s.sessionId" class="flex items-center gap-3 px-5 py-3">
            <AppIcon :name="describeDevice(s.userAgent).mobile ? 'phone' : 'monitor'" class="h-5 w-5 text-ink-muted shrink-0" />
            <div class="flex-1 min-w-0">
              <p class="text-sm font-semibold truncate">
                {{ deviceLabel(s.userAgent) }}
                <span v-if="s.current" class="badge-success ml-1">{{ $t('security.this_device') }}</span>
              </p>
              <p class="text-xs text-ink-muted tnum">{{ s.ipAddress || '—' }} · {{ $t('security.last_used', { at: f.dateTime(s.lastUsedAt) }) }} · {{ $t('security.signed_in_at', { at: f.date(s.signedInAt) }) }}</p>
            </div>
            <button v-if="!s.current" type="button" class="btn-ghost px-2 text-danger text-xs" @click="signOut(s.sessionId)">{{ $t('security.sign_out') }}</button>
          </li>
        </ul>
      </section>

      <!-- Sign-in history -->
      <section class="panel overflow-hidden">
        <h2 class="font-bold px-5 pt-4 pb-2">{{ $t('security.history') }}</h2>
        <EmptyState v-if="!overview.logins.length" :message="$t('security.no_history')" icon="list" />
        <div v-else class="overflow-x-auto">
          <table class="data-table w-full min-w-max">
            <thead>
              <tr>
                <th class="w-12">#</th>
                <th>{{ $t('security.col_time') }}</th>
                <th>{{ $t('security.col_method') }}</th>
                <th>{{ $t('security.col_result') }}</th>
                <th>{{ $t('security.col_device') }}</th>
                <th>IP</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(e, i) in overview.logins" :key="e.eventId">
                <td class="tnum text-ink-subtle">{{ i + 1 }}</td>
                <td class="tnum whitespace-nowrap">{{ f.dateTime(e.createdAt) }}</td>
                <td>{{ $t(`security.method_${e.method}`) }}</td>
                <td>
                  <span :class="e.success ? 'badge-success' : 'badge-danger'">{{ e.success ? $t('security.ok') : $t('security.failed') }}</span>
                  <span v-if="e.reason" class="ml-1 text-xs text-ink-muted">{{ $t(`security.reason_${e.reason}`) }}</span>
                </td>
                <td class="text-sm">{{ deviceLabel(e.userAgent) }}</td>
                <td class="tnum text-xs text-ink-muted">{{ e.ipAddress || '—' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import PasswordInput from './PasswordInput.vue';
import { securityRepository } from '../infrastructure/api/SecurityRepository';
import { describeDevice, type SecurityOverview, type TwoFactorSetup } from '../domain/models/Security';
import { useDialog } from '../composables/useDialog';
import { useFormat } from '../composables/useFormat';
import { getErrorMessage } from '../utils/errors';

const { t } = useI18n();
const f = useFormat();
const dialog = useDialog();

const overview = ref<SecurityOverview | null>(null);
const loading = ref(true);
const error = ref('');
const busy = ref(false);
const formError = ref('');
const setup = ref<TwoFactorSetup | null>(null);
const code = ref('');
const password = ref('');
const freshCodes = ref<string[]>([]);
const manage = ref<'off' | 'codes' | null>(null);
const copied = ref(false);

const deviceLabel = (ua: string | null) => {
  const d = describeDevice(ua);
  return d.system ? t('security.device_on', { browser: d.browser, system: d.system }) : d.browser;
};

const load = async () => {
  loading.value = overview.value === null;
  error.value = '';
  try {
    overview.value = await securityRepository.getOverview();
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
};

const run = async (action: () => Promise<void>) => {
  busy.value = true;
  formError.value = '';
  try {
    await action();
    code.value = '';
    password.value = '';
    await load();
  } catch (err) {
    formError.value = getErrorMessage(err);
  } finally {
    busy.value = false;
  }
};

const startSetup = () => run(async () => { setup.value = await securityRepository.startTwoFactor(); });
const enable = () => run(async () => {
  freshCodes.value = await securityRepository.enableTwoFactor(code.value);
  setup.value = null;
});
const openManage = (what: 'off' | 'codes') => { manage.value = what; code.value = ''; password.value = ''; formError.value = ''; };
const disable = () => run(async () => {
  await securityRepository.disableTwoFactor(password.value, code.value);
  manage.value = null;
});
const regenerate = () => run(async () => {
  freshCodes.value = await securityRepository.newRecoveryCodes(code.value);
  manage.value = null;
});

const copyCodes = async () => {
  try {
    await navigator.clipboard.writeText(freshCodes.value.join('\n'));
    copied.value = true;
  } catch {
    // Clipboard blocked: the codes are on screen to write down.
  }
};

const signOut = async (sessionId: string) => {
  const ok = await dialog.confirm({ message: t('security.sign_out_confirm'), tone: 'danger', confirmLabel: t('security.sign_out'), onConfirm: () => securityRepository.signOutDevice(sessionId) });
  if (ok) await load();
};
const signOutOthers = async () => {
  const ok = await dialog.confirm({ message: t('security.sign_out_others_confirm'), tone: 'danger', confirmLabel: t('security.sign_out_others'), onConfirm: () => securityRepository.signOutOtherDevices() });
  if (ok) await load();
};

onMounted(load);
</script>
