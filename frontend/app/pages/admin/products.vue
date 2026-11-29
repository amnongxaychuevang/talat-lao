<template>
  <div class="flex flex-col gap-5 page-enter">
    <!-- Search and filters on the left; add on the right (same layout as the orders page) -->
    <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:flex-1">
        <SearchInput v-model="input" :placeholder="$t('product.search_placeholder')" @input="onInput" @clear="clear" />
        <div class="flex items-center gap-2 overflow-x-auto scrollbar-none sm:overflow-visible sm:flex-1">
          <select v-model="categoryId" class="input-field w-auto shrink-0" :aria-label="$t('product.category')" @change="reload">
            <option :value="undefined">{{ $t('shop.all_categories') }}</option>
            <option v-for="c in categories" :key="c.categoryId" :value="c.categoryId">{{ c.name }}</option>
          </select>
          <!-- Only for shops that use brands -->
          <select v-if="brands.length" v-model="brand" class="input-field w-auto shrink-0" :aria-label="$t('product.brand')" @change="reload">
            <option value="">{{ $t('product.all_brands') }}</option>
            <option v-for="b in brands" :key="b" :value="b">{{ b }}</option>
          </select>
          <label
            :class="[
              'inline-flex items-center gap-2 h-9 px-3 rounded border text-sm cursor-pointer select-none shrink-0 whitespace-nowrap transition-colors',
              includeInactive ? 'bg-primary-soft border-primary text-primary-ink font-semibold' : 'bg-surface border-line-strong text-ink-muted hover:bg-surface-2 hover:text-ink'
            ]"
          >
            <input v-model="includeInactive" type="checkbox" class="sr-only" @change="reload">
            <span :class="['w-7 h-4 rounded-full p-0.5 transition-colors flex items-center', includeInactive ? 'bg-primary' : 'bg-line-strong']">
              <span :class="['w-3 h-3 rounded-full bg-white shadow-xs transition-transform', includeInactive ? 'translate-x-3' : 'translate-x-0']" />
            </span>
            <span>{{ $t('product.show_hidden') }}</span>
          </label>
          <label
            :class="[
              'inline-flex items-center gap-2 h-9 px-3 rounded border text-sm cursor-pointer select-none shrink-0 whitespace-nowrap transition-colors',
              lowStockOnly ? 'bg-primary-soft border-primary text-primary-ink font-semibold' : 'bg-surface border-line-strong text-ink-muted hover:bg-surface-2 hover:text-ink'
            ]"
          >
            <input v-model="lowStockOnly" type="checkbox" class="sr-only" @change="reload">
            <span :class="['w-7 h-4 rounded-full p-0.5 transition-colors flex items-center', lowStockOnly ? 'bg-primary' : 'bg-line-strong']">
              <span :class="['w-3 h-3 rounded-full bg-white shadow-xs transition-transform', lowStockOnly ? 'translate-x-3' : 'translate-x-0']" />
            </span>
            <span>{{ $t('product.low_stock_only') }}</span>
          </label>
          <div class="flex items-center gap-2 ml-auto shrink-0">
            <button v-if="authStore.isAdmin" type="button" class="btn-secondary shrink-0 px-3 whitespace-nowrap" @click="openBulk"><AppIcon name="plus" class="h-4 w-4" />{{ $t('variant_bulk.title') }}</button>
            <button type="button" class="btn-primary shrink-0 px-3 sm:px-4 whitespace-nowrap" @click="openCreate"><AppIcon name="plus" class="h-4 w-4" />{{ $t('product.add') }}</button>
          </div>
        </div>
      </div>
    </div>

    <section class="panel overflow-hidden">
      <LoadingSpinner v-if="loading && !products.length" />
      <ErrorState v-else-if="error" :message="error" retry @retry="load" />
      <EmptyState v-else-if="!products.length" :message="$t('shop.no_products')" icon="box" />
      <div v-else class="overflow-x-auto">
        <table class="data-table w-full min-w-max">
          <thead>
            <tr>
              <th class="w-12">#</th>
              <th class="w-14" />
              <th>{{ $t('product.sku') }}</th>
              <th>{{ $t('product.name') }}</th>
              <th v-if="brands.length">{{ $t('product.brand') }}</th>
              <th>{{ $t('product.color') }}</th>
              <th>{{ $t('product.size') }}</th>
              <th>{{ $t('product.category') }}</th>
              <th class="text-right">{{ $t('product.price') }}</th>
              <th>{{ $t('product.promo_title') }}</th>
              <th class="text-right">{{ $t('product.stock') }}</th>
              <template v-if="authStore.isAdmin">
                <th class="text-right">{{ $t('product.cost') }}</th>
                <th class="text-right">{{ $t('report.stock_value') }}</th>
              </template>
              <th>{{ $t('product.status') }}</th>
              <th class="w-24 text-right whitespace-nowrap">{{ $t('common.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(p, i) in products" :key="p.productId">
              <td class="tnum text-ink-subtle">{{ (page - 1) * limit + i + 1 }}</td>
              <td>
                <div class="w-8 h-8 -my-1 rounded bg-surface-2 overflow-hidden flex items-center justify-center">
                  <img v-if="thumb(p.imageUrl)" :src="thumb(p.imageUrl)!" :alt="p.name" class="w-full h-full object-cover" >
                  <AppIcon v-else name="image" class="h-4 w-4 text-ink-subtle" />
                </div>
              </td>
              <td class="font-mono text-xs">{{ p.sku }}</td>
              <td class="font-medium">
                {{ p.name }}
                <span v-if="p.tracksExpiry" class="badge-info ml-1" :title="$t('product.tracks_expiry')">{{ $t('expiry.badge') }}</span>
              </td>
              <td v-if="brands.length" :class="p.brand ? '' : 'text-ink-subtle'">{{ p.brand || '—' }}</td>
              <td :class="p.color ? '' : 'text-ink-subtle'">{{ p.color || '—' }}</td>
              <td :class="p.size ? '' : 'text-ink-subtle'">{{ p.size || '—' }}</td>
              <td class="text-ink-muted">{{ p.category ?? '—' }}</td>
              <td class="text-right tnum">{{ f.money(p.standardPrice) }}</td>
              <td>
                <span v-if="promoState(p)" :class="promoState(p)!.tone">{{ promoState(p)!.text }}</span>
                <span v-else class="text-ink-subtle">—</span>
              </td>
              <td :class="['text-right tnum font-semibold', (p.stockQty ?? 0) <= 0 ? 'text-danger' : (p.stockQty ?? 0) <= 5 ? 'text-warning' : '']">{{ f.number(p.stockQty) }}</td>
              <template v-if="authStore.isAdmin">
                <td class="text-right tnum text-ink-muted">{{ f.money(p.costPrice) }}</td>
                <td class="text-right tnum">{{ f.money(p.stockValue) }}</td>
              </template>
              <td><span :class="p.isActive ? 'badge-success' : 'badge-neutral'">{{ p.isActive ? $t('product.on_sale') : $t('product.hidden') }}</span></td>
              <td class="text-right whitespace-nowrap">
                <NuxtLink :to="{ path: '/admin/stock-card', query: { product: p.productId } }" class="btn-ghost px-2" :aria-label="$t('nav.stock_card')" :title="$t('nav.stock_card')"><AppIcon name="list" class="h-4 w-4" /></NuxtLink>
                <button type="button" class="btn-ghost px-2" :aria-label="$t('common.edit')" @click="openEdit(p)"><AppIcon name="edit" class="h-4 w-4" /></button>
                <button v-if="authStore.isAdmin" type="button" class="btn-ghost px-2 text-danger" :aria-label="$t('common.delete')" @click="remove(p)"><AppIcon name="trash" class="h-4 w-4" /></button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <PaginationBar :current-page="page" :total-pages="Math.ceil(total / limit)" :total="total" :page-size="limit" :loading="loading" @update:page="goTo" @update:page-size="(n) => (limit = n)" />
    </section>

    <AppModal v-model:open="modalOpen" :title="editing ? $t('product.edit') : $t('product.add')" size="lg">
      <form id="product-form" class="flex flex-col gap-3.5 max-h-[75vh] overflow-y-auto px-1 pr-2" @submit.prevent="save">
        <p v-if="editing && !authStore.isAdmin" class="rounded border border-warning-line bg-warning-soft px-3 py-2 text-sm text-warning">{{ $t('product.employee_rename_only') }}</p>

        <!-- Section 1: ຂໍ້ມູນພື້ນຖານສິນຄ້າ (Basic Information) -->
        <div class="flex items-center gap-2 pt-1 text-ink">
          <AppIcon name="box" class="h-4 w-4 text-primary" />
          <span class="text-xs font-bold uppercase tracking-wider">{{ $t('product.sec_basic') }}</span>
        </div>

        <!-- Bilingual Names: Lao & English side by side -->
        <div class="grid gap-3 sm:grid-cols-2">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold flex items-center justify-between">
              <span>{{ $t('product.name_lo') }} <span class="text-danger">*</span></span>
            </span>
            <input v-model.trim="form.name" class="input-field" required maxlength="200" :placeholder="$t('product.name_lo')">
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('product.name_en') }}</span>
            <input v-model.trim="form.nameEn" class="input-field" maxlength="200" lang="en" :placeholder="form.name || $t('product.name_en')">
          </label>
        </div>

        <!-- Category & Brand side by side -->
        <div class="grid gap-3 sm:grid-cols-2">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('product.category') }}</span>
            <select v-model="form.categoryId" class="input-field" :disabled="lockOthers">
              <option :value="null">—</option>
              <option v-for="c in categories" :key="c.categoryId" :value="c.categoryId">{{ c.name }}</option>
            </select>
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('product.brand') }} <span class="font-normal text-ink-subtle">({{ $t('common.optional') }})</span></span>
            <input v-model.trim="form.brand" class="input-field" maxlength="100" list="brand-list" :disabled="lockOthers">
            <datalist id="brand-list"><option v-for="b in brands" :key="b" :value="b" /></datalist>
          </label>
        </div>

        <!-- Section 2: ລະຫັດສິນຄ້າ, ລາຄາ ແລະ ຄຸນລັກສະນະ -->
        <div class="flex items-center gap-2 pt-2 text-ink">
          <AppIcon name="tag" class="h-4 w-4 text-primary" />
          <span class="text-xs font-bold uppercase tracking-wider">{{ $t('product.sec_pricing') }}</span>
        </div>

        <!-- SKU & Barcode side by side -->
        <div class="grid gap-3 sm:grid-cols-2">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('product.sku') }}</span>
            <input v-model.trim="form.sku" class="input-field font-mono" maxlength="60" :placeholder="$t('product.sku_auto_hint')" :disabled="lockOthers">
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('product.barcode') }}</span>
            <input v-model.trim="form.barcode" class="input-field font-mono" maxlength="64" inputmode="numeric" :placeholder="$t('product.barcode_hint')" :disabled="lockOthers">
          </label>
        </div>

        <!-- Standard Price & Size side by side with formatted money preview -->
        <div class="grid gap-3 sm:grid-cols-2">
          <label class="flex flex-col gap-1">
            <div class="flex items-center justify-between">
              <span class="text-sm font-semibold">{{ $t('product.price') }} <span class="text-danger">*</span></span>
              <span v-if="form.standardPrice" class="text-xs font-bold text-primary tnum">{{ f.money(form.standardPrice) }}</span>
            </div>
            <input v-model.number="form.standardPrice" type="number" min="0" step="0.01" class="input-field tnum" required :disabled="lockOthers">
          </label>
          <label class="flex flex-col gap-1">
            <span class="text-sm font-semibold">{{ $t('product.size') }} <span class="font-normal text-ink-subtle">({{ $t('common.optional') }})</span></span>
            <input v-model.trim="form.size" class="input-field" maxlength="50" :disabled="lockOthers">
          </label>
        </div>

        <!-- Bilingual Colors: Lao & English side by side -->
        <div class="grid gap-3 sm:grid-cols-2">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('product.color_lo') }}</span>
            <input v-model.trim="form.color" class="input-field" maxlength="50" :disabled="lockOthers">
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('product.color_en') }}</span>
            <input v-model.trim="form.colorEn" class="input-field" maxlength="50" :placeholder="$t('product.color_en_auto')" :disabled="lockOthers">
          </label>
        </div>

        <!-- Section 3: ລາຍລະອຽດສິນຄ້າ (Descriptions) -->
        <div class="flex items-center gap-2 pt-2 text-ink">
          <AppIcon name="file-text" class="h-4 w-4 text-primary" />
          <span class="text-xs font-bold uppercase tracking-wider">{{ $t('product.sec_details') }}</span>
        </div>

        <!-- Bilingual Descriptions: Lao & English side by side on desktop (rows=2 for compact height) -->
        <div class="grid gap-3 sm:grid-cols-2">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('product.description_lo') }}</span>
            <textarea v-model="form.description" rows="2" class="input-field resize-y" maxlength="5000" :placeholder="$t('product.description_hint')" :disabled="lockOthers" />
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('product.description_en') }}</span>
            <textarea v-model="form.descriptionEn" rows="2" class="input-field resize-y" maxlength="5000" lang="en" :placeholder="$t('product.description_en_hint')" :disabled="lockOthers" />
          </label>
        </div>

        <!-- Section 4: ການຕິດຕາມວັນໝົດອາຍຸ (Expiry Tracking) -->
        <div class="flex flex-col gap-2 pt-1">
          <label class="flex items-start gap-2.5 text-sm cursor-pointer select-none">
            <input v-model="form.tracksExpiry" type="checkbox" class="mt-0.5 rounded text-primary focus:ring-primary h-4 w-4" :disabled="lockOthers">
            <div class="flex flex-col">
              <span class="font-bold text-ink">{{ $t('product.tracks_expiry') }}</span>
              <span class="text-xs text-ink-subtle">{{ $t('product.tracks_expiry_hint') }}</span>
            </div>
          </label>

          <!-- Conditionally reveal 2 fields: ວັນທີຜະລິດ ແລະ ວັນທີໝົດອາຍຸ -->
          <div v-if="form.tracksExpiry" class="grid gap-3 sm:grid-cols-2 p-3 rounded-lg bg-surface-2 border border-line">
            <label class="flex flex-col gap-1.5">
              <span class="text-sm font-semibold flex items-center gap-1.5">
                <AppIcon name="calendar" class="h-3.5 w-3.5 text-ink-muted" />
                {{ $t('product.mfg_date') }}
              </span>
              <input v-model="form.mfgDate" type="date" class="input-field tnum" :disabled="lockOthers">
            </label>
            <label class="flex flex-col gap-1.5">
              <span class="text-sm font-semibold flex items-center gap-1.5">
                <AppIcon name="calendar" class="h-3.5 w-3.5 text-danger" />
                {{ $t('product.expiry_date') }}
              </span>
              <input v-model="form.expiryDate" type="date" class="input-field tnum" :disabled="lockOthers">
            </label>
          </div>
        </div>

        <!-- Section 5: ຕົ້ນທຶນ ແລະ ສະຕັອກ (Admin only) with formatted preview -->
        <template v-if="authStore.isAdmin">
          <div class="flex items-center gap-2 pt-2 text-ink">
            <AppIcon name="layers" class="h-4 w-4 text-primary" />
            <span class="text-xs font-bold uppercase tracking-wider">{{ $t('product.sec_inventory') }}</span>
          </div>
          <div class="grid gap-3 sm:grid-cols-2">
            <label class="flex flex-col gap-1">
              <div class="flex items-center justify-between">
                <span class="text-sm font-semibold">{{ $t('product.cost') }}</span>
                <span v-if="form.costPrice" class="text-xs font-semibold text-ink-muted tnum">{{ f.money(form.costPrice) }}</span>
              </div>
              <input v-model.number="form.costPrice" type="number" min="0" step="0.01" class="input-field tnum">
            </label>
            <label class="flex flex-col gap-1">
              <div class="flex items-center justify-between">
                <span class="text-sm font-semibold">{{ $t('product.stock') }}</span>
                <span v-if="form.stockQty" class="text-xs font-semibold text-ink-muted tnum">{{ f.number(form.stockQty) }}</span>
              </div>
              <input v-model.number="form.stockQty" type="number" min="0" class="input-field tnum">
            </label>
          </div>

          <!-- Section 6: ໂປຣໂມຊັ່ນ -->
          <fieldset class="rounded-lg border border-line p-3 grid gap-3 sm:grid-cols-3">
            <legend class="px-1.5 text-xs font-bold text-ink flex items-center gap-1">
              <AppIcon name="tag" class="h-3.5 w-3.5 text-warning" />
              {{ $t('product.promo_title') }}
              <span class="text-xs font-normal text-ink-subtle">({{ $t('product.promo_hint') }})</span>
            </legend>
            <div class="flex flex-col gap-1.5">
              <span class="text-sm font-semibold">{{ $t('product.promo_price') }}</span>
              <div class="flex items-center gap-2">
                <input v-model.number="form.promoPrice" type="number" min="0" step="0.01" class="input-field tnum min-w-0" :placeholder="$t('product.promo_none')" :aria-label="$t('product.promo_price')">
                <input v-model="promoPercent" type="number" step="1" class="input-field tnum w-20 shrink-0" placeholder="%" :aria-label="$t('product.promo_percent')">
                <span class="text-sm font-semibold shrink-0">%</span>
              </div>
              <span v-if="hasPromoPrice" class="text-xs tnum text-ink-muted">{{ f.money(form.standardPrice) }} → <strong class="text-danger">{{ f.money(Number(form.promoPrice)) }}</strong></span>
              <span v-if="belowCost" class="text-xs font-semibold text-danger inline-flex items-center gap-1"><AppIcon name="alert" class="h-3.5 w-3.5 inline-block align-[-2px] shrink-0" />{{ $t('product.promo_below_cost', { cost: f.money(form.costPrice) }) }}</span>
            </div>
            <label class="flex flex-col gap-1.5">
              <span class="text-sm font-semibold">{{ $t('product.promo_starts') }} <span class="text-xs font-normal text-ink-subtle">({{ $t('product.promo_starts_hint') }})</span></span>
              <input v-model="form.promoStartsAt" type="datetime-local" class="input-field tnum" :disabled="!hasPromoPrice">
            </label>
            <label class="flex flex-col gap-1.5">
              <span class="text-sm font-semibold">{{ $t('product.promo_ends') }}</span>
              <input v-model="form.promoEndsAt" type="datetime-local" class="input-field tnum" :required="hasPromoPrice" :disabled="!hasPromoPrice">
            </label>
            <div v-if="hasPromoPrice" class="sm:col-span-3 flex justify-end">
              <button type="button" class="btn-ghost px-2 text-danger text-xs" @click="clearPromo">{{ $t('product.promo_clear') }}</button>
            </div>
          </fieldset>

          <!-- Section 7: ຮູບສິນຄ້າ (Multiple photos supported for both Create & Edit) -->
          <div class="flex flex-col gap-2 pt-1">
            <div class="flex items-center gap-2 pt-2 text-ink">
              <AppIcon name="image" class="h-4 w-4 text-primary" />
              <span class="text-xs font-bold uppercase tracking-wider">{{ $t('product.sec_photos') }}</span>
              <span class="font-normal text-ink-subtle tnum text-xs">({{ $t('product.gallery_count', { count: totalGalleryCount, max: MAX_PHOTOS }) }})</span>
            </div>
            <div class="flex flex-wrap items-start gap-2 pt-1">
              <label class="relative w-16 h-16 rounded border-2 border-primary overflow-hidden bg-surface-2 flex flex-col items-center justify-center text-xs text-ink-muted cursor-pointer hover:opacity-90 shrink-0" :title="$t('product.main_photo_pick')">
                <img v-if="mainPreview" :src="mainPreview" alt="" class="w-full h-full object-cover">
                <template v-else><AppIcon name="image" class="h-5 w-5" /><span class="text-[9px]">{{ $t('product.main_photo_pick') }}</span></template>
                <span class="absolute bottom-0 inset-x-0 bg-primary text-white text-[9px] font-semibold text-center leading-3.5">{{ $t('product.main_photo') }}</span>
                <input type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" @change="pickImage">
              </label>

              <!-- Extra photos for existing product -->
              <template v-if="editing">
                <div v-for="p in photos" :key="p.imageId!" class="relative w-16 h-16 rounded border border-line overflow-hidden bg-surface-2 shrink-0">
                  <img :src="thumb(p.url)!" alt="" class="w-full h-full object-cover" loading="lazy">
                  <button type="button" class="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-danger text-white flex items-center justify-center shadow" :aria-label="$t('common.delete')" @click="removePhoto(p.imageId!)">
                    <AppIcon name="close" class="h-3 w-3" />
                  </button>
                </div>
              </template>

              <!-- Extra photos for new product (pending preview) -->
              <template v-else>
                <div v-for="(p, idx) in pendingPhotos" :key="idx" class="relative w-16 h-16 rounded border border-line overflow-hidden bg-surface-2 shrink-0">
                  <img :src="p.preview" alt="" class="w-full h-full object-cover">
                  <button type="button" class="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-danger text-white flex items-center justify-center shadow" :aria-label="$t('common.delete')" @click="removePendingPhoto(idx)">
                    <AppIcon name="close" class="h-3 w-3" />
                  </button>
                </div>
              </template>

              <!-- Add extra photos button -->
              <label v-if="totalGalleryCount < MAX_PHOTOS" :class="['w-16 h-16 rounded border-2 border-dashed border-line-strong flex flex-col items-center justify-center text-xs text-ink-muted cursor-pointer hover:border-primary shrink-0', uploadingPhotos ? 'opacity-50 pointer-events-none' : '']">
                <AppIcon name="plus" class="h-5 w-5" />
                <span class="text-[9px]">{{ uploadingPhotos ? $t('common.saving') : $t('product.gallery_add') }}</span>
                <input type="file" accept="image/jpeg,image/png,image/webp" multiple class="sr-only" @change="addPhotos">
              </label>
            </div>
            <span class="text-[11px] text-ink-subtle">{{ $t('product.photos_hint') }}</span>
          </div>
        </template>
        <p v-else-if="!editing" class="text-xs text-ink-subtle">{{ $t('product.employee_create_hint') }}</p>

        <!-- Active status toggle -->
        <label v-if="!lockOthers" class="flex items-center gap-2 text-sm pt-2 cursor-pointer select-none">
          <input v-model="form.isActive" type="checkbox" class="rounded text-primary focus:ring-primary h-4 w-4">
          <span class="font-medium text-ink">{{ $t('product.on_sale') }}</span>
        </label>

        <FormError :message="formError" />
      </form>
      <template #footer>
        <button type="button" class="btn-secondary" @click="modalOpen = false"><AppIcon name="close" class="h-4 w-4" />{{ $t('common.cancel') }}</button>
        <button type="submit" form="product-form" class="btn-primary" :disabled="saving"><AppIcon name="check" class="h-4 w-4" />{{ saving ? $t('common.saving') : $t('common.save') }}</button>
      </template>
    </AppModal>

    <!-- Bulk Variants Modal -->
    <AppModal v-model:open="bulkOpen" :title="$t('variant_bulk.title')" size="lg">
      <form id="bulk-variant-form" class="flex flex-col gap-3.5" @submit.prevent="saveBulk">
        <div class="rounded-lg border border-line bg-surface-2/60 px-3 py-2 text-xs text-ink-muted">
          {{ $t('product_bulk.intro') }}
        </div>
        <p class="text-xs font-bold text-ink uppercase tracking-wide">{{ $t('variant_bulk.shared_info') }}</p>
        <div class="grid gap-3 sm:grid-cols-2">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('product.name_lo') }} <span class="text-danger">*</span></span>
            <input v-model.trim="bulkShared.name" class="input-field" required maxlength="200" :placeholder="$t('product.name_lo')">
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('product.name_en') }}</span>
            <input v-model.trim="bulkShared.nameEn" class="input-field" maxlength="200" lang="en" :placeholder="bulkShared.name || $t('product.name_en')">
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('product.category') }}</span>
            <select v-model="bulkShared.categoryId" class="input-field">
              <option :value="null">—</option>
              <option v-for="c in categories" :key="c.categoryId" :value="c.categoryId">{{ c.name }}</option>
            </select>
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ $t('product.brand') }} <span class="font-normal text-ink-subtle">({{ $t('common.optional') }})</span></span>
            <input v-model.trim="bulkShared.brand" class="input-field" maxlength="100" list="brand-list">
          </label>
        </div>

        <div class="flex items-center justify-between pt-2">
          <span class="text-sm font-semibold">{{ $t('product_bulk.rows', { n: bulkRows.length }) }}</span>
          <button type="button" class="btn-secondary text-xs px-2.5 py-1" :disabled="bulkSaving" @click="addBulkRow">
            <AppIcon name="plus" class="h-3.5 w-3.5"  />{{ $t('product_bulk.add_row') }}
          </button>
        </div>

        <div class="overflow-x-auto border border-line rounded-lg">
          <table class="w-full text-xs">
            <thead class="bg-surface-2 text-ink-muted border-b border-line">
              <tr>
                <th class="px-2.5 py-2 text-left">{{ $t('product.sku') }} *</th>
                <th class="px-2 py-2 text-left">{{ $t('product.color') }}</th>
                <th class="px-2 py-2 text-left">{{ $t('product.size') }}</th>
                <th class="px-2 py-2 text-right">{{ $t('product.price') }}</th>
                <th class="px-2 py-2 text-right">{{ $t('product.cost') }}</th>
                <th class="px-2 py-2 text-right">{{ $t('product.stock') }}</th>
                <th class="px-1.5 py-2 w-9" />
              </tr>
            </thead>
            <tbody class="divide-y divide-line">
              <tr v-for="(row, idx) in bulkRows" :key="idx">
                <td class="p-2"><input v-model.trim="row.sku" class="input-field w-full font-mono text-xs h-8 px-2" required maxlength="60" :placeholder="$t('product_bulk.sku_ph')" :disabled="bulkSaving"></td>
                <td class="p-2"><input v-model.trim="row.color" class="input-field w-full text-xs h-8 px-2" maxlength="50" :placeholder="$t('product_bulk.color_ph')" :disabled="bulkSaving"></td>
                <td class="p-2"><input v-model.trim="row.size" class="input-field w-full text-xs h-8 px-2" maxlength="30" placeholder="M, L, XL" :disabled="bulkSaving"></td>
                <td class="p-2"><input v-model.number="row.standardPrice" type="number" min="0" class="input-field w-24 tnum text-xs h-8 px-2 text-right" required :disabled="bulkSaving"></td>
                <td class="p-2"><input v-model.number="row.costPrice" type="number" min="0" class="input-field w-24 tnum text-xs h-8 px-2 text-right" :disabled="bulkSaving"></td>
                <td class="p-2"><input v-model.number="row.stockQty" type="number" min="0" class="input-field w-20 tnum text-xs h-8 px-2 text-right" :disabled="bulkSaving"></td>
                <td class="p-1.5 text-center">
                  <button v-if="bulkRows.length > 1" type="button" class="btn-ghost text-danger px-1.5 py-1" :title="$t('variant_bulk.remove_row')" :disabled="bulkSaving" @click="bulkRows.splice(idx, 1)">
                    <AppIcon name="trash" class="h-3.5 w-3.5" />
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <p v-if="bulkProgress" class="text-xs font-semibold text-primary-ink">{{ bulkProgress }}</p>
        <FormError :message="bulkError" />
      </form>
      <template #footer>
        <button type="button" class="btn-secondary" :disabled="bulkSaving" @click="bulkOpen = false"><AppIcon name="close" class="h-4 w-4" />{{ $t('common.cancel') }}</button>
        <button type="submit" form="bulk-variant-form" class="btn-primary" :disabled="bulkSaving"><AppIcon name="check" class="h-4 w-4" />{{ bulkSaving ? $t('common.saving') : $t('common.save') }}</button>
      </template>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { catalogRepository } from '../../infrastructure/api/CatalogRepository';
