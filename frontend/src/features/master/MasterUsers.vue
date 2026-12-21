<template>
  <div class="space-y-6 relative">
    <!-- Notification Toast -->
    <div v-if="notification" class="fixed top-8 right-8 z-[100] px-6 py-4 rounded-2xl shadow-2xl border border-white/20 animate-fade-in flex items-center gap-3"
         :class="notification.type === 'success' ? 'bg-emerald-500 text-white' : 'bg-[#D72821] text-white'">
      <CheckCircle2 v-if="notification.type === 'success'" class="w-5 h-5" />
      <AlertCircle v-else class="w-5 h-5" />
      <p class="font-black tracking-wide text-sm">{{ notification.message }}</p>
    </div>
    <div class="flex justify-between items-center">
      <h1 class="text-2xl font-bold text-slate-800 dark:text-white"></h1>
      <div class="flex items-center gap-4">
      <button type="button" @click="syncCucm" :disabled="isSyncing" class="text-[10px] font-black uppercase tracking-widest text-[#D72821] hover:underline whitespace-nowrap disabled:opacity-50" title="Read-only: adds new FAC codes from CUCM as users and copies the FAC name, uuid and level">{{ isSyncing ? 'Syncing...' : 'Sync from CUCM' }}</button>
      <button
        @click="openModal()" 
        class="flex items-center gap-3 bg-[#D72821] hover:bg-[#b01e19] text-white px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all shadow-lg shadow-[#D72821]/30 hover:scale-105 active:scale-95"
      >
        <span>Add User</span>
      </button>
      </div>
    </div>

    <!-- Table -->
    <div class="glass rounded-[3rem] overflow-hidden flex flex-col border border-slate-200 dark:border-white/10">
      <div class="p-8 border-b border-slate-200 dark:border-white/5 flex flex-wrap justify-between items-center gap-4">
        <div>
          <h4 class="text-xl font-black text-[#D72821] tracking-tight">Users Profile List</h4>
        </div>
        <div class="flex items-center gap-4">
        <button v-if="noDepartmentCount" type="button" @click="onlyNoDepartment = !onlyNoDepartment" :aria-pressed="onlyNoDepartment"
                class="text-[10px] font-black uppercase tracking-widest whitespace-nowrap hover:underline"
                :class="onlyNoDepartment ? 'text-[#D72821]' : 'text-amber-700 dark:text-amber-400'">
          {{ onlyNoDepartment ? 'Show all' : `${noDepartmentCount} without department` }}
        </button>
        <div class="relative w-64">
          <Search class="absolute left-4 top-1/2 -translate-y-1/2 w-3 h-3 text-[#D72821]" />
          <input v-model="searchQuery" type="text" placeholder="Search PIN or name..." class="w-full bg-white dark:bg-white/5 border border-[#D72821]/30 dark:border-white/10 rounded-xl py-2 pl-10 pr-4 text-xs text-slate-900 dark:text-white outline-none focus:border-[#D72821] transition-all shadow-sm" />
        </div>
        </div>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="bg-slate-50 dark:bg-white/[0.02] text-[10px] text-slate-600 dark:text-slate-400 uppercase tracking-widest font-bold">
            <tr>
              <th class="p-4 pl-8 w-12">#</th>
              <th class="p-4">PIN</th>
              <th class="p-4">Name</th>
              <th class="p-4">Level</th>
              <th class="p-4">Department</th>
              <th class="p-4">Usage this month</th>
              <th class="p-4 text-center" title="Not limited by the department budget; its calls do not use the budget">Excl. dept</th>
              <th class="p-4 text-center" title="Its user quota does not apply">Excl. user</th>
              <th class="p-4 text-right pr-8">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200 dark:divide-white/5">
            <tr v-for="(user, index) in paginatedUsers" :key="user.id" class="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-all group">
              <td class="p-4 pl-8 text-slate-500 text-[10px] tabular-nums">{{ (currentPage - 1) * itemsPerPage + index + 1 }}</td>
              <td class="p-4 text-sm font-black text-[#D72821] tabular-nums">{{ user.pin || '-' }}</td>
              <td class="p-4 text-sm font-bold text-slate-700 dark:text-slate-300">
                {{ user.name || '-' }}
                <p v-if="user.fac_name || user.in_cucm === false" class="text-[11px] font-medium text-slate-500">
                  <span v-if="user.fac_name">FAC: {{ user.fac_name }}</span>
                  <span v-if="user.in_cucm === false" class="ml-1 text-[#D72821] font-bold">Not in CUCM</span>
                </p>
              </td>
              <td class="p-4 text-xs font-bold text-slate-700 dark:text-slate-300 tabular-nums">{{ user.authorization_level ?? '-' }}</td>
              <td class="p-4 text-xs font-bold text-slate-700 dark:text-slate-300">
                <span v-if="user.department_name">{{ user.department_name }}</span>
                <span v-else class="text-amber-700 dark:text-amber-400" title="Not in any department: no budget, never limited. Add it in Dept Profiles.">No department</span>
              </td>
              <td class="p-4 text-xs font-bold text-slate-700 dark:text-slate-300 tabular-nums">Rp {{ parseFloat(user.current_usage || 0).toLocaleString('id-ID') }}</td>
              <td class="p-4 text-center">
                <input v-if="user.department_pin_id" type="checkbox" :checked="user.is_excluded" @change="toggleExclude(user, 'is_excluded', $event.target.checked)" :aria-label="`Exclude PIN ${user.pin} from the department budget`" class="w-4 h-4 accent-[#D72821]">
                <span v-else class="text-xs text-slate-500" title="Add this PIN to a department in Dept Profiles first">-</span>
              </td>
              <td class="p-4 text-center">
                <input v-if="user.department_pin_id" type="checkbox" :checked="user.is_user_excluded" @change="toggleExclude(user, 'is_user_excluded', $event.target.checked)" :aria-label="`Exclude PIN ${user.pin} from its user quota`" class="w-4 h-4 accent-[#D72821]">
                <span v-else class="text-xs text-slate-500" title="Add this PIN to a department in Dept Profiles first">-</span>
              </td>
              <td class="p-4 pr-8 text-right flex justify-end gap-2">
                <button @click="openModal(user)" class="p-2 rounded-xl bg-blue-500/10 text-blue-500 hover:bg-blue-500 hover:text-white transition-all shadow-sm" title="Edit">
                  <Pencil class="w-4 h-4" />
                </button>
                <button @click="deleteUser(user.id)" class="p-2 rounded-xl bg-[#D72821]/10 text-[#D72821] hover:bg-[#D72821] hover:text-white transition-all shadow-sm" title="Delete">
                  <Trash2 class="w-4 h-4" />
                </button>
              </td>
            </tr>
            <tr v-if="paginatedUsers.length === 0">
              <td colspan="9" class="p-8 text-center text-slate-500">No users found.</td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Pagination Footer -->
      <div class="p-6 border-t border-slate-100 dark:border-white/5 flex justify-between items-center bg-slate-50/50 dark:bg-white/[0.01]">
        <span class="text-[10px] text-slate-500 dark:text-slate-400 uppercase tracking-widest font-bold">
          Page {{ currentPage }} of {{ totalPages }}
        </span>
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

    <!-- Modal Form -->
    <div v-if="showModal" class="fixed inset-0 flex items-center justify-center z-50 p-4 bg-slate-900/20 backdrop-blur-sm animate-fade-in">
      <div class="modal-bg bg-[#111111] rounded-[2rem] w-full max-w-md overflow-visible shadow-2xl border border-white/10 transform transition-all">
        <div class="modal-header rounded-t-[2rem] p-6 border-b border-white/5 flex justify-between items-center bg-white/[0.01]">
          <h2 class="text-xl font-black text-[#D72821] tracking-tight">{{ form.id ? 'Edit User' : 'Add User' }}</h2>
          <button @click="showModal = false" class="p-2 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-500 transition-all">
            <X class="w-4 h-4" />
          </button>
        </div>
        <form @submit.prevent="saveUser" class="p-6 space-y-5">
          <div>
            <label class="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">PIN</label>
            <input v-model="form.pin" type="text" inputmode="numeric" required :disabled="pinLocked" class="modal-input disabled:opacity-60 w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm font-bold text-white outline-none focus:border-[#D72821]/50 focus:ring-4 focus:ring-[#D72821]/10 transition-all">
            <p class="mt-1.5 text-[11px] text-slate-500">{{ pinLocked ? 'FAC code in CUCM, cannot be changed.' : 'Saved as a new FAC code in CUCM.' }} The department follows the department this PIN is listed under in Dept Profiles.</p>
          </div>
          <div>
            <label for="u-level" class="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Level</label>
            <BaseSelect id="u-level" v-model="form.authorization_level" :options="levelOptions" placeholder="Select level" />
            <p class="mt-1.5 text-[11px] text-slate-500">Authorization level of the FAC in CUCM. A limited PIN stays limited; the new level applies when it is restored.</p>
          </div>
          <div>
            <label class="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Name (optional)</label>
            <input v-model="form.name" type="text" class="modal-input w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm font-bold text-white outline-none focus:border-[#D72821]/50 focus:ring-4 focus:ring-[#D72821]/10 transition-all">
          </div>
          <div class="pt-6 flex justify-end gap-3">
            <button type="button" @click="showModal = false" class="px-5 py-2.5 text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5 rounded-xl transition-all">Cancel</button>
            <button type="submit" class="bg-[#D72821] hover:bg-[#b01e18] text-white px-5 py-2.5 text-xs font-black uppercase tracking-wider rounded-xl transition-all shadow-md shadow-[#D72821]/20">Save User</button>
          </div>
        </form>
      </div>
    </div>
    <!-- Confirm Modal -->
    <ConfirmModal 
      :show="showConfirmModal"
      title="Delete User"
      message="This deletes the user and, if the PIN is in CUCM, its FAC code in CUCM too. The PIN can no longer be used for calls. This cannot be undone."
      confirmText="Delete User"
      :isLoading="isDeleting"
      @confirm="executeDelete"
      @cancel="showConfirmModal = false; itemToDelete = null"
    />
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import { Search, ChevronLeft, ChevronRight, Pencil, Trash2, X, CheckCircle2, AlertCircle } from 'lucide-vue-next';
import axios from '../../utils/axios';
import ConfirmModal from '../../components/ConfirmModal.vue';
import BaseSelect from '../../components/BaseSelect.vue';

