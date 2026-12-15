<template>
  <div class="invoice-view p-4 md:p-8 space-y-8 animate-fade-in">
    <!-- Period Filter -->
    <div class="flex flex-col lg:flex-row lg:justify-end items-start lg:items-center gap-6 mb-6">
      <div class="glass p-1.5 rounded-2xl flex items-center gap-2 relative z-30 shadow-sm border border-[#D72821]/10">
        <div class="flex items-center gap-2 px-3 border-r border-slate-200 dark:border-white/10 py-1">
          <span class="text-[10px] font-black text-slate-600 dark:text-slate-400 uppercase tracking-tighter mr-1">From</span>
          <BaseSelect inline :modelValue="store.startMonth" @update:modelValue="v => store.setStartMonth(v)" :options="monthOptions" aria-label="startMonth" />
          <BaseSelect inline :modelValue="store.startYear" @update:modelValue="v => store.setStartYear(v)" :options="yearOptions" aria-label="startYear" />
        </div>

        <div class="flex items-center gap-2 px-3 py-1">
          <span class="text-[10px] font-black text-slate-600 dark:text-slate-400 uppercase tracking-tighter mr-1">To</span>
          <BaseSelect inline :modelValue="store.endMonth" @update:modelValue="v => store.setEndMonth(v)" :options="monthOptions" aria-label="endMonth" />
          <BaseSelect inline :modelValue="store.endYear" @update:modelValue="v => store.setEndYear(v)" :options="yearOptions" aria-label="endYear" />
        </div>
      </div>
    </div>

    <!-- Top Banner -->
    <div class="glass-red rounded-[2.5rem] p-8 text-white relative overflow-hidden group shadow-[0_20px_50px_rgba(215,40,33,0.2)] border border-white/10">
      <div class="relative z-10 flex flex-col md:flex-row justify-between items-center gap-8">
        <div>
          <p class="text-white font-bold uppercase tracking-[0.2em] text-[10px] mb-2">Call Records</p>
          <h2 class="text-4xl font-black mb-2 tracking-tight">Call Logs</h2>
          <p class="text-white text-lg max-w-2xl font-medium">Every call imported from CUCM, with its original CDR record</p>
        </div>
        <div class="hidden lg:block opacity-20">
          <ScrollText class="w-32 h-32" />
        </div>
      </div>
    </div>

    <!-- Controls Row -->
    <div class="flex flex-wrap justify-between items-center gap-6 mb-8 px-2">
      <div class="glass p-1.5 rounded-2xl flex flex-wrap gap-1 shadow-sm border border-white/5">
        <button
          v-for="t in typeTabs"
          :key="t.value"
          @click="callType = t.value"
          :class="[
            'px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all duration-300',
            callType === t.value
              ? 'bg-[#D72821] text-white shadow-lg shadow-[#D72821]/20'
              : 'text-slate-600 dark:text-slate-400 hover:text-[#D72821] dark:hover:text-white'
          ]"
        >
          {{ t.label }}
        </button>
      </div>

      <div class="flex items-center gap-4 relative z-20">
        <BaseSelect v-model="status" :options="statusOptions" class="w-40" aria-label="Status" />
        <div class="relative group">
          <Search class="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-600 dark:text-slate-400 group-focus-within:text-[#D72821] transition-all" />
          <input
            v-model="search"
            type="text"
            placeholder="Search extension, destination or name..."
            class="bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-2xl py-3 pl-11 pr-4 text-xs font-bold outline-none focus:border-[#D72821]/50 focus:ring-4 focus:ring-[#D72821]/10 transition-all w-80 shadow-sm"
          >
        </div>
      </div>
    </div>

    <!-- Data Table Card -->
    <div class="glass rounded-[3rem] overflow-hidden border border-white/5 shadow-2xl bg-slate-900/[0.02] dark:bg-white/[0.01] flex flex-col">
      <div class="p-8 border-b border-white/5">
        <h3 class="card-title text-xl font-black text-slate-900 dark:text-white tracking-tight">Call Records</h3>
      </div>

      <div class="overflow-x-auto flex-1">
        <table class="w-full text-left text-sm">
          <thead class="bg-slate-50 dark:bg-white/[0.02] text-[10px] text-slate-600 dark:text-slate-400 uppercase tracking-widest">
            <tr>
              <th class="p-5 pl-8 w-12">#</th>
              <th class="p-5">Caller</th>
              <th class="p-5">Destination</th>
              <th class="p-5">Time</th>
              <th class="p-5 text-center">Type</th>
              <th class="p-5">Duration</th>
              <th class="p-5 text-right">Cost</th>
              <th class="p-5 text-center">Status</th>
              <th class="p-5 text-center pr-8 w-28">Record</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200 dark:divide-white/5">
            <tr v-for="(c, i) in calls" :key="c.id" class="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-all group">
              <td class="p-5 pl-8 text-slate-500 text-[10px]">
                {{ (page - 1) * limit + i + 1 }}
              </td>
              <td class="p-5">
                <div class="flex items-center gap-4">
                  <div class="w-10 h-10 shrink-0 rounded-2xl bg-[#D72821]/10 flex items-center justify-center text-xs font-black text-[#D72821] group-hover:bg-[#D72821] group-hover:text-white transition-all shadow-sm border border-[#D72821]/5">
                    {{ callerName(c).substring(0, 1).toUpperCase() }}
                  </div>
                  <div class="min-w-0 max-w-[16rem]">
                    <div class="text-sm font-black text-[#D72821] truncate mb-0.5">{{ callerName(c) }}</div>
                    <div v-if="c.user" class="text-[11px] text-slate-500 tabular-nums truncate">{{ c.caller_extension }}</div>
                  </div>
                </div>
              </td>
              <td class="p-5 text-xs font-bold tabular-nums">{{ c.destination_number }}</td>
              <td class="p-5">
                <span class="card-value-sub text-xs font-bold text-slate-500 tabular-nums whitespace-nowrap">{{ formatTime(c.normalized_time) }}</span>
              </td>
              <td class="p-5 text-center">
                <span class="px-2 py-0.5 rounded-lg text-[9px] font-bold bg-[#D72821]/10 text-[#D72821] uppercase border border-[#D72821]/10">
                  {{ c.call_type }}
                </span>
              </td>
              <td class="p-5">
                <span class="card-value-sub text-xs font-bold text-slate-500 tabular-nums">{{ formatDuration(c.duration) }}</span>
              </td>
              <td class="p-5 text-right font-black text-[#D72821] tabular-nums text-base whitespace-nowrap">
                Rp {{ parseFloat(c.cost).toLocaleString('en-US', { maximumFractionDigits: 2 }) }}
              </td>
              <td class="p-5 text-center">
                <span
                  :class="[
                    'px-2 py-0.5 rounded-lg text-[9px] font-bold uppercase border',
                    c.status === 'Normal'
                      ? 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-white/10'
                      : 'bg-[#D72821]/10 text-[#D72821] border-[#D72821]/10'
                  ]"
                >
                  {{ c.status }}
                </span>
              </td>
              <td class="p-5 text-center pr-8">
                <button
                  @click="openRaw(c)"
                  class="print-btn inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-[#D72821]/30 text-[#D72821] text-[10px] font-black uppercase tracking-wider hover:bg-[#D72821] hover:text-white transition-all"
                >
                  <FileJson class="w-3.5 h-3.5" />
                  <span>Raw</span>
                </button>
              </td>
            </tr>
            <tr v-if="!isLoading && calls.length === 0">
              <td colspan="9" class="p-12 text-center text-slate-500 text-xs italic">No calls match this period and filters</td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Pagination Controls -->
      <div class="p-6 border-t border-slate-100 dark:border-white/5 flex justify-between items-center bg-slate-50/50 dark:bg-white/[0.01]">
        <span class="text-[10px] text-slate-500 uppercase tracking-widest font-bold">
          Page {{ page }} of {{ totalPages }} · {{ total.toLocaleString('en-US') }} calls
        </span>
        <div class="flex items-center gap-2">
          <button
            @click="page--"
            :disabled="page === 1"
            class="p-2.5 rounded-xl bg-[#D72821] text-white disabled:opacity-30 disabled:cursor-not-allowed hover:bg-[#b01e18] transition-all shadow-md shadow-[#D72821]/15 flex items-center justify-center border border-transparent"
            aria-label="Previous page"
          >
            <ChevronLeft class="w-4 h-4" />
          </button>

          <div class="flex gap-1.5 px-2">
            <button
              v-for="p in visiblePages"
              :key="p"
              @click="page = p"
              class="w-9 h-9 rounded-xl flex items-center justify-center text-xs font-black transition-all"
              :class="page === p ? 'bg-[#D72821] text-white shadow-md shadow-[#D72821]/20' : 'bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-600 dark:text-slate-400'"
            >
              {{ p }}
            </button>
          </div>

          <button
            @click="page++"
            :disabled="page >= totalPages"
            class="p-2.5 rounded-xl bg-[#D72821] text-white disabled:opacity-30 disabled:cursor-not-allowed hover:bg-[#b01e18] transition-all shadow-md shadow-[#D72821]/15 flex items-center justify-center border border-transparent"
            aria-label="Next page"
          >
            <ChevronRight class="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>

    <!-- Raw CDR record -->
    <div v-if="rawCall" class="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 p-4" @click.self="closeRaw">
      <div class="w-full max-w-3xl max-h-[85vh] flex flex-col rounded-2xl bg-white text-slate-900 shadow-2xl">
        <div class="flex items-center justify-between gap-4 p-5 border-b border-slate-200">
          <div class="min-w-0">
            <h3 class="text-base font-black">Raw CDR record</h3>
            <p class="text-xs text-slate-500 truncate">{{ rawCall.caller_extension }} → {{ rawCall.destination_number }} · {{ formatTime(rawCall.normalized_time) }}</p>
          </div>
          <button @click="closeRaw" class="p-2 rounded-xl hover:bg-slate-100 text-slate-600" aria-label="Close"><X class="w-4 h-4" /></button>
        </div>
        <div class="p-4 border-b border-slate-200">
          <input v-model="rawFilter" type="text" placeholder="Filter fields" class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold outline-none focus:border-[#D72821]/50 focus:ring-4 focus:ring-[#D72821]/10">
        </div>
        <div class="overflow-auto p-4">
          <p v-if="rawLoading" class="py-8 text-center text-xs text-slate-500">Loading...</p>
          <p v-else-if="rawError" class="py-8 text-center text-xs text-[#D72821]">{{ rawError }}</p>
          <table v-else class="w-full text-xs">
            <tbody class="divide-y divide-slate-100">
              <tr v-for="[k, v] in rawFields" :key="k">
                <td class="py-1.5 pr-4 align-top text-slate-500 whitespace-nowrap">{{ k }}</td>
                <td class="py-1.5 break-all">{{ v }}</td>
              </tr>
              <tr v-if="rawFields.length === 0">
                <td class="py-8 text-center text-slate-500 italic">No fields match</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="px-5 py-3 border-t border-slate-200 text-[11px] text-slate-500">Empty fields are hidden. Times are the raw CUCM values (epoch seconds).</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue';
import { Search, ScrollText, FileJson, ChevronLeft, ChevronRight, X } from 'lucide-vue-next';
import axios from '../../utils/axios';
import { store, monthOptions, yearOptions } from '../../store/billingStore';
import BaseSelect from '../../components/BaseSelect.vue';

const statusOptions = [{ value: '', label: 'All statuses' }, { value: 'Normal', label: 'Normal' }, { value: 'Abnormal', label: 'Abnormal' }];
import '../invoice/InvoiceEngine.css';

const thisYear = new Date().getFullYear();
const callTypes = ref([]);
const typeTabs = computed(() => [
  { value: '', label: 'All' },
  ...callTypes.value.map(t => ({ value: t.name, label: t.name }))
]);
const fetchCallTypes = async () => {
  try {
    callTypes.value = (await axios.get('/master/call-types')).data;
  } catch (err) {
    console.error('Failed to fetch call types', err);
  }
};
const limit = 10;

const calls = ref([]);
const total = ref(0);
const page = ref(1);
const search = ref('');
const callType = ref('');
const status = ref('');
const isLoading = ref(false);

const totalPages = computed(() => Math.ceil(total.value / limit) || 1);
const visiblePages = computed(() => {
  const maxVisible = 5;
  let start = Math.max(1, page.value - Math.floor(maxVisible / 2));
  const end = Math.min(totalPages.value, start + maxVisible - 1);
  start = Math.max(1, end - maxVisible + 1);
  const pages = [];
  for (let i = start; i <= end; i++) pages.push(i);
  return pages;
});

// Hanya respons dari permintaan terakhir yang dipakai, supaya filter yang diubah cepat tidak menimpa hasil terbaru.
let requestId = 0;
const fetchCalls = async () => {
  const id = ++requestId;
  isLoading.value = true;
  try {
    const res = await axios.get('/reports/call-logs', {
      params: {
        startMonth: store.startMonth, startYear: store.startYear, endMonth: store.endMonth, endYear: store.endYear,
        search: search.value || undefined, callType: callType.value || undefined, status: status.value || undefined,
        page: page.value, limit
      }
    });
    if (id !== requestId) return;
    calls.value = res.data.data;
    total.value = res.data.total;
  } catch (err) {
    if (id !== requestId) return;
    console.error('Failed to fetch call logs', err);
    calls.value = [];
    total.value = 0;
  } finally {
    if (id === requestId) isLoading.value = false;
  }
};

let searchTimer;
watch(search, () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => { page.value === 1 ? fetchCalls() : (page.value = 1); }, 300);
});
watch([callType, status, () => store.startMonth, () => store.startYear, () => store.endMonth, () => store.endYear], () => {
  page.value === 1 ? fetchCalls() : (page.value = 1);
});
watch(page, fetchCalls);
watch(() => store.refreshCounter, fetchCalls);

