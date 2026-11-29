<template>
  <div class="max-w-6xl flex flex-col gap-5 page-enter">
    <p class="rounded border border-line bg-surface-2 px-4 py-3 text-sm text-ink-muted">{{ $t('roles.fixed_note') }}</p>

    <!-- The three staff roles, with how many people hold each -->
    <div class="grid gap-3 md:grid-cols-3">
      <section v-for="r in STAFF_ROLES" :key="r" class="panel p-5 flex flex-col gap-2">
        <div class="flex items-center justify-between gap-2">
          <h2 class="font-bold">{{ $t(`role.${r}`) }}</h2>
          <span :class="r === 'admin' ? 'badge-info' : 'badge-neutral'">{{ $t('roles.people', { count: counts[r] ?? 0 }) }}</span>
        </div>
        <p class="text-sm text-ink-muted flex-1">{{ $t(`roles.desc_${r}`) }}</p>
        <NuxtLink :to="{ path: '/admin/staff', query: { role: r } }" class="btn-ghost self-start px-2 text-sm">{{ $t('roles.see_users') }} →</NuxtLink>
      </section>
    </div>

    <!-- Pages each role opens (straight from the menu table), then the rules that are not pages -->
    <section class="panel relative overflow-x-auto">
      <LoadingSpinner v-if="loading" />
      <table v-else class="data-table w-full min-w-max">
        <thead>
          <tr>
            <th>{{ $t('roles.permission') }}</th>
            <th v-for="r in STAFF_ROLES" :key="r" class="text-center w-32">{{ $t(`role.${r}`) }}</th>
          </tr>
        </thead>
        <tbody>
          <template v-for="section in ADMIN_NAV" :key="section.key">
            <tr class="bg-surface-2"><td :colspan="STAFF_ROLES.length + 1" class="text-xs font-bold text-ink-subtle">{{ $t(`navSection.${section.key}`) }}</td></tr>
            <tr v-for="item in section.items" :key="item.to">
              <td><span class="inline-flex items-center gap-2"><AppIcon :name="item.icon" class="h-4 w-4 text-ink-subtle" />{{ $t(item.key) }}</span></td>
              <td v-for="r in STAFF_ROLES" :key="r" class="text-center"><Mark :yes="item.roles.includes(r)" /></td>
            </tr>
          </template>
          <tr class="bg-surface-2"><td :colspan="STAFF_ROLES.length + 1" class="text-xs font-bold text-ink-subtle">{{ $t('roles.rules') }}</td></tr>
          <tr v-for="rule in RULES" :key="rule.key">
            <td>{{ $t(`roles.rule_${rule.key}`) }}</td>
            <td v-for="r in STAFF_ROLES" :key="r" class="text-center"><Mark :yes="rule.roles.includes(r)" /></td>
          </tr>
        </tbody>
      </table>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, defineComponent, h, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { ADMIN_NAV } from '../../components/layout/adminNav';
import AppIcon from '../../components/AppIcon.vue';
import { adminRepository } from '../../infrastructure/api/AdminRepository';
import { STAFF_ROLES, type Account, type Role } from '../../domain/models/User';

definePageMeta({ layout: 'admin' });

// Rules the server enforces beyond which pages open (see backend roles and routes).
const RULES: { key: string; roles: Role[] }[] = [
  { key: 'see_prices', roles: ['admin', 'employee'] },
  { key: 'see_cost', roles: ['admin'] },
  { key: 'approve', roles: ['admin'] },
  { key: 'confirm_paid', roles: ['admin', 'employee'] },
  { key: 'cancel_paid', roles: ['admin'] },
  { key: 'pack', roles: ['admin', 'pack_team'] },
  { key: 'export', roles: ['admin'] },
];

// A tick or a dash, with words for screen readers.
const Mark = defineComponent({
  props: { yes: { type: Boolean, required: true } },
  setup(props) {
    const { t } = useI18n();
    return () => (props.yes
      ? h('span', { class: 'inline-flex text-success', title: t('roles.allowed') }, [h(AppIcon, { name: 'check', class: 'h-5 w-5' }), h('span', { class: 'sr-only' }, t('roles.allowed'))])
      : h('span', { class: 'text-ink-subtle', title: t('roles.not_allowed') }, ['—', h('span', { class: 'sr-only' }, t('roles.not_allowed'))]));
  },
});

const staff = ref<Account[]>([]);
const loading = ref(true);
// Active accounts per role.
const counts = computed(() => staff.value.filter((u) => u.isActive).reduce<Record<string, number>>((m, u) => ({ ...m, [u.role]: (m[u.role] ?? 0) + 1 }), {}));

onMounted(async () => {
  try {
    staff.value = await adminRepository.getStaff();
  } finally {
    loading.value = false;
  }
});
</script>
