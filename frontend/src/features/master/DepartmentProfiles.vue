<template>
  <div class="space-y-6 relative">
    <!-- Notification Toast -->
    <div v-if="notification" class="fixed top-8 right-8 z-[100] px-6 py-4 rounded-2xl shadow-2xl border border-white/20 animate-fade-in flex items-center gap-3 max-w-md"
         :class="notification.type === 'success' ? 'bg-emerald-500 text-white' : 'bg-[#D72821] text-white'">
      <CheckCircle2 v-if="notification.type === 'success'" class="w-5 h-5 flex-shrink-0" />
      <AlertCircle v-else class="w-5 h-5 flex-shrink-0" />
      <p class="font-black tracking-wide text-sm">{{ notification.message }}</p>
    </div>

    <div class="flex flex-wrap justify-between items-end gap-4">
      <div class="relative">
        <span class="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Period</span>
        <button type="button" @click="showMonthPicker = !showMonthPicker" :aria-expanded="showMonthPicker"
                class="px-4 py-2.5 min-w-40 text-left bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-sm font-bold text-slate-900 dark:text-white outline-none focus:border-[#D72821]/50">
          {{ monthNames[pickMonth] }} {{ pickYear }}
        </button>
        <template v-if="showMonthPicker">
          <div class="fixed inset-0 z-20" @click="showMonthPicker = false"></div>
          <div class="absolute left-0 top-full mt-2 z-30 w-64 p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-xl">
            <div class="flex items-center justify-between mb-2">
              <button type="button" @click="pickYear--; fetchProfiles()" aria-label="Previous year" class="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"><ChevronLeft :size="16" /></button>
              <span class="text-sm font-black text-slate-900 dark:text-white">{{ pickYear }}</span>
              <button type="button" @click="pickYear++; fetchProfiles()" aria-label="Next year" class="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"><ChevronRight :size="16" /></button>
            </div>
            <div class="grid grid-cols-3 gap-1.5">
              <button v-for="(m, i) in monthNames" :key="m" type="button" @click="chooseMonth(i)"
                      class="py-2 rounded-lg text-xs font-bold transition-colors"
                      :class="i === pickMonth ? 'bg-[#D72821] text-white' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10'">{{ m.slice(0, 3) }}</button>
            </div>
          </div>
        </template>
      </div>
      <button @click="openModal()"
              class="flex items-center gap-3 bg-[#D72821] hover:bg-[#b01e19] text-white px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all shadow-lg shadow-[#D72821]/30 hover:scale-105 active:scale-95">
        <span>Add Profile</span>
      </button>
    </div>

    <!-- Totals across all departments -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <div v-for="stat in stats" :key="stat.label" class="glass rounded-2xl p-5 border border-slate-200 dark:border-white/10">
        <p class="text-[10px] font-black text-slate-500 uppercase tracking-widest">{{ stat.label }}</p>
        <p class="mt-2 text-xl font-black" :class="stat.warn ? 'text-[#D72821]' : 'text-slate-900 dark:text-white'">{{ stat.value }}</p>
        <p v-if="stat.note" class="mt-1 text-[11px] text-slate-500">{{ stat.note }}</p>
      </div>
    </div>

    <div class="glass rounded-[2rem] overflow-hidden border border-slate-200 dark:border-white/10">
      <div class="p-6 border-b border-slate-200 dark:border-white/5 flex flex-wrap justify-between items-center gap-4">
        <h4 class="text-xl font-black text-[#D72821] tracking-tight">Department Profiles</h4>
        <div class="flex flex-wrap items-center gap-3">
          <div class="relative w-full sm:w-56">
            <Search class="absolute left-4 top-1/2 -translate-y-1/2 w-3 h-3 text-[#D72821]" />
            <input v-model="searchQuery" type="text" placeholder="Search department..." aria-label="Search department"
                   class="w-full bg-white dark:bg-white/5 border border-[#D72821]/30 dark:border-white/10 rounded-xl py-2 pl-10 pr-4 text-xs text-slate-900 dark:text-white outline-none focus:border-[#D72821] transition-all shadow-sm" />
          </div>
          <div class="flex rounded-xl border border-slate-200 dark:border-white/10 overflow-hidden" role="group" aria-label="View">
            <button v-for="v in views" :key="v.value" type="button" @click="setView(v.value)" :aria-pressed="view === v.value"
                    class="flex items-center gap-2 px-3 py-2 text-[10px] font-black uppercase tracking-wider transition-all"
                    :class="view === v.value ? 'bg-[#D72821] text-white' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5'">
              <component :is="v.icon" class="w-4 h-4" />{{ v.label }}
            </button>
          </div>
        </div>
      </div>

      <p v-if="filtered.length === 0" class="p-8 text-center text-slate-500 text-sm">No department profiles found.</p>

      <!-- Grid view -->
      <div v-else-if="view === 'grid'" class="p-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <div v-for="d in paged" :key="d.id" class="rounded-2xl p-5 border border-slate-200 dark:border-white/10 bg-white/50 dark:bg-white/[0.02] flex flex-col gap-4">
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <p class="text-sm font-black text-slate-900 dark:text-white truncate">{{ d.name }}</p>
              <p class="text-xs font-black text-[#D72821]">{{ d.department_code }}</p>
            </div>
            <div class="flex gap-2 flex-shrink-0">
              <button @click="openModal(d)" class="p-2 rounded-xl bg-blue-500/10 text-blue-500 hover:bg-blue-500 hover:text-white transition-all" title="Edit" :aria-label="`Edit ${d.name}`"><Pencil class="w-4 h-4" /></button>
              <button @click="askDelete(d.id)" class="p-2 rounded-xl bg-[#D72821]/10 text-[#D72821] hover:bg-[#D72821] hover:text-white transition-all" title="Delete" :aria-label="`Delete ${d.name}`"><Trash2 class="w-4 h-4" /></button>
            </div>
          </div>
          <p class="text-xs text-slate-600 dark:text-slate-400">PIC: {{ d.pic_name || '-' }}<span v-if="d.pic_email"> · {{ d.pic_email }}</span></p>
          <div>
            <div class="flex justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
              <span>{{ rp(d.usage) }}</span>
              <span class="text-slate-500">{{ d.monthly_budget > 0 ? `of ${rp(d.monthly_budget)}` : 'No budget set' }}</span>
            </div>
            <div v-if="d.monthly_budget > 0" class="mt-2 h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden" role="progressbar" :aria-valuenow="percent(d)" aria-valuemin="0" aria-valuemax="100" :aria-label="`${d.name} budget used`">
              <div class="h-full rounded-full" :class="isLow(d) ? 'bg-[#D72821]' : 'bg-emerald-500'" :style="{ width: percent(d) + '%' }"></div>
            </div>
            <p v-if="d.monthly_budget > 0" class="mt-1.5 text-[11px]" :class="isLow(d) ? 'text-[#D72821] font-bold' : 'text-slate-500'">Remaining {{ rp(d.remaining) }}</p>
          </div>
          <div class="flex flex-wrap gap-1.5">
            <span v-for="a in d.access" :key="a.call_type_id" :class="badgeClass">{{ a.call_type }} · {{ rateText(a) }}</span>
            <span v-if="d.access.length === 0" class="text-[11px] text-slate-500">No call types opened</span>
          </div>
          <div class="mt-auto flex flex-wrap items-center justify-between gap-2">
            <p class="text-[11px] text-slate-500">{{ d.pin_count }} PIN · {{ d.total_calls }} calls this period<span v-if="d.limited_pins" class="font-bold text-[#D72821]"> · {{ d.limited_pins }} limited</span></p>
            <div class="flex gap-2">
              <button v-if="d.limitable_pins" @click="askAction(d, 'limit')" :class="actionBtn">Limit PINs</button>
              <button v-if="d.limited_pins" @click="askAction(d, 'restore')" :class="actionBtn">Restore PINs</button>
            </div>
          </div>
        </div>
      </div>

      <!-- List view -->
      <div v-else class="overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="bg-slate-50 dark:bg-white/[0.02] text-[10px] text-slate-600 dark:text-slate-400 uppercase tracking-widest font-bold">
            <tr>
              <th class="p-4 pl-8 w-12">#</th>
              <th class="p-4">Kode PP</th>
              <th class="p-4">Name</th>
              <th class="p-4">PIC</th>
              <th class="p-4 text-right">Budget</th>
              <th class="p-4 text-right">Used</th>
              <th class="p-4 text-right">Remaining</th>
              <th class="p-4">Access</th>
              <th class="p-4 text-right">PIN</th>
              <th class="p-4 text-right pr-8">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200 dark:divide-white/5">
            <tr v-for="(d, i) in paged" :key="d.id" class="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-all">
              <td class="p-4 pl-8 text-slate-500 text-[10px] tabular-nums">{{ (currentPage - 1) * perPage + i + 1 }}</td>
              <td class="p-4 font-black text-[#D72821] whitespace-nowrap">{{ d.department_code }}</td>
              <td class="p-4 text-xs font-semibold text-slate-800 dark:text-slate-300">{{ d.name }}</td>
              <td class="p-4 text-xs text-slate-600 dark:text-slate-400">{{ d.pic_name || '-' }}</td>
              <td class="p-4 text-xs text-right whitespace-nowrap">{{ d.monthly_budget > 0 ? rp(d.monthly_budget) : '-' }}</td>
              <td class="p-4 text-xs text-right whitespace-nowrap">{{ rp(d.usage) }}</td>
              <td class="p-4 text-xs text-right whitespace-nowrap font-bold" :class="isLow(d) ? 'text-[#D72821]' : ''">{{ d.monthly_budget > 0 ? rp(d.remaining) : '-' }}</td>
              <td class="p-4"><div class="flex flex-wrap gap-1.5"><span v-for="a in d.access" :key="a.call_type_id" :class="badgeClass">{{ a.call_type }} · {{ rateText(a) }}</span></div></td>
              <td class="p-4 text-xs text-right whitespace-nowrap">{{ d.pin_count }}<span v-if="d.limited_pins" class="block font-bold text-[#D72821]">{{ d.limited_pins }} limited</span></td>
              <td class="p-4 pr-8 text-right whitespace-nowrap">
                <button v-if="d.limitable_pins" @click="askAction(d, 'limit')" :class="[actionBtn, 'mr-2']">Limit PINs</button>
                <button v-if="d.limited_pins" @click="askAction(d, 'restore')" :class="[actionBtn, 'mr-2']">Restore PINs</button>
                <button @click="openModal(d)" class="p-2 mr-2 rounded-xl bg-blue-500/10 text-blue-500 hover:bg-blue-500 hover:text-white transition-all" title="Edit" :aria-label="`Edit ${d.name}`"><Pencil class="w-4 h-4" /></button>
                <button @click="askDelete(d.id)" class="p-2 rounded-xl bg-[#D72821]/10 text-[#D72821] hover:bg-[#D72821] hover:text-white transition-all" title="Delete" :aria-label="`Delete ${d.name}`"><Trash2 class="w-4 h-4" /></button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Pagination Footer -->
      <div v-if="filtered.length > 0" class="p-6 border-t border-slate-100 dark:border-white/5 flex justify-between items-center bg-slate-50/50 dark:bg-white/[0.01]">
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

    <!-- Modal Form -->
    <div v-if="showModal" class="fixed inset-0 flex items-center justify-center z-50 p-4 bg-slate-900/20 backdrop-blur-sm animate-fade-in">
      <div class="modal-bg bg-[#111111] rounded-[2rem] w-full max-w-4xl overflow-visible shadow-2xl border border-white/10">
        <div class="modal-header rounded-t-[2rem] p-6 border-b border-white/5 flex justify-between items-center bg-white/[0.01]">
          <h2 class="text-xl font-black text-[#D72821] tracking-tight">{{ form.id ? 'Edit Profile' : 'Add Profile' }}</h2>
          <button @click="showModal = false" class="p-2 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-500 transition-all" aria-label="Close"><X class="w-4 h-4" /></button>
        </div>
        <form @submit.prevent="saveProfile" class="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          <div class="grid sm:grid-cols-2 gap-4">
            <div>
              <label class="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5" for="f-code">Kode PP</label>
              <input id="f-code" v-model="form.department_code" type="text" maxlength="100" required :class="inputClass">
            </div>
            <div>
              <label class="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5" for="f-name">Department name</label>
              <input id="f-name" v-model="form.name" type="text" maxlength="255" required :class="inputClass">
            </div>
            <div>
              <label class="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5" for="f-pic">PIC name</label>
              <input id="f-pic" v-model="form.pic_name" type="text" maxlength="255" :class="inputClass">
            </div>
            <div>
              <label class="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5" for="f-email">PIC email (alerts)</label>
              <input id="f-email" v-model="form.pic_email" type="email" maxlength="255" :class="inputClass">
            </div>
            <div>
              <label class="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5" for="f-budget">Monthly budget (Rp)</label>
              <input id="f-budget" v-model.number="form.monthly_budget" type="number" min="0" step="any" required :class="inputClass">
              <p class="mt-1 text-[11px] text-slate-500">Resets every month. 0 means no budget.</p>
            </div>
            <div>
              <label class="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5" for="f-threshold">Alert when remaining is at most (Rp)</label>
              <input id="f-threshold" v-model.number="form.alert_threshold" type="number" min="0" step="any" required :class="inputClass">
              <p class="mt-1 text-[11px] text-slate-500">One email to the PIC per month.</p>
            </div>
          </div>

          <div>
            <p class="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Call types opened and rate per second</p>
            <p class="mb-3 text-[11px] text-slate-500">Leave the rate empty to bill by the prefix tariff. A rate here replaces the tariff for this department's calls of that type.</p>
            <div v-if="accessRows.length === 0" class="text-xs text-slate-500">No billable call types. Add them in Call Types first.</div>
            <div v-for="row in accessRows" :key="row.id" class="flex items-center gap-3 mb-2">
              <label class="modal-label flex items-center gap-3 flex-1 min-w-0 text-sm text-slate-300 cursor-pointer">
                <input v-model="form.access[row.id].on" type="checkbox" class="w-4 h-4 accent-[#D72821]">
                <span class="font-bold truncate">{{ row.name }}</span>
              </label>
              <input v-model="form.access[row.id].rate" type="number" min="0" step="any" :disabled="!form.access[row.id].on"
                     :aria-label="`${row.name} rate per second`" placeholder="Prefix tariff"
                     class="modal-input w-36 px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-xs font-bold text-white outline-none focus:border-[#D72821]/50 disabled:opacity-40">
              <span class="text-[11px] text-slate-500 w-10">Rp/s</span>
            </div>
          </div>

          <div>
            <div class="flex items-center justify-between mb-1.5">
              <label class="block text-[10px] font-black text-slate-500 uppercase tracking-widest" for="f-pins">Add PINs</label>
              <label class="text-[10px] font-black uppercase tracking-widest text-[#D72821] hover:underline cursor-pointer">
                Load CSV
                <input type="file" accept=".csv,.txt,text/csv" class="sr-only" @change="loadCsv">
              </label>
            </div>
            <textarea id="f-pins" v-model="pinsText" rows="3" placeholder="1001, 1002, 1003 or a range 1010-1050, one entry per line also works" :class="inputClass"></textarea>
            <p class="mt-1 text-[11px] text-slate-500">Digits only. A CSV uses the first column of each line; a header line is skipped.</p>
            <p v-if="pinResult" class="mt-1.5 text-[11px] text-amber-500">{{ pinResult }}</p>
          </div>

          <div v-if="form.id">
            <div class="flex items-center justify-between mb-1.5">
              <p class="block text-[10px] font-black text-slate-500 uppercase tracking-widest">PINs of this department ({{ pins.length }})</p>
              <button type="button" @click="showPins = !showPins" class="text-[10px] font-black uppercase tracking-widest text-[#D72821] hover:underline">{{ showPins ? 'Hide PINs' : 'Show PINs' }}</button>
            </div>
            <p v-if="pins.length === 0" class="text-xs text-slate-500">No PINs yet.</p>
            <div v-else class="max-h-44 overflow-y-auto rounded-xl border border-white/10 divide-y divide-white/5">
              <div v-for="p in pins" :key="p.id" class="flex items-center gap-3 px-3 py-2">
                <span class="text-sm font-bold text-slate-300 flex-1">{{ showPins ? p.pin : mask(p.pin) }}<span v-if="p.is_limited" class="ml-2 font-sans text-[10px] uppercase tracking-wider text-[#D72821]">Limited</span></span>
                <label class="modal-label flex items-center gap-2 text-[11px] text-slate-400 cursor-pointer">
                  <input type="checkbox" :checked="p.is_excluded" @change="toggleExclude(p, $event.target.checked)" class="w-4 h-4 accent-[#D72821]">
                  Exclude from limit
                </label>
                <button type="button" @click="removePin(p)" :disabled="p.is_limited" class="p-1.5 rounded-lg bg-[#D72821]/10 text-[#D72821] hover:bg-[#D72821] hover:text-white transition-all disabled:opacity-40 disabled:cursor-not-allowed" :title="p.is_limited ? 'Restore the PIN before removing it' : 'Remove PIN'" aria-label="Remove PIN"><Trash2 class="w-3.5 h-3.5" /></button>
              </div>
            </div>
            <p class="mt-1.5 text-[11px] text-slate-500">PINs marked "Exclude from limit" (for example a department head) are skipped when the department's PINs are limited.</p>
          </div>

          <div class="pt-4 flex justify-end gap-3">
            <button type="button" @click="showModal = false" class="px-5 py-2.5 text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5 rounded-xl transition-all">Close</button>
            <button type="submit" class="bg-[#D72821] hover:bg-[#b01e18] text-white px-5 py-2.5 text-xs font-black uppercase tracking-wider rounded-xl transition-all shadow-md shadow-[#D72821]/20">Save Profile</button>
          </div>
        </form>
      </div>
    </div>

    <ConfirmModal
      :show="Boolean(pendingAction)"
      :title="pendingAction?.type === 'limit' ? 'Limit PINs' : 'Restore PINs'"
      :message="actionMessage"
      :confirmText="pendingAction?.type === 'limit' ? 'Limit PINs' : 'Restore PINs'"
      :isLoading="isActing"
      @confirm="runAction"
      @cancel="pendingAction = null"
    />

    <ConfirmModal
      :show="showConfirmModal"
      title="Delete Department"
      message="Deleting a department also removes its PINs and call type rates. Calls already billed keep their cost. This cannot be undone."
      confirmText="Delete Department"
      :isLoading="isDeleting"
      @confirm="executeDelete"
      @cancel="showConfirmModal = false; itemToDelete = null"
    />
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue';
import { Pencil, Trash2, X, CheckCircle2, AlertCircle, Search, LayoutGrid, List, ChevronLeft, ChevronRight } from 'lucide-vue-next';
import axios from '../../utils/axios';
import ConfirmModal from '../../components/ConfirmModal.vue';

