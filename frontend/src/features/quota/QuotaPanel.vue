<template>
  <section v-if="overQuota.length || blocked.length" class="glass rounded-[2.5rem] p-8 space-y-8">
    <div v-if="overQuota.length">
      <div class="mb-6 flex items-center justify-between gap-4">
        <div>
          <h4 class="text-xl font-black text-[#D72821] tracking-tight">Over quota this month</h4>
          <p class="mt-1 text-xs text-slate-500">Block lowers the FAC level of the user's PIN in CUCM. Leave a user here to keep their calling rights as they are.</p>
        </div>
        <span class="shrink-0 rounded-full bg-[#D72821] px-3 py-1 text-[10px] font-black uppercase tracking-widest text-white">{{ overQuota.length }} users</span>
      </div>

      <div class="space-y-3">
        <div v-for="u in overQuota" :key="u.id" class="flex flex-col gap-4 rounded-[2rem] border border-[#D72821]/20 p-5 md:flex-row md:items-center md:justify-between">
          <div class="min-w-0 md:w-1/3">
            <p class="truncate text-sm font-black text-[#D72821]">{{ u.name || `PIN ${u.pin}` }}</p>
            <p class="truncate text-[10px] font-bold uppercase tracking-widest text-slate-500">
              PIN {{ u.pin }} · {{ u.department_name || 'No department' }}
            </p>
          </div>

          <div class="md:w-1/3">
            <div class="flex items-end justify-between text-xs font-black tabular-nums">
              <span class="text-[#D72821]">{{ rupiah(u.current_usage) }}</span>
              <span class="text-slate-500">of {{ rupiah(u.monthly_quota) }}</span>
            </div>
            <div class="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div class="h-full rounded-full bg-[#D72821]" :style="{ width: Math.min(100, (u.current_usage / u.monthly_quota) * 100) + '%' }"></div>
            </div>
            <p v-if="errors[u.id]" class="mt-2 text-[11px] font-bold text-red-600">{{ errors[u.id] }}</p>
          </div>

          <div class="md:flex md:justify-end">
            <button
              @click="confirm = { kind: 'block', user: u }"
              :disabled="busy === u.id"
              class="quota-block rounded-xl bg-[#D72821] px-5 py-2.5 text-[10px] font-black uppercase tracking-wider text-white shadow-md shadow-[#D72821]/20 transition-all hover:bg-[#b01e19] disabled:cursor-wait disabled:opacity-50"
            >Block</button>
          </div>
        </div>
      </div>
    </div>

    <div v-if="blocked.length">
      <h4 class="mb-4 text-xl font-black text-[#D72821] tracking-tight">Blocked</h4>
      <div class="space-y-3">
        <div v-for="u in blocked" :key="u.id" class="flex flex-col gap-3 rounded-[2rem] border border-slate-200 p-5 md:flex-row md:items-center md:justify-between">
          <div class="min-w-0 md:w-1/3">
            <p class="truncate text-sm font-black text-slate-800">{{ u.name || `PIN ${u.pin}` }}</p>
            <p class="truncate text-[10px] font-bold uppercase tracking-widest text-slate-500">
              PIN {{ u.pin }} · {{ u.department_name || 'No department' }}
            </p>
          </div>
          <p class="text-xs font-black tabular-nums text-slate-600 md:w-1/3">
            {{ rupiah(u.current_usage) }} <span class="text-slate-500">of {{ rupiah(u.monthly_quota) }} this month</span>
            <span v-if="errors[u.id]" class="mt-1 block text-[11px] font-bold text-red-600">{{ errors[u.id] }}</span>
          </p>
          <div class="md:flex md:w-1/3 md:justify-end">
            <button
              @click="confirm = { kind: 'unblock', user: u }"
              :disabled="busy === u.id"
              class="quota-unblock rounded-xl border border-slate-300 px-5 py-2.5 text-[10px] font-black uppercase tracking-wider text-slate-700 transition-all hover:bg-slate-100 disabled:cursor-wait disabled:opacity-50"
            >Unblock</button>
          </div>
        </div>
      </div>
    </div>

    <ConfirmModal
      :show="!!confirm"
      :title="confirm?.kind === 'block' ? 'Block this PIN?' : 'Unblock this PIN?'"
      :message="confirm?.kind === 'block'
        ? `${confirm.user.name}'s PIN will drop to the limit level in CUCM right away.`
        : `${confirm?.user.name}'s PIN will go back to its last level in CUCM.`"
      :confirm-text="confirm?.kind === 'block' ? 'Block' : 'Unblock'"
      :is-loading="!!busy"
      @confirm="runConfirmed"
      @cancel="confirm = null"
    />
  </section>
</template>

<script setup>
import { ref, onMounted, onUnmounted, watch } from 'vue';
import axios from '../../utils/axios';
import { store } from '../../store/billingStore';
import ConfirmModal from '../../components/ConfirmModal.vue';

const overQuota = ref([]);
const blocked = ref([]);
const errors = ref({});
const busy = ref(null);
const confirm = ref(null);

const rupiah = (n) => `Rp ${parseFloat(n || 0).toLocaleString('en-US', { maximumFractionDigits: 0 })}`;

const load = async () => {
  try {
    const res = await axios.get('/quota/overview');
    overQuota.value = res.data.data.overQuota;
    blocked.value = res.data.data.blocked;
  } catch (err) {
    console.error('Failed to load quota overview', err);
  }
};

const runConfirmed = async () => {
  const { kind, user } = confirm.value;
  busy.value = user.id;
  errors.value = { ...errors.value, [user.id]: '' };
  try {
    await axios.post(`/quota/users/${user.id}/${kind}`);
    await load();
  } catch (err) {
    errors.value = { ...errors.value, [user.id]: err.response?.data?.message || 'Request failed' };
  } finally {
    busy.value = null;
    confirm.value = null;
  }
};

let timer;
onMounted(() => {
  load();
  timer = setInterval(load, 30000);
});
onUnmounted(() => clearInterval(timer));
watch(() => store.refreshCounter, load);
</script>
