<template>
  <aside 
    :class="[
      'fixed left-0 top-0 h-screen flex flex-col transition-all duration-500 ease-in-out z-50 border-r border-rose-500/10 shadow-2xl overflow-hidden',
      store.isSidebarCollapsed ? 'w-0 opacity-0 -translate-x-full' : 'w-72 opacity-100 translate-x-0',
      store.isDark ? 'bg-[#050505]' : 'bg-white'
    ]"
  >
    <!-- Logo Area -->
    <div class="p-8 border-b border-white/5 relative group">
      <div class="flex flex-col items-center justify-center relative z-10">
        <img 
          src="../../../assets/images/MSTI-Logo.png" 
          alt="MSTI Logo" 
          class="h-16 w-auto transition-transform duration-500 group-hover:scale-105"
        >
      </div>
    </div>
    
    <nav class="flex-1 min-h-0 overflow-y-auto">
      <!-- Safari left stale pixels of collapsed groups inside this scroll area: no opacity fade on groups (layer promotion) and min-h-full keep it repainting -->
      <div class="min-h-full px-4 pt-8 pb-4 space-y-2">
      <button type="button" @click="openMain = !openMain" :aria-expanded="openMain" class="nav-label w-full flex items-center justify-between px-4 mb-4 hover:text-[#D72821] transition-colors">
        <span>Main Menu</span>
        <ChevronDown class="w-3.5 h-3.5 transition-transform duration-300 motion-reduce:transition-none" :class="openMain ? '' : '-rotate-90'" />
      </button>
      <div @transitionend.self="reveal" :class="['grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none', openMain ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]']" :inert="openMain ? null : ''">
      <div class="overflow-hidden space-y-2">
      
      <router-link 
        to="/"
        class="nav-link group"
        exact-active-class="active"
      >
        <LayoutDashboard class="w-5 h-5 flex-shrink-0" /> 
        <span class="whitespace-nowrap">Dashboard</span>
      </router-link>

      <router-link 
        to="/invoice"
        class="nav-link group"
        active-class="active"
      >
        <Receipt class="w-5 h-5 flex-shrink-0" /> 
        <span class="whitespace-nowrap">Invoice Engine</span>
      </router-link>

      <router-link 
        to="/analytics"
        class="nav-link group"
        active-class="active"
      >
        <PieChart class="w-5 h-5 flex-shrink-0" /> 
        <span class="whitespace-nowrap">Cost Analytics</span>
      </router-link>

      <router-link
        to="/department-profiles"
        class="nav-link group"
        active-class="active"
      >
        <LayoutGrid class="w-5 h-5 flex-shrink-0" />
        <span class="whitespace-nowrap">Dept Profiles</span>
      </router-link>

      </div>
      </div>

      <div class="pt-4 pb-2">
        <button type="button" @click="openMaster = !openMaster" :aria-expanded="openMaster" class="nav-label w-full flex items-center justify-between px-4 mb-2 hover:text-[#D72821] transition-colors">
          <span>Master Data</span>
          <ChevronDown class="w-3.5 h-3.5 transition-transform duration-300 motion-reduce:transition-none" :class="openMaster ? '' : '-rotate-90'" />
        </button>
      </div>
      <div @transitionend.self="reveal" :class="['grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none', openMaster ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]']" :inert="openMaster ? null : ''">
      <div class="overflow-hidden space-y-2">

      <router-link 
        to="/master-call-types"
        class="nav-link group"
        active-class="active"
      >
        <Tags class="w-5 h-5 flex-shrink-0" /> 
        <span class="whitespace-nowrap">Call Types</span>
      </router-link>

      <router-link 
        to="/master-departments"
        class="nav-link group"
        active-class="active"
      >
        <Network class="w-5 h-5 flex-shrink-0" /> 
        <span class="whitespace-nowrap">Departments</span>
      </router-link>

      <router-link 
        to="/master-teams"
        class="nav-link group"
        active-class="active"
      >
        <Briefcase class="w-5 h-5 flex-shrink-0" /> 
        <span class="whitespace-nowrap">Teams</span>
      </router-link>

      <router-link 
        to="/master-users"
        class="nav-link group"
        active-class="active"
      >
        <Users class="w-5 h-5 flex-shrink-0" /> 
        <span class="whitespace-nowrap">Users</span>
      </router-link>

      <router-link 
        to="/accounts"
        class="nav-link group"
        active-class="active"
      >
        <UserCog class="w-5 h-5 flex-shrink-0" /> 
        <span class="whitespace-nowrap">Accounts</span>
      </router-link>
      </div>
      </div>

      <div class="pt-4 pb-2">
        <button type="button" @click="openLogs = !openLogs" :aria-expanded="openLogs" class="nav-label w-full flex items-center justify-between px-4 mb-2 hover:text-[#D72821] transition-colors">
          <span>Logs</span>
          <ChevronDown class="w-3.5 h-3.5 transition-transform duration-300 motion-reduce:transition-none" :class="openLogs ? '' : '-rotate-90'" />
        </button>
      </div>
      <div @transitionend.self="reveal" :class="['grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none', openLogs ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]']" :inert="openLogs ? null : ''">
      <div class="overflow-hidden space-y-2">

      <router-link
        to="/call-logs"
        class="nav-link group"
        active-class="active"
      >
        <ScrollText class="w-5 h-5 flex-shrink-0" />
        <span class="whitespace-nowrap">Call Logs</span>
      </router-link>

      <router-link
        to="/import-monitor"
        class="nav-link group"
        active-class="active"
      >
        <FolderInput class="w-5 h-5 flex-shrink-0" />
        <span class="whitespace-nowrap">Import Monitor</span>
      </router-link>

      <router-link
        to="/audit-log"
        class="nav-link group"
        active-class="active"
      >
        <History class="w-5 h-5 flex-shrink-0" /> 
        <span class="whitespace-nowrap">Audit Log</span>
      </router-link>

      </div>
      </div>
      </div>
    </nav>

    <!-- Profile Area -->
    <div class="p-4 mt-auto border-t border-white/5">
      <div class="profile-card p-4 rounded-2xl flex items-center gap-3">
        <div class="w-10 h-10 rounded-xl bg-[#D72821] flex-shrink-0 flex items-center justify-center text-sm font-bold text-white shadow-lg">
          {{ store.user?.username?.substring(0, 2).toUpperCase() || 'YR' }}
        </div>
        
        <div class="flex-1 min-w-0">
          <p class="text-xs font-bold text-white truncate">{{ store.user?.username || 'Yudistira' }}</p>
          <p class="text-[9px] text-slate-500 uppercase tracking-tighter truncate">{{ store.user?.email || 'Administrator' }}</p>
        </div>

        <button 
          @click="store.requestLogout()" 
          class="p-2 rounded-xl hover:bg-[#D72821]/10 text-slate-500 hover:text-[#D72821] transition-all flex-shrink-0"
          title="Sign Out"
        >
          <LogOut class="w-5 h-5" />
        </button>
      </div>
    </div>
  </aside>
</template>

<script setup>
import { LayoutDashboard, Receipt, PieChart, ScrollText, LogOut, Users, Network, Briefcase, Tags, LayoutGrid, FolderInput, UserCog, History, ChevronDown } from 'lucide-vue-next';
import { ref, watch } from 'vue';
import { store } from '../../../store/billingStore';
import './Sidebar.css';

// Buka/tutup grup diingat per browser, supaya tetap sama setelah refresh
const saved = (() => { try { return JSON.parse(localStorage.getItem('sidebarGroups')) || {}; } catch { return {}; } })();
const openMain = ref(saved.main ?? true);
const openMaster = ref(saved.master ?? true);
const openLogs = ref(saved.logs ?? true);
watch([openMain, openMaster, openLogs], ([main, master, logs]) => localStorage.setItem('sidebarGroups', JSON.stringify({ main, master, logs })));

// Groups near the bottom of the scrolling menu open below the fold; bring them into view once expanded.
const reveal = (e) => {
  if (e.propertyName === 'grid-template-rows' && !e.target.inert) e.target.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
};
</script>
