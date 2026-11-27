<template>
  <div class="w-full max-w-md mx-auto bg-white min-h-screen pb-10">
    <!-- Top bar -->
    <div class="sticky top-0 z-20 flex items-center justify-between px-4 h-12 bg-white/95 backdrop-blur border-b border-line">
      <button type="button" class="p-1.5 -ml-1.5 text-ink hover:text-primary-ink" :aria-label="$t('my_shop.cancel')" @click="emit('back')">
        <AppIcon name="back" class="h-5 w-5" />
      </button>
      <h1 class="text-base font-bold text-ink">{{ $t('my_shop.new_title') }}</h1>
      <span class="w-8" aria-hidden="true" />
    </div>

    <form class="flex flex-col gap-5" novalidate @submit.prevent="onSubmit">
      <!-- Cover banner + overlapping circular shop avatar -->
      <div class="relative mb-10">
        <div
          class="h-36 sm:h-40 w-full bg-gradient-to-br from-[#0E295E] via-[#173B82] to-[#1E4FA8] bg-cover bg-center relative overflow-hidden"
          :style="form.coverUrl ? { backgroundImage: `url(${resolveUrl(form.coverUrl)})` } : undefined"
        >
          <label
            class="absolute right-3 bottom-3 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-ink shadow flex items-center justify-center cursor-pointer"
            :title="$t('my_shop.uploading')"
          >
            <input type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" @change="onPickImage($event, 'cover')" >
            <svg class="w-4 h-4 text-ink-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M3 7h4l2-2h6l2 2h4v12H3V7z" />
              <circle cx="12" cy="13" r="3.5" />
            </svg>
          </label>
        </div>

        <div class="absolute left-1/2 -bottom-10 -translate-x-1/2">
          <div class="relative w-24 h-24 rounded-full border-4 border-white bg-gradient-to-br from-[#CFD9E8] to-[#DCE8F2] shadow-sm overflow-hidden flex items-center justify-center">
            <img v-if="form.logoUrl" :src="resolveUrl(form.logoUrl)" alt="" class="w-full h-full object-cover" >
          </div>
          <label
            class="absolute right-0 bottom-0 w-8 h-8 rounded-full bg-white hover:bg-surface-2 text-ink shadow border border-line flex items-center justify-center cursor-pointer"
            :title="$t('my_shop.uploading')"
          >
            <input type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" @change="onPickImage($event, 'logo')" >
            <svg class="w-4 h-4 text-ink-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M3 7h4l2-2h6l2 2h4v12H3V7z" />
              <circle cx="12" cy="13" r="3.5" />
            </svg>
          </label>
        </div>
      </div>

      <div class="px-4 flex flex-col gap-4">
        <!-- Core required fields with standard project input-field styling -->
        <div class="flex flex-col gap-3">
          <div class="grid grid-cols-2 gap-2.5">
            <div class="min-w-0">
              <label class="block text-sm font-medium text-ink mb-1 truncate">{{ $t('my_shop.name_placeholder') }} <span class="text-danger">*</span></label>
              <input
                v-model="form.name"
                type="text"
                required
                maxlength="150"
                :placeholder="$t('my_shop.name_placeholder')"
                class="input-field min-w-0"
                @input="syncSlug"
              >
            </div>

            <div class="min-w-0">
              <label class="block text-sm font-medium text-ink mb-1 truncate">{{ $t('my_shop.name_en_placeholder') }}</label>
              <input
                v-model="form.nameEn"
                type="text"
                maxlength="150"
                :placeholder="$t('my_shop.name_en_placeholder')"
                class="input-field min-w-0"
                @input="syncSlug"
              >
            </div>
          </div>

          <div>
            <label class="block text-sm font-medium text-ink mb-1">{{ $t('my_shop.slug_label') }} <span class="text-danger">*</span></label>
            <div class="flex items-center min-w-0">
              <span class="inline-flex items-center px-2.5 h-9 text-xs font-medium text-ink-muted bg-surface-2 border border-r-0 border-line-strong rounded-l select-none shrink-0">/shop/</span>
              <input
                v-model="form.slug"
                type="text"
                required
                minlength="2"
                maxlength="100"
                class="input-field min-w-0 h-9 min-h-0 rounded-l-none font-mono text-xs"
                @input="slugEdited = !!form.slug.trim()"
              >
            </div>
          </div>
        </div>

        <!-- Contact -->
        <section class="flex flex-col gap-3">
          <h2 class="text-sm font-bold text-ink">{{ $t('my_shop.contact_title') }}</h2>
          <div>
            <label class="block text-sm font-medium text-ink mb-1">{{ $t('my_shop.phone') }}</label>
            <div class="flex items-center min-w-0">
              <span class="inline-flex items-center px-2.5 h-9 text-xs sm:text-sm font-semibold text-ink-muted bg-surface-2 border border-r-0 border-line-strong rounded-l tnum select-none shrink-0">+85620</span>
              <input
                v-model="localPhone"
                type="tel"
                inputmode="numeric"
                maxlength="10"
                placeholder="55123456"
                class="input-field min-w-0 h-9 min-h-0 rounded-l-none tnum"
              >
            </div>
          </div>
        </section>

        <!-- Collapsible optional details -->
        <div class="panel overflow-hidden">
          <button
            type="button"
            class="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-surface-2/70"
            @click="showOptional = !showOptional"
          >
            <div class="min-w-0">
              <p class="text-sm font-bold text-ink">{{ $t('my_shop.optional_section_title') }}</p>
              <p class="text-xs text-ink-muted truncate">{{ $t('my_shop.optional_section_hint') }}</p>
            </div>
            <svg
              :class="['w-4 h-4 text-ink-muted shrink-0 transition-transform', showOptional && 'rotate-180']"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
            >
              <path stroke-linecap="round" stroke-linejoin="round" d="M6 9l6 6 6-6" />
            </svg>
          </button>

          <div v-if="showOptional" class="px-4 pb-4 pt-3 flex flex-col gap-5 border-t border-line bg-white">
            <!-- Shop Address -->
            <section class="flex flex-col gap-2.5">
              <h3 class="text-sm font-bold text-ink">{{ $t('my_shop.address_title') }}</h3>
              <div class="grid grid-cols-2 gap-2.5">
                <select
                  :value="address.province"
                  class="input-field min-w-0"
                  @change="pickProvince(($event.target as HTMLSelectElement).value)"
                >
                  <option value="" disabled hidden>{{ $t('my_shop.province') }}</option>
                  <option v-for="p in provinces" :key="p.provinceId" :value="p.nameLo">{{ label(p) }}</option>
                </select>

                <select
                  v-model="address.district"
                  :disabled="!address.province"
                  class="input-field min-w-0 disabled:opacity-60"
                >
                  <option value="" disabled hidden>{{ $t('my_shop.district') }}</option>
                  <option v-for="d in districts" :key="d.districtId" :value="d.nameLo">{{ label(d) }}</option>
                </select>
              </div>

              <div class="grid grid-cols-2 gap-2.5">
                <input
                  v-model.trim="address.village"
                  type="text"
                  maxlength="100"
                  :placeholder="$t('my_shop.village')"
                  class="input-field"
                >
                <input
                  v-model.trim="form.houseNo"
                  type="text"
                  maxlength="50"
                  :placeholder="$t('my_shop.house_no')"
                  class="input-field"
                >
              </div>

              <button
                type="button"
                class="flex items-center justify-between py-2 text-left hover:opacity-80"
                @click="modal = 'location'"
              >
                <span class="flex items-center gap-3 min-w-0">
                  <span class="w-9 h-9 rounded-full bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                    <svg class="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z" />
                    </svg>
                  </span>
                  <span class="min-w-0">
                    <span class="block text-sm font-semibold text-ink">{{ $t('my_shop.location_title') }}</span>
                    <span class="block text-xs text-ink-muted truncate">{{ form.locationUrl || $t('my_shop.location_hint') }}</span>
                  </span>
                </span>
                <svg class="w-4 h-4 text-ink-subtle shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </section>

            <!-- Shipping Courier Branches -->
            <section class="flex flex-col gap-2">
              <h3 class="text-sm font-bold text-ink">{{ $t('my_shop.couriers_title') }}</h3>
              <p class="text-xs text-ink-muted">{{ $t('my_shop.couriers_subtitle') }}</p>

              <button
                type="button"
                class="flex items-center justify-between py-2 text-left hover:opacity-80"
                @click="openCourier('houngAloun')"
              >
                <span class="flex items-center gap-3 min-w-0">
                  <span class="w-9 h-9 rounded-full bg-[#E11D48] text-white text-[10px] font-bold flex items-center justify-center shrink-0">HAL</span>
                  <span class="min-w-0">
                    <span class="block text-sm font-semibold text-ink">{{ $t('my_shop.courier_hal') }}</span>
                    <span class="block text-xs text-ink-muted truncate">{{ form.shippingCouriers.houngAloun || $t('my_shop.courier_pick') }}</span>
                  </span>
                </span>
                <svg class="w-4 h-4 text-ink-subtle shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </button>

              <button
                type="button"
                class="flex items-center justify-between py-2 text-left hover:opacity-80"
                @click="openCourier('flashExpress')"
              >
                <span class="flex items-center gap-3 min-w-0">
                  <span class="w-9 h-9 rounded-full bg-[#FACC15] text-ink text-[9px] font-extrabold flex items-center justify-center shrink-0">FLASH</span>
                  <span class="min-w-0">
                    <span class="block text-sm font-semibold text-ink">{{ $t('my_shop.courier_flash') }}</span>
                    <span class="block text-xs text-ink-muted truncate">{{ form.shippingCouriers.flashExpress || $t('my_shop.courier_pick') }}</span>
                  </span>
                </span>
                <svg class="w-4 h-4 text-ink-subtle shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </section>

            <!-- Opening Hours -->
            <section class="flex flex-col gap-2.5">
              <div class="flex items-center justify-between">
                <h3 class="text-sm font-bold text-ink">{{ $t('my_shop.hours_title') }}</h3>
                <button type="button" class="text-xs font-semibold text-primary hover:underline" @click="applyHoursToAll">
                  {{ $t('my_shop.apply_all_days') }}
                </button>
              </div>
              <div
                v-for="row in form.openingHours"
                :key="row.day"
                class="grid grid-cols-[64px_1fr_auto] items-center gap-2 text-xs"
              >
                <span class="font-medium text-ink">{{ $t(`my_shop.days.${row.day}`) }}</span>
                <div class="flex items-center gap-1.5 min-w-0">
                  <div class="relative">
                    <select
                      v-model="row.open"
                      :disabled="!row.enabled"
                      class="appearance-none h-8 pl-2.5 pr-6 rounded bg-surface-2 border border-line-strong text-xs text-ink tnum disabled:opacity-50"
                    >
                      <option v-for="slot in TIME_SLOTS" :key="slot" :value="slot">{{ slot }}</option>
                    </select>
                    <svg class="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-ink-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M6 9l6 6 6-6" />
                    </svg>
                  </div>
                  <span class="text-ink-subtle">-</span>
                  <div class="relative">
                    <select
                      v-model="row.close"
                      :disabled="!row.enabled"
                      class="appearance-none h-8 pl-2.5 pr-6 rounded bg-surface-2 border border-line-strong text-xs text-ink tnum disabled:opacity-50"
                    >
                      <option v-for="slot in TIME_SLOTS" :key="slot" :value="slot">{{ slot }}</option>
                    </select>
                    <svg class="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-ink-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M6 9l6 6 6-6" />
                    </svg>
                  </div>
                </div>
                <div class="flex items-center gap-1.5">
                  <span class="text-[11px] text-ink-muted">{{ $t('my_shop.status') }}</span>
                  <button
                    type="button"
                    role="switch"
                    :aria-checked="row.enabled"
                    :class="[
                      'relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors',
                      row.enabled ? 'bg-primary' : 'bg-line-strong',
                    ]"
                    @click="row.enabled = !row.enabled"
                  >
                    <span
                      :class="[
                        'pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow transform transition-transform mt-0.5',
                        row.enabled ? 'translate-x-4' : 'translate-x-0.5',
                      ]"
                    />
                  </button>
                </div>
              </div>
            </section>

            <!-- Payout Account -->
            <section class="flex flex-col gap-2">
              <h3 class="text-sm font-bold text-ink">{{ $t('my_shop.payout_title') }}</h3>
              <button
                type="button"
                class="flex items-center justify-between gap-3 p-3 rounded-2xl border border-line bg-surface-2/60 text-left hover:bg-surface-2"
                @click="modal = 'payout'"
              >
                <span class="flex items-center gap-3 min-w-0">
                  <span class="w-10 h-10 rounded-xl border border-red-200 bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                    <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                      <rect x="3" y="5" width="18" height="14" rx="2" />
                      <circle cx="9" cy="12" r="2" />
                      <path d="M14 10h4M14 14h4" />
                    </svg>
                  </span>
                  <span class="min-w-0">
                    <span class="block text-sm font-semibold text-ink truncate">
                      {{ form.payoutAccount ? `${form.payoutAccount.bankName} · ${form.payoutAccount.accountNumber}` : $t('my_shop.payout_pick') }}
                    </span>
                    <span class="block text-xs text-ink-muted">{{ form.payoutAccount?.accountName || $t('my_shop.payout_hint') }}</span>
                  </span>
                </span>
                <svg class="w-4 h-4 text-ink-subtle shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </section>
          </div>
        </div>

        <!-- Terms & Conditions -->
        <label class="flex items-center gap-2.5 text-xs text-ink cursor-pointer">
          <input v-model="acceptedTerms" type="checkbox" class="h-4 w-4 rounded border-line-strong text-primary focus:ring-primary" >
          <span>
            {{ $t('my_shop.terms_prefix') }}
            <button type="button" class="underline font-semibold text-ink hover:text-primary-ink" @click.stop="modal = 'terms'">
              {{ $t('my_shop.terms_link') }}
            </button>
          </span>
        </label>

        <FormError :message="error" />

        <button
          type="submit"
          :disabled="submitting || uploading"
          class="btn-primary w-full"
        >
          {{ submitting ? $t('my_shop.saving') : $t('my_shop.save') }}
        </button>
      </div>
    </form>

    <!-- Location Modal -->
    <div v-if="modal === 'location'" class="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center p-4" @click.self="modal = null">
      <div class="w-full max-w-sm rounded-2xl bg-white p-4 flex flex-col gap-3 shadow-xl">
        <h3 class="text-sm font-bold text-ink">{{ $t('my_shop.location_modal_title') }}</h3>
        <button type="button" class="btn-outline w-full text-xs" @click="useCurrentGps">
          {{ $t('my_shop.location_gps') }}
        </button>
        <input
          v-model.trim="locationDraft"
          type="text"
          maxlength="255"
          :placeholder="$t('my_shop.location_url_placeholder')"
          class="input-field text-sm"
        >
        <div class="flex justify-end gap-2">
          <button type="button" class="btn-ghost text-xs" @click="modal = null">{{ $t('my_shop.cancel') }}</button>
          <button type="button" class="btn-primary text-xs" @click="saveLocation">{{ $t('my_shop.done') }}</button>
        </div>
      </div>
    </div>

    <!-- Courier Branch Modal -->
    <div v-if="modal === 'courier'" class="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center p-4" @click.self="modal = null">
      <div class="w-full max-w-sm rounded-2xl bg-white p-4 flex flex-col gap-3 shadow-xl">
        <h3 class="text-sm font-bold text-ink">
          {{ activeCourier === 'houngAloun' ? $t('my_shop.courier_hal') : $t('my_shop.courier_flash') }}
        </h3>
        <input
          v-model.trim="courierDraft"
          type="text"
          maxlength="120"
          :placeholder="$t('my_shop.courier_branch_placeholder')"
          class="input-field text-sm"
        >
        <div class="flex justify-end gap-2">
          <button type="button" class="btn-ghost text-xs" @click="modal = null">{{ $t('my_shop.cancel') }}</button>
          <button type="button" class="btn-primary text-xs" @click="saveCourier">{{ $t('my_shop.done') }}</button>
        </div>
      </div>
    </div>

    <!-- Payout Account Modal -->
    <div v-if="modal === 'payout'" class="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center p-4" @click.self="modal = null">
      <div class="w-full max-w-sm rounded-2xl bg-white p-4 flex flex-col gap-3 shadow-xl">
        <h3 class="text-sm font-bold text-ink">{{ $t('my_shop.payout_title') }}</h3>
        <input v-model.trim="payoutDraft.bankName" type="text" maxlength="80" :placeholder="$t('my_shop.payout_bank')" class="input-field text-sm" >
        <input v-model.trim="payoutDraft.accountName" type="text" maxlength="120" :placeholder="$t('my_shop.payout_name')" class="input-field text-sm" >
        <input v-model.trim="payoutDraft.accountNumber" type="text" maxlength="60" :placeholder="$t('my_shop.payout_number')" class="input-field text-sm tnum" >
        <div class="flex justify-end gap-2">
          <button type="button" class="btn-ghost text-xs" @click="modal = null">{{ $t('my_shop.cancel') }}</button>
          <button type="button" class="btn-primary text-xs" @click="savePayout">{{ $t('my_shop.done') }}</button>
        </div>
      </div>
    </div>

    <!-- Terms Modal -->
    <div v-if="modal === 'terms'" class="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center p-4" @click.self="modal = null">
      <div class="w-full max-w-sm rounded-2xl bg-white p-4 flex flex-col gap-3 shadow-xl">
        <h3 class="text-sm font-bold text-ink">{{ $t('my_shop.terms_link') }}</h3>
        <p class="text-xs text-ink-muted leading-relaxed">{{ $t('my_shop.terms_body') }}</p>
        <div class="flex justify-end">
          <button type="button" class="btn-primary text-xs" @click="modal = null">{{ $t('my_shop.done') }}</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useAuthStore } from '../../application/stores/auth';
