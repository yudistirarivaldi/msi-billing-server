<template>
  <div ref="root" class="relative" :class="inline ? 'inline-block' : 'block w-full'">
    <button type="button" :id="id" :aria-expanded="open" aria-haspopup="listbox" :aria-label="ariaLabel"
            @click="toggle" @keydown="onKey"
            class="flex items-center justify-between gap-2 text-left font-bold outline-none transition-colors cursor-pointer"
            :class="inline
              ? 'text-xs text-[#D72821] rounded-lg px-2 py-1 hover:bg-[#D72821]/10 focus-visible:ring-2 focus-visible:ring-[#D72821]/40'
              : 'w-full px-4 py-2.5 text-sm rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white hover:border-[#D72821]/40 focus:border-[#D72821]/50 focus:ring-4 focus:ring-[#D72821]/10'">
      <span class="truncate">{{ selected ? selected.label : placeholder }}</span>
      <ChevronDown :size="inline ? 12 : 16" class="shrink-0 transition-transform" :class="{ 'rotate-180': open }" />
    </button>

    <Teleport to="body">
    <ul v-if="open" ref="panel" role="listbox" :aria-activedescendant="active >= 0 ? `${uid}-${active}` : undefined"
        class="fixed z-[60] max-h-72 overflow-auto p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-xl"
        :style="panelStyle">
      <li v-for="(o, i) in options" :key="o.value" :id="`${uid}-${i}`" role="option" :aria-selected="o.value === modelValue"
          @click="choose(o)" @mousemove="active = i"
          class="flex items-center justify-between gap-3 px-3 py-2 text-xs font-bold rounded-lg cursor-pointer"
          :class="[
            i === active ? 'bg-slate-100 dark:bg-white/10' : '',
            o.value === modelValue ? 'text-[#D72821]' : 'text-slate-700 dark:text-slate-300'
          ]">
        <span>{{ o.label }}</span>
        <Check v-if="o.value === modelValue" :size="14" class="shrink-0" />
      </li>
    </ul>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue';
import { ChevronDown, Check } from 'lucide-vue-next';

// options: [{ value, label }]; nilai dibandingkan dengan === jadi tipe value harus sama dengan v-model
const props = defineProps({
  modelValue: { default: null },
  options: { type: Array, required: true },
  placeholder: { type: String, default: 'Select' },
  inline: { type: Boolean, default: false },
  id: { type: String, default: undefined },
  ariaLabel: { type: String, default: undefined }
});
const emit = defineEmits(['update:modelValue']);

let counter = 0;
const uid = `bs-${++counter}-${Math.random().toString(36).slice(2, 7)}`;
const root = ref(null);
const panel = ref(null);
const open = ref(false);
const active = ref(-1);
const selected = computed(() => props.options.find(o => o.value === props.modelValue));

// Di-teleport ke body + fixed supaya tidak terpotong container scroll (isi modal) atau terkurung backdrop-filter; posisi dihitung dari tombol
const panelStyle = ref({});
const place = () => {
  const r = root.value.getBoundingClientRect();
  const below = window.innerHeight - r.bottom;
  const style = props.inline ? { minWidth: `${r.width}px` } : { width: `${r.width}px` };
  style.left = `${r.left}px`;
  if (below < 200 && r.top > below) { style.bottom = `${window.innerHeight - r.top + 6}px`; } else { style.top = `${r.bottom + 6}px`; }
  panelStyle.value = style;
};
const toggle = () => {
  open.value = !open.value;
  if (open.value) place();
  if (open.value) active.value = Math.max(0, props.options.findIndex(o => o.value === props.modelValue));
};
const choose = (o) => { emit('update:modelValue', o.value); open.value = false; };

const onKey = (e) => {
  if (e.key === 'Escape') { open.value = false; return; }
  if (!['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) return;
  e.preventDefault();
  if (!open.value) { toggle(); return; }
  if (e.key === 'ArrowDown') active.value = Math.min(props.options.length - 1, active.value + 1);
  else if (e.key === 'ArrowUp') active.value = Math.max(0, active.value - 1);
  else if (props.options[active.value]) choose(props.options[active.value]);
};

const inside = (t) => root.value?.contains(t) || panel.value?.contains(t);
const onDocClick = (e) => { if (open.value && !inside(e.target)) open.value = false; };
const close = (e) => { if (open.value && !(e.target instanceof Node && inside(e.target))) open.value = false; };
onMounted(() => {
  document.addEventListener('mousedown', onDocClick);
  window.addEventListener('scroll', close, true);
  window.addEventListener('resize', close);
});
onBeforeUnmount(() => {
  document.removeEventListener('mousedown', onDocClick);
  window.removeEventListener('scroll', close, true);
  window.removeEventListener('resize', close);
});
watch(active, (i) => { if (open.value) document.getElementById(`${uid}-${i}`)?.scrollIntoView({ block: 'nearest' }); });
</script>
