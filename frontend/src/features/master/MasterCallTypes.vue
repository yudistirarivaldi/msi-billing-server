<template>
  <div class="space-y-6 relative">
    <!-- Notification Toast -->
    <div v-if="notification" class="fixed top-8 right-8 z-[100] px-6 py-4 rounded-2xl shadow-2xl border border-white/20 animate-fade-in flex items-center gap-3"
         :class="notification.type === 'success' ? 'bg-emerald-500 text-white' : 'bg-[#D72821] text-white'">
      <CheckCircle2 v-if="notification.type === 'success'" class="w-5 h-5" />
      <AlertCircle v-else class="w-5 h-5" />
      <p class="font-black tracking-wide text-sm">{{ notification.message }}</p>
    </div>
    <div class="flex justify-end items-center">
      <button
        @click="openModal()"
        class="flex items-center gap-3 bg-[#D72821] hover:bg-[#b01e19] text-white px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all shadow-lg shadow-[#D72821]/30 hover:scale-105 active:scale-95"
      >
        <span>Add Call Type</span>
      </button>
    </div>

    <div class="glass rounded-[3rem] overflow-hidden flex flex-col border border-slate-200 dark:border-white/10">
      <div class="p-8 border-b border-slate-200 dark:border-white/5">
        <h4 class="text-xl font-black text-[#D72821] tracking-tight">Call Types Overview</h4>
        <p class="mt-1 text-xs text-slate-500">Each imported call gets the type of the first rule it matches. Rules are checked in a fixed order: partition, then short numbers, then number prefixes (longer prefixes first, so 00 is checked before 0), then everything else. Built-in types keep their names; their rules, billing and status can be changed.</p>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="bg-slate-50 dark:bg-white/[0.02] text-[10px] text-slate-600 dark:text-slate-400 uppercase tracking-widest font-bold">
            <tr>
              <th class="p-4 pl-8 w-12">#</th>
              <th class="p-4 w-64">Name</th>
              <th class="p-4">Description</th>
              <th class="p-4">Matches when</th>
              <th class="p-4 text-center">Billing</th>
              <th class="p-4 text-center">Status</th>
              <th class="p-4 text-right pr-8">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200 dark:divide-white/5">
            <tr v-for="(type, i) in callTypes" :key="type.id" class="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-all group">
              <td class="p-4 pl-8 text-slate-500 text-[10px] tabular-nums">{{ i + 1 }}</td>
              <td class="p-4 whitespace-nowrap">
                <span class="text-sm font-black text-[#D72821]">{{ type.name }}</span>
                <span v-if="type.is_system" class="ml-2 px-2 py-0.5 rounded-lg text-[9px] font-bold uppercase bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-white/10">Built-in</span>
              </td>
              <td class="p-4 text-xs font-semibold text-slate-800 dark:text-slate-300">{{ type.description }}</td>
              <td class="p-4">
                <p v-if="type.rules.length === 0" class="text-xs text-slate-500">No rules, never assigned automatically</p>
                <p v-for="line in ruleLines(type.rules)" :key="line.key" class="flex items-baseline gap-2 text-xs font-semibold text-slate-800 dark:text-slate-300">
                  <span>{{ line.text }}</span>
                </p>
              </td>
              <td class="p-4 text-center">
                <span :class="badgeClass(type.is_billable)">{{ type.is_billable ? 'Billed' : 'Free' }}</span>
              </td>
              <td class="p-4 text-center">
                <span :class="badgeClass(type.is_active)">{{ type.is_active ? 'Active' : 'Inactive' }}</span>
              </td>
              <td class="p-4 pr-8 text-right flex justify-end gap-2">
                <button @click="openModal(type)" class="p-2 rounded-xl bg-blue-500/10 text-blue-500 hover:bg-blue-500 hover:text-white transition-all shadow-sm" title="Edit">
                  <Pencil class="w-4 h-4" />
                </button>
                <button v-if="!type.is_system" @click="askDelete(type.id)" class="p-2 rounded-xl bg-[#D72821]/10 text-[#D72821] hover:bg-[#D72821] hover:text-white transition-all shadow-sm" title="Delete">
                  <Trash2 class="w-4 h-4" />
                </button>
              </td>
            </tr>
            <tr v-if="callTypes.length === 0">
              <td colspan="7" class="p-8 text-center text-slate-500">No call types found.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Modal Form -->
    <div v-if="showModal" class="fixed inset-0 flex items-center justify-center z-50 p-4 bg-slate-900/20 backdrop-blur-sm animate-fade-in">
      <div class="modal-bg bg-[#111111] rounded-[2rem] w-full max-w-4xl overflow-visible shadow-2xl border border-white/10 transform transition-all">
        <div class="modal-header rounded-t-[2rem] p-6 border-b border-white/5 flex justify-between items-center bg-white/[0.01]">
          <h2 class="text-xl font-black text-[#D72821] tracking-tight">{{ form.id ? 'Edit Call Type' : 'Add Call Type' }}</h2>
          <button @click="showModal = false" class="p-2 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-500 transition-all">
            <X class="w-4 h-4" />
          </button>
        </div>
        <form @submit.prevent="saveCallType" class="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          <div>
            <label class="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Name</label>
            <input v-model="form.name" type="text" maxlength="50" required :disabled="form.is_system" class="modal-input w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm font-bold text-white outline-none focus:border-[#D72821]/50 focus:ring-4 focus:ring-[#D72821]/10 transition-all disabled:opacity-60 disabled:cursor-not-allowed">
            <p v-if="form.is_system" class="mt-1.5 text-[11px] text-slate-500">Built-in call type names cannot be changed.</p>
          </div>
          <div>
            <label class="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Description</label>
            <input v-model="form.description" type="text" maxlength="255" class="modal-input w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm font-bold text-white outline-none focus:border-[#D72821]/50 focus:ring-4 focus:ring-[#D72821]/10 transition-all">
          </div>
          <label class="modal-label flex items-start gap-3 text-sm text-slate-300 cursor-pointer">
            <input v-model="form.is_billable" type="checkbox" class="mt-0.5 w-4 h-4 accent-[#D72821]">
            <span><span class="font-bold">Billed</span><br><span class="text-xs text-slate-500">Calls of this type are charged by the tariff. Unchecked, they always cost 0.</span></span>
          </label>
          <label class="modal-label flex items-start gap-3 text-sm text-slate-300 cursor-pointer">
            <input v-model="form.is_active" type="checkbox" class="mt-0.5 w-4 h-4 accent-[#D72821]">
            <span><span class="font-bold">Active</span><br><span class="text-xs text-slate-500">Offered when creating tariffs. Existing tariffs and calls are not affected.</span></span>
          </label>
          <div>
            <div class="flex items-center justify-between mb-1.5">
              <label class="block text-[10px] font-black text-slate-500 uppercase tracking-widest">Classification rules</label>
              <button type="button" @click="addRule" class="text-[10px] font-black uppercase tracking-widest text-[#D72821] hover:underline">Add rule</button>
            </div>
            <p class="mb-3 text-[11px] text-slate-500">A call gets this type when one of these rules matches. The name in brackets is the CDR field the rule reads. The number is checked as it appears in the CDR, so include any dialing prefix (e.g. 9) in the rule.</p>
            <div v-if="form.rules.length === 0" class="text-xs text-slate-500">No rules: calls will never be assigned this type automatically.</div>
            <div v-for="(rule, i) in form.rules" :key="i" class="flex flex-wrap items-center gap-2 mb-3">
              <BaseSelect v-model="rule.match_type" :options="matchTypes" class="w-full md:w-[26rem] md:shrink-0" aria-label="Rule type" />
              <input v-model="rule.value" type="text" maxlength="100" :disabled="!needsValue(rule)" :required="needsValue(rule)"
                     :placeholder="valueHint(rule)" aria-label="Rule value"
                     class="modal-input flex-1 min-w-0 px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-xs font-bold text-white outline-none focus:border-[#D72821]/50 disabled:opacity-40">
              <button type="button" @click="form.rules.splice(i, 1)" class="p-2 rounded-xl bg-[#D72821]/10 text-[#D72821] hover:bg-[#D72821] hover:text-white transition-all" title="Remove rule">
                <Trash2 class="w-4 h-4" />
              </button>
            </div>
          </div>
          <div class="pt-6 flex justify-end gap-3">
            <button type="button" @click="showModal = false" class="px-5 py-2.5 text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5 rounded-xl transition-all">Cancel</button>
            <button type="submit" class="bg-[#D72821] hover:bg-[#b01e18] text-white px-5 py-2.5 text-xs font-black uppercase tracking-wider rounded-xl transition-all shadow-md shadow-[#D72821]/20">Save Call Type</button>
          </div>
        </form>
      </div>
    </div>

    <ConfirmModal
      :show="showConfirmModal"
      title="Delete Call Type"
      message="Are you sure you want to delete this call type? This action cannot be undone."
      confirmText="Delete Call Type"
      :isLoading="isDeleting"
      @confirm="executeDelete"
      @cancel="showConfirmModal = false; itemToDelete = null"
    />
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { Pencil, Trash2, X, CheckCircle2, AlertCircle } from 'lucide-vue-next';
import axios from '../../utils/axios';
import ConfirmModal from '../../components/ConfirmModal.vue';
import BaseSelect from '../../components/BaseSelect.vue';