import { percentOff, type Category, type Product, type ProductInput, type ProductPhoto } from '../../domain/models/Catalog';
import { useAuthStore } from '../../application/stores/auth';
import { useDialog } from '../../composables/useDialog';
import { useFormat } from '../../composables/useFormat';
import { useMediaUrl, useThumbUrl } from '../../composables/useMediaUrl';
import { useSearch } from '../../composables/useSearch';
import { getErrorMessage } from '../../utils/errors';
import { fromLocalInput, toLocalInput } from '../../utils/datetimeLocal';
import { onLiveWork, onOrderActivity } from '../../composables/useOrderAlerts';

definePageMeta({ layout: 'admin' });

const { t } = useI18n();
const dialog = useDialog();
const authStore = useAuthStore();
const f = useFormat();
const media = useMediaUrl();
const thumb = useThumbUrl();

const products = ref<Product[]>([]);
const categories = ref<Category[]>([]);
const total = ref(0);
const page = ref(1);
const limit = ref(20);
const categoryId = ref<number | undefined>(undefined);
// Empty when the shop uses no brands: the filter, column and suggestions then stay out of the way.
const brands = ref<string[]>([]);
const brand = ref('');
const includeInactive = ref(false);
// ?lowStock=1 comes from the dashboard's low stock list.
const lowStockOnly = ref(useRoute().query.lowStock === '1');
const loading = ref(false);
const error = ref('');

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    const res = await catalogRepository.getProducts({ search: search.value, categoryId: categoryId.value, brand: brand.value || undefined, includeInactive: includeInactive.value || undefined, lowStock: lowStockOnly.value || undefined, page: page.value, limit: limit.value });
    products.value = res.products;
    total.value = res.total;
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
};
const reload = () => { page.value = 1; void load(); };
const { input, search, onInput, clear } = useSearch(reload);
const goTo = (p: number) => { page.value = p; void load(); };
watch(limit, reload);

