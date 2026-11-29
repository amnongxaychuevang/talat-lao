<template>
  <div class="max-w-5xl flex flex-col gap-5 page-enter">
    <LoadingSpinner v-if="loading" />

    <template v-else>
      <div class="panel p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 class="text-lg font-bold">{{ $t('facebook_ai.title') }}</h1>
          <p class="text-sm text-ink-muted">{{ $t('facebook_ai.subtitle') }}</p>
        </div>
        <span
          class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold"
          :class="geminiConfigured ? 'bg-success/15 text-success' : 'bg-warning/15 text-warning'"
        >
          <span class="h-2 w-2 rounded-full" :class="geminiConfigured ? 'bg-success' : 'bg-warning'" />
          {{ geminiConfigured ? $t('facebook_ai.gemini_ready') : $t('facebook_ai.gemini_missing') }}
        </span>
      </div>

      <!-- 1-Click Facebook Page Connection Banner -->
      <section class="panel p-5 flex flex-wrap items-center justify-between gap-4">
        <div class="flex flex-col gap-1">
          <div class="flex items-center gap-2">
            <span
              class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold"
              :class="isConnected ? 'bg-success/15 text-success' : 'bg-surface-2 text-ink-muted'"
            >
              <span class="h-2 w-2 rounded-full" :class="isConnected ? 'bg-success' : 'bg-ink-subtle'" />
              {{ isConnected ? $t('facebook_ai.connected_badge') : $t('facebook_ai.not_connected') }}
            </span>
            <span v-if="isConnected && form.fbPageName" class="font-bold text-base">{{ form.fbPageName }}</span>
          </div>
          <p v-if="isConnected" class="text-xs text-ink-subtle font-mono tnum">
            Page ID: {{ form.fbPageId }}
          </p>
          <p v-else class="text-sm text-ink-muted">
            {{ $t('facebook_ai.connect_desc') }}
          </p>
          <p v-if="!oauthConfigured && !isConnected" class="text-xs text-warning">
            {{ $t('facebook_ai.oauth_missing') }}
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            class="px-4 py-2 rounded-lg font-semibold text-sm shadow-sm hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer"
            style="background-color: #1877F2; color: #ffffff;"
            :disabled="connecting || !oauthConfigured"
            @click="startOAuth"
          >
            {{ connecting ? $t('facebook_ai.connecting') : (isConnected ? $t('facebook_ai.change_page') : $t('facebook_ai.connect_btn')) }}
          </button>
          <button
            v-if="isConnected"
            type="button"
            class="btn-secondary text-danger"
            :disabled="saving || connecting"
            @click="disconnect"
          >
            {{ $t('facebook_ai.disconnect') }}
          </button>
        </div>
      </section>

      <!-- Page Picker Modal (shown when OAuth returns multiple pages) -->
      <section v-if="pageChoices.length > 0" class="panel p-5 border-2 border-brand flex flex-col gap-3">
        <div class="flex items-center justify-between">
          <div>
            <h2 class="font-bold text-base">{{ $t('facebook_ai.pick_page_title') }}</h2>
            <p class="text-xs text-ink-muted">{{ $t('facebook_ai.pick_page_hint') }}</p>
          </div>
          <button type="button" class="btn-secondary text-xs" @click="clearChoices"><AppIcon name="close" class="h-4 w-4" />{{ $t('common.cancel') }}
          </button>
        </div>
        <div class="grid gap-2 sm:grid-cols-2">
          <button
            v-for="page in pageChoices"
            :key="page.id"
            type="button"
            class="p-3 rounded-lg border border-line hover:border-brand hover:bg-brand/5 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer"
            :disabled="connecting"
            @click="selectPage(page.id)"
          >
            <div>
              <div class="font-semibold text-sm">{{ page.name }}</div>
              <div class="text-xs text-ink-subtle font-mono tnum">ID: {{ page.id }}<span v-if="page.category"> · {{ page.category }}</span></div>
            </div>
            <span class="text-xs font-semibold text-brand">{{ $t('facebook_ai.connect_btn') }} →</span>
          </button>
        </div>
      </section>

      <div class="grid gap-5 lg:grid-cols-[1.2fr_1fr] items-start">
        <form class="panel p-5 flex flex-col gap-4" @submit.prevent="save">
          <label class="flex items-start gap-3 p-3 rounded-lg border border-line bg-surface-2 cursor-pointer">
            <input v-model="form.aiAutoReply" type="checkbox" class="mt-1 h-4 w-4 accent-brand">
            <div class="flex flex-col gap-0.5">
              <span class="text-sm font-semibold">{{ $t('facebook_ai.auto_reply_label') }}</span>
              <span class="text-xs text-ink-subtle">{{ $t('facebook_ai.auto_reply_hint') }}</span>
            </div>
          </label>

          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('facebook_ai.prompt_note') }}</span>
            <textarea
              v-model.trim="form.aiPromptNote"
              rows="4"
              class="input-field"
              maxlength="2000"
              :placeholder="$t('facebook_ai.prompt_note_hint')"
            />
          </label>

          <!-- Collapsible Advanced / Manual Token fallback -->
          <details class="rounded-lg border border-line p-3 bg-surface-2/50">
            <summary class="text-xs font-semibold text-ink-muted cursor-pointer select-none">
              {{ $t('facebook_ai.advanced_manual') }}
            </summary>
            <div class="mt-3 flex flex-col gap-3">
              <div class="grid gap-3 sm:grid-cols-2">
                <label class="flex flex-col gap-1.5">
                  <span class="text-sm font-semibold">{{ $t('facebook_ai.page_name') }}</span>
                  <input
                    v-model.trim="form.fbPageName"
                    class="input-field"
                    maxlength="150"
                    :placeholder="$t('facebook_ai.page_name_hint')"
                  >
                </label>
                <label class="flex flex-col gap-1.5">
                  <span class="text-sm font-semibold">{{ $t('facebook_ai.page_id') }}</span>
                  <input
                    v-model.trim="form.fbPageId"
                    class="input-field font-mono tnum"
                    maxlength="64"
                    :placeholder="$t('facebook_ai.page_id_hint')"
                  >
                </label>
              </div>

              <label class="flex flex-col gap-1.5">
                <span class="text-sm font-semibold">{{ $t('facebook_ai.access_token') }}</span>
                <input
                  v-model.trim="form.fbAccessToken"
                  type="password"
                  autocomplete="off"
                  class="input-field font-mono text-xs"
                  :placeholder="hasToken ? $t('facebook_ai.access_token_saved') : $t('facebook_ai.access_token_hint')"
                >
                <span class="text-xs text-ink-subtle">
                  {{ hasToken ? $t('facebook_ai.access_token_saved') : $t('facebook_ai.access_token_hint') }}
                </span>
              </label>

              <div class="pt-2 border-t border-line flex flex-col gap-2">
                <h3 class="font-bold text-xs text-ink-muted">{{ $t('facebook_ai.webhook_title') }}</h3>
                <div class="flex items-center gap-2">
                  <input :value="webhookUrl" readonly class="input-field font-mono text-xs bg-surface-2">
                  <button type="button" class="btn-secondary shrink-0 text-xs" @click="copyText(webhookUrl)">
                    {{ copiedValue === webhookUrl ? $t('facebook_ai.copied') : $t('facebook_ai.copy') }}
                  </button>
                </div>
                <div class="flex items-center gap-2">
                  <input :value="verifyToken" readonly class="input-field font-mono text-xs bg-surface-2">
                  <button type="button" class="btn-secondary shrink-0 text-xs" @click="copyText(verifyToken)">
                    {{ copiedValue === verifyToken ? $t('facebook_ai.copied') : $t('facebook_ai.copy') }}
                  </button>
                </div>
                <p class="text-xs text-ink-subtle leading-relaxed">{{ $t('facebook_ai.webhook_steps') }}</p>
              </div>
            </div>
          </details>

          <FormError :message="error" />

          <div v-if="subscribeNotice" class="text-xs rounded px-3 py-2" :class="subscribeOk ? 'bg-success/10 text-success' : 'bg-warning/15 text-warning'">
            {{ subscribeNotice }}
          </div>

          <button type="submit" class="btn-primary self-start" :disabled="saving"><AppIcon name="check" class="h-4 w-4" />{{ saving ? $t('common.saving') : $t('common.save') }}
          </button>
        </form>

        <section class="panel p-5 flex flex-col gap-3">
          <h2 class="font-bold text-sm">{{ $t('facebook_ai.test_title') }}</h2>

          <div class="flex gap-2">
            <button
              type="button"
              class="px-3 py-1.5 rounded text-xs font-semibold border transition-colors"
              :class="testChannel === 'messenger' ? 'border-brand bg-brand/10 text-brand' : 'border-line text-ink-muted'"
              @click="testChannel = 'messenger'"
            >
              {{ $t('facebook_ai.test_channel_messenger') }}
            </button>
            <button
              type="button"
              class="px-3 py-1.5 rounded text-xs font-semibold border transition-colors"
              :class="testChannel === 'comment' ? 'border-brand bg-brand/10 text-brand' : 'border-line text-ink-muted'"
              @click="testChannel = 'comment'"
            >
              {{ $t('facebook_ai.test_channel_comment') }}
            </button>
          </div>

          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="preset in presets"
              :key="preset"
              type="button"
              class="text-xs px-3 py-2 sm:px-2.5 sm:py-1 rounded-full bg-surface-2 hover:bg-surface-3 text-ink-muted transition-colors"
              @click="testMessage = preset"
            >
              {{ preset }}
            </button>
          </div>

          <textarea
            v-model.trim="testMessage"
            rows="2"
            class="input-field"
            :placeholder="$t('facebook_ai.test_placeholder')"
          />

          <FormError :message="testError" />

          <button
            type="button"
            class="btn-secondary self-start"
            :disabled="testing || !testMessage"
            @click="runTest"
          >
            {{ testing ? $t('facebook_ai.test_testing') : $t('facebook_ai.test_btn') }}
          </button>

          <div v-if="testReply" class="p-3 rounded-lg bg-surface-2 border border-line flex flex-col gap-1">
            <span class="text-xs font-semibold text-ink-muted">{{ $t('facebook_ai.test_reply_label') }}</span>
            <p class="text-sm whitespace-pre-wrap">{{ testReply }}</p>
          </div>
        </section>
      </div>

      <!-- Facebook Live & Comment Auto-CF Table -->
      <section class="panel p-5 flex flex-col gap-4">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="flex flex-col gap-1 max-w-2xl">
            <h2 class="font-bold text-base">{{ $t('facebook_ai.cf_title') }}</h2>
            <p class="text-xs text-ink-muted leading-relaxed">
              {{ $t('facebook_ai.cf_subtitle', { sample: sampleSku }) }}
            </p>
          </div>
          <button
            v-if="cfProducts.length"
            type="button"
            class="btn-secondary text-xs shrink-0"
            @click="copyText(pinnedLiveComment)"
          >
            {{ copiedValue === pinnedLiveComment ? $t('facebook_ai.copied') : $t('facebook_ai.cf_copy_pin') }}
          </button>
        </div>

        <div v-if="cfProducts.length" class="overflow-x-auto border border-line rounded-lg">
          <table class="data-table w-full min-w-max">
            <thead>
              <tr>
                <th>{{ $t('facebook_ai.cf_code_col') }}</th>
                <th>{{ $t('product.name') }}</th>
                <th class="text-right">{{ $t('bill.unit_price') }}</th>
                <th class="text-right">{{ $t('product.stock') }}</th>
                <th class="w-28 text-right" />
              </tr>
            </thead>
            <tbody>
              <tr v-for="p in cfProducts.slice(0, 12)" :key="p.productId">
                <td>
                  <span class="inline-flex items-center px-2 py-0.5 rounded bg-brand/10 text-brand font-mono text-xs font-bold">
                    CF {{ p.sku }}
                  </span>
                </td>
                <td class="text-sm">
                  {{ p.name }}
                  <span v-if="p.color || p.size" class="text-xs text-ink-subtle">
                    ({{ [p.color, p.size].filter(Boolean).join('/') }})
                  </span>
                </td>
                <td class="text-right tnum text-sm font-semibold">{{ f.money(p.price ?? p.standardPrice) }}</td>
                <td :class="['text-right tnum text-sm', (p.stockQty ?? 0) > 0 ? 'text-success font-semibold' : 'text-danger']">
                  {{ p.stockQty ?? 0 }}
                </td>
                <td class="text-right">
                  <button
                    type="button"
                    class="btn-secondary h-9 sm:h-7 px-2.5 text-xs"
                    @click="tryCfProduct(p.sku)"
                  >
                    {{ $t('facebook_ai.cf_try_btn') }}
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- Marketing Product Catalog Feeds (Facebook / TikTok / Google Merchant) -->
      <section class="panel p-5 flex flex-col gap-3">
        <div>
          <h2 class="font-bold text-base">{{ $t('facebook_ai.feeds_title') }}</h2>
          <p class="text-xs text-ink-muted">{{ $t('facebook_ai.feeds_subtitle') }}</p>
        </div>
        <div class="grid gap-3 sm:grid-cols-2">
          <div class="flex flex-col gap-1">
            <span class="text-xs font-semibold text-ink-muted">{{ $t('facebook_ai.feed_fb_xml') }}</span>
            <div class="flex items-center gap-2">
              <input :value="fbCatalogFeedUrl" readonly class="input-field font-mono text-xs bg-surface-2">
              <button type="button" class="btn-secondary shrink-0 text-xs" @click="copyText(fbCatalogFeedUrl)">
                {{ copiedValue === fbCatalogFeedUrl ? $t('facebook_ai.copied') : $t('facebook_ai.copy') }}
              </button>
            </div>
          </div>
          <div class="flex flex-col gap-1">
            <span class="text-xs font-semibold text-ink-muted">{{ $t('facebook_ai.feed_google_xml') }}</span>
            <div class="flex items-center gap-2">
              <input :value="googleMerchantFeedUrl" readonly class="input-field font-mono text-xs bg-surface-2">
              <button type="button" class="btn-secondary shrink-0 text-xs" @click="copyText(googleMerchantFeedUrl)">
                {{ copiedValue === googleMerchantFeedUrl ? $t('facebook_ai.copied') : $t('facebook_ai.copy') }}
              </button>
            </div>
          </div>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import {
  facebookRepository,
  type FacebookPageChoice,
  type FacebookSettings,
} from '../../../infrastructure/api/FacebookRepository';
import { catalogRepository } from '../../../infrastructure/api/CatalogRepository';
import type { Product } from '../../../domain/models/Catalog';
import { useFormat } from '../../../composables/useFormat';
import { useDialog } from '../../../composables/useDialog';
import { getErrorMessage } from '../../../utils/errors';