const apiBase = '/master/call-types';
const callTypes = ref([]);
const showModal = ref(false);
const matchTypes = [
  { value: 'partition_contains', label: 'Partition contains (finalCalledPartyNumberPartition)', hint: 'e.g. _ext_pt' },
  { value: 'number_prefix', label: 'Number starts with (finalCalledPartyNumber)', hint: 'e.g. 00 or +' },
  { value: 'max_digits', label: 'Number up to N digits (finalCalledPartyNumber)', hint: 'e.g. 5' },
  { value: 'fallback', label: 'Everything else' }
];
const needsValue = (rule) => !['fallback'].includes(rule.match_type);
const valueHint = (rule) => matchTypes.find(m => m.value === rule.match_type)?.hint || '';
const emptyForm = () => ({ id: null, name: '', description: '', is_billable: true, is_active: true, is_system: false, rules: [] });
const form = ref(emptyForm());
const addRule = () => form.value.rules.push({ match_type: 'number_prefix', value: '' });

const notification = ref(null);
const showNotification = (message, type = 'success') => {
  notification.value = { message, type };
  setTimeout(() => { notification.value = null; }, 3000);
};

const badgeClass = (on) => [
  'px-2 py-0.5 rounded-lg text-[9px] font-bold uppercase border',
  on
    ? 'bg-[#D72821]/10 text-[#D72821] border-[#D72821]/10'
    : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-white/10'
];

