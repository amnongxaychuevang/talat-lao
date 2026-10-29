<template>
  <div class="flex flex-col gap-5 page-enter">
    <PageHeader :title="$t('nav.customers')" :subtitle="$t('customer.subtitle')">
      <SearchInput v-model="input" :placeholder="$t('customer.search_placeholder')" @input="onInput" @clear="clear" />
      <select v-model="status" class="input-field w-auto" :aria-label="$t('product.status')" @change="reload">
        <option value="">{{ $t('common.all') }}</option>
        <option value="active">{{ $t('account.active') }}</option>
        <option value="banned">{{ $t('account.banned') }}</option>
      </select>
      <ExportButtons path="/customers/export" :filters="{ search, status }" :file-name="`customers-${shopToday()}`" />
    </PageHeader>

    <section class="panel overflow-hidden">
      <LoadingSpinner v-if="loading && !customers.length" />
      <p v-else-if="error" class="py-12 text-center text-danger">{{ error }}</p>
      <p v-else-if="!customers.length" class="py-16 text-center text-sm text-ink-subtle">{{ $t('common.no_data') }}</p>
      <div v-else class="overflow-x-auto">
        <table class="data-table w-full min-w-max">
          <thead>
            <tr>
              <th class="w-12">#</th>
              <th>{{ $t('customer.name') }}</th>
              <th>{{ $t('checkout.phone') }}</th>
              <th>{{ $t('address.province') }}</th>
              <th class="text-right">{{ $t('customer.orders') }}</th>
              <th class="text-right">{{ $t('customer.total_spent') }}</th>
              <th>{{ $t('customer.last_order') }}</th>
              <th>{{ $t('product.status') }}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            <tr v-for="(c, i) in customers" :key="c.userId">
              <td class="tnum text-ink-subtle">{{ (page - 1) * limit + i + 1 }}</td>
              <td>
                <NuxtLink :to="`/admin/customers/${c.userId}`" class="font-semibold text-primary-ink">{{ c.fullName || c.username }}</NuxtLink>
                <span class="block text-xs text-ink-subtle">{{ c.username }}</span>
              </td>
              <td class="tnum text-sm">{{ c.phone }}</td>
              <td class="text-sm text-ink-muted">{{ c.province ?? '—' }}</td>
              <td class="text-right tnum">{{ f.number(c.totalOrders) }}</td>
              <td class="text-right tnum font-semibold">{{ f.baht(c.totalSpent) }}</td>
              <td class="text-xs text-ink-muted tnum">{{ c.lastOrderAt ? f.date(c.lastOrderAt) : '—' }}</td>
              <td><span :class="c.isActive ? 'badge-success' : 'badge-danger'">{{ c.isActive ? $t('account.active') : $t('account.banned') }}</span></td>
              <td class="text-right whitespace-nowrap">
                <button type="button" :class="c.isActive ? 'btn-ghost text-danger px-2' : 'btn-ghost px-2'" @click="toggleBan(c)">
                  {{ c.isActive ? $t('account.ban') : $t('account.unban') }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <PaginationBar :current-page="page" :total-pages="Math.ceil(total / limit)" :total="total" :page-size="limit" :loading="loading" @update:page="goTo" />
    </section>
  </div>
</template>

<script setup lang="ts">
import ExportButtons from '../../../components/admin/ExportButtons.vue';
import { onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { backOfficeRepository } from '../../../infrastructure/api/BackOfficeRepository';
import type { Customer } from '../../../domain/models/User';
import { useDialog } from '../../../composables/useDialog';
import { shopToday, useFormat } from '../../../composables/useFormat';
import { useSearch } from '../../../composables/useSearch';
import { getErrorMessage } from '../../../utils/errors';

definePageMeta({ layout: 'admin' });

const { t } = useI18n();
const dialog = useDialog();
const f = useFormat();
const customers = ref<Customer[]>([]);
const total = ref(0);
const page = ref(1);
const limit = 25;
const status = ref<'' | 'active' | 'banned'>('');
const loading = ref(false);
const error = ref('');

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    const res = await backOfficeRepository.getCustomers({ search: search.value, status: status.value || undefined, page: page.value, limit });
    customers.value = res.customers;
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

const toggleBan = async (c: Customer) => {
  const ok = await dialog.confirm({
    message: t(c.isActive ? 'account.ban_confirm' : 'account.unban_confirm', { name: c.fullName || c.username }),
    tone: c.isActive ? 'danger' : 'primary',
    onConfirm: async () => Object.assign(c, await backOfficeRepository.setCustomerActive(c.userId, !c.isActive)),
  });
  if (ok) void load();
};

onMounted(load);
</script>
