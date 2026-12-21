<template>
  <header class="header-container glass rounded-[2rem] px-6 py-5 flex justify-between items-center gap-4 mb-8">
    <div class="flex items-center gap-4">
      <!-- Sidebar Toggle -->
      <button 
        @click="store.toggleSidebar()" 
        class="glass-btn p-3 rounded-2xl hover:scale-110 transition-all active:scale-95 group hover:bg-[#D72821]"
      >
        <Menu class="w-6 h-6 text-[#D72821] group-hover:text-white transition-colors" />
      </button>

      <div>
        <h2 class="text-3xl font-bold text-white title-text">{{ title }}</h2>
        <p class="text-slate-500 text-sm mt-1">{{ subtitle }}</p>
      </div>
    </div>
    
    <!-- Dark mode toggle disembunyikan sementara (fokus light theme). Untuk mengaktifkan lagi, tambahkan:
    <button @click="store.toggleTheme()" class="glass-btn p-3 rounded-2xl hover:scale-110 transition-all active:scale-95">
      <Moon v-if="!store.isDark" class="w-5 h-5 text-[#D72821]" />
      <Sun v-else class="w-5 h-5 text-amber-500" />
    </button>
    dan import Moon, Sun dari lucide-vue-next. -->
  </header>
</template>

<script setup>
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { Menu } from 'lucide-vue-next';
import { store } from '../../../store/billingStore';
import './Header.css';

const route = useRoute();
const title = computed(() => {
  return {
    Dashboard: 'Billing Dashboard',
    Invoice: 'Invoice',
    Analytics: 'Cost Analytics',
    DepartmentProfiles: 'Department Profiles',
    MasterCallTypes: 'Call Category',
    MasterTeams: 'Teams',
    MasterUsers: 'Users Profile',
    Accounts: 'Accounts',
    CallLogs: 'Call Logs',
    ImportMonitor: 'Import Monitor',
    AuditLog: 'Audit Log',
    SetupChecklist: 'Setup Checklist'
  }[route.name] || 'Billing System';
});

// Page descriptions that used to sit in each page's banner.
const subtitle = computed(() => ({
  Dashboard: `Spending, budgets and issues that need action in ${new Date().toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}`,
  Invoice: 'Billing statements per user and per department',
  Analytics: 'Communication expenses and usage patterns',
  DepartmentProfiles: 'Monthly budget, PINs and spending per department',
  CallLogs: 'Every call imported from CUCM, with its original CDR record',
  ImportMonitor: 'Files in the CDR import folders. Updates every 30 seconds.',
  SetupChecklist: 'What to set up after a deployment, and what is still missing'
}[route.name] || 'Data Call Monitoring & Cost Analysis'));
</script>