// ── Create / edit ──
const modalOpen = ref(false);
const editing = ref<Product | null>(null);
const saving = ref(false);
const formError = ref('');
const image = ref<File | null>(null);
const empty = () => ({
  sku: '', barcode: '', name: '', nameEn: '', brand: '', tracksExpiry: false, mfgDate: '', expiryDate: '', categoryId: null as number | null, color: '', colorEn: '', size: '', description: '', descriptionEn: '', standardPrice: 0, costPrice: 0, stockQty: 0, isActive: true,
  // Promotion; '' = none. Dates are datetime-local values in the admin's own clock.
  promoPrice: '' as number | '', promoStartsAt: '', promoEndsAt: '',
});
const form = reactive(empty());
const hasPromoPrice = computed(() => form.promoPrice !== '' && form.promoPrice !== null);
// Percent off and the promotion price are two views of one value; typing a percent sets a whole-kip price.
const promoPercent = computed<number | ''>({
  get: () => (hasPromoPrice.value && form.standardPrice ? percentOff(form.standardPrice, Number(form.promoPrice)) || '' : ''),
  set: (value) => {
    const pct = Number(value);
    form.promoPrice = value === '' || !(pct > 0 && pct < 100) ? '' : Math.round((form.standardPrice * (100 - pct)) / 100);
  },
});
// Selling under cost is allowed (clearance) but must be a choice, not a typo.
const belowCost = computed(() => hasPromoPrice.value && form.costPrice > 0 && Number(form.promoPrice) < form.costPrice);
const clearPromo = () => Object.assign(form, { promoPrice: '', promoStartsAt: '', promoEndsAt: '' });


