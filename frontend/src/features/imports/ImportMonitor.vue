<template>
  <div class="invoice-view p-4 md:p-8 space-y-8 animate-fade-in">
    <!-- Top Banner -->
    <div class="glass-red rounded-[2.5rem] p-8 text-white relative overflow-hidden group shadow-[0_20px_50px_rgba(215,40,33,0.2)] border border-white/10">
      <div class="relative z-10 flex flex-col md:flex-row justify-between items-center gap-8">
        <div>
          <p class="text-white font-bold uppercase tracking-[0.2em] text-[10px] mb-2">CDR Import</p>
          <h2 class="text-4xl font-black mb-2 tracking-tight">Import Monitor</h2>
          <p class="text-white text-lg max-w-2xl font-medium">Files in the CDR import folders. Updates every 30 seconds.</p>
        </div>
        <div class="hidden lg:block opacity-20">
          <FolderInput class="w-32 h-32" />
        </div>
      </div>
    </div>

    <p v-if="error" class="text-sm font-bold text-[#D72821] px-2">{{ error }}</p>

    <template v-if="status">
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div v-for="card in cards" :key="card.label" class="stat-card glass p-6 rounded-[2rem] transition-all hover:translate-y-[-4px]">
          <p class="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{{ card.label }}</p>
          <h3 class="text-2xl font-black mt-2 tabular-nums" :class="card.alert ? 'text-[#D72821]' : 'text-slate-900 dark:text-white'">{{ card.value }}</h3>
          <p class="mt-1 text-[11px] text-slate-500">{{ card.note }}</p>
        </div>
      </div>

      <div class="flex flex-wrap justify-between items-center gap-6 px-2">
        <div class="glass p-1.5 rounded-2xl flex flex-wrap gap-1 shadow-sm border border-white/5">
          <button v-for="t in tabs" :key="t.key" @click="tab = t.key"
                  :class="[
                    'px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all duration-300',
                    tab === t.key
                      ? 'bg-[#D72821] text-white shadow-lg shadow-[#D72821]/20'
                      : 'text-slate-600 dark:text-slate-400 hover:text-[#D72821] dark:hover:text-white'
                  ]">
            {{ t.label }}<template v-if="t.key !== 'log'"> ({{ status.folders[t.key].count }})</template>
          </button>
        </div>
        <button @click="fetchStatus" class="px-5 py-2.5 rounded-xl border border-[#D72821]/30 text-[#D72821] text-[10px] font-black uppercase tracking-wider hover:bg-[#D72821] hover:text-white transition-all">Refresh</button>
      </div>

      <div class="glass rounded-[3rem] overflow-hidden border border-white/5 shadow-2xl bg-slate-900/[0.02] dark:bg-white/[0.01] flex flex-col">
        <div class="p-8 border-b border-white/5">
          <h3 class="card-title text-xl font-black text-slate-900 dark:text-white tracking-tight">{{ tab === 'log' ? 'Import log' : `${tabs.find(t => t.key === tab).label} files` }}</h3>
        </div>
        <div v-if="tab !== 'log'" class="overflow-x-auto flex-1">
          <table class="w-full text-left text-sm">
            <thead class="bg-slate-50 dark:bg-white/[0.02] text-[10px] text-slate-600 dark:text-slate-400 uppercase tracking-widest">
              <tr>
                <th class="p-5 pl-8 w-12">#</th>
                <th class="p-5">File</th>
                <th class="p-5 text-right">Size</th>
                <th class="p-5 pr-8">Modified</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-200 dark:divide-white/5">
              <tr v-for="(f, i) in paged" :key="f.name" class="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-all">
                <td class="p-5 pl-8 text-slate-500 text-[10px] tabular-nums">{{ (currentPage - 1) * perPage + i + 1 }}</td>
                <td class="p-5 text-xs font-bold break-all">{{ f.name }}</td>
                <td class="p-5 text-right text-xs font-bold text-slate-500 tabular-nums whitespace-nowrap">{{ size(f.size) }}</td>
                <td class="p-5 pr-8 text-xs font-bold text-slate-500 tabular-nums whitespace-nowrap">{{ when(f.modified) }}</td>
              </tr>
              <tr v-if="status.folders[tab].count === 0">
                <td colspan="4" class="p-12 text-center text-sm text-slate-500">{{ emptyText[tab] }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-else class="overflow-x-auto flex-1">
          <table class="w-full text-left text-sm">
            <thead class="bg-slate-50 dark:bg-white/[0.02] text-[10px] text-slate-600 dark:text-slate-400 uppercase tracking-widest">
              <tr>
                <th class="p-5 pl-8 w-12">#</th>
                <th class="p-5">Time</th>
                <th class="p-5">File</th>
                <th class="p-5 text-center">Status</th>
                <th class="p-5 text-right">Imported</th>
                <th class="p-5 text-right">Skipped</th>
                <th class="p-5 text-right">Failed rows</th>
                <th class="p-5 pr-8">Error</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-200 dark:divide-white/5">
              <tr v-for="(l, i) in paged" :key="l.id" class="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-all">
                <td class="p-5 pl-8 text-slate-500 text-[10px] tabular-nums">{{ (currentPage - 1) * perPage + i + 1 }}</td>
                <td class="p-5 text-xs font-bold text-slate-500 tabular-nums whitespace-nowrap">{{ when(l.created_at) }}</td>
                <td class="p-5 text-xs font-bold break-all">{{ l.file_name }}</td>
                <td class="p-5 text-center">
                  <span :class="['px-2 py-0.5 rounded-lg text-[9px] font-bold uppercase border',
                    l.status === 'success' ? 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-white/10' : 'bg-[#D72821]/10 text-[#D72821] border-[#D72821]/10']">{{ l.status }}</span>
                </td>
                <td class="p-5 text-right text-xs font-bold tabular-nums">{{ l.imported_rows }}</td>
                <td class="p-5 text-right text-xs font-bold text-slate-500 tabular-nums">{{ l.skipped_rows }}</td>
                <td class="p-5 text-right text-xs font-bold tabular-nums" :class="l.error_rows ? 'text-[#D72821]' : 'text-slate-500'">{{ l.error_rows }}</td>
                <td class="p-5 pr-8 text-xs text-slate-600 dark:text-slate-400 break-words max-w-md">{{ l.error_message || '-' }}</td>
              </tr>
              <tr v-if="status.logs.length === 0">
                <td colspan="8" class="p-12 text-center text-sm text-slate-500">No imports recorded yet.</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-if="rows.length > 0" class="p-6 border-t border-slate-100 dark:border-white/5 flex justify-between items-center bg-slate-50/50 dark:bg-white/[0.01]">
          <span class="text-[10px] text-slate-500 dark:text-slate-400 uppercase tracking-widest font-bold">
            Page {{ currentPage }} of {{ totalPages }}
          </span>
          <div class="flex items-center gap-2">
            <button @click="currentPage--" :disabled="currentPage === 1" aria-label="Previous page"
                    class="p-2.5 rounded-xl bg-[#D72821] text-white disabled:opacity-30 disabled:cursor-not-allowed hover:bg-[#b01e18] transition-all shadow-md shadow-[#D72821]/15 flex items-center justify-center border border-transparent">
              <ChevronLeft class="w-4 h-4" />
            </button>
            <div class="flex gap-1.5 px-2">
              <button v-for="page in visiblePages" :key="page" @click="currentPage = page"
                      class="w-9 h-9 rounded-xl flex items-center justify-center text-xs font-black transition-all"
                      :class="currentPage === page ? 'bg-[#D72821] text-white shadow-md shadow-[#D72821]/20' : 'bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-600 dark:text-slate-400'">
                {{ page }}
              </button>
            </div>
            <button @click="currentPage++" :disabled="currentPage >= totalPages" aria-label="Next page"
                    class="p-2.5 rounded-xl bg-[#D72821] text-white disabled:opacity-30 disabled:cursor-not-allowed hover:bg-[#b01e18] transition-all shadow-md shadow-[#D72821]/15 flex items-center justify-center border border-transparent">
              <ChevronRight class="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue';
import { FolderInput, ChevronLeft, ChevronRight } from 'lucide-vue-next';
import axios from '../../utils/axios';
import '../invoice/InvoiceEngine.css';

const status = ref(null);
const error = ref('');
const tab = ref('incoming');
const tabs = [
  { key: 'incoming', label: 'Incoming' },
  { key: 'success_import', label: 'Imported' },
  { key: 'failed_import', label: 'Failed' },
  { key: 'log', label: 'Log' }
];
const currentPage = ref(1);
const perPage = 10;
const rows = computed(() => (!status.value ? [] : tab.value === 'log' ? status.value.logs : status.value.folders[tab.value].files));
const totalPages = computed(() => Math.ceil(rows.value.length / perPage) || 1);
const paged = computed(() => rows.value.slice((currentPage.value - 1) * perPage, currentPage.value * perPage));
const visiblePages = computed(() => {
  const start = Math.max(1, Math.min(currentPage.value - 2, totalPages.value - 4));
  return Array.from({ length: Math.min(5, totalPages.value) }, (_, i) => start + i);
});
watch(tab, () => { currentPage.value = 1; });
watch(totalPages, (n) => { if (currentPage.value > n) currentPage.value = n; });

const emptyText = {
  incoming: 'No files waiting. New files are picked up as soon as they arrive.',
  success_import: 'No imported files yet.',
  failed_import: 'No failed files.'
};

const when = (d) => new Date(d).toLocaleString('en-GB');
const size = (b) => (b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1048576).toFixed(1)} MB`);
const ago = (d) => {
  const m = Math.round((Date.now() - new Date(d)) / 60000);
  if (m < 60) return `${m} min ago`;
  return m < 1440 ? `${Math.round(m / 60)} hours ago` : `${Math.round(m / 1440)} days ago`;
};

const cards = computed(() => {
  const f = status.value.folders;
  return [
    { label: 'Waiting', value: f.incoming.count, note: 'Files in incoming', alert: f.incoming.count > 0 },
    { label: 'Imported', value: f.success_import.count, note: f.success_import.files[0] ? `Latest file ${ago(f.success_import.files[0].modified)}` : 'None yet' },
    { label: 'Failed', value: f.failed_import.count, note: 'Files that could not be imported', alert: f.failed_import.count > 0 },
    { label: 'Latest call', value: status.value.lastCall ? when(status.value.lastCall) : '-', note: `${status.value.totalCalls} calls stored` }
  ];
});

const fetchStatus = async () => {
  try {
    const res = await axios.get('/reports/import-status');
    status.value = res.data.data;
    error.value = '';
  } catch (e) {
    error.value = e.response?.data?.message || 'Failed to load import status.';
  }
};

let timer;
onMounted(() => { fetchStatus(); timer = setInterval(fetchStatus, 30000); });
onBeforeUnmount(() => clearInterval(timer));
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
