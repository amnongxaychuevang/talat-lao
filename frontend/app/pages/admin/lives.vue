<template>
  <div class="flex flex-col gap-5 page-enter">
    <!-- CF over the last 30 days: how many "CF" bills became paid -->
    <section v-if="report" class="grid gap-3 grid-cols-2 lg:grid-cols-4">
      <div class="panel p-4"><p class="text-xs text-ink-muted">{{ $t('live.cf_orders') }}</p><p class="text-xl font-bold tnum">{{ report.totals.orders }}</p></div>
      <div class="panel p-4"><p class="text-xs text-ink-muted">{{ $t('live.cf_paid') }}</p><p class="text-xl font-bold tnum text-success">{{ report.totals.paid }}</p></div>
      <div class="panel p-4"><p class="text-xs text-ink-muted">{{ $t('live.conversion') }}</p><p class="text-xl font-bold tnum">{{ report.totals.conversion === null ? '—' : `${report.totals.conversion}%` }}</p></div>
      <div class="panel p-4"><p class="text-xs text-ink-muted">{{ $t('live.revenue') }}</p><p class="text-xl font-bold tnum text-primary-ink">{{ f.money(report.totals.revenue) }}</p></div>
      <p class="col-span-full text-xs text-ink-subtle">{{ $t('live.last_30_days') }}</p>
    </section>

    <div class="flex items-center justify-between gap-2">
      <p class="text-sm text-ink-muted">{{ $t('live.intro') }}</p>
      <button v-if="authStore.isAdmin" type="button" class="btn-primary shrink-0 px-3 sm:px-4 whitespace-nowrap" @click="openEditor(null)"><AppIcon name="plus" class="h-4 w-4" />{{ $t('live.add') }}</button>
    </div>

    <section class="panel overflow-hidden">
      <LoadingSpinner v-if="loading" />
      <ErrorState v-else-if="error" :message="error" retry @retry="load" />
      <EmptyState v-else-if="!lives.length" :message="$t('live.none')" icon="chat" />
      <div v-else class="overflow-x-auto">
        <table class="data-table w-full min-w-max">
          <thead>
            <tr>
              <th class="w-12">#</th>
              <th>{{ $t('live.when') }}</th>
              <th>{{ $t('live.title') }}</th>
              <th class="text-right">{{ $t('live.items') }}</th>
              <th>{{ $t('billing.col_status') }}</th>
              <th class="text-right">{{ $t('live.cf_orders') }}</th>
              <th class="text-right">{{ $t('live.cf_paid') }}</th>
              <th class="text-right">{{ $t('live.revenue') }}</th>
              <th class="text-right whitespace-nowrap">{{ $t('common.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(l, i) in lives" :key="l.liveId">
              <td class="tnum text-ink-subtle">{{ i + 1 }}</td>
              <td class="tnum whitespace-nowrap">{{ f.dateTime(l.startsAt) }}</td>
              <td class="font-semibold">{{ l.title }}</td>
              <td class="text-right tnum">{{ l.items.length }}</td>
              <td><span :class="LIVE_STATUS_TONE[l.status]">{{ $t(`live.status_${l.status}`) }}</span></td>
              <td class="text-right tnum">{{ l.stats?.orders ?? 0 }}</td>
              <td class="text-right tnum">{{ l.stats?.paid ?? 0 }}<span v-if="l.stats?.conversion !== null && l.stats?.conversion !== undefined" class="text-ink-subtle"> ({{ l.stats.conversion }}%)</span></td>
              <td class="text-right tnum font-semibold">{{ f.money(l.stats?.revenue ?? 0) }}</td>
              <td>
                <div class="flex items-center justify-end gap-1 whitespace-nowrap">
                  <button type="button" class="btn-ghost px-2" :title="$t('live.copy_list')" :aria-label="$t('live.copy_list')" @click="copyList(l)"><AppIcon name="copy" class="h-4 w-4" /></button>
                  <template v-if="authStore.isAdmin">
                    <button v-if="l.status !== 'ended'" type="button" class="btn-ghost px-2" :aria-label="$t('common.edit')" @click="openEditor(l)"><AppIcon name="edit" class="h-4 w-4" /></button>
                    <button v-if="l.status === 'scheduled'" type="button" class="btn-danger h-8 px-3 text-xs" @click="setStatus(l, 'live')">● {{ $t('live.go_live') }}</button>
                    <button v-else-if="l.status === 'live'" type="button" class="btn-secondary h-8 px-3 text-xs" @click="setStatus(l, 'ended')">{{ $t('live.end') }}</button>
                  </template>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <AppModal v-model:open="editorOpen" :title="editing ? editing.title : $t('live.add')" size="lg">
      <form id="live-form" class="flex flex-col gap-3" @submit.prevent="save">
        <div class="grid gap-3 sm:grid-cols-2">
          <label class="flex flex-col gap-1.5 sm:col-span-2">
            <span class="text-sm font-semibold">{{ $t('live.title') }}</span>
            <input v-model.trim="form.title" class="input-field" maxlength="150" required :placeholder="$t('live.title_hint')">
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('live.when') }}</span>
            <input v-model="form.startsAt" type="datetime-local" class="input-field tnum" required>
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('live.url') }} <span class="font-normal text-ink-subtle">({{ $t('common.optional') }})</span></span>
            <input v-model.trim="form.liveUrl" type="url" class="input-field" maxlength="255" placeholder="https://facebook.com/...">
          </label>
        </div>

        <div class="flex flex-col gap-2">
          <span class="text-sm font-semibold">{{ $t('live.lineup') }}</span>
          <p class="text-xs text-ink-subtle">{{ $t('live.lineup_hint') }}</p>
          <ProductPicker @pick="addItem" />
          <div class="overflow-x-auto rounded border border-line">
            <table class="data-table w-full min-w-max">
              <thead><tr><th>{{ $t('live.code') }}</th><th>{{ $t('report.product') }}</th><th class="text-right">{{ $t('product.price') }}</th><th class="text-right">{{ $t('live.live_price') }}</th><th /></tr></thead>
              <tbody>
                <tr v-for="(it, n) in items" :key="it.productId">
                  <td><input v-model.trim="it.code" class="input-field h-8 w-20 font-mono uppercase" maxlength="20" required :aria-label="$t('live.code')"></td>
                  <td class="text-sm">{{ it.name }}<span class="block text-[11px] text-ink-subtle font-mono">{{ it.sku }}</span></td>
                  <td class="text-right tnum text-sm">{{ f.money(it.standardPrice ?? 0) }}</td>
                  <td class="text-right"><input v-model="it.livePrice" type="number" min="0" step="1000" class="input-field h-8 w-28 text-right tnum" :placeholder="$t('live.same_price')" :aria-label="$t('live.live_price')"></td>
                  <td><button type="button" class="btn-ghost px-2 text-danger" :aria-label="$t('common.delete')" @click="items.splice(n, 1)"><AppIcon name="close" class="h-4 w-4" /></button></td>
                </tr>
                <tr v-if="!items.length"><td colspan="5" class="text-sm text-ink-subtle">{{ $t('deal.pick_products') }}</td></tr>
              </tbody>
            </table>
          </div>
        </div>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('common.note') }}</span>
          <textarea v-model.trim="form.note" rows="2" class="input-field" maxlength="2000" />
        </label>
        <FormError :message="formError" />
      </form>
      <template #footer>
        <button type="button" class="btn-secondary" @click="editorOpen = false"><AppIcon name="close" class="h-4 w-4" />{{ $t('common.cancel') }}</button>
        <button type="submit" form="live-form" class="btn-primary" :disabled="saving"><AppIcon name="check" class="h-4 w-4" />{{ saving ? $t('common.saving') : $t('common.save') }}</button>
      </template>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import ProductPicker from '../../components/admin/ProductPicker.vue';