definePageMeta({ layout: 'admin' });

const { t } = useI18n();
const f = useFormat();
const route = useRoute();
const router = useRouter();
const config = useRuntimeConfig();
const dialog = useDialog();

const cfProducts = ref<Product[]>([]);
const sampleSku = computed(() => cfProducts.value[0]?.sku || 'A1');

const siteOrigin = computed(() => (typeof window !== 'undefined' ? window.location.origin : ''));
const fbCatalogFeedUrl = computed(() => `${siteOrigin.value}/feeds/facebook-catalog.xml`);
const googleMerchantFeedUrl = computed(() => `${siteOrigin.value}/feeds/google-merchant.xml`);

const pinnedLiveComment = computed(() => {
  const lines = cfProducts.value
    .filter((p) => (p.stockQty ?? 0) > 0)
    .slice(0, 8)
    .map((p) => t('facebook_ai.cf_line', { sku: p.sku, name: p.name, price: f.money(p.price ?? p.standardPrice) }));
  return [
    t('facebook_ai.cf_title'),
    t('facebook_ai.cf_how', { sku: sampleSku.value }),
    ...lines,
  ].join('\n');
});

const tryCfProduct = (sku: string) => {
  testChannel.value = 'comment';
  testMessage.value = `CF ${sku} 02055556666`;
  void runTest();
};

