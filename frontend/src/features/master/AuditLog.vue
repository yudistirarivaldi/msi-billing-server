<template>
  <div class="invoice-view p-4 md:p-8 space-y-8 animate-fade-in">
    <div class="flex flex-wrap justify-between items-center gap-6 px-2">
      <div class="glass p-1.5 rounded-2xl flex flex-wrap gap-1 shadow-sm border border-white/5" role="group" aria-label="Filter by area">
        <button v-for="f in filters" :key="f.value" type="button" @click="area = f.value" :aria-pressed="area === f.value"
                :class="[
                  'px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all duration-300',
                  area === f.value
                    ? 'bg-[#D72821] text-white shadow-lg shadow-[#D72821]/20'
                    : 'text-slate-600 dark:text-slate-400 hover:text-[#D72821] dark:hover:text-white'
                ]">
          {{ f.label }} ({{ f.value ? logs.filter(l => l.area === f.value).length : logs.length }})
        </button>
      </div>
    </div>

    <div class="glass rounded-[3rem] overflow-hidden border border-white/5 shadow-2xl bg-slate-900/[0.02] dark:bg-white/[0.01] flex flex-col">
      <div class="p-8 border-b border-white/5">
        <h3 class="card-title text-xl font-black text-slate-900 dark:text-white tracking-tight">{{ area ? `${areaLabels[area]} changes` : 'All changes' }}</h3>
        <p class="mt-1 text-[11px] text-slate-500">Rates, users, departments, teams and login accounts. Budget, user quota, Exclude and temporary balance changes are in each department's Event Logs (Dept Profiles). Latest 1,000 changes.</p>
      </div>
      <div class="overflow-x-auto flex-1">
        <table class="w-full min-w-[44rem] text-left text-sm">
          <thead class="bg-slate-50 dark:bg-white/[0.02] text-[10px] text-slate-600 dark:text-slate-400 uppercase tracking-widest">
            <tr>
              <th class="p-5 pl-8 w-12">#</th>
              <th class="p-5 w-44">Time</th>
              <th class="p-5 w-32">Area</th>
              <th class="p-5">Change</th>
              <th class="p-5 pr-8 w-32">By</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200 dark:divide-white/5">
            <tr v-for="(l, i) in paged" :key="l.id" class="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-all align-top">
              <td class="p-5 pl-8 text-slate-500 text-[10px] tabular-nums">{{ (currentPage - 1) * perPage + i + 1 }}</td>
              <td class="p-5 text-xs font-bold text-slate-500 whitespace-nowrap tabular-nums">{{ new Date(l.created_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) }}</td>
              <td class="p-5 text-xs font-bold whitespace-nowrap">{{ areaLabels[l.area] || l.area }}</td>
              <td class="p-5 text-xs font-bold text-slate-600 dark:text-slate-400 break-words">{{ l.message }}</td>
              <td class="p-5 pr-8 text-xs font-bold whitespace-nowrap" :class="l.created_by && l.created_by !== 'system' ? 'text-slate-900 dark:text-white' : 'text-slate-500'">{{ l.created_by || 'system' }}</td>
            </tr>
            <tr v-if="shown.length === 0">
              <td colspan="5" class="p-12 text-center text-sm text-slate-500">{{ loading ? 'Loading...' : loadError ? 'Could not load the audit log. Check that the backend is running and its database migrations are up to date.' : 'No changes recorded yet. Only changes from now on are recorded.' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-if="shown.length > 0" class="p-6 border-t border-slate-100 dark:border-white/5 flex justify-between items-center bg-slate-50/50 dark:bg-white/[0.01]">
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
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue';
import { ChevronLeft, ChevronRight } from 'lucide-vue-next';
import axios from '../../utils/axios';

const areaLabels = { call_type: 'Call Types', user: 'Users', department: 'Departments', team: 'Teams', account: 'Accounts' };
const filters = [{ value: '', label: 'All' }, ...Object.entries(areaLabels).map(([value, label]) => ({ value, label }))];
const area = ref('');
const logs = ref([]);
const loading = ref(true);
const loadError = ref(false);
const shown = computed(() => logs.value.filter(l => !area.value || l.area === area.value));

const currentPage = ref(1);
const perPage = 10;
const totalPages = computed(() => Math.ceil(shown.value.length / perPage) || 1);
const paged = computed(() => shown.value.slice((currentPage.value - 1) * perPage, currentPage.value * perPage));
const visiblePages = computed(() => {
  const start = Math.max(1, Math.min(currentPage.value - 2, totalPages.value - 4));
  return Array.from({ length: Math.min(5, totalPages.value) }, (_, i) => start + i);
});
watch(area, () => { currentPage.value = 1; });

onMounted(async () => {
  try {
    logs.value = (await axios.get('/master/audit-logs')).data;
  } catch (error) {
    console.error('Error fetching audit log:', error);
    loadError.value = true;
  } finally {
    loading.value = false;
  }
});
</script>
