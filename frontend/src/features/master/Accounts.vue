<template>
  <div class="space-y-6 relative">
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
        <span>Add Account</span>
      </button>
    </div>

    <div class="glass rounded-[3rem] overflow-hidden flex flex-col border border-slate-200 dark:border-white/10">
      <div class="p-8 border-b border-slate-200 dark:border-white/5">
        <h4 class="text-xl font-black text-[#D72821] tracking-tight">Login Accounts</h4>
        <p class="mt-1 text-xs text-slate-500">Accounts that can sign in to this application. Every account has the same access. Phone extensions are managed in Users Profile.</p>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="bg-slate-50 dark:bg-white/[0.02] text-[10px] text-slate-600 dark:text-slate-400 uppercase tracking-widest font-bold">
            <tr>
              <th class="p-4 pl-8 w-12">#</th>
              <th class="p-4">Username</th>
              <th class="p-4">Email</th>
              <th class="p-4">Created</th>
              <th class="p-4 text-right pr-8">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200 dark:divide-white/5">
            <tr v-for="(a, i) in paged" :key="a.id" class="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-all">
              <td class="p-4 pl-8 text-slate-500 text-[10px] tabular-nums">{{ (currentPage - 1) * perPage + i + 1 }}</td>
              <td class="p-4 text-sm font-black text-[#D72821]">{{ a.username }}</td>
              <td class="p-4 text-xs font-semibold text-slate-800 dark:text-slate-300">{{ a.email }}</td>
              <td class="p-4 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">{{ new Date(a.createdAt).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) }}</td>
              <td class="p-4 pr-8 text-right flex justify-end gap-2">
                <button @click="openModal(a)" class="p-2 rounded-xl bg-blue-500/10 text-blue-500 hover:bg-blue-500 hover:text-white transition-all shadow-sm" title="Edit" aria-label="Edit account">
                  <Pencil class="w-4 h-4" />
                </button>
                <button v-if="a.id !== store.user?.id" @click="askDelete(a.id)" class="p-2 rounded-xl bg-[#D72821]/10 text-[#D72821] hover:bg-[#D72821] hover:text-white transition-all shadow-sm" title="Delete" aria-label="Delete account">
                  <Trash2 class="w-4 h-4" />
                </button>
              </td>
            </tr>
            <tr v-if="accounts.length === 0">
              <td colspan="5" class="p-8 text-center text-slate-500">No accounts found.</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-if="accounts.length > 0" class="p-6 border-t border-slate-100 dark:border-white/5 flex justify-between items-center bg-slate-50/50 dark:bg-white/[0.01]">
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

    <div v-if="showModal" class="fixed inset-0 flex items-center justify-center z-50 p-4 bg-slate-900/20 backdrop-blur-sm animate-fade-in">
      <div class="modal-bg bg-[#111111] rounded-[2rem] w-full max-w-lg overflow-visible shadow-2xl border border-white/10">
        <div class="modal-header rounded-t-[2rem] p-6 border-b border-white/5 flex justify-between items-center bg-white/[0.01]">
          <h2 class="text-xl font-black text-[#D72821] tracking-tight">{{ form.id ? 'Edit Account' : 'Add Account' }}</h2>
          <button @click="showModal = false" class="p-2 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-500 transition-all" aria-label="Close">
            <X class="w-4 h-4" />
          </button>
        </div>
        <form @submit.prevent="saveAccount" class="p-6 space-y-5">
          <div>
            <label class="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5" for="a-username">Username</label>
            <input id="a-username" v-model="form.username" type="text" maxlength="100" required autocomplete="off" class="modal-input w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm font-bold text-white outline-none focus:border-[#D72821]/50 focus:ring-4 focus:ring-[#D72821]/10 transition-all">
          </div>
          <div>
            <label class="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5" for="a-email">Email</label>
            <input id="a-email" v-model="form.email" type="email" maxlength="255" required autocomplete="off" class="modal-input w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm font-bold text-white outline-none focus:border-[#D72821]/50 focus:ring-4 focus:ring-[#D72821]/10 transition-all">
          </div>
          <div>
            <label class="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5" for="a-password">Password</label>
            <input id="a-password" v-model="form.password" type="password" minlength="8" :required="!form.id" autocomplete="new-password" class="modal-input w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm font-bold text-white outline-none focus:border-[#D72821]/50 focus:ring-4 focus:ring-[#D72821]/10 transition-all">
            <p class="mt-1.5 text-[11px] text-slate-500">{{ form.id ? 'Leave empty to keep the current password. A new one needs at least 8 characters.' : 'At least 8 characters. It is stored hashed and cannot be viewed later.' }}</p>
          </div>
          <div class="pt-4 flex justify-end gap-3">
            <button type="button" @click="showModal = false" class="px-5 py-2.5 text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5 rounded-xl transition-all">Cancel</button>
            <button type="submit" :disabled="isSaving" class="bg-[#D72821] hover:bg-[#b01e18] text-white px-5 py-2.5 text-xs font-black uppercase tracking-wider rounded-xl transition-all shadow-md shadow-[#D72821]/20 disabled:opacity-60">{{ form.id ? 'Save Account' : 'Create Account' }}</button>
          </div>
        </form>
      </div>
    </div>

    <ConfirmModal
      :show="showConfirmModal"
      title="Delete Account"
      message="This account will no longer be able to sign in. This action cannot be undone."
      confirmText="Delete Account"
      :isLoading="isDeleting"
      @confirm="executeDelete"
      @cancel="showConfirmModal = false; itemToDelete = null"
    />
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue';
import { Pencil, Trash2, X, ChevronLeft, ChevronRight, CheckCircle2, AlertCircle } from 'lucide-vue-next';
import axios from '../../utils/axios';
import ConfirmModal from '../../components/ConfirmModal.vue';
import { store } from '../../store/billingStore';

