<template>
  <div class="max-w-5xl flex flex-col gap-5 page-enter">
    <LoadingSpinner v-if="loading" />

    <!-- Vendor / Active Shop Settings -->
    <div v-else-if="isVendorShopMode && activeShop" class="grid gap-5 lg:grid-cols-[1fr_18rem] items-start">
      <form class="panel p-5 flex flex-col gap-3" @submit.prevent="saveVendorShop">
        <div class="flex items-center justify-between gap-2 pb-2 border-b border-line">
          <div>
            <h2 class="font-bold text-base">{{ activeShop.name }}</h2>
            <p class="text-xs text-ink-subtle font-mono">/shop/{{ activeShop.slug }}</p>
          </div>
          <NuxtLink :to="`/shop/${activeShop.slug}`" target="_blank" class="btn-secondary text-xs">
            {{ $t('product_page.shop') }} ↗
          </NuxtLink>
        </div>

        <div class="grid gap-3 sm:grid-cols-2">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('shopProfile.name') }} <span class="text-ink-subtle font-normal">ລາວ</span></span>
            <input v-model.trim="vendorForm.name" class="input-field" required maxlength="150">
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('shopProfile.name') }} <span class="text-ink-subtle font-normal">English</span></span>
            <input v-model.trim="vendorForm.nameEn" class="input-field" maxlength="150">
          </label>
        </div>

        <div class="grid gap-3 sm:grid-cols-2">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('checkout.phone') }}</span>
            <input v-model.trim="vendorForm.phone" class="input-field tnum" maxlength="30" placeholder="+85620...">
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('shopProfile.email') }}</span>
            <input v-model.trim="vendorForm.email" class="input-field" type="email" maxlength="150" placeholder="shop@example.com">
          </label>
        </div>

        <div class="grid gap-3 sm:grid-cols-2 border-t border-line pt-3">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">ແຂວງ / ນະຄອນຫຼວງ</span>
            <input v-model.trim="vendorForm.province" class="input-field" maxlength="100">
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">ເມືອງ</span>
            <input v-model.trim="vendorForm.district" class="input-field" maxlength="100">
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">ບ້ານ</span>
            <input v-model.trim="vendorForm.village" class="input-field" maxlength="100">
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">ເຮືອນເລກທີ / ໜ່ວຍ</span>
            <input v-model.trim="vendorForm.houseNo" class="input-field" maxlength="50">
          </label>
          <label class="flex flex-col gap-1.5 sm:col-span-2">
            <span class="text-sm font-semibold">Google Maps Link</span>
            <input v-model.trim="vendorForm.locationUrl" class="input-field" type="url" maxlength="255" placeholder="https://maps.google.com/...">
          </label>
        </div>

        <!-- ══ ເວລາເປີດ-ປິດ ══ -->
        <div class="border-t border-line pt-3 flex flex-col gap-2">
          <h3 class="text-sm font-bold">{{ $t('shopProfile_ext.opening_hours_section') }}</h3>
          <div v-for="d in vendorForm.openingHours" :key="d.day" class="flex items-center gap-2 flex-wrap">
            <label class="flex items-center gap-1.5 w-24 shrink-0">
              <input v-model="d.enabled" type="checkbox" class="rounded">
              <span class="text-sm font-semibold">{{ $t(`shopProfile_ext.day_${d.day}`) }}</span>
            </label>
            <template v-if="d.enabled">
              <input v-model="d.open" type="time" class="input-field w-28 text-sm" :disabled="!d.enabled">
              <span class="text-ink-subtle text-sm">–</span>
              <input v-model="d.close" type="time" class="input-field w-28 text-sm" :disabled="!d.enabled">
            </template>
            <span v-else class="text-xs text-ink-subtle">ປິດ</span>
          </div>
        </div>

        <!-- ══ ບັນຊີທະນາຄານ ══ -->
        <div class="border-t border-line pt-3 flex flex-col gap-2">
          <h3 class="text-sm font-bold">{{ $t('shopProfile_ext.bank_account') }}</h3>
          <div class="grid gap-3 sm:grid-cols-3">
            <label class="flex flex-col gap-1.5">
              <span class="text-sm font-semibold">{{ $t('shopProfile_ext.bank_name') }}</span>
              <input v-model.trim="vendorForm.payoutAccount.bankName" class="input-field" maxlength="100" placeholder="BCEL, LDB, APB...">
            </label>
            <label class="flex flex-col gap-1.5">
              <span class="text-sm font-semibold">{{ $t('shopProfile_ext.account_name') }}</span>
              <input v-model.trim="vendorForm.payoutAccount.accountName" class="input-field" maxlength="150">
            </label>
            <label class="flex flex-col gap-1.5">
              <span class="text-sm font-semibold">{{ $t('shopProfile_ext.account_number') }}</span>
              <input v-model.trim="vendorForm.payoutAccount.accountNumber" class="input-field font-mono" maxlength="50" inputmode="numeric">
            </label>
          </div>
        </div>

        <FormError :message="error" />
        <button type="submit" class="btn-primary self-start" :disabled="saving">{{ saving ? $t('common.saving') : $t('common.save') }}</button>
      </form>

      <div class="flex flex-col gap-5">
        <section class="panel p-5 flex flex-col gap-3 items-center text-center">
          <h2 class="font-bold self-start">{{ $t('shopProfile.logo') }}</h2>
          <img v-if="vendorLogo" :src="vendorLogo" :alt="$t('shopProfile.logo')" class="w-32 h-32 object-cover rounded-xl border border-line bg-white">
          <div v-else class="w-32 h-32 rounded-xl border border-dashed border-line-strong flex items-center justify-center text-ink-subtle text-xs">
            {{ $t('shopProfile.logo') }}
          </div>
          <div class="flex flex-wrap items-center justify-center gap-2">
            <label class="btn-secondary cursor-pointer">
              <AppIcon name="upload" class="h-4 w-4" />{{ vendorLogo ? $t('shopProfile.logo_change') : $t('shopProfile.logo_upload') }}
              <input type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" :disabled="saving" @change="uploadVendorImage('logoUrl', $event)">
            </label>
            <button v-if="vendorLogo" type="button" class="btn-secondary text-danger" :disabled="saving" @click="removeVendorImage('logoUrl')">
              <AppIcon name="trash" class="h-4 w-4" />{{ $t('common.delete') }}
            </button>
          </div>
        </section>

        <section class="panel p-5 flex flex-col gap-3 items-center text-center">
          <h2 class="font-bold self-start">ຮູບປົກຮ້ານ (Cover)</h2>
          <img v-if="vendorCover" :src="vendorCover" alt="Cover" class="w-full h-28 object-cover rounded-xl border border-line bg-white">
          <div v-else class="w-full h-28 rounded-xl border border-dashed border-line-strong flex items-center justify-center text-ink-subtle text-xs">
            Cover
          </div>
          <div class="flex flex-wrap items-center justify-center gap-2">
            <label class="btn-secondary cursor-pointer">
              <AppIcon name="upload" class="h-4 w-4" />{{ vendorCover ? $t('shopProfile.logo_change') : $t('shopProfile.logo_upload') }}
              <input type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" :disabled="saving" @change="uploadVendorImage('coverUrl', $event)">
            </label>
            <button v-if="vendorCover" type="button" class="btn-secondary text-danger" :disabled="saving" @click="removeVendorImage('coverUrl')">
              <AppIcon name="trash" class="h-4 w-4" />{{ $t('common.delete') }}
            </button>
          </div>
        </section>
      </div>
    </div>

    <!-- Platform Admin Settings (Main ShopProfile) -->
    <div v-else class="grid gap-5 lg:grid-cols-[1fr_18rem] items-start">
      <form class="panel p-5 flex flex-col gap-3" @submit.prevent="save">
        <!-- Lao first; English shows to visitors who chose English (empty = the Lao text) -->
        <div class="grid gap-3 sm:grid-cols-2">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('shopProfile.name') }} <span class="text-ink-subtle font-normal">ລາວ</span></span>
            <input v-model.trim="form.name" class="input-field" maxlength="80">
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('shopProfile.name') }} <span class="text-ink-subtle font-normal">English</span></span>
            <input v-model.trim="form.nameEn" class="input-field" maxlength="80">
          </label>
        </div>
        <p class="-mt-1 text-xs text-ink-subtle">{{ $t('shopProfile.name_hint', { brand: $t('layout.brand') }) }}</p>
        <div class="grid gap-3 sm:grid-cols-2">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('shopProfile.tagline') }} <span class="text-ink-subtle font-normal">ລາວ</span></span>
            <input v-model.trim="form.tagline" class="input-field" maxlength="150">
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('shopProfile.tagline') }} <span class="text-ink-subtle font-normal">English</span></span>
            <input v-model.trim="form.taglineEn" class="input-field" maxlength="150">
          </label>
        </div>
        <div class="grid gap-3 sm:grid-cols-2">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('shopProfile.address') }} <span class="text-ink-subtle font-normal">ລາວ</span></span>
            <textarea v-model.trim="form.address" rows="2" class="input-field" maxlength="500" />
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('shopProfile.address') }} <span class="text-ink-subtle font-normal">English</span></span>
            <textarea v-model.trim="form.addressEn" rows="2" class="input-field" maxlength="500" />
          </label>
        </div>
        <div class="grid gap-3 sm:grid-cols-2">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('shopProfile.opening_hours') }} <span class="text-ink-subtle font-normal">ລາວ</span></span>
            <input v-model.trim="form.openingHours" class="input-field" maxlength="150">
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('shopProfile.opening_hours') }} <span class="text-ink-subtle font-normal">English</span></span>
            <input v-model.trim="form.openingHoursEn" class="input-field" maxlength="150">
          </label>
        </div>
        <div class="grid gap-3 sm:grid-cols-2 border-t border-line pt-3">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('shopProfile.email') }}</span>
            <input v-model.trim="form.email" class="input-field" type="email" maxlength="150" placeholder="shop@example.com">
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('shopProfile.facebook') }}</span>
            <input v-model.trim="form.facebookUrl" class="input-field" type="url" maxlength="255" placeholder="https://facebook.com/…">
          </label>
        </div>
        <!-- Visitor statistics: nothing loads until an id is filled in -->
        <div class="grid gap-3 sm:grid-cols-2 border-t border-line pt-3">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">Google Analytics 4</span>
            <input v-model.trim="form.ga4Id" class="input-field font-mono uppercase placeholder:normal-case" maxlength="20" placeholder="G-XXXXXXXXXX">
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">Facebook (Meta) Pixel</span>
            <input v-model.trim="form.metaPixelId" class="input-field font-mono" maxlength="20" inputmode="numeric" placeholder="1234567890">
          </label>
          <p class="sm:col-span-2 text-xs text-ink-subtle">{{ $t('analytics.hint') }}</p>
        </div>
        <p class="text-xs text-ink-subtle">
          {{ $t('shopProfile.phone_hint') }}
          <NuxtLink to="/admin/settings/payment" class="font-semibold text-primary-ink">{{ $t('nav.payment') }}</NuxtLink>
        </p>
        <FormError :message="error" />
        <button type="submit" class="btn-primary self-start" :disabled="saving">{{ saving ? $t('common.saving') : $t('common.save') }}</button>
      </form>

      <section class="panel p-5 flex flex-col gap-3 items-center text-center">
        <h2 class="font-bold self-start">{{ $t('shopProfile.logo') }}</h2>
        <img v-if="logo" :src="logo" :alt="$t('shopProfile.logo')" class="w-32 h-32 object-contain rounded-xl border border-line bg-white">
        <div v-else class="w-32 h-32 rounded-xl border border-dashed border-line-strong flex items-center justify-center">
          <BrandLogo mark-only size="md" />
        </div>
        <div class="flex flex-wrap items-center justify-center gap-2">
          <label class="btn-secondary cursor-pointer">
            <AppIcon name="upload" class="h-4 w-4" />{{ logo ? $t('shopProfile.logo_change') : $t('shopProfile.logo_upload') }}
            <input type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" :disabled="saving" @change="uploadLogo">
          </label>
          <button v-if="logo" type="button" class="btn-secondary text-danger" :disabled="saving" @click="removeLogo"><AppIcon name="trash" class="h-4 w-4" />{{ $t('common.delete') }}</button>
        </div>
        <p class="text-xs text-ink-subtle">{{ $t('shopProfile.logo_hint') }}</p>
      </section>

      <!-- Order e-mails to customers: on when the server has SMTP settings -->
      <section class="panel p-5 flex flex-col gap-3 lg:col-start-2">
        <div class="flex items-center justify-between gap-2">
          <h2 class="font-bold">{{ $t('email.title') }}</h2>
          <span :class="shared?.emailEnabled ? 'badge-success' : 'badge-neutral'">{{ shared?.emailEnabled ? $t('email.on') : $t('email.off') }}</span>
        </div>
        <p class="text-xs text-ink-subtle">{{ shared?.emailEnabled ? $t('email.on_hint') : $t('email.off_hint') }}</p>
        <form v-if="shared?.emailEnabled" class="flex flex-col gap-2" @submit.prevent="sendTest">
          <input v-model.trim="testTo" type="email" class="input-field" required maxlength="255" placeholder="you@example.com" :aria-label="$t('email.test_to')">
          <button type="submit" class="btn-secondary self-start" :disabled="testing">{{ testing ? $t('common.saving') : $t('email.send_test') }}</button>
        </form>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import BrandLogo from '../../../components/BrandLogo.vue';