const fetchCallTypes = async () => {
  try {
    const res = await axios.get(apiBase);
    callTypes.value = res.data;
  } catch (error) {
    console.error('Error fetching call types:', error);
  }
};

const openModal = (type = null) => {
  form.value = type ? { ...type, rules: type.rules.map(r => ({ ...r })) } : emptyForm();
  showModal.value = true;
};

const saveCallType = async () => {
  try {
    const { id, name, description, is_billable, is_active } = form.value;
    const rules = form.value.rules.map(({ match_type, value }) => ({ match_type, value: needsValue({ match_type }) ? value : null }));
    if (id) {
      await axios.put(`${apiBase}/${id}`, { name, description, is_billable, is_active, rules });
      showNotification('Call type successfully updated!');
    } else {
      await axios.post(apiBase, { name, description, is_billable, is_active, rules });
      showNotification('Call type successfully created!');
    }
    showModal.value = false;
    fetchCallTypes();
  } catch (error) {
    console.error('Error saving call type:', error);
    showNotification(error.response?.data?.message || 'Failed to save call type.', 'error');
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
    await axios.delete(`${apiBase}/${itemToDelete.value}`);
    showNotification('Call type successfully deleted!');
    fetchCallTypes();
  } catch (error) {
    console.error('Error deleting call type:', error);
    showNotification(error.response?.data?.message || 'Failed to delete call type.', 'error');
  } finally {
    isDeleting.value = false;
    showConfirmModal.value = false;
    itemToDelete.value = null;
  }
};

// Satu baris per jenis; beberapa nilai pada jenis yang sama digabung dengan "or"
const describeRule = ({ match_type, values }) => {
  const list = values.join(' or ');
  switch (match_type) {
    case 'partition_contains': return `Partition (finalCalledPartyNumberPartition) contains ${list}`;
    case 'number_prefix': return `Number (finalCalledPartyNumber) starts with ${list}`;
    case 'max_digits': return `Number (finalCalledPartyNumber) up to ${list} digits`;
    default: return 'Everything else';
  }
};
const ruleLines = (rules) => {
  const groups = [];
  for (const r of rules) {
    const key = r.match_type;
    let g = groups.find(x => x.key === key);
    if (!g) groups.push(g = { key, match_type: r.match_type, values: [] });
    if (r.value) g.values.push(r.value);
  }
  return groups.map(g => ({ key: g.key, text: describeRule(g) }));
};

onMounted(fetchCallTypes);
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