import { useAddressLists } from '../../composables/useAddressLists';
import { shopRepository, type ShopOpeningHour, type ShopPayoutAccount } from '../../infrastructure/api/ShopRepository';
import { getErrorMessage } from '../../utils/errors';

const emit = defineEmits<{ back: []; created: [shopId: number] }>();

const { t } = useI18n();
const authStore = useAuthStore();
const config = useRuntimeConfig();
const resolveUrl = (url: string) => (url.startsWith('http') ? url : `${String(config.public.apiBaseUrl).replace(/\/api\/?$/, '')}${url}`);

const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
const TIME_SLOTS = Array.from({ length: 17 }, (_, i) => `${String(i + 6).padStart(2, '0')}:00`);

const form = reactive({
  name: '',
  nameEn: '',
  slug: '',
  phone: '',
  logoUrl: '',
  coverUrl: '',
  houseNo: '',
  locationUrl: '',
  shippingCouriers: { houngAloun: '', flashExpress: '' },
  openingHours: DAYS.map((day): ShopOpeningHour => ({ day, open: '08:00', close: '16:00', enabled: true })),
  payoutAccount: null as ShopPayoutAccount | null,
});

const address = reactive({ province: '', district: '', village: '', detail: '' });
const { provinces, districts, label, load, pickProvince } = useAddressLists(address);
onMounted(() => { void load().catch(() => {}); });