import { useAuthStore } from '../../../application/stores/auth';
import { settingsRepository } from '../../../infrastructure/api/SettingsRepository';
import { shopRepository } from '../../../infrastructure/api/ShopRepository';
import type { ShopProfile } from '../../../domain/models/Settings';
import type { ShopSummary } from '../../../domain/models/User';
import { useShopProfile } from '../../../composables/useShop';
import { useDialog } from '../../../composables/useDialog';
import { useMediaUrl } from '../../../composables/useMediaUrl';
import { getErrorMessage } from '../../../utils/errors';

definePageMeta({ layout: 'admin' });

const { t } = useI18n();
const authStore = useAuthStore();
const dialog = useDialog();
const media = useMediaUrl();
// The shared copy: the header, footer and tab title change as soon as this is saved.
const shared = useShopProfile();
const activeShop = computed(() => authStore.activeShop);
const isVendorShopMode = computed(() => !!activeShop.value && (!authStore.isPlatformAdmin || activeShop.value.shopId !== 1));

const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
type Day = typeof DAYS[number];

interface OpeningDay { day: Day; open: string; close: string; enabled: boolean }
interface PayoutAccount { bankName: string; accountName: string; accountNumber: string }

const vendorForm = reactive({
  name: '',
  nameEn: '',
  phone: '',
  email: '',
  province: '',
  district: '',
  village: '',
  houseNo: '',
  locationUrl: '',
  logoUrl: '' as string | null,
  coverUrl: '' as string | null,
  openingHours: DAYS.map((day): OpeningDay => ({ day, open: '08:00', close: '17:00', enabled: false })),
  payoutAccount: { bankName: '', accountName: '', accountNumber: '' } as PayoutAccount,
});

