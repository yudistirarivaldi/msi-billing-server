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
    <div v-if="open" ref="panel"
         class="fixed z-[120] flex flex-col max-h-72 p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-xl"
         :style="panelStyle">
      <input v-if="searchable" ref="search" v-model="query" type="text" role="combobox" aria-expanded="true" :aria-controls="`${uid}-list`"
             :aria-activedescendant="active >= 0 ? `${uid}-${active}` : undefined" :aria-label="`Search ${ariaLabel || placeholder}`"
             placeholder="Search..." autocomplete="off" @keydown="onKey"
             class="m-1 px-3 py-2 text-xs font-bold rounded-lg bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white outline-none focus:border-[#D72821]/50 focus:ring-2 focus:ring-[#D72821]/10 placeholder:font-normal placeholder:text-slate-400">
      <ul :id="`${uid}-list`" role="listbox" :aria-activedescendant="!searchable && active >= 0 ? `${uid}-${active}` : undefined" class="overflow-auto">
        <li v-if="shown.length === 0 && !canCreate" class="px-3 py-2 text-xs text-slate-500">No match</li>
        <li v-for="(o, i) in shown" :key="o.value" :id="`${uid}-${i}`" role="option" :aria-selected="o.value === modelValue"
            @click="choose(o)" @mousemove="active = i"
            class="flex items-center justify-between gap-3 px-3 py-2 text-xs font-bold rounded-lg cursor-pointer"
            :class="[
              i === active ? 'bg-slate-100 dark:bg-white/10' : '',
              o.value === modelValue ? 'text-[#D72821]' : 'text-slate-700 dark:text-slate-300'
            ]">
          <span>{{ o.label }}</span>
          <Check v-if="o.value === modelValue" :size="14" class="shrink-0" />
        </li>
        <li v-if="canCreate" :id="`${uid}-${shown.length}`" role="option" aria-selected="false" @click="create" @mousemove="active = shown.length"
            class="px-3 py-2 text-xs font-bold rounded-lg cursor-pointer text-[#D72821]" :class="active === shown.length ? 'bg-slate-100 dark:bg-white/10' : ''">
          Create "{{ query.trim() }}"
        </li>
      </ul>
    </div>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue';
import { ChevronDown, Check } from 'lucide-vue-next';

// options: [{ value, label }]; nilai dibandingkan dengan === jadi tipe value harus sama dengan v-model
const props = defineProps({
  modelValue: { default: null },
  options: { type: Array, required: true },
  placeholder: { type: String, default: 'Select' },
  inline: { type: Boolean, default: false },
  id: { type: String, default: undefined },
  ariaLabel: { type: String, default: undefined },
  searchable: { type: Boolean, default: false },
  // creatable: teks pencarian yang tidak sama dengan label mana pun bisa dipilih sebagai entri baru (event create)
  creatable: { type: Boolean, default: false }
});
const emit = defineEmits(['update:modelValue', 'create']);

let counter = 0;
const uid = `bs-${++counter}-${Math.random().toString(36).slice(2, 7)}`;
const root = ref(null);
const panel = ref(null);
const open = ref(false);
const active = ref(-1);
const selected = computed(() => props.options.find(o => o.value === props.modelValue));
const search = ref(null);
const query = ref('');
const shown = computed(() => {
  const q = query.value.trim().toLowerCase();
  return q ? props.options.filter(o => String(o.label).toLowerCase().includes(q)) : props.options;
});
const canCreate = computed(() => {
  const q = query.value.trim().toLowerCase();
  return props.creatable && !!q && !props.options.some(o => String(o.label).toLowerCase() === q);
});
watch(query, () => { active.value = 0; });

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
  if (!open.value) return;
  query.value = '';
  place();
  active.value = Math.max(0, props.options.findIndex(o => o.value === props.modelValue));
  if (props.searchable) nextTick(() => search.value?.focus());
};
// Kotak pencarian hilang saat panel tutup, fokus dikembalikan ke tombol supaya navigasi keyboard tidak lepas
const shut = () => { open.value = false; if (props.searchable) root.value?.querySelector('button')?.focus(); };
const choose = (o) => { emit('update:modelValue', o.value); shut(); };
const create = () => { emit('create', query.value.trim()); shut(); };

const onKey = (e) => {
  if (e.key === 'Escape') { shut(); return; }
  // Spasi di kotak pencarian untuk mengetik, bukan memilih
  if (!['ArrowDown', 'ArrowUp', 'Enter', ...(e.target === search.value ? [] : [' '])].includes(e.key)) return;
  e.preventDefault();
  if (!open.value) { toggle(); return; }
  if (e.key === 'ArrowDown') active.value = Math.min(shown.value.length - (canCreate.value ? 0 : 1), active.value + 1);
  else if (e.key === 'ArrowUp') active.value = Math.max(0, active.value - 1);
  else if (shown.value[active.value]) choose(shown.value[active.value]);
  else if (canCreate.value && active.value === shown.value.length) create();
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