// "Promo −20% until …" / "starts …" / "ended" next to the price in the list.
const promoState = (p: Product) => {
  // Admin gets the promotion as saved; staff only see one that is running.
  const promo = p.promo ?? (p.promoPrice != null ? { price: p.promoPrice, startsAt: null, endsAt: p.promoEndsAt } : null);
  if (!promo || promo.price == null || !promo.endsAt) return null;
  const now = Date.now();
  if (promo.startsAt && new Date(promo.startsAt).getTime() > now) return { tone: 'badge-info', text: t('product.promo_scheduled', { date: f.dateTime(promo.startsAt) }) };
  if (new Date(promo.endsAt).getTime() <= now) return { tone: 'badge-neutral', text: t('product.promo_ended') };
  return { tone: 'badge-warning', text: t('product.promo_running', { percent: percentOff(p.standardPrice, promo.price), date: f.dateTime(promo.endsAt) }) };
};
// Employees may rename an existing product, nothing else.
const lockOthers = computed(() => !!editing.value && !authStore.isAdmin);

const openCreate = () => {
  editing.value = null;
  Object.assign(form, empty());
  image.value = null;
  pendingPhotos.value.forEach((p) => URL.revokeObjectURL(p.preview));
  pendingPhotos.value = [];
  formError.value = '';
  modalOpen.value = true;
};