const fillVendor = (s: ShopSummary) => {
  vendorForm.name = s.name ?? '';
  vendorForm.nameEn = s.nameEn ?? '';
  vendorForm.phone = s.phone ?? '';
  vendorForm.email = s.email ?? '';
  vendorForm.province = s.province ?? '';
  vendorForm.district = s.district ?? '';
  vendorForm.village = s.village ?? '';
  vendorForm.houseNo = s.houseNo ?? '';
  vendorForm.locationUrl = s.locationUrl ?? '';
  vendorForm.logoUrl = s.logoUrl ?? null;
  vendorForm.coverUrl = s.coverUrl ?? null;
  // Opening hours
  if (Array.isArray(s.openingHours)) {
    for (const d of vendorForm.openingHours) {
      const saved = (s.openingHours as OpeningDay[]).find((x) => x.day === d.day);
      if (saved) { d.open = saved.open; d.close = saved.close; d.enabled = saved.enabled; }
    }
  }
  // Payout account
  if (s.payoutAccount && typeof s.payoutAccount === 'object') {
    const pa = s.payoutAccount as PayoutAccount;
    vendorForm.payoutAccount.bankName = pa.bankName ?? '';
    vendorForm.payoutAccount.accountName = pa.accountName ?? '';
    vendorForm.payoutAccount.accountNumber = pa.accountNumber ?? '';
  }
};

