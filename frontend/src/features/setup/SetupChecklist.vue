<template>
  <div class="invoice-view space-y-8 animate-fade-in">
    <div class="glass rounded-[3rem] overflow-hidden border border-white/5 shadow-2xl bg-slate-900/[0.02] dark:bg-white/[0.01]">
      <div class="p-8 border-b border-white/5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p class="text-xs text-slate-600 dark:text-slate-400">Run the steps in order after a deployment. Open this page again any time to review what is still missing.</p>
        </div>
        <div v-if="required.length" class="text-right">
          <p class="text-2xl font-black tabular-nums text-slate-900 dark:text-white">{{ doneCount }} / {{ required.length }}</p>
          <p class="text-[10px] font-bold uppercase tracking-widest text-slate-500">steps done</p>
        </div>
      </div>

      <div v-if="required.length" class="px-8 pt-6">
        <div class="h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden" role="progressbar" :aria-valuenow="doneCount" aria-valuemin="0" :aria-valuemax="required.length" aria-label="Setup progress">
          <div class="h-full rounded-full bg-[#D72821] transition-all" :style="{ width: `${doneCount / required.length * 100}%` }"></div>
        </div>
      </div>

      <p v-if="loading || loadError" class="p-12 text-center text-sm text-slate-500">
        {{ loading ? 'Loading...' : 'Could not load the setup status. Check that the backend is running and its database migrations are up to date.' }}
      </p>

      <div v-for="g in groups" :key="g.stage" class="px-8 py-6">
        <p class="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-3">{{ g.stage }}</p>
        <ol class="space-y-2">
          <li v-for="s in g.steps" :key="s.id" class="flex flex-wrap sm:flex-nowrap items-center gap-4 rounded-2xl bg-slate-50 dark:bg-white/[0.03] p-4">
            <span class="w-8 h-8 rounded-xl flex-shrink-0 flex items-center justify-center" :class="badge[s.status].cls" :title="badge[s.status].label">
              <component :is="badge[s.status].icon" class="w-4 h-4" aria-hidden="true" />
              <span class="sr-only">{{ badge[s.status].label }}</span>
            </span>
            <div class="flex-1 min-w-0">
              <p class="text-sm font-bold text-slate-900 dark:text-white">{{ s.title }}</p>
              <p class="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                {{ s.detail }}<template v-if="s.at"> · {{ new Date(s.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) }}</template>
              </p>
            </div>
            <router-link v-if="s.link" :to="s.link"
                         class="px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest whitespace-nowrap transition-all"
                         :class="s.status === 'todo' ? 'bg-[#D72821] text-white hover:bg-[#b01e18]' : 'bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-300 hover:text-[#D72821]'">
              {{ s.status === 'todo' ? 'Fix' : 'Open' }}
            </router-link>
          </li>
        </ol>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { Check, AlertTriangle, Info } from 'lucide-vue-next';
import axios from '../../utils/axios';

const badge = {
  done: { label: 'Done', icon: Check, cls: 'bg-emerald-700 text-white' },
  todo: { label: 'Needs action', icon: AlertTriangle, cls: 'bg-amber-700 text-white' },
  info: { label: 'Review', icon: Info, cls: 'bg-slate-500 text-white' }
};

const steps = ref([]);
const loading = ref(true);
const loadError = ref(false);

const required = computed(() => steps.value.filter(s => s.status !== 'info'));
const doneCount = computed(() => required.value.filter(s => s.status === 'done').length);
const groups = computed(() => steps.value.reduce((acc, s) => {
  const last = acc[acc.length - 1];
  if (last?.stage === s.stage) last.steps.push(s); else acc.push({ stage: s.stage, steps: [s] });
  return acc;
}, []));

onMounted(async () => {
  try {
    steps.value = (await axios.get('/master/setup-status')).data.steps;
  } catch {
    loadError.value = true;
  } finally {
    loading.value = false;
  }
});
</script>