const onKey = (e) => { if (e.key === 'Escape') closeRaw(); };
onMounted(() => { fetchCallTypes(); fetchCalls(); window.addEventListener('keydown', onKey); });
onBeforeUnmount(() => { clearTimeout(searchTimer); window.removeEventListener('keydown', onKey); });

const pad = (n) => String(n).padStart(2, '0');
const callerName = (c) => c.user?.name || (c.pin ? `PIN ${c.pin}` : `Ext ${c.caller_extension}`);
const formatDuration = (sec) => {
  const s = parseInt(sec) || 0;
  return `${Math.floor(s / 3600)}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
};
const formatTime = (iso) => iso
  ? new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' })
  : '-';

const rawCall = ref(null);
const rawData = ref(null);
const rawLoading = ref(false);
const rawError = ref('');
const rawFilter = ref('');

const openRaw = async (call) => {
  rawCall.value = call;
  rawData.value = null;
  rawError.value = '';
  rawFilter.value = '';
  rawLoading.value = true;
  try {
    const res = await axios.get(`/reports/call-logs/${call.id}/raw`);
    rawData.value = res.data.data;
  } catch (err) {
    rawError.value = err.response?.data?.message || 'Failed to load raw record';
  } finally {
    rawLoading.value = false;
  }
};
const closeRaw = () => { rawCall.value = null; };

const rawFields = computed(() => {
  const q = rawFilter.value.toLowerCase();
  return Object.entries(rawData.value || {})
    .filter(([, v]) => v !== null && v !== '')
    .filter(([k, v]) => !q || k.toLowerCase().includes(q) || String(v).toLowerCase().includes(q));
});
</script>

<style scoped>
.animate-fade-in {
  animation: fadeIn 0.8s ease-out;
}

@keyframes fadeIn {
  from { opacity: 0; transform: translateY(20px); }
  to { opacity: 1; transform: translateY(0); }
}

</style>