const vendorLogo = computed(() => media(vendorForm.logoUrl));
const vendorCover = computed(() => media(vendorForm.coverUrl));

const syncStoreShop = (updated: ShopSummary) => {
  authStore.shops = authStore.shops.map((s) => (s.shopId === updated.shopId ? { ...s, ...updated } : s));
};

const saveVendorShop = async () => {
  if (!activeShop.value) return;
  saving.value = true;
  error.value = '';
  try {
    const updated = await shopRepository.update(activeShop.value.shopId, {
      name: vendorForm.name,
      nameEn: vendorForm.nameEn || null,
      phone: vendorForm.phone || null,
      email: vendorForm.email || null,
      province: vendorForm.province || null,
      district: vendorForm.district || null,
      village: vendorForm.village || null,
      houseNo: vendorForm.houseNo || null,
      locationUrl: vendorForm.locationUrl || null,
      logoUrl: vendorForm.logoUrl || null,
      coverUrl: vendorForm.coverUrl || null,
      openingHours: vendorForm.openingHours,
      payoutAccount: vendorForm.payoutAccount,
    });
    syncStoreShop(updated);
    fillVendor(updated);
    void dialog.success(t('common.saved'));
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    saving.value = false;
  }
};

const uploadVendorImage = async (field: 'logoUrl' | 'coverUrl', e: Event) => {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file || !activeShop.value) return;
  saving.value = true;
  error.value = '';
  try {
    const url = await shopRepository.uploadImage(file);
    const updated = await shopRepository.update(activeShop.value.shopId, { [field]: url });
    syncStoreShop(updated);
    fillVendor(updated);
    void dialog.success(t('common.saved'));
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    saving.value = false;
  }
};

