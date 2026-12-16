<template>
  <div class="invoice-view p-4 md:p-8 space-y-8 animate-fade-in">
    <!-- Header Section -->
    <div class="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6 mb-6">
      <h2 class="text-2xl font-black text-slate-900 dark:text-white tracking-tight"></h2>
      
      <!-- Period Filter -->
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
          <p class="text-white font-bold uppercase tracking-[0.2em] text-[10px] mb-2">Financial Engine</p>
          <h2 class="text-4xl font-black mb-2 tracking-tight">Invoice Management</h2>
          <p class="text-white text-lg max-w-2xl font-medium">Generate professional billing statements with one click</p>
        </div>
        <div class="hidden lg:block opacity-20">
          <FileText class="w-32 h-32" />
        </div>
      </div>
    </div>

    <!-- Controls Row -->
    <div class="flex flex-wrap justify-between items-center gap-6 mb-8 px-2">
      <div class="glass p-1.5 rounded-2xl flex gap-1 shadow-sm border border-white/5">
        <button 
          v-for="type in ['user', 'dept']" 
          :key="type"
          @click="currentType = type"
          :class="[
            'px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all duration-300',
            currentType === type 
              ? 'bg-[#D72821] text-white shadow-lg shadow-[#D72821]/20' 
              : 'text-slate-600 dark:text-slate-400 hover:text-[#D72821] dark:hover:text-white'
          ]"
        >
          {{ typeLabel(type) }}
        </button>
      </div>

      <div class="flex items-center gap-4">
        <div class="relative group">
          <Search class="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-600 dark:text-slate-400 group-focus-within:text-[#D72821] transition-all" />
          <input 
            v-model="searchQuery"
            type="text" 
            placeholder="Search invoice..." 
            class="bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-2xl py-3 pl-11 pr-4 text-xs font-bold outline-none focus:border-[#D72821]/50 focus:ring-4 focus:ring-[#D72821]/10 transition-all w-72 shadow-sm"
          >
        </div>
        <button 
          @click="exportToCSV"
          class="export-btn flex items-center gap-3 bg-[#D72821] hover:bg-[#b01e19] text-white px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all shadow-lg shadow-[#D72821]/30 hover:scale-105 active:scale-95"
        >
          <Download class="w-4 h-4" />
          <span>Export CSV</span>
        </button>
      </div>
    </div>

    <!-- Data Table Card -->
    <div class="glass rounded-[3rem] overflow-hidden border border-white/5 shadow-2xl bg-slate-900/[0.02] dark:bg-white/[0.01] flex flex-col">
      <div class="p-8 border-b border-white/5">
        <h3 class="card-title text-xl font-black text-slate-900 dark:text-white tracking-tight">{{ currentTitle }}</h3>
      </div>

      <div class="overflow-x-auto flex-1">
        <table class="w-full text-left text-sm">
          <thead class="bg-slate-50 dark:bg-white/[0.02] text-[10px] text-slate-600 dark:text-slate-400 uppercase tracking-widest">
            <tr>
              <th class="p-5 pl-8 w-12">#</th>
              <th class="p-5">Identity / Name</th>
              <th class="p-5 text-center">Activities</th>
              <th class="p-5">Usage Duration</th>
              <template v-if="currentType === 'dept'">
                <th class="p-5 text-right">Budget</th>
                <th class="p-5 text-right">Temp. balance used</th>
                <th class="p-5 text-right">Over limit</th>
              </template>
              <th v-else class="p-5">Status now</th>
              <th class="p-5 text-right">Total Cost</th>
              <th class="p-5 text-center pr-8 w-28">Invoice</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200 dark:divide-white/5">
            <tr v-for="(item, i) in paginatedInvoice" :key="i" class="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-all group">
              <td class="p-5 pl-8 text-slate-500 font-mono text-[10px]">
                {{ (currentPage - 1) * itemsPerPage + i + 1 }}
              </td>
              <td class="p-5">
                <div class="flex items-center gap-4">
                  <div class="w-10 h-10 shrink-0 rounded-2xl bg-[#D72821]/10 flex items-center justify-center text-xs font-black text-[#D72821] group-hover:bg-[#D72821] group-hover:text-white transition-all shadow-sm border border-[#D72821]/5">
                    {{ getName(item).substring(0, 1).toUpperCase() }}
                  </div>
                  <div class="min-w-0">
                    <div class="text-sm font-black text-[#D72821] truncate mb-0.5">{{ getName(item) }}</div>
                    <div v-if="currentType === 'user'" class="text-[11px] text-slate-500 truncate">{{ item.pin ? `PIN ${mask(item.pin)}` : 'No PIN' }} · {{ item.department || 'No department' }}</div>
                  </div>
                </div>
              </td>
              <td class="p-5 text-center">
                <span class="px-2 py-0.5 rounded-lg text-[9px] font-bold bg-[#D72821]/10 text-[#D72821] uppercase border border-[#D72821]/10 whitespace-nowrap">
                  {{ item.total_calls }} Calls
                </span>
              </td>
              <td class="p-5 whitespace-nowrap">
                <span class="card-value-sub text-xs font-bold text-slate-500 tabular-nums">{{ formatDuration(item.total_duration) }}</span>
              </td>
              <template v-if="currentType === 'dept'">
                <td class="p-5 text-right text-xs tabular-nums whitespace-nowrap">{{ item.budget ? rp(item.budget.base) : '-' }}</td>
                <td class="p-5 text-right text-xs tabular-nums whitespace-nowrap">{{ item.budget ? rp(item.budget.topup_used) : '-' }}</td>
                <td class="p-5 text-right text-xs tabular-nums whitespace-nowrap" :class="item.budget?.over_limit ? 'font-bold text-[#D72821]' : ''">{{ item.budget ? rp(item.budget.over_limit) : '-' }}</td>
              </template>
              <td v-else class="p-5 text-xs whitespace-nowrap" :class="item.is_limited ? 'font-bold text-[#D72821]' : 'text-slate-600 dark:text-slate-400'">{{ userStatus(item) }}</td>
              <td class="p-5 text-right font-black text-[#D72821] tabular-nums text-base whitespace-nowrap">
                Rp {{ parseFloat(item.total_cost).toLocaleString() }}
              </td>
              <td class="p-5 text-center pr-8">
                <button
                  @click="openDocument(item)"
                  class="print-btn inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-[#D72821]/30 text-[#D72821] text-[10px] font-black uppercase tracking-wider hover:bg-[#D72821] hover:text-white transition-all"
                >
                  <Printer class="w-3.5 h-3.5" />
                  <span>Print</span>
                </button>
              </td>
            </tr>
            <tr v-if="paginatedInvoice.length === 0">
              <td :colspan="currentType === 'dept' ? 9 : 7" class="p-12 text-center text-slate-500 text-xs italic">No invoice records found</td>
            </tr>
          </tbody>
        </table>
      </div>
      
      <!-- Pagination Controls -->
      <div class="p-6 border-t border-slate-100 dark:border-white/5 flex justify-between items-center bg-slate-50/50 dark:bg-white/[0.01]">
        <span class="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Page {{ currentPage }} of {{ totalPages }}</span>
        <div class="flex items-center gap-2">
          <button 
            @click="currentPage--" 
            :disabled="currentPage === 1"
            class="p-2.5 rounded-xl bg-[#D72821] text-white disabled:opacity-30 disabled:cursor-not-allowed hover:bg-[#b01e18] transition-all shadow-md shadow-[#D72821]/15 flex items-center justify-center border border-transparent"
          >
            <ChevronLeft class="w-4 h-4" />
          </button>
          
          <div class="flex gap-1.5 px-2">
            <button 
              v-for="page in visiblePages" 
              :key="page"
              @click="currentPage = page"
              class="w-9 h-9 rounded-xl flex items-center justify-center text-xs font-black transition-all"
              :class="currentPage === page ? 'bg-[#D72821] text-white shadow-md shadow-[#D72821]/20' : 'bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-600 dark:text-slate-400'"
            >
              {{ page }}
            </button>
          </div>

          <button 
            @click="currentPage++" 
            :disabled="currentPage >= totalPages"
            class="p-2.5 rounded-xl bg-[#D72821] text-white disabled:opacity-30 disabled:cursor-not-allowed hover:bg-[#b01e18] transition-all shadow-md shadow-[#D72821]/15 flex items-center justify-center border border-transparent"
          >
            <ChevronRight class="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>

    <InvoiceDocument :show="showDocument" :type="documentType" :id="documentId" @close="showDocument = false" />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue';
