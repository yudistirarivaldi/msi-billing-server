<template>
  <div v-if="show" class="fixed inset-0 flex items-center justify-center z-[110] p-4 bg-slate-900/40 backdrop-blur-md animate-fade-in">
    <div class="modal-bg bg-[#111111] rounded-[2rem] w-full max-w-sm overflow-hidden shadow-2xl border border-white/10 transform transition-all animate-scale-up">
      
      <div class="p-8 flex flex-col items-center text-center space-y-4">
        <div class="w-16 h-16 rounded-full bg-[#D72821]/10 flex items-center justify-center mb-2 shadow-inner shadow-[#D72821]/20">
          <AlertTriangle class="w-8 h-8 text-[#D72821] animate-pulse" />
        </div>
        
        <h2 class="text-2xl font-black text-[#D72821] tracking-tight">{{ title }}</h2>
        <p class="text-sm font-medium text-slate-500 dark:text-slate-400 leading-relaxed">{{ message }}</p>
        <slot />
      </div>

      <div class="p-6 pt-0 flex gap-3 w-full">
        <button 
          @click="$emit('cancel')" 
          :disabled="isLoading"
          class="flex-1 px-5 py-3.5 text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 rounded-2xl transition-all"
        >
          Cancel
        </button>
        <button 
          @click="$emit('confirm')" 
          :disabled="isLoading"
          class="flex-1 flex items-center justify-center gap-2 bg-[#D72821] hover:bg-[#b01e18] disabled:opacity-50 disabled:cursor-wait text-white px-5 py-3.5 text-xs font-black uppercase tracking-wider rounded-2xl transition-all shadow-lg shadow-[#D72821]/30 hover:scale-[1.02] active:scale-95"
        >
          <Loader2 v-if="isLoading" class="w-4 h-4 animate-spin" />
          <span>{{ confirmText }}</span>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { AlertTriangle, Loader2 } from 'lucide-vue-next';

defineProps({
  show: {
    type: Boolean,
    required: true
  },
  title: {
    type: String,
    default: 'Are you sure?'
  },
  message: {
    type: String,
    default: 'Do you really want to perform this action? This cannot be undone.'
  },
  confirmText: {
    type: String,
    default: 'Delete'
  },
  isLoading: {
    type: Boolean,
    default: false
  }
});

defineEmits(['confirm', 'cancel']);
</script>

<style>
/* Unscoped light mode overrides for the modal */
html:not(.dark) .modal-bg {
  background-color: white !important;
  border-color: #e2e8f0 !important;
}
</style>

<style scoped>
.animate-fade-in {
  animation: fadeIn 0.3s ease-out forwards;
}
.animate-scale-up {
  animation: scaleUp 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards;
}

@keyframes fadeIn {
  from { opacity: 0; backdrop-filter: blur(0px); }
  to { opacity: 1; backdrop-filter: blur(12px); }
}

@keyframes scaleUp {
  from { opacity: 0; transform: scale(0.9) translateY(20px); }
  to { opacity: 1; transform: scale(1) translateY(0); }
}
</style>
