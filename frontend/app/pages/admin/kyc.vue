<template>
  <div class="flex flex-col gap-5 page-enter">
    <div class="flex flex-wrap items-center gap-2">
      <SearchInput v-model="search" class="min-w-0 flex-1 sm:max-w-xs" :placeholder="$t('kyc.search_placeholder')" @clear="search = ''" />
      <select v-model="status" class="input-field w-auto shrink-0" :aria-label="$t('billing.col_status')" @change="goTo(1)">
        <option value="">{{ $t('billing.all_status') }}</option>
        <option v-for="s in STATUSES" :key="s" :value="s">{{ $t(`kyc.status_${s}`) }}</option>
      </select>
    </div>

    <section class="panel overflow-hidden">
      <LoadingSpinner v-if="loading && !rows.length" />
      <ErrorState v-else-if="error" :message="error" retry @retry="load" />
      <EmptyState v-else-if="!rows.length" :message="$t('billing.no_payments')" icon="shield" />
      <div v-else class="overflow-x-auto">
        <table class="data-table w-full min-w-max">
          <thead>
            <tr>
              <th class="w-12">#</th>
              <th>{{ $t('billing.col_date') }}</th>
              <th>{{ $t('billing.col_shop') }}</th>
              <th>{{ $t('kyc.full_name') }}</th>
              <th>{{ $t('kyc.doc_type') }}</th>
              <th>{{ $t('kyc.doc_number') }}</th>
              <th>{{ $t('billing.col_status') }}</th>
              <th class="text-right">{{ $t('common.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(k, i) in rows" :key="k.kycId">
              <td class="tnum text-ink-subtle">{{ (page - 1) * limit + i + 1 }}</td>
              <td class="tnum whitespace-nowrap">{{ f.dateTime(k.submittedAt) }}</td>
              <td class="font-semibold">{{ k.shopName }} <span v-if="k.shopActive === false" class="badge-neutral ml-1">{{ $t('shop_approval.pending') }}</span></td>
              <td>{{ k.fullName }}</td>
              <td>{{ $t(`kyc.doc_${k.docType}`) }}</td>
              <td class="font-mono text-sm">{{ k.docNumber }}</td>
              <td>
                <span :class="KYC_STATUS_TONE[k.status]">{{ $t(`kyc.status_${k.status}`) }}</span>
                <span v-if="k.rejectReason && k.status === 'rejected'" class="block text-[11px] text-danger max-w-[200px] truncate" :title="k.rejectReason">{{ k.rejectReason }}</span>
              </td>
              <td class="text-right"><button type="button" class="btn-primary h-8 px-3 text-xs" @click="open(k)"><AppIcon name="eye" class="h-4 w-4" />{{ $t('kyc.review') }}</button></td>
            </tr>
          </tbody>
        </table>
      </div>
      <PaginationBar v-if="total > limit" :current-page="page" :total-pages="Math.ceil(total / limit)" :total="total" :page-size="limit" :loading="loading" @update:page="goTo" @update:page-size="() => goTo(1)" />
    </section>

    <!-- Compare the pictures with the typed details, then decide -->
    <AppModal v-model:open="viewOpen" :title="current?.shopName ?? ''" :subtitle="current ? `${current.fullName} · ${current.docNumber}` : ''" size="lg">
      <div v-if="current" class="flex flex-col gap-3">
        <div class="grid gap-3 sm:grid-cols-3">
          <figure v-for="img in images" :key="img.which" class="flex flex-col gap-1">
            <a :href="img.url" target="_blank" rel="noopener"><img :src="img.url" :alt="$t(`kyc.${img.label}`)" class="rounded border border-line w-full max-h-64 object-contain bg-surface-2"></a>
            <figcaption class="text-xs text-ink-muted text-center">{{ $t(`kyc.${img.label}`) }}</figcaption>
          </figure>
        </div>
        <label v-if="current.status !== 'rejected'" class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ $t('billing.reject_reason') }}</span>
          <input v-model.trim="reason" class="input-field" maxlength="255">
        </label>
        <FormError :message="formError" />
      </div>
      <template #footer>
        <button v-if="current && current.status !== 'rejected'" type="button" class="btn-danger" :disabled="busy" @click="decide('reject')"><AppIcon name="close" class="h-4 w-4" />{{ $t('billing.reject') }}</button>
        <button v-if="current?.status === 'pending'" type="button" class="btn-primary" :disabled="busy" @click="decide('approve')"><AppIcon name="check" class="h-4 w-4" />{{ $t('billing.approve') }}</button>
      </template>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { trustRepository } from '../../infrastructure/api/TrustRepository';
import { KYC_STATUS_TONE, type KycStatus, type ShopKyc } from '../../domain/models/Trust';
import { useFormat } from '../../composables/useFormat';
import { getErrorMessage } from '../../utils/errors';
import { onLiveWork } from '../../composables/useOrderAlerts';

definePageMeta({ layout: 'admin' });

const STATUSES: KycStatus[] = ['pending', 'approved', 'rejected'];
const { t } = useI18n();
const f = useFormat();

const search = ref('');
const status = ref<KycStatus | ''>('pending');
const rows = ref<ShopKyc[]>([]);
const total = ref(0);
const page = ref(1);
const limit = ref(20);
const loading = ref(false);
const error = ref('');

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    const res = await trustRepository.listKyc({ status: status.value, search: search.value, page: page.value });
    rows.value = res.items;
    total.value = res.total;
    limit.value = res.limit;
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
};
const goTo = (p: number) => { page.value = p; void load(); };
let timer: ReturnType<typeof setTimeout> | undefined;
watch(search, () => { clearTimeout(timer); timer = setTimeout(() => goTo(1), 300); });

const viewOpen = ref(false);
const current = ref<ShopKyc | null>(null);
const images = ref<{ which: string; label: string; url: string }[]>([]);
const reason = ref('');
const busy = ref(false);
const formError = ref('');

const open = async (k: ShopKyc) => {
  current.value = k;
  reason.value = '';
  formError.value = '';
  images.value.forEach((img) => URL.revokeObjectURL(img.url));
  const wanted: { which: 'front' | 'back' | 'selfie'; label: string }[] = [
    { which: 'front', label: k.docType === 'passport' ? 'photo_page' : 'front' },
    ...(k.hasBack ? [{ which: 'back' as const, label: 'back' }] : []),
    ...(k.hasSelfie ? [{ which: 'selfie' as const, label: 'selfie' }] : []),
  ];
  try {
    images.value = await Promise.all(wanted.map(async (w) => ({ ...w, url: await trustRepository.kycImageUrl(k.shopId, w.which) })));
    viewOpen.value = true;
  } catch (err) {
    error.value = getErrorMessage(err);
  }
};

const decide = async (what: 'approve' | 'reject') => {
  if (!current.value) return;
  if (what === 'reject' && !reason.value) {
    formError.value = t('billing.reject_reason');
    return;
  }
  busy.value = true;
  formError.value = '';
  try {
    if (what === 'approve') await trustRepository.approveKyc(current.value.shopId);
    else await trustRepository.rejectKyc(current.value.shopId, reason.value);
    viewOpen.value = false;
    await load();
  } catch (err) {
    formError.value = getErrorMessage(err);
  } finally {
    busy.value = false;
  }
};

onLiveWork(['shop_kyc'], () => void load());
onMounted(load);
</script>