const apiBase = '/master/accounts';
const accounts = ref([]);
const currentPage = ref(1);
const perPage = 10;
const totalPages = computed(() => Math.ceil(accounts.value.length / perPage) || 1);
const paged = computed(() => accounts.value.slice((currentPage.value - 1) * perPage, currentPage.value * perPage));
const visiblePages = computed(() => {
  const start = Math.max(1, Math.min(currentPage.value - 2, totalPages.value - 4));
  return Array.from({ length: Math.min(5, totalPages.value) }, (_, i) => start + i);
});
watch(totalPages, (n) => { if (currentPage.value > n) currentPage.value = n; });
const showModal = ref(false);
const isSaving = ref(false);
const form = ref({ id: null, username: '', email: '', password: '' });

const notification = ref(null);
const showNotification = (message, type = 'success') => {
  notification.value = { message, type };
  setTimeout(() => { notification.value = null; }, 3000);
};

const fetchAccounts = async () => {
  try {
    accounts.value = (await axios.get(apiBase)).data;
  } catch (error) {
    console.error('Error fetching accounts:', error);
  }
};

const openModal = (account = null) => {
  form.value = account ? { id: account.id, username: account.username, email: account.email, password: '' } : { id: null, username: '', email: '', password: '' };
  showModal.value = true;
};

const saveAccount = async () => {
  isSaving.value = true;
  try {
    const { id, ...body } = form.value;
    if (id) await axios.put(`${apiBase}/${id}`, body);
    else await axios.post(apiBase, body);
    showModal.value = false;
    // Mengganti password akun yang sedang dipakai: sesi dihentikan, login ulang dengan password baru
    if (id && body.password && id === store.user?.id) return store.logout();
    showNotification(id ? 'Account successfully updated!' : 'Account successfully created!');
    fetchAccounts();
  } catch (error) {
    console.error('Error saving account:', error);
    showNotification(error.response?.data?.message || 'Failed to save account.', 'error');
  } finally {
    isSaving.value = false;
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
    showNotification('Account successfully deleted!');
    fetchAccounts();
  } catch (error) {
    console.error('Error deleting account:', error);
    showNotification(error.response?.data?.message || 'Failed to delete account.', 'error');
  } finally {
    isDeleting.value = false;
    showConfirmModal.value = false;
    itemToDelete.value = null;
  }
};

onMounted(fetchAccounts);
</script>

<style>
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