import { Receipt, Search, Download, Calendar, FileText, ChevronLeft, ChevronRight, Printer } from 'lucide-vue-next';
import axios from '../../utils/axios';
import { store, monthOptions, yearOptions } from '../../store/billingStore';
import BaseSelect from '../../components/BaseSelect.vue';
import InvoiceDocument from './InvoiceDocument.vue';
import './InvoiceEngine.css';

const currentType = ref('user');
const invoiceData = ref([]);

// Search & Pagination State
const searchQuery = ref('');
const currentPage = ref(1);
const itemsPerPage = 10;

const typeLabel = (t) => ({ 'user': 'Per User', 'dept': 'Per Department' }[t]);
const currentTitle = computed(() => ({ 'user': 'Monthly Invoice per User', 'dept': 'Departmental Cost Allocation' }[currentType.value]));

const fetchInvoice = async () => {
  try {
    const endpoint = { 'user': '/invoice-user', 'dept': '/invoice-dept' }[currentType.value];
    const res = await axios.get(`/reports${endpoint}?startMonth=${store.startMonth}&startYear=${store.startYear}&endMonth=${store.endMonth}&endYear=${store.endYear}`);
    invoiceData.value = res.data.data;
  } catch (err) {
    console.error('Failed to fetch invoice data', err);
  } 
};