const showOptional = ref(false);
const slugEdited = ref(false);
const acceptedTerms = ref(false);
const uploading = ref(false);
const submitting = ref(false);
const error = ref('');

const modal = ref<null | 'location' | 'courier' | 'payout' | 'terms'>(null);
const locationDraft = ref('');
const activeCourier = ref<'houngAloun' | 'flashExpress'>('houngAloun');
const courierDraft = ref('');
const payoutDraft = reactive<ShopPayoutAccount>({ bankName: '', accountName: '', accountNumber: '' });

const localPhone = computed({
  get: () => form.phone.replace(/^\+?85620/, '').replace(/^020/, ''),
  set: (v: string) => {
    const digits = v.replace(/\D/g, '').slice(0, 10);
    form.phone = digits ? `+85620${digits}` : '';
  },
});

const LAO_WORDS: [string, string][] = [
  ['ຮ້ານ', 'shop-'], ['ແຟຊັ່ນ', 'fashion-'], ['ວຽງຈັນ', 'vientiane-'], ['ຫຼວງພະບາງ', 'luangprabang-'],
  ['ປາກເຊ', 'pakse-'], ['ສະຫວັນນະເຂດ', 'savannakhet-'], ['ເສື້ອຜ້າ', 'clothes-'], ['ເກີບ', 'shoes-'],
  ['ກະເປົາ', 'bag-'], ['ເຄື່ອງສຳອາງ', 'cosmetics-'], ['ອາຫານ', 'food-'], ['ຄາເຟ່', 'cafe-'],
  ['ມິນິມາດ', 'minimart-'], ['ໄອທີ', 'it-'], ['ມືຖື', 'mobile-'], ['ລາວ', 'lao-'],
  ['ຂາຍດີ', 'khaidee-'], ['ອອນລາຍ', 'online-'], ['ຕະຫຼາດ', 'market-'],
];
const LAO_CHARS: Record<string, string> = {
  ກ: 'k', ຂ: 'kh', ຄ: 'kh', ງ: 'ng', ຈ: 'ch', ສ: 's', ຊ: 'x', ຍ: 'ny',
  ດ: 'd', ຕ: 't', ຖ: 'th', ທ: 'th', ນ: 'n', ບ: 'b', ປ: 'p', ຜ: 'ph',
  ຝ: 'f', ພ: 'ph', ຟ: 'f', ມ: 'm', ຢ: 'y', ຣ: 'r', ລ: 'l', ວ: 'v',
  ຫ: 'h', ອ: 'o', ຮ: 'h', ໜ: 'n', ໝ: 'm', ຫຼ: 'l',
  ະ: 'a', າ: 'a', 'ິ': 'i', 'ີ': 'i', 'ຶ': 'u', 'ື': 'u', 'ຸ': 'ou', 'ູ': 'ou',
  ເ: 'e', ແ: 'ae', ໂ: 'o', ໄ: 'ai', ໃ: 'ai', 'ຳ': 'am', 'ັ': 'a', 'ົ': 'o', ຽ: 'ia',
};