const openEdit = (p: Product) => {
  editing.value = p;
  Object.assign(form, {
    sku: p.sku, barcode: p.barcode ?? '', name: p.name, nameEn: p.nameEn ?? '', brand: p.brand ?? '', tracksExpiry: !!p.tracksExpiry, mfgDate: p.mfgDate ? p.mfgDate.slice(0, 10) : '', expiryDate: p.expiryDate ? p.expiryDate.slice(0, 10) : '', categoryId: p.categoryId, color: p.color ?? '', colorEn: p.colorEn ?? '', size: p.size ?? '',
    standardPrice: p.standardPrice, costPrice: p.costPrice ?? 0, stockQty: p.stockQty ?? 0, isActive: p.isActive,
    promoPrice: p.promo?.price ?? '', promoStartsAt: toLocalInput(p.promo?.startsAt), promoEndsAt: toLocalInput(p.promo?.endsAt),
    description: p.description ?? '',
    descriptionEn: p.descriptionEn ?? '',
  });
  image.value = null;
  pendingPhotos.value.forEach((p) => URL.revokeObjectURL(p.preview));
  pendingPhotos.value = [];
  formError.value = '';
  if (authStore.isAdmin) void loadPhotos(p.productId);
  modalOpen.value = true;
};

// ── Extra photos (product page) ──
interface PendingPhoto {
  file: File;
  preview: string;
}
const MAX_PHOTOS = 8;
const photos = ref<ProductPhoto[]>([]);
const pendingPhotos = ref<PendingPhoto[]>([]);
const totalGalleryCount = computed(() => (editing.value ? photos.value.length : pendingPhotos.value.length));
const uploadingPhotos = ref(false);