import { salesRepository } from '../../infrastructure/api/SalesRepository';
import { LIVE_STATUS_TONE, nextLiveCode, type CfReport, type LiveSession } from '../../domain/models/Sales';
import type { Product } from '../../domain/models/Catalog';
import { useAuthStore } from '../../application/stores/auth';
import { useDialog } from '../../composables/useDialog';
import { useFormat } from '../../composables/useFormat';
import { getErrorMessage } from '../../utils/errors';
import { fromLocalInput, toLocalInput } from '../../utils/datetimeLocal';
import { onOrderActivity } from '../../composables/useOrderAlerts';

definePageMeta({ layout: 'admin' });

const { t } = useI18n();
const authStore = useAuthStore();
const dialog = useDialog();
const f = useFormat();

const lives = ref<LiveSession[]>([]);
const report = ref<CfReport | null>(null);
const loading = ref(true);
const error = ref('');

const load = async () => {
  loading.value = lives.value.length === 0;
  error.value = '';
  try {
    const [l, r] = await Promise.all([salesRepository.getLives(), salesRepository.getCfReport().catch(() => null)]);
    lives.value = l;
    report.value = r;
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
};

type EditItem = { productId: number; code: string; livePrice: number | string | null; name?: string; sku?: string; standardPrice?: number };
const editorOpen = ref(false);
const editing = ref<LiveSession | null>(null);
const form = reactive({ title: '', startsAt: '', liveUrl: '', note: '' });
const items = ref<EditItem[]>([]);
const saving = ref(false);
const formError = ref('');

const openEditor = (l: LiveSession | null) => {
  editing.value = l;
  formError.value = '';
  Object.assign(form, l
    ? { title: l.title, startsAt: toLocalInput(l.startsAt), liveUrl: l.liveUrl ?? '', note: l.note ?? '' }
    : { title: '', startsAt: '', liveUrl: '', note: '' });
  items.value = l ? l.items.map((i) => ({ productId: i.productId, code: i.code, livePrice: i.livePrice, name: i.name, sku: i.sku, standardPrice: i.standardPrice })) : [];
  editorOpen.value = true;
};

const addItem = (p: Product) => {
  if (items.value.some((i) => i.productId === p.productId)) return;
  const label = [p.name, [p.color, p.size].filter(Boolean).join('/')].filter(Boolean).join(' · ');
  items.value.push({ productId: p.productId, code: nextLiveCode(items.value.map((i) => i.code)), livePrice: null, name: label, sku: p.sku, standardPrice: p.standardPrice });
};

const save = async () => {
  saving.value = true;
  formError.value = '';
  try {
    const input = {
      title: form.title, startsAt: fromLocalInput(form.startsAt)!, liveUrl: form.liveUrl || null, note: form.note || null,
      items: items.value.map((i) => ({ productId: i.productId, code: i.code, livePrice: i.livePrice === '' || i.livePrice === null ? null : Number(i.livePrice) })),
    };
    if (editing.value) await salesRepository.updateLive(editing.value.liveId, input);
    else await salesRepository.createLive(input);
    editorOpen.value = false;
    await load();
  } catch (err) {
    formError.value = getErrorMessage(err);
  } finally {
    saving.value = false;
  }
};

const setStatus = async (l: LiveSession, status: 'live' | 'ended') => {
  const ok = await dialog.confirm({
    message: t(status === 'live' ? 'live.go_live_confirm' : 'live.end_confirm', { title: l.title }),
    tone: status === 'live' ? 'danger' : 'primary',
    onConfirm: () => salesRepository.setLiveStatus(l.liveId, status),
  });
  if (ok) await load();
};

// The line-up as text to pin in the Live's comments: "A1 · T-shirt · ₭99,000".
const copyList = async (l: LiveSession) => {
  const lines = l.items.map((i) => `${i.code} · ${i.name}${i.color || i.size ? ` (${[i.color, i.size].filter(Boolean).join('/')})` : ''} · ${f.money(i.livePrice ?? i.standardPrice ?? 0)}`);
  const text = [l.title, t('live.how_to_order'), '', ...lines].join('\n');
  try {
    await navigator.clipboard.writeText(text);
    void dialog.success(t('live.copied'));
  } catch {
    void dialog.info(text);
  }
};

// CF bills arrive while the page is open: refresh the counts.
onOrderActivity(() => void load());
onMounted(load);
</script>