const toSlug = (raw: string) => {
  let s = raw.toLowerCase().trim();
  for (const [lao, en] of LAO_WORDS) s = s.replaceAll(lao, `-${en}`);
  let out = '';
  for (const ch of s) {
    if (/[a-z0-9]/.test(ch)) out += ch;
    else if (ch in LAO_CHARS) out += LAO_CHARS[ch];
    else if (/[\s\-_./]/.test(ch)) out += '-';
  }
  return out.replace(/-+/g, '-').replace(/^-+|-+$/g, '').slice(0, 100);
};

const syncSlug = () => {
  if (slugEdited.value) return;
  form.slug = toSlug(form.nameEn || form.name);
};

const onPickImage = async (e: Event, kind: 'logo' | 'cover') => {
  const file = (e.target as HTMLInputElement).files?.[0];
  if (!file) return;
  error.value = '';
  uploading.value = true;
  try {
    const url = await shopRepository.uploadImage(file);
    if (kind === 'logo') form.logoUrl = url;
    else form.coverUrl = url;
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    uploading.value = false;
  }
};

const useCurrentGps = () => {
  if (!navigator.geolocation) return;
  navigator.geolocation.getCurrentPosition((pos) => {
    locationDraft.value = `${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}`;
  });
};

const saveLocation = () => {
  form.locationUrl = locationDraft.value;
  modal.value = null;
};

