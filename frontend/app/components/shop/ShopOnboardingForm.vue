<template>
  <div class="w-full max-w-md md:max-w-5xl mx-auto min-h-screen md:min-h-0 md:py-4 pb-10">
    <!-- Top bar: mobile sticky bar / desktop page header -->
    <div class="sticky top-0 z-20 flex items-center justify-between px-4 md:px-0 h-12 md:h-auto bg-surface/95 md:bg-transparent backdrop-blur md:backdrop-blur-none border-b border-line md:border-b-0 md:mb-4">
      <div class="flex items-center gap-3">
        <button
          type="button"
          class="p-1.5 -ml-1.5 md:ml-0 md:px-3 md:py-1.5 md:rounded-lg md:border md:border-line md:bg-surface md:hover:bg-surface-2 text-ink hover:text-primary-ink inline-flex items-center gap-1.5 text-sm font-semibold transition-colors"
          :aria-label="$t('my_shop.cancel')"
          @click="emit('back')"
        >
          <AppIcon name="back" class="h-4 w-4" />
          <span class="hidden md:inline">{{ $t('my_shop.cancel') }}</span>
        </button>
        <div class="hidden md:block">
          <h1 class="text-xl font-extrabold text-ink">{{ $t('my_shop.new_title') }}</h1>
          <p class="text-xs text-ink-muted">ກະລຸນາປ້ອນຂໍ້ມູນຮ້ານຄ້າຂອງທ່ານ (ຂໍ້ມູນເພີ່ມເຕີມສາມາດປັບປ່ຽນພາຍຫຼັງໄດ້ທຸກເວລາ)</p>
        </div>
      </div>
      <h1 class="md:hidden text-base font-bold text-ink">{{ $t('my_shop.new_title') }}</h1>
      <span class="w-8 md:hidden" aria-hidden="true" />
    </div>

    <form class="flex flex-col gap-5" novalidate @submit.prevent="onSubmit">
      <!-- Cover banner + overlapping circular shop avatar -->
      <div class="panel overflow-visible">
        <div class="relative mb-14">
          <div
            class="h-36 sm:h-44 md:h-48 w-full md:rounded-t-xl bg-gradient-to-br from-[#0E295E] via-[#173B82] to-[#1E4FA8] bg-cover bg-center relative overflow-hidden"
            :style="form.coverUrl ? { backgroundImage: `url(${resolveUrl(form.coverUrl)})` } : undefined"
          >
            <div class="hidden md:flex flex-col items-center justify-center h-full text-white/70 pointer-events-none select-none">
              <span class="text-xs font-medium tracking-wide">ຮູບໜ້າປົກຮ້ານຄ້າ (Cover Banner)</span>
            </div>
            <label
              class="absolute right-3 bottom-3 px-3 h-9 rounded-full bg-white/95 hover:bg-white text-ink shadow flex items-center gap-1.5 cursor-pointer text-xs font-semibold transition-transform active:scale-95"
              :title="$t('my_shop.uploading')"
            >
              <input type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" @change="onPickImage($event, 'cover')" >
              <svg class="w-4 h-4 text-ink-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M3 7h4l2-2h6l2 2h4v12H3V7z" />
                <circle cx="12" cy="13" r="3.5" />
              </svg>
              <span class="hidden sm:inline">ປ່ຽນຮູບປົກ</span>
            </label>
          </div>

          <div class="absolute left-1/2 md:left-6 -bottom-11 md:-bottom-12 -translate-x-1/2 md:translate-x-0">
            <div class="relative">
              <div class="w-24 h-24 md:w-28 md:h-28 rounded-full border-4 border-surface bg-gradient-to-br from-[#CFD9E8] to-[#DCE8F2] shadow-md overflow-hidden flex items-center justify-center">
                <img v-if="form.logoUrl" :src="resolveUrl(form.logoUrl)" alt="" class="w-full h-full object-cover" >
                <AppIcon v-else name="store" class="h-9 w-9 text-primary/50" />
              </div>
              <label
                class="absolute right-0 bottom-0 w-8 h-8 rounded-full bg-surface hover:bg-surface-2 text-ink shadow border border-line flex items-center justify-center cursor-pointer"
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
        </div>

        <!-- Core required fields inside the top card -->
        <div class="px-4 pb-5 md:px-6 md:pb-6 flex flex-col gap-4">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="min-w-0">
              <label class="block text-sm font-semibold text-ink mb-1.5 truncate">{{ $t('my_shop.name_placeholder') }} <span class="text-danger">*</span></label>
              <input
                v-model="form.name"
                type="text"
                required
                maxlength="150"
                :placeholder="$t('my_shop.name_placeholder')"
                class="input-field w-full"
                @input="syncSlug"
              >
            </div>

            <div class="min-w-0">
              <label class="block text-sm font-semibold text-ink mb-1.5 truncate">{{ $t('my_shop.name_en_placeholder') }}</label>
              <input
                v-model="form.nameEn"
                type="text"
                maxlength="150"
                :placeholder="$t('my_shop.name_en_placeholder')"
                class="input-field w-full"
                @input="syncSlug"
              >
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="min-w-0">
              <label class="block text-sm font-semibold text-ink mb-1.5">{{ $t('my_shop.slug_label') }} <span class="text-danger">*</span></label>
              <div class="flex min-w-0">
                <span class="inline-flex items-center px-3 text-xs sm:text-sm font-semibold text-ink-muted bg-surface-2 border border-r-0 border-line-strong rounded-l select-none shrink-0">/shop/</span>
                <input
                  v-model="form.slug"
                  type="text"
                  required
                  minlength="2"
                  maxlength="100"
                  placeholder="your-shop"
                  class="input-field min-w-0 flex-1 rounded-l-none font-mono text-sm"
                  @input="slugEdited = !!form.slug.trim()"
                >
              </div>
            </div>

            <div class="min-w-0">
              <label class="block text-sm font-semibold text-ink mb-1.5">{{ $t('my_shop.phone') }}</label>
              <PhoneInput v-model="form.phone" placeholder="55123456" />
            </div>
          </div>
        </div>
      </div>

      <!-- Mobile-only collapsible trigger (< md) -->
      <div class="md:hidden px-4">
        <button
          type="button"
          class="panel w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-surface-2/70"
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
      </div>

      <!-- Additional details: collapsible on Mobile (< md), ALWAYS OPEN 2-column grid on Desktop (md:) -->
      <div
        :class="[
          'px-4 md:px-0 flex-col md:grid md:grid-cols-12 gap-5 items-start',
          showOptional ? 'flex' : 'hidden md:grid',
        ]"
      >
        <!-- Left column on Desktop (7 cols): Address, Location, Couriers, Payout Account -->
        <div class="md:col-span-7 flex flex-col gap-5 w-full">
          <!-- Card: Shop Address & Map Location -->
          <section class="panel p-5 flex flex-col gap-3.5">
            <div class="flex items-center gap-2">
              <div class="w-7 h-7 rounded-lg bg-primary-soft text-primary-ink flex items-center justify-center shrink-0">
                <AppIcon name="home" class="h-4 w-4" />
              </div>
              <div>
                <h3 class="text-sm font-bold text-ink">{{ $t('my_shop.address_title') }}</h3>
                <p class="text-[11px] text-ink-muted">ທີ່ຢູ່ສຳລັບໃຫ້ລູກຄ້າ ແລະ ຂົນສົ່ງຕິດຕໍ່ຮັບສິນຄ້າ</p>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-3">
              <label class="flex flex-col gap-1">
                <span class="text-xs font-semibold text-ink-muted">{{ $t('my_shop.province') }}</span>
                <select
                  :value="address.province"
                  class="input-field min-w-0"
                  @change="pickProvince(($event.target as HTMLSelectElement).value)"
                >
                  <option value="">— {{ $t('my_shop.province') }} —</option>
                  <option v-for="p in provinces" :key="p.provinceId" :value="p.nameLo">{{ label(p) }}</option>
                </select>
              </label>

              <label class="flex flex-col gap-1">
                <span class="text-xs font-semibold text-ink-muted">{{ $t('my_shop.district') }}</span>
                <select
                  v-model="address.district"
                  :disabled="!address.province"
                  class="input-field min-w-0 disabled:opacity-60"
                >
                  <option value="">— {{ $t('my_shop.district') }} —</option>
                  <option v-for="d in districts" :key="d.districtId" :value="d.nameLo">{{ label(d) }}</option>
                </select>
              </label>
            </div>

            <div class="grid grid-cols-3 gap-2.5">
              <label class="flex flex-col gap-1 min-w-0">
                <span class="text-xs font-semibold text-ink-muted">{{ $t('my_shop.village') }}</span>
                <input
                  v-model.trim="address.village"
                  type="text"
                  maxlength="100"
                  :placeholder="$t('my_shop.village')"
                  class="input-field"
                >
              </label>
              <label class="flex flex-col gap-1 min-w-0">
                <span class="text-xs font-semibold text-ink-muted">ໜ່ວຍ</span>
                <input
                  v-model.trim="form.unitNo"
                  type="text"
                  maxlength="30"
                  placeholder="ໜ່ວຍ"
                  class="input-field"
                >
              </label>
              <label class="flex flex-col gap-1 min-w-0">
                <span class="text-xs font-semibold text-ink-muted">{{ $t('my_shop.house_no') }}</span>
                <input
                  v-model.trim="form.houseNo"
                  type="text"
                  maxlength="50"
                  :placeholder="$t('my_shop.house_no')"
                  class="input-field"
                >
              </label>
            </div>

            <button
              type="button"
              class="flex items-center justify-between p-3 rounded-xl border border-line bg-surface-2/50 hover:bg-surface-2 text-left transition-colors"
              @click="modal = 'location'"
            >
              <span class="flex items-center gap-3 min-w-0">
                <span class="w-9 h-9 rounded-full bg-red-500/10 text-red-600 flex items-center justify-center shrink-0">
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

          <!-- Card: Shipping Couriers & Payout Bank Account -->
          <section class="panel p-5 flex flex-col gap-4">
            <div class="flex items-center gap-2">
              <div class="w-7 h-7 rounded-lg bg-amber-500/15 text-amber-600 flex items-center justify-center shrink-0">
                <AppIcon name="truck" class="h-4 w-4" />
              </div>
              <div>
                <h3 class="text-sm font-bold text-ink">{{ $t('my_shop.couriers_title') }} & {{ $t('my_shop.payout_title') }}</h3>
                <p class="text-[11px] text-ink-muted">{{ $t('my_shop.couriers_subtitle') }}</p>
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                class="flex items-center justify-between p-3 rounded-xl border border-line bg-surface-2/50 hover:bg-surface-2 text-left transition-colors"
                @click="openCourier('houngAloun')"
              >
                <span class="flex items-center gap-3 min-w-0">
                  <span class="w-9 h-9 rounded-full bg-[#E11D48] text-white text-[10px] font-bold flex items-center justify-center shrink-0">HAL</span>
                  <span class="min-w-0">
                    <span class="block text-sm font-semibold text-ink truncate">{{ $t('my_shop.courier_hal') }}</span>
                    <span class="block text-xs text-ink-muted truncate">{{ form.shippingCouriers.houngAloun || $t('my_shop.courier_pick') }}</span>
                  </span>
                </span>
                <svg class="w-4 h-4 text-ink-subtle shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </button>

              <button
                type="button"
                class="flex items-center justify-between p-3 rounded-xl border border-line bg-surface-2/50 hover:bg-surface-2 text-left transition-colors"
                @click="openCourier('flashExpress')"
              >
                <span class="flex items-center gap-3 min-w-0">
                  <span class="w-9 h-9 rounded-full bg-[#FACC15] text-ink text-[9px] font-extrabold flex items-center justify-center shrink-0">FLASH</span>
                  <span class="min-w-0">
                    <span class="block text-sm font-semibold text-ink truncate">{{ $t('my_shop.courier_flash') }}</span>
                    <span class="block text-xs text-ink-muted truncate">{{ form.shippingCouriers.flashExpress || $t('my_shop.courier_pick') }}</span>
                  </span>
                </span>
                <svg class="w-4 h-4 text-ink-subtle shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>

            <!-- Payout Account -->
            <div class="pt-1">
              <label class="block text-xs font-semibold text-ink-muted mb-1.5">{{ $t('my_shop.payout_title') }}</label>
              <button
                type="button"
                class="w-full flex items-center justify-between gap-3 p-3 rounded-xl border border-line bg-surface-2/50 text-left hover:bg-surface-2 transition-colors"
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
            </div>
          </section>
        </div>

        <!-- Right column on Desktop (5 cols): Opening Hours & Submit Panel -->
        <div class="md:col-span-5 flex flex-col gap-5 w-full">
          <!-- Card: Opening Hours -->
          <section class="panel p-5 flex flex-col gap-3">
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-2">
                <div class="w-7 h-7 rounded-lg bg-emerald-500/15 text-emerald-600 flex items-center justify-center shrink-0">
                  <AppIcon name="clock" class="h-4 w-4" />
                </div>
                <h3 class="text-sm font-bold text-ink">{{ $t('my_shop.hours_title') }}</h3>
              </div>
              <button type="button" class="text-xs font-semibold text-primary hover:underline" @click="applyHoursToAll">
                {{ $t('my_shop.apply_all_days') }}
              </button>
            </div>

            <div class="flex flex-col gap-2">
              <div
                v-for="row in form.openingHours"
                :key="row.day"
                class="grid grid-cols-[60px_1fr_auto] items-center gap-2 py-0.5 text-xs"
              >
                <span class="font-semibold text-ink">{{ $t(`my_shop.days.${row.day}`) }}</span>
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
            </div>
          </section>

          <!-- Card: Terms & Save Action on Desktop -->
          <section class="hidden md:flex panel p-5 flex-col gap-4">
            <label class="flex items-center gap-2.5 text-xs text-ink cursor-pointer">
              <input v-model="acceptedTerms" type="checkbox" class="h-4 w-4 rounded border-line-strong text-primary focus:ring-primary" >
              <span>
                {{ $t('my_shop.terms_prefix') }}
                <button type="button" class="underline font-semibold text-primary-ink hover:opacity-80" @click.stop="modal = 'terms'">
                  {{ $t('my_shop.terms_link') }}
                </button>
              </span>
            </label>

            <FormError :message="error" />

            <div class="flex items-center justify-end gap-2.5">
              <button type="button" class="btn-secondary" @click="emit('back')">
                <AppIcon name="close" class="h-4 w-4" />{{ $t('my_shop.cancel') }}
              </button>
              <button
                type="submit"
                :disabled="submitting || uploading"
                class="btn-primary flex-1"
              >
                <AppIcon name="check" class="h-4 w-4" />{{ submitting ? $t('my_shop.saving') : $t('my_shop.save') }}
              </button>
            </div>
          </section>
        </div>
      </div>

      <!-- Mobile-only Terms & Save Button (< md) -->
      <div class="md:hidden px-4 flex flex-col gap-3">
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
          <AppIcon name="check" class="h-4 w-4" />{{ submitting ? $t('my_shop.saving') : $t('my_shop.save') }}
        </button>
      </div>
    </form>

    <!-- Location Modal -->
    <AppModal :open="modal === 'location'" :title="$t('my_shop.location_modal_title')" size="sm" @update:open="(v) => !v && (modal = null)">
      <div class="flex flex-col gap-3">
        <button type="button" class="btn-secondary w-full text-xs" @click="useCurrentGps">
          <AppIcon name="globe" class="h-3.5 w-3.5" />{{ $t('my_shop.location_gps') }}
        </button>
        <input
          v-model.trim="locationDraft"
          type="text"
          maxlength="255"
          :placeholder="$t('my_shop.location_url_placeholder')"
          class="input-field text-sm"
        >
      </div>
      <template #footer>
        <button type="button" class="btn-secondary" @click="modal = null"><AppIcon name="close" class="h-4 w-4" />{{ $t('my_shop.cancel') }}</button>
        <button type="button" class="btn-primary" @click="saveLocation"><AppIcon name="check" class="h-4 w-4" />{{ $t('my_shop.done') }}</button>
      </template>
    </AppModal>

    <!-- Courier Branch Modal -->
    <AppModal :open="modal === 'courier'" :title="activeCourier === 'houngAloun' ? $t('my_shop.courier_hal') : $t('my_shop.courier_flash')" size="sm" @update:open="(v) => !v && (modal = null)">
      <input
        v-model.trim="courierDraft"
        type="text"
        maxlength="120"
        :placeholder="$t('my_shop.courier_branch_placeholder')"
        class="input-field text-sm"
      >
      <template #footer>
        <button type="button" class="btn-secondary" @click="modal = null"><AppIcon name="close" class="h-4 w-4" />{{ $t('my_shop.cancel') }}</button>
        <button type="button" class="btn-primary" @click="saveCourier"><AppIcon name="check" class="h-4 w-4" />{{ $t('my_shop.done') }}</button>
      </template>
    </AppModal>

    <!-- Payout Account Modal -->
    <AppModal :open="modal === 'payout'" :title="$t('my_shop.payout_title')" size="sm" @update:open="(v) => !v && (modal = null)">
      <div class="flex flex-col gap-3">
        <input v-model.trim="payoutDraft.bankName" type="text" maxlength="80" :placeholder="$t('my_shop.payout_bank')" class="input-field text-sm" >
        <input v-model.trim="payoutDraft.accountName" type="text" maxlength="120" :placeholder="$t('my_shop.payout_name')" class="input-field text-sm" >
        <input v-model.trim="payoutDraft.accountNumber" type="text" maxlength="60" :placeholder="$t('my_shop.payout_number')" class="input-field text-sm tnum" >
      </div>
      <template #footer>
        <button type="button" class="btn-secondary" @click="modal = null"><AppIcon name="close" class="h-4 w-4" />{{ $t('my_shop.cancel') }}</button>
        <button type="button" class="btn-primary" @click="savePayout"><AppIcon name="check" class="h-4 w-4" />{{ $t('my_shop.done') }}</button>
      </template>
    </AppModal>

    <!-- Terms Modal -->
    <AppModal :open="modal === 'terms'" :title="$t('my_shop.terms_link')" size="sm" @update:open="(v) => !v && (modal = null)">
      <p class="text-xs text-ink-muted leading-relaxed">{{ $t('my_shop.terms_body') }}</p>
      <template #footer>
        <button type="button" class="btn-primary" @click="modal = null"><AppIcon name="check" class="h-4 w-4" />{{ $t('my_shop.done') }}</button>
      </template>
    </AppModal>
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
  unitNo: '',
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
      houseNo: [form.unitNo.trim() ? `ໜ່ວຍ ${form.unitNo.trim()}` : '', form.houseNo.trim()].filter(Boolean).join(' · ') || null,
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