// Baris Per User = satu PIN (atau satu ekstensi untuk panggilan tanpa PIN)
const mask = (pin) => (pin.length <= 2 ? '••' : '•'.repeat(pin.length - 2) + pin.slice(-2));
const rp = (n) => `Rp ${Number(n).toLocaleString()}`;
const getName = (item) => {
  if (currentType.value === 'user') return item.name || (item.pin ? `PIN ${mask(item.pin)}` : `Ext ${item.caller_extension || '-'}`);
  return item.department || 'Unassigned';
};
// Status PIN saat ini (bukan per periode)
const userStatus = (item) => {
  if (!item.pin) return '-';
  if (item.is_excluded) return 'Exclude';
  if (item.is_limited) return item.limit_reason === 'user' ? 'Limited · user quota' : 'Limited · budget';
  return item.user_quota ? `Quota ${rp(item.user_quota)}/mo` : 'Active';
};

// id yang dipakai endpoint /reports/invoice-detail
const getId = (item) => (currentType.value === 'user' ? item.key : item.department_id || 'unassigned');

const showDocument = ref(false);
const documentType = ref('user');
const documentId = ref('');
const openDocument = (item) => {
  documentType.value = currentType.value;
  documentId.value = getId(item);
  showDocument.value = true;
};

// Filtering Logic
const filteredInvoice = computed(() => {
  if (!searchQuery.value) return invoiceData.value;
  const q = searchQuery.value.toLowerCase();
  return invoiceData.value.filter(item => getName(item).toLowerCase().includes(q) || (currentType.value === 'user' && (item.department || '').toLowerCase().includes(q)));
});

// Pagination Logic
const totalPages = computed(() => Math.ceil(filteredInvoice.value.length / itemsPerPage) || 1);
const visiblePages = computed(() => {
  const pages = [];
  const maxVisible = 5;
  let start = Math.max(1, currentPage.value - Math.floor(maxVisible / 2));
  let end = Math.min(totalPages.value, start + maxVisible - 1);
  
  if (end - start + 1 < maxVisible) {
    start = Math.max(1, end - maxVisible + 1);
  }
  
  for (let i = start; i <= end; i++) {
    pages.push(i);
  }
  return pages;
});
const paginatedInvoice = computed(() => {
  const start = (currentPage.value - 1) * itemsPerPage;
  return filteredInvoice.value.slice(start, start + itemsPerPage);
});

const formatDuration = (sec) => `${Math.floor(sec / 60)}m ${sec % 60}s`;

const exportToCSV = () => {
  const isDept = currentType.value === 'dept';
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const headers = ['#', 'Name', ...(isDept ? ['Budget (Rp)', 'Temp. balance used (Rp)', 'Over limit (Rp)'] : ['PIN', 'Department', 'Status now']), 'Total Calls', 'Total Duration', 'Total Cost (Rp)'];
  const periodRow = ["", q(`Period: ${store.startMonth}/${store.startYear} to ${store.endMonth}/${store.endYear}`)].join(",");
  
  const csvRows = [
    periodRow,
    headers.join(","),
    ...filteredInvoice.value.map((item, i) => [
      i + 1,
      q(getName(item)),
      ...(isDept
        ? [item.budget ? Math.round(item.budget.base) : '', item.budget ? Math.round(item.budget.topup_used) : '', item.budget ? Math.round(item.budget.over_limit) : '']
        : [q(item.pin ? mask(item.pin) : ''), q(item.department || ''), q(userStatus(item))]),
      item.total_calls,
      q(formatDuration(item.total_duration)),
      Math.round(parseFloat(item.total_cost))
    ].join(","))
  ];

  const csvString = csvRows.join("\n");
  const blob = new Blob(["\ufeff" + csvString], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", `invoice_${currentType.value}_${store.startMonth}-${store.startYear}_to_${store.endMonth}-${store.endYear}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

watch([currentType, searchQuery], () => {
  currentPage.value = 1;
});

watch(() => store.refreshCounter, fetchInvoice);
onMounted(fetchInvoice);
watch([currentType, () => store.startMonth, () => store.startYear, () => store.endMonth, () => store.endYear], fetchInvoice, { deep: true });
</script>

<style scoped>
.animate-fade-in {
  animation: fadeIn 0.8s ease-out;
}

@keyframes fadeIn {
  from { opacity: 0; transform: translateY(20px); }
  to { opacity: 1; transform: translateY(0); }
}

select {
  appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%23D72821'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M19 9l-7 7-7-7'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 0px center;
  background-size: 12px;
  padding-right: 15px;
}
</style>