const openCourier = (key: 'houngAloun' | 'flashExpress') => {
  activeCourier.value = key;
  courierDraft.value = form.shippingCouriers[key];
  modal.value = 'courier';
};

const saveCourier = () => {
  form.shippingCouriers[activeCourier.value] = courierDraft.value;
  modal.value = null;
};

const applyHoursToAll = () => {
  const first = form.openingHours[0];
  if (!first) return;
  for (const row of form.openingHours) {
    row.open = first.open;
    row.close = first.close;
    row.enabled = first.enabled;
  }
};

const savePayout = () => {
  form.payoutAccount = payoutDraft.bankName && payoutDraft.accountNumber
    ? { ...payoutDraft }
    : null;
  modal.value = null;
};

const onSubmit = async () => {
  error.value = '';
  if (!form.name.trim()) {
    error.value = t('my_shop.validation_name');
    return;
  }
  if (form.slug.trim().length < 2) {
    error.value = t('my_shop.validation_slug');
    return;
  }
  if (!acceptedTerms.value) {
    error.value = t('my_shop.validation_terms');
    return;
  }
  submitting.value = true;
  try {
    const shop = await authStore.registerShop({
      name: form.name.trim(),
      nameEn: form.nameEn.trim() || null,
      slug: form.slug.trim(),
      phone: form.phone.trim() || null,
      logoUrl: form.logoUrl || null,
      coverUrl: form.coverUrl || null,
      province: address.province || null,
      district: address.district || null,
      village: address.village || null,
      houseNo: form.houseNo || null,
      locationUrl: form.locationUrl || null,
      shippingCouriers: form.shippingCouriers,
      openingHours: form.openingHours,
      payoutAccount: form.payoutAccount,
    });
    emit('created', shop.shopId);
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    submitting.value = false;
  }
};
</script>