const apiBase = '/master/users';
const users = ref([]);
const showModal = ref(false);
const form = ref({ id: null, pin: '', name: '', authorization_level: null });
const pinLocked = ref(false);

// Pilihan level dari aturan Call Types, ditambah level user saat ini bila tidak ada aturannya
const callTypes = ref([]);
const levelOptions = computed(() => {
  const opts = new Map();
  for (const t of callTypes.value) for (const r of t.rules) opts.set(Number(r.value), `${Number(r.value)} · ${t.name}`);
  const cur = form.value.authorization_level;
  if (cur !== null && !opts.has(cur)) opts.set(cur, `${cur} · No rate`);
  return [...opts].sort((a, b) => a[0] - b[0]).map(([value, label]) => ({ value, label }));
});

const notification = ref(null);
const showNotification = (message, type = 'success') => {
  notification.value = { message, type };
  setTimeout(() => { notification.value = null; }, 3000);
};

const searchQuery = ref(String(useRoute().query.q || '')); // ?q= dari pintasan Dept Profiles
const currentPage = ref(1);
const itemsPerPage = 10;

// PIN tanpa departemen tidak punya budget dan tidak pernah dibatasi
const onlyNoDepartment = ref(false);
const noDepartmentCount = computed(() => users.value.filter(u => !u.department_name).length);