const apiBase = '/master/department-profiles';
const now = new Date();
const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const pickMonth = ref(now.getMonth());
const pickYear = ref(now.getFullYear());
const showMonthPicker = ref(false);
const chooseMonth = (i) => { pickMonth.value = i; showMonthPicker.value = false; fetchProfiles(); };
const report = ref({ data: [], unmapped: { total_cost: 0, total_calls: 0 }, totals: { budget: 0, usage: 0, remaining: 0, all_cost: 0 } });
const callTypes = ref([]);
const searchQuery = ref('');

const views = [
  { value: 'grid', label: 'Grid', icon: LayoutGrid },
  { value: 'list', label: 'List', icon: List }
];
const view = ref(localStorage.getItem('deptProfilesView') === 'list' ? 'list' : 'grid');
const setView = (v) => { view.value = v; localStorage.setItem('deptProfilesView', v); };

const notification = ref(null);
let notificationTimer;
const showNotification = (message, type = 'success') => {
  notification.value = { message, type };
  clearTimeout(notificationTimer); // timer toast sebelumnya tidak boleh menutup toast yang baru
  notificationTimer = setTimeout(() => { notification.value = null; }, 4000);
};

const rp = (n) => `Rp ${Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
const percent = (d) => Math.min(100, Math.round((d.usage / d.monthly_budget) * 100));
const isLow = (d) => d.monthly_budget > 0 && d.remaining <= d.alert_threshold;
const rateText = (a) => (a.rate_per_second === null ? 'tariff' : `Rp ${a.rate_per_second}/s`);
const badgeClass = 'px-2 py-0.5 rounded-lg text-[9px] font-bold uppercase border bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-white/10';
const inputClass = 'modal-input w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm font-bold text-white outline-none focus:border-[#D72821]/50 focus:ring-4 focus:ring-[#D72821]/10 transition-all';
const mask = (pin) => (pin.length <= 2 ? '••' : '•'.repeat(pin.length - 2) + pin.slice(-2));

const stats = computed(() => {
  const t = report.value.totals;
  const un = report.value.unmapped;
  return [
    { label: 'Total budget', value: rp(t.budget) },
    { label: 'Total used', value: rp(t.usage), note: 'Departments with a profile' },
    { label: 'Remaining', value: rp(t.remaining), warn: t.budget > 0 && t.remaining < 0 },
    { label: 'Unassigned calls', value: rp(un.total_cost), note: `${un.total_calls} calls without a department · all calls ${rp(t.all_cost)}` }
  ];
});

const filtered = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  return report.value.data.filter(d => !q || d.name.toLowerCase().includes(q) || d.department_code.toLowerCase().includes(q));
});

// Grid 3 kolom: 9 kartu; list: 10 baris
const currentPage = ref(1);
const perPage = 10;
const totalPages = computed(() => Math.ceil(filtered.value.length / perPage) || 1);
const paged = computed(() => filtered.value.slice((currentPage.value - 1) * perPage, currentPage.value * perPage));
const visiblePages = computed(() => {
  const start = Math.max(1, Math.min(currentPage.value - 2, totalPages.value - 4));
  return Array.from({ length: Math.min(5, totalPages.value) }, (_, i) => start + i);
});
// Hapus data juga bisa mengosongkan halaman terakhir
watch([searchQuery, view], () => { currentPage.value = 1; });
watch(totalPages, (n) => { if (currentPage.value > n) currentPage.value = n; });

const fetchProfiles = async () => {
  try {
    const res = await axios.get(apiBase, { params: { month: pickMonth.value + 1, year: pickYear.value } });
    report.value = res.data;
  } catch (error) {
    console.error('Error fetching department profiles:', error);
    showNotification(error.response?.data?.message || 'Failed to load department profiles.', 'error');
  }
};

const fetchCallTypes = async () => {
  try {
    callTypes.value = (await axios.get('/master/call-types')).data;
  } catch (error) {
    console.error('Error fetching call types:', error);
  }
};

const showModal = ref(false);
const pins = ref([]);
const pinsText = ref('');
const pinResult = ref('');
const showPins = ref(false);
const emptyForm = () => ({ id: null, department_code: '', name: '', pic_name: '', pic_email: '', monthly_budget: 0, alert_threshold: 0, access: {} });
const form = ref(emptyForm());

// Tipe yang ditawarkan: aktif dan berbiaya, ditambah tipe yang sudah terpasang di departemen ini
const accessRows = ref([]);

const fetchPins = async (id) => {
  pins.value = (await axios.get(`${apiBase}/${id}/pins`)).data;
};

const openModal = async (dept = null) => {
  const existing = new Map((dept ? dept.access : []).map(a => [a.call_type_id, a]));
  accessRows.value = callTypes.value.filter(t => (t.is_active && t.is_billable) || existing.has(t.id));
  const access = {};
  for (const t of accessRows.value) {
    const a = existing.get(t.id);
    access[t.id] = { on: Boolean(a), rate: a && a.rate_per_second !== null ? a.rate_per_second : '' };
  }
  form.value = dept
    ? { id: dept.id, department_code: dept.department_code, name: dept.name, pic_name: dept.pic_name || '', pic_email: dept.pic_email || '', monthly_budget: dept.monthly_budget, alert_threshold: dept.alert_threshold, access }
    : { ...emptyForm(), access };
  pins.value = [];
  pinsText.value = '';
  pinResult.value = '';
  showPins.value = false;
  showModal.value = true;
  if (dept) {
    try { await fetchPins(dept.id); } catch { showNotification('Failed to load PINs.', 'error'); }
  }
};

const loadCsv = async (event) => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  const lines = (await file.text()).split(/\r?\n/).map(l => l.split(/[;,]/)[0].trim()).filter(Boolean);
  if (lines.length && /[a-z]/i.test(lines[0])) lines.shift();
  pinsText.value = [pinsText.value.trim(), ...lines].filter(Boolean).join('\n');
};

const addPins = async (id) => {
  const res = await axios.post(`${apiBase}/${id}/pins`, { text: pinsText.value });
  const { added, already_in_department: dup, conflicts } = res.data;
  const parts = [`${added} PIN added`];
  if (dup) parts.push(`${dup} already in this department`);
  if (conflicts.length) parts.push(`${conflicts.length} belong to another department (${conflicts.slice(0, 3).map(c => `${c.pin}: ${c.department}`).join(', ')}${conflicts.length > 3 ? ', ...' : ''}) and were not added`);
  pinResult.value = conflicts.length || dup ? parts.join(', ') + '.' : '';
  pinsText.value = '';
  return parts.join(', ');
};

const saveProfile = async () => {
  const f = form.value;
  const payload = {
    department_code: f.department_code, name: f.name, pic_name: f.pic_name, pic_email: f.pic_email,
    monthly_budget: f.monthly_budget, alert_threshold: f.alert_threshold,
    access: accessRows.value.filter(t => f.access[t.id].on).map(t => ({ call_type_id: t.id, rate_per_second: f.access[t.id].rate === '' ? null : f.access[t.id].rate }))
  };
  try {
    if (f.id) {
      await axios.put(`${apiBase}/${f.id}`, payload);
    } else {
      f.id = (await axios.post(apiBase, payload)).data.id;
    }
  } catch (error) {
    console.error('Error saving profile:', error);
    showNotification(error.response?.data?.message || 'Failed to save profile.', 'error');
    return;
  }
  try {
    let message = 'Profile saved.';
    if (pinsText.value.trim()) message = `Profile saved. ${await addPins(f.id)}.`;
    showNotification(message);
    await fetchProfiles();
    if (pinResult.value) await fetchPins(f.id); // modal tetap terbuka supaya pesan PIN terbaca
    else showModal.value = false;
  } catch (error) {
    // Profil sudah tersimpan; form tetap terbuka (f.id terisi) supaya PIN bisa dicoba lagi tanpa membuat profil kedua
    showNotification(`Profile saved, but PINs failed: ${error.response?.data?.message || 'unknown error'}`, 'error');
    fetchProfiles();
  }
};

const toggleExclude = async (pin, value) => {
  try {
    await axios.put(`/master/department-pins/${pin.id}`, { is_excluded: value });
    pin.is_excluded = value;
  } catch (error) {
    showNotification(error.response?.data?.message || 'Failed to update PIN.', 'error');
    await fetchPins(form.value.id);
  }
};

const removePin = async (pin) => {
  try {
    await axios.delete(`/master/department-pins/${pin.id}`);
    await fetchPins(form.value.id);
    fetchProfiles();
  } catch (error) {
    showNotification(error.response?.data?.message || 'Failed to remove PIN.', 'error');
  }
};

// Limit/Restore: menurunkan lalu mengembalikan level FAC PIN departemen di CUCM (PIN yang di-exclude dilewati)
const actionBtn = 'px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 transition-all';
const pendingAction = ref(null);
const isActing = ref(false);
const askAction = (dept, type) => { pendingAction.value = { dept, type }; };
const actionMessage = computed(() => {
  if (!pendingAction.value) return '';
  const { dept, type } = pendingAction.value;
  return type === 'limit'
    ? `This lowers the CUCM authorization level of ${dept.limitable_pins} PIN(s) of ${dept.name}. Excluded PINs are skipped. Limited PINs are restored automatically on the 1st of each month.`
    : `This sets the CUCM authorization level of ${dept.limited_pins} limited PIN(s) of ${dept.name} back to what it was before.`;
});
const runAction = async () => {
  const { dept, type } = pendingAction.value;
  isActing.value = true;
  try {
    const r = (await axios.post(`${apiBase}/${dept.id}/${type}`)).data;
    const problems = [r.not_found.length && `${r.not_found.length} not found in CUCM`, r.failed.length && `${r.failed.length} failed`].filter(Boolean);
    showNotification([type === 'limit' ? `${r.limited} PIN limited` : `${r.restored} PIN restored`, ...problems].join(', ') + '.', problems.length ? 'error' : 'success');
    fetchProfiles();
  } catch (error) {
    console.error(`Error on ${type}:`, error);
    showNotification(error.response?.data?.message || 'Request failed.', 'error');
  } finally {
    isActing.value = false;
    pendingAction.value = null;
  }
};

const showConfirmModal = ref(false);
const itemToDelete = ref(null);
const isDeleting = ref(false);

const askDelete = (id) => {
  itemToDelete.value = id;
  showConfirmModal.value = true;
};

const executeDelete = async () => {
  if (!itemToDelete.value) return;
  isDeleting.value = true;
  try {
    await axios.delete(`/master/departments/${itemToDelete.value}`);
    showNotification('Department deleted.');
    fetchProfiles();
  } catch (error) {
    console.error('Error deleting department:', error);
    showNotification(error.response?.data?.error || 'Failed to delete department.', 'error');
  } finally {
    isDeleting.value = false;
    showConfirmModal.value = false;
    itemToDelete.value = null;
  }
};

onMounted(() => {
  fetchCallTypes();
  fetchProfiles();
});
</script>

<style>
/* Global unscoped style specifically for overriding light mode inside this component */
html:not(.dark) .modal-bg {
  background-color: white !important;
  border-color: #e2e8f0 !important;
}
html:not(.dark) .modal-header {
  background-color: #f8fafc !important;
  border-bottom-color: #e2e8f0 !important;
}
html:not(.dark) .modal-input {
  background-color: #f8fafc !important;
  color: #0f172a !important;
  border-color: #e2e8f0 !important;
}
html:not(.dark) .modal-label {
  color: #1e293b !important;
}
</style>

<style scoped>
.glass {
  background: rgba(255, 255, 255, 0.03);
  backdrop-filter: blur(20px);
}
.animate-fade-in {
  animation: fadeIn 0.3s ease-out;
}
@keyframes fadeIn {
  from { opacity: 0; transform: translateY(10px) scale(0.98); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
</style>
