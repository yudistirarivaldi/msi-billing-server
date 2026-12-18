<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-fade-in" @click.self="emit('close')">
      <div class="glass rounded-[3rem] w-full max-w-5xl max-h-[88vh] flex flex-col shadow-2xl overflow-hidden" role="dialog" aria-modal="true" :aria-label="`Calls of ${title}`">
        <div class="p-8 border-b border-slate-100 dark:border-white/5 flex flex-col sm:flex-row justify-between items-start sm:items-center bg-slate-50/50 dark:bg-white/[0.01] gap-4">
          <div class="flex items-center gap-4 min-w-0">
            <div class="w-14 h-14 shrink-0 rounded-[1.25rem] bg-[#D72821] flex items-center justify-center text-xl font-black text-white">
              {{ title.substring(0, 1).toUpperCase() }}
            </div>
            <div class="min-w-0">
              <h3 class="text-2xl font-black text-[#D72821] leading-tight truncate">{{ title }}</h3>
              <p class="text-xs text-slate-500 font-bold uppercase tracking-widest mt-1">{{ caller.department || 'No department' }} · PIN {{ caller.pin || '-' }} · {{ period }}</p>
              <p v-if="!loading" class="mt-1 text-xs text-slate-500 tabular-nums">{{ calls.length }} calls · {{ duration(totalDuration) }} · {{ rp(totalCost) }}</p>
            </div>
          </div>
          <div class="flex items-center gap-4 w-full sm:w-auto">
            <div class="relative w-full sm:w-64">
              <Search class="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#D72821] pointer-events-none" />
              <input v-model="search" type="text" placeholder="Search destination or type..." aria-label="Search calls"
                class="w-full bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-2xl py-2.5 pl-11 pr-4 text-xs font-bold outline-none focus:border-[#D72821]/50 focus:ring-4 focus:ring-[#D72821]/10 transition-all shadow-sm text-slate-900 dark:text-white" />
            </div>
            <button @click="emit('close')" class="p-2.5 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-500 dark:text-slate-400 transition-all" aria-label="Close">
              <X class="w-5 h-5" />
            </button>
          </div>
        </div>

        <div class="flex-1 overflow-y-auto p-8 custom-scrollbar">
          <div v-if="loading" class="py-16 flex flex-col items-center justify-center gap-3 text-slate-500">
            <div class="w-8 h-8 border-4 border-[#D72821] border-t-transparent rounded-full animate-spin"></div>
            <p class="text-xs font-bold uppercase tracking-widest">Loading calls...</p>
          </div>
          <p v-else-if="error" class="py-16 text-center text-xs font-bold text-[#D72821]">{{ error }}</p>
          <div v-else-if="filtered.length === 0" class="py-16 text-center text-slate-500 text-xs border border-dashed border-slate-200 dark:border-white/10 rounded-2xl">
            {{ calls.length ? 'No calls match your search.' : 'No calls in this period.' }}
          </div>
          <div v-else class="border border-slate-100 dark:border-white/5 rounded-2xl overflow-x-auto shadow-sm">
            <table class="w-full text-left text-xs">
              <thead class="bg-slate-50 dark:bg-white/[0.02] text-[10px] text-slate-600 dark:text-slate-400 uppercase tracking-widest font-bold border-b border-slate-100 dark:border-white/5">
                <tr>
                  <th class="p-4 pl-6 w-12">#</th>
                  <th class="p-4">Date</th>
                  <th class="p-4">Start / End</th>
                  <th class="p-4">Destination</th>
                  <th class="p-4 text-center">Type</th>
                  <th class="p-4 text-right">Duration</th>
                  <th class="p-4 text-right pr-6">Cost</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 dark:divide-white/5">
                <tr v-for="(call, i) in paged" :key="call.id" class="hover:bg-slate-50 dark:hover:bg-white/[0.01] transition-all">
                  <td class="p-4 pl-6 text-slate-500 font-bold tabular-nums">{{ (page - 1) * PER_PAGE + i + 1 }}</td>
                  <td class="p-4 font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">{{ day(call.normalized_time) }}</td>
                  <td class="p-4 font-bold text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap">{{ time(call.timeline?.dial_time || call.normalized_time) }} – {{ time(call.timeline?.disconnect_time || call.normalized_time) }}</td>
                  <td class="p-4">
                    <div v-if="call.destination_name" class="font-bold text-slate-800 dark:text-slate-200">{{ call.destination_name }}</div>
                    <div class="font-mono" :class="call.destination_name ? 'text-[10px] text-slate-500' : 'text-sm font-black text-[#D72821]'">{{ call.destination_number || '-' }}</div>
                  </td>
                  <td class="p-4 text-center">
                    <span class="px-2 py-0.5 rounded-lg text-[9px] font-black bg-[#D72821]/10 text-[#D72821] uppercase border border-[#D72821]/10 whitespace-nowrap">{{ call.call_type || '-' }}</span>
                    <span v-if="call.is_excluded || call.is_user_excluded" class="block mt-1 text-[9px] font-bold uppercase text-slate-500" title="Exclude status of the PIN when this call was imported">{{ call.is_excluded && call.is_user_excluded ? 'Exclude' : call.is_excluded ? 'Excl. dept' : 'Excl. user' }}</span>
                  </td>
                  <td class="p-4 text-right text-slate-800 dark:text-slate-400 font-semibold tabular-nums whitespace-nowrap">{{ duration(call.duration) }}</td>
                  <td class="p-4 text-right pr-6 font-black text-[#D72821] tabular-nums whitespace-nowrap">{{ rp(call.cost) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="p-6 border-t border-slate-100 dark:border-white/5 flex justify-between items-center bg-slate-50/50 dark:bg-white/[0.01]">
          <span class="text-[10px] text-slate-500 dark:text-slate-400 uppercase tracking-widest font-bold">Page {{ page }} of {{ pages }} · {{ filtered.length }} calls</span>
          <div class="flex items-center gap-4">
            <div class="flex gap-2">
              <button @click="page--" :disabled="page === 1" aria-label="Previous page" class="p-2.5 rounded-xl bg-[#D72821] text-white disabled:opacity-30 disabled:cursor-not-allowed hover:bg-[#b01e18] transition-all"><ChevronLeft class="w-4 h-4" /></button>
              <button @click="page++" :disabled="page >= pages" aria-label="Next page" class="p-2.5 rounded-xl bg-[#D72821] text-white disabled:opacity-30 disabled:cursor-not-allowed hover:bg-[#b01e18] transition-all"><ChevronRight class="w-4 h-4" /></button>
            </div>
            <button @click="emit('close')" class="px-6 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/5 text-slate-700 dark:text-slate-300 text-xs font-black uppercase tracking-wider transition-all">Close</button>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
// Daftar panggilan satu PIN/ekstensi dalam satu bulan (endpoint /reports/user-calls). Dipakai Dashboard dan Dept Profiles.
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import { Search, X, ChevronLeft, ChevronRight } from 'lucide-vue-next';
import axios from '../utils/axios';

// caller: { key: 'pin:<pin>' | 'ext:<ekstensi>', name, pin, department }; month 1-12
const props = defineProps({ caller: { type: Object, required: true }, month: { type: Number, required: true }, year: { type: Number, required: true } });
const emit = defineEmits(['close']);

const PER_PAGE = 10;
const calls = ref([]);
const loading = ref(true);
const error = ref('');
const search = ref('');
const page = ref(1);

const title = computed(() => props.caller.name || (props.caller.pin ? `PIN ${props.caller.pin}` : `Ext ${props.caller.caller_extension || '-'}`));
const period = new Date(props.year, props.month - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
const filtered = computed(() => {
  const q = search.value.trim().toLowerCase();
  if (!q) return calls.value;
  return calls.value.filter(c => [c.destination_number, c.destination_name, c.call_type].some(v => (v || '').toLowerCase().includes(q)));
});
const pages = computed(() => Math.ceil(filtered.value.length / PER_PAGE) || 1);
const paged = computed(() => filtered.value.slice((page.value - 1) * PER_PAGE, page.value * PER_PAGE));
const totalDuration = computed(() => calls.value.reduce((s, c) => s + (c.duration || 0), 0));
const totalCost = computed(() => calls.value.reduce((s, c) => s + (parseFloat(c.cost) || 0), 0));
watch(search, () => { page.value = 1; });

const rp = (n) => `Rp ${Math.round(parseFloat(n) || 0).toLocaleString('en-US')}`;
const time = (iso) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const day = (iso) => new Date(iso).toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short' });
const duration = (sec) => {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return h ? `${h}h ${m}m ${s}s` : `${m}m ${s}s`;
};

const onKey = (e) => { if (e.key === 'Escape') emit('close'); };
onMounted(async () => {
  window.addEventListener('keydown', onKey);
  try {
    calls.value = (await axios.get(`/reports/user-calls/${encodeURIComponent(props.caller.key)}`, { params: { month: props.month, year: props.year } })).data.data;
  } catch (e) {
    error.value = e.response?.data?.message || 'Failed to load calls.';
  } finally {
    loading.value = false;
  }
});
onUnmounted(() => window.removeEventListener('keydown', onKey));
</script>