const filteredUsers = computed(() => {
  const list = onlyNoDepartment.value ? users.value.filter(u => !u.department_name) : users.value;
  if (!searchQuery.value) return list;
  const q = searchQuery.value.toLowerCase();
  return list.filter(u => 
    String(u.pin ?? '').toLowerCase().includes(q) || 
    String(u.name ?? '').toLowerCase().includes(q) ||
    String(u.fac_name ?? '').toLowerCase().includes(q)
  );
});

const totalPages = computed(() => Math.ceil(filteredUsers.value.length / itemsPerPage) || 1);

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
const paginatedUsers = computed(() => {
  const start = (currentPage.value - 1) * itemsPerPage;
  return filteredUsers.value.slice(start, start + itemsPerPage);
});

watch([searchQuery, onlyNoDepartment], () => { currentPage.value = 1; });

const fetchUsers = async () => {
  try {
    const res = await axios.get(apiBase, { withCredentials: true });
    users.value = res.data;
  } catch (error) {
    console.error('Error fetching users:', error);
  }
};

// Exclude yang sama dengan Dept Profiles (baris PIN departemen): is_excluded = budget departemen, is_user_excluded = kuota user
const toggleExclude = async (user, field, value) => {
  try {
    await axios.put(`/master/department-pins/${user.department_pin_id}`, { [field]: value });
    const what = field === 'is_excluded' ? 'Exclude dept' : 'Exclude user';
    showNotification(`PIN ${user.pin}: ${what} ${value ? 'on' : 'off'}`);
  } catch (error) {
    showNotification(error.response?.data?.message || 'Failed to update Exclude.', 'error');
  }
  fetchUsers();
};