const removeVendorImage = async (field: 'logoUrl' | 'coverUrl') => {
  if (!activeShop.value) return;
  saving.value = true;
  error.value = '';
  try {
    const updated = await shopRepository.update(activeShop.value.shopId, { [field]: null });
    syncStoreShop(updated);
    fillVendor(updated);
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    saving.value = false;
  }
};
const form = reactive({
  name: '', nameEn: '', tagline: '', taglineEn: '', address: '', addressEn: '',
  openingHours: '', openingHoursEn: '', email: '', facebookUrl: '', ga4Id: '', metaPixelId: '',
});
const loading = ref(true);
const saving = ref(false);
const error = ref('');
const logo = computed(() => media(shared.value?.logoUrl));

const fill = (p: ShopProfile) => {
  shared.value = p;
  for (const key of Object.keys(form) as (keyof typeof form)[]) form[key] = p[key] ?? '';
};

const run = async (action: () => Promise<ShopProfile>, message?: string) => {
  saving.value = true;
  error.value = '';
  try {
    fill(await action());
    if (message) void dialog.success(message);
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    saving.value = false;
  }
};

const save = () => run(() => settingsRepository.updateShop({ ...form }), t('common.saved'));

const uploadLogo = (e: Event) => {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (file) void run(() => settingsRepository.uploadShopLogo(file));
};

const removeLogo = () => run(() => settingsRepository.removeShopLogo());

// A test message to check the server's e-mail settings.
const testTo = ref('');
const testing = ref(false);
const sendTest = async () => {
  testing.value = true;
  try {
    await settingsRepository.sendTestEmail(testTo.value);
    void dialog.success(t('email.sent', { to: testTo.value }));
  } catch (err) {
    void dialog.error(getErrorMessage(err));
  } finally {
    testing.value = false;
  }
};

watch(activeShop, (s) => {
  if (s && isVendorShopMode.value) fillVendor(s);
}, { immediate: true });

onMounted(async () => {
  try {
    if (isVendorShopMode.value) {
      const myShops = await shopRepository.mine();
      if (myShops.length) authStore.shops = myShops;
      if (activeShop.value) fillVendor(activeShop.value);
    } else {
      fill(await settingsRepository.getShop());
    }
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
});
</script>