const loadPhotos = async (productId: number) => {
  photos.value = [];
  try {
    const { group } = await catalogRepository.getProductFamily(productId);
    photos.value = group.images.filter((p) => p.productId === productId && p.imageId !== null);
  } catch {
    // The editor still works without the photo strip.
  }
};

const addPhotos = async (e: Event) => {
  const input = e.target as HTMLInputElement;
  const currentCount = editing.value ? photos.value.length : pendingPhotos.value.length;
  const files = [...(input.files ?? [])].slice(0, MAX_PHOTOS - currentCount);
  if (!files.length) return;

  if (editing.value) {
    uploadingPhotos.value = true;
    try {
      // One at a time: each answer is the product's photos as they are now.
      for (const file of files) photos.value = await catalogRepository.addProductPhoto(editing.value.productId, file);
    } catch (err) {
      void dialog.error(getErrorMessage(err));
    } finally {
      uploadingPhotos.value = false;
      input.value = '';
    }
  } else {
    for (const file of files) {
      pendingPhotos.value.push({
        file,
        preview: URL.createObjectURL(file),
      });
    }
    input.value = '';
  }
};

const removePendingPhoto = (idx: number) => {
  const p = pendingPhotos.value[idx];
  if (p) URL.revokeObjectURL(p.preview);
  pendingPhotos.value.splice(idx, 1);
};