const isSyncing = ref(false);
const syncCucm = async () => {
  isSyncing.value = true;
  try {
    const r = (await axios.post(`${apiBase}/sync`)).data;
    const missing = r.not_in_cucm ? `, ${r.not_in_cucm} not in CUCM` : '';
    showNotification(`Synced ${r.total} FAC: ${r.created} new, ${r.updated} updated${missing}`);
    fetchUsers();
  } catch (error) {
    showNotification(error.response?.data?.message || 'Failed to sync from CUCM.', 'error');
  } finally {
    isSyncing.value = false;
  }
};

const openModal = (user = null) => {
  if (user) {
    form.value = { id: user.id, pin: user.pin || '', name: user.name || '', authorization_level: user.authorization_level ?? null };
    pinLocked.value = Boolean(user.fac_uuid);
  } else {
    form.value = { id: null, pin: '', name: '', authorization_level: null };
    pinLocked.value = false;
  }
  showModal.value = true;
};

const saveUser = async () => {
  try {
    if (!form.value.pin) {
      showNotification('PIN is required.', 'error');
      return;
    }
    if (!form.value.id && form.value.authorization_level === null) {
      showNotification('Level is required.', 'error');
      return;
    }

    const payload = { ...form.value };
    if (!payload.id) delete payload.id;

    if (payload.id) {
      await axios.put(`${apiBase}/${payload.id}`, payload, { withCredentials: true });
      showNotification('User successfully updated!');
    } else {
      await axios.post(apiBase, payload, { withCredentials: true });
      showNotification('User successfully created!');
    }
    showModal.value = false;
    fetchUsers();
  } catch (error) {
    console.error('Error saving user:', error);
    showNotification(error.response?.data?.message || 'Failed to save user.', 'error');
  }
};

const showConfirmModal = ref(false);
const itemToDelete = ref(null);
const isDeleting = ref(false);

const deleteUser = (id) => {
  itemToDelete.value = id;
  showConfirmModal.value = true;
};

const executeDelete = async () => {
  if (!itemToDelete.value) return;
  isDeleting.value = true;
  try {
    await axios.delete(`${apiBase}/${itemToDelete.value}`, { withCredentials: true });
    showNotification('User successfully deleted!');
    fetchUsers();
  } catch (error) {
    console.error('Error deleting user:', error);
    showNotification(error.response?.data?.message || 'Failed to delete user.', 'error');
  } finally {
    isDeleting.value = false;
    showConfirmModal.value = false;
    itemToDelete.value = null;
  }
};

onMounted(async () => {
  fetchUsers();
  try {
    callTypes.value = (await axios.get('/master/call-types')).data;
  } catch (error) {
    console.error('Error fetching call types:', error);
  }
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

html:not(.dark) .dropdown-bg {
  background-color: white !important;
  border-color: #e2e8f0 !important;
}
html:not(.dark) .dropdown-bg .border-b {
  border-color: #e2e8f0 !important;
}
html:not(.dark) .dropdown-search {
  background-color: #f8fafc !important;
  color: #0f172a !important;
  border-color: #e2e8f0 !important;
}
html:not(.dark) .dropdown-item {
  color: #475569 !important;
}
html:not(.dark) .dropdown-item:hover {
  background-color: #f1f5f9 !important;
  color: #0f172a !important;
}
html:not(.dark) .dropdown-item .font-mono {
  color: #64748b !important;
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
