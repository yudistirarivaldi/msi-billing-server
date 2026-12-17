<template>
  <header class="header-container flex justify-between items-end mb-10">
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
        <p class="text-slate-500 text-sm mt-1">Data Call Monitoring & Cost Analysis</p>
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
    Invoice: 'Invoice Engine',
    Analytics: 'Cost Analytics',
    DepartmentProfiles: 'Department Profiles',
    MasterCallTypes: 'Call Types',
    MasterDepartments: 'Departments',
    MasterTeams: 'Teams',
    MasterUsers: 'Users',
    Accounts: 'Accounts',
    CallLogs: 'Call Logs',
    ImportMonitor: 'Import Monitor',
    AuditLog: 'Audit Log'
  }[route.name] || 'Billing System';
});
</script>