const loading = ref(true);
const saving = ref(false);
const connecting = ref(false);
const error = ref('');
const hasToken = ref(false);
const geminiConfigured = ref(false);
const oauthConfigured = ref(false);
const verifyToken = ref('');
const subscribeNotice = ref('');
const subscribeOk = ref(true);
const copiedValue = ref('');

const connectSessionId = ref('');
const pageChoices = ref<FacebookPageChoice[]>([]);

const form = reactive({
  fbPageId: '',
  fbPageName: '',
  fbAccessToken: '',
  aiAutoReply: false,
  aiPromptNote: '',
});

const testChannel = ref<'messenger' | 'comment'>('messenger');
const testMessage = ref('');
const testing = ref(false);
const testError = ref('');
const testReply = ref('');

const isConnected = computed(() => Boolean(form.fbPageId && hasToken.value));

const presets = computed(() => [
  t('facebook_ai.preset_1'),
  t('facebook_ai.preset_2'),
  t('facebook_ai.preset_3'),
]);

const webhookUrl = computed(() => {
  const base = String(config.public.apiBase || '').replace(/\/+$/, '');
  if (base.startsWith('http://') || base.startsWith('https://')) {
    return `${base}/facebook/webhook`;
  }
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}${base}/facebook/webhook`;
});

const getRedirectUri = () => {
  if (typeof window === 'undefined') return '';
  return `${window.location.origin}/admin/settings/facebook`;
};

const fill = (s: FacebookSettings) => {
  form.fbPageId = s.fbPageId ?? '';
  form.fbPageName = s.fbPageName ?? '';
  form.fbAccessToken = '';
  form.aiAutoReply = Boolean(s.aiAutoReply);
  form.aiPromptNote = s.aiPromptNote ?? '';
  hasToken.value = Boolean(s.hasToken);
  geminiConfigured.value = Boolean(s.geminiConfigured);
  oauthConfigured.value = Boolean(s.oauthConfigured);
  verifyToken.value = s.verifyToken ?? '';
};

const handleSubscribeNotice = (subscribed: { ok: boolean; error?: string } | null) => {
  if (!subscribed) return;
  subscribeOk.value = subscribed.ok;
  subscribeNotice.value = subscribed.ok
    ? t('facebook_ai.subscribed_ok')
    : `${t('facebook_ai.subscribed_warn')}${subscribed.error || ''}`;
};

const clearChoices = () => {
  connectSessionId.value = '';
  pageChoices.value = [];
};

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    const [settings, catalog] = await Promise.all([
      facebookRepository.getSettings(),
      catalogRepository.getProducts({ limit: 30 }).catch(() => ({ products: [] as Product[] })),
    ]);
    fill(settings);
    cfProducts.value = catalog.products;
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
};

const startOAuth = async () => {
  connecting.value = true;
  error.value = '';
  try {
    const url = await facebookRepository.getOAuthUrl(getRedirectUri());
    window.location.href = url;
  } catch (err) {
    error.value = getErrorMessage(err);
    connecting.value = false;
  }
};

const selectPage = async (pageId: string) => {
  if (!connectSessionId.value) return;
  connecting.value = true;
  error.value = '';
  try {
    const res = await facebookRepository.connectOAuthPage(connectSessionId.value, pageId);
    fill(res.settings);
    handleSubscribeNotice(res.subscribed);
    clearChoices();
    void dialog.success(t('facebook_ai.saved'));
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    connecting.value = false;
  }
};

const handleOAuthCallback = async () => {
  const code = typeof route.query.code === 'string' ? route.query.code : '';
  const state = typeof route.query.state === 'string' ? route.query.state : '';
  const oauthError = typeof route.query.error_description === 'string'
    ? route.query.error_description
    : (typeof route.query.error === 'string' ? route.query.error : '');

  if (!code && !oauthError) return;

  // Clean query parameters from URL immediately
  await router.replace({ query: {} });

  if (oauthError) {
    error.value = oauthError;
    return;
  }

  connecting.value = true;
  error.value = '';
  try {
    const data = await facebookRepository.exchangeOAuthPages(code, getRedirectUri(), state);
    if (data.pages.length === 1 && data.pages[0]) {
      const res = await facebookRepository.connectOAuthPage(data.connectSessionId, data.pages[0].id);
      fill(res.settings);
      handleSubscribeNotice(res.subscribed);
      void dialog.success(t('facebook_ai.saved'));
    } else {
      connectSessionId.value = data.connectSessionId;
      pageChoices.value = data.pages;
    }
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    connecting.value = false;
  }
};

const disconnect = async () => {
  if (!(await dialog.confirm({ message: t('facebook_ai.disconnect_confirm'), tone: 'danger' }))) return;
  saving.value = true;
  error.value = '';
  subscribeNotice.value = '';
  try {
    fill(await facebookRepository.disconnectPage());
    void dialog.success(t('facebook_ai.disconnected'));
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    saving.value = false;
  }
};

const save = async () => {
  saving.value = true;
  error.value = '';
  subscribeNotice.value = '';
  try {
    const payload = {
      fbPageId: form.fbPageId,
      fbPageName: form.fbPageName,
      aiAutoReply: form.aiAutoReply,
      aiPromptNote: form.aiPromptNote,
      ...(form.fbAccessToken ? { fbAccessToken: form.fbAccessToken } : {}),
    };
    const res = await facebookRepository.updateSettings(payload);
    fill(res.settings);
    handleSubscribeNotice(res.subscribed);
    void dialog.success(t('facebook_ai.saved'));
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    saving.value = false;
  }
};

const runTest = async () => {
  if (!testMessage.value) return;
  testing.value = true;
  testError.value = '';
  try {
    testReply.value = await facebookRepository.testReply(testMessage.value, testChannel.value);
    const catalog = await catalogRepository.getProducts({ limit: 30 }).catch(() => null);
    if (catalog) cfProducts.value = catalog.products;
  } catch (err) {
    testError.value = getErrorMessage(err);
  } finally {
    testing.value = false;
  }
};

const copyText = async (value: string) => {
  if (!value || typeof navigator === 'undefined' || !navigator.clipboard) return;
  await navigator.clipboard.writeText(value);
  copiedValue.value = value;
  setTimeout(() => {
    if (copiedValue.value === value) copiedValue.value = '';
  }, 1500);
};

onMounted(async () => {
  await load();
  await handleOAuthCallback();
});
</script>