const removePhoto = async (imageId: number) => {
  if (!editing.value) return;
  try {
    photos.value = await catalogRepository.deleteProductPhoto(editing.value.productId, imageId);
  } catch (err) {
    void dialog.error(getErrorMessage(err));
  }
};

// The main photo box shows the picked file before saving, otherwise the saved photo.
const pickedPreview = ref<string | null>(null);
watch(image, (file) => {
  if (pickedPreview.value) URL.revokeObjectURL(pickedPreview.value);
  pickedPreview.value = file ? URL.createObjectURL(file) : null;
});
const mainPreview = computed(() => pickedPreview.value ?? media(editing.value?.imageUrl) ?? null);
const pickImage = (e: Event) => { image.value = (e.target as HTMLInputElement).files?.[0] ?? null; };

const save = async () => {
  if (authStore.isAdmin && belowCost.value) {
    const sure = await dialog.confirm({
      message: t('product.promo_below_cost_confirm', { price: f.money(Number(form.promoPrice)), cost: f.money(form.costPrice) }),
      tone: 'danger',
    });
    if (!sure) return;
  }
  saving.value = true;
  formError.value = '';
  try {
    let input: ProductInput;
    if (lockOthers.value) input = { name: form.name, nameEn: form.nameEn || null };
    else {
      input = {
        sku: form.sku.trim() || undefined, barcode: form.barcode || null, name: form.name, nameEn: form.nameEn || null, brand: form.brand || null, tracksExpiry: form.tracksExpiry,
        mfgDate: form.tracksExpiry && form.mfgDate ? form.mfgDate : null,
        expiryDate: form.tracksExpiry && form.expiryDate ? form.expiryDate : null,
        categoryId: form.categoryId, color: form.color, colorEn: form.colorEn || null, size: form.size,
        description: form.description.trim() || null, descriptionEn: form.descriptionEn.trim() || null, standardPrice: form.standardPrice, isActive: form.isActive,
      };
      if (authStore.isAdmin) {
        Object.assign(input, { costPrice: form.costPrice, stockQty: form.stockQty });
        if (hasPromoPrice.value) {
          Object.assign(input, { promoPrice: Number(form.promoPrice), promoStartsAt: fromLocalInput(form.promoStartsAt), promoEndsAt: fromLocalInput(form.promoEndsAt) });
        } else if (editing.value?.promo?.price != null) {
          input.promoPrice = null; // was on promotion, now cleared
        }
      }
    }
    let product = editing.value
      ? await catalogRepository.updateProduct(editing.value.productId, input)
      : await catalogRepository.createProduct(input);
    if (image.value && authStore.isAdmin) product = await catalogRepository.uploadProductImage(product.productId, image.value);
    if (!editing.value && pendingPhotos.value.length && authStore.isAdmin) {
      for (const p of pendingPhotos.value) {
        try {
          await catalogRepository.addProductPhoto(product.productId, p.file);
        } catch (err) {
          console.error('Failed to upload extra photo:', err);
        }
      }
      pendingPhotos.value.forEach((p) => URL.revokeObjectURL(p.preview));
      pendingPhotos.value = [];
    }
    modalOpen.value = false;
    void load();
    void loadBrands();
    void dialog.success(t('common.saved'));
    return product;
  } catch (err) {
    formError.value = getErrorMessage(err);
  } finally {
    saving.value = false;
  }
};

const remove = async (p: Product) => {
  const ok = await dialog.confirm({
    message: t('product.delete_confirm', { name: p.name }),
    tone: 'danger',
    confirmLabel: t('common.delete'),
    onConfirm: () => catalogRepository.deleteProduct(p.productId),
  });
  if (ok) void load();
};

const loadBrands = async () => {
  try {
    brands.value = await catalogRepository.getBrands();
  } catch {
    // The list still works without the brand filter.
  }
};

// ── Bulk Variants ──
interface BulkVariantRow {
  sku: string;
  color: string;
  size: string;
  standardPrice: number;
  costPrice: number;
  stockQty: number;
}
const bulkOpen = ref(false);
const bulkSaving = ref(false);
const bulkError = ref('');
const bulkProgress = ref('');
const bulkShared = reactive({
  name: '',
  nameEn: '',
  brand: '',
  categoryId: null as number | null,
});
const emptyBulkRow = (): BulkVariantRow => ({
  sku: '', color: '', size: '', standardPrice: 0, costPrice: 0, stockQty: 0,
});
const bulkRows = ref<BulkVariantRow[]>([emptyBulkRow()]);

const openBulk = () => {
  bulkShared.name = '';
  bulkShared.nameEn = '';
  bulkShared.brand = '';
  bulkShared.categoryId = categoryId.value ?? null;
  bulkRows.value = [emptyBulkRow()];
  bulkError.value = '';
  bulkProgress.value = '';
  bulkOpen.value = true;
};

const addBulkRow = () => {
  const last = bulkRows.value[bulkRows.value.length - 1];
  bulkRows.value.push({
    sku: '',
    color: last?.color ?? '',
    size: '',
    standardPrice: last?.standardPrice ?? 0,
    costPrice: last?.costPrice ?? 0,
    stockQty: 0,
  });
};

const saveBulk = async () => {
  bulkSaving.value = true;
  bulkError.value = '';
  let done = 0;
  const totalCount = bulkRows.value.length;
  const failed: string[] = [];

  for (const row of bulkRows.value) {
    bulkProgress.value = t('variant_bulk.progress', { done, total: totalCount });
    try {
      await catalogRepository.createProduct({
        sku: row.sku,
        name: bulkShared.name,
        nameEn: bulkShared.nameEn || null,
        brand: bulkShared.brand || null,
        categoryId: bulkShared.categoryId,
        color: row.color || '',
        size: row.size || '',
        standardPrice: row.standardPrice,
        costPrice: row.costPrice,
        stockQty: row.stockQty,
        isActive: true,
      });
      done++;
    } catch (err) {
      failed.push(`${row.sku}: ${getErrorMessage(err)}`);
    }
  }

  bulkSaving.value = false;
  bulkProgress.value = '';
  void load();
  void loadBrands();

  if (failed.length) {
    bulkError.value = `${t('variant_bulk.partial', { done, total: totalCount })}\n${failed.join('\n')}`;
  } else {
    bulkOpen.value = false;
    void dialog.success(t('variant_bulk.done', { count: done }));
  }
};

onMounted(async () => {
  void load();
  void loadBrands();
  categories.value = await catalogRepository.getCategories(true);
});

// Live: someone else changed this page's data.
onLiveWork(['product','product_image','category','stock_import','stock_adjustment'], () => void load());
onOrderActivity(() => void load());
</script>
