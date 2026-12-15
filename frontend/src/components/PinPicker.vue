<template>
  <div ref="root">
    <div class="modal-input flex flex-wrap items-center gap-1.5 min-h-[44px] px-2.5 py-2 bg-white/5 border border-white/10 rounded-xl cursor-text focus-within:border-[#D72821]/50 focus-within:ring-4 focus-within:ring-[#D72821]/10 transition-all"
         @click="input.focus()">
      <span v-for="t in modelValue" :key="t" class="inline-flex items-center gap-1 pl-2.5 pr-1 py-0.5 rounded-lg bg-[#D72821]/10 text-[#D72821] text-xs font-bold">
        {{ t }}
        <button type="button" @click.stop="remove(t)" :aria-label="`Remove ${t}`" class="p-0.5 rounded hover:bg-[#D72821] hover:text-white"><X :size="12" /></button>
      </span>
      <input :id="id" ref="input" v-model="query" type="text" role="combobox" :aria-expanded="open" aria-autocomplete="list"
             :aria-controls="`${uid}-list`" :aria-activedescendant="active >= 0 ? `${uid}-${active}` : undefined"
             :placeholder="modelValue.length ? '' : placeholder" autocomplete="off"
             @focus="show" @input="show" @keydown="onKey" @paste="onPaste"
             class="flex-1 min-w-[8rem] bg-transparent text-sm font-bold text-white outline-none placeholder:text-slate-500 placeholder:font-normal">
    </div>

    <Teleport to="body">
      <ul v-if="open" :id="`${uid}-list`" ref="panel" role="listbox" aria-multiselectable="true"
          class="fixed z-[60] max-h-64 overflow-auto p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-xl"
          :style="panelStyle">
        <li v-if="rows.length === 0" class="px-3 py-2 text-xs text-slate-500">No match. Type a PIN or a range like 1010-1050 and press Enter.</li>
        <li v-if="available.length > 1" role="presentation" class="px-1 pb-1">
          <button type="button" @mousedown.prevent="selectAll"
                  class="w-full px-3 py-1.5 text-left text-[10px] font-black uppercase tracking-widest text-[#D72821] rounded-lg hover:bg-[#D72821]/10">
            Select all {{ available.length }} shown
          </button>
        </li>
        <li v-for="(r, i) in rows" :key="r.value" :id="`${uid}-${i}`" role="option" :aria-selected="has(r.value)" :aria-disabled="!!r.disabled"
            @mousedown.prevent="r.disabled || toggle(r.value)" @mousemove="active = i"
            class="flex items-center justify-between gap-3 px-3 py-2 text-xs font-bold rounded-lg"
            :class="[
              r.disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer',
              i === active && !r.disabled ? 'bg-slate-100 dark:bg-white/10' : '',
              has(r.value) ? 'text-[#D72821]' : 'text-slate-700 dark:text-slate-300'
            ]">
          <span class="truncate">{{ r.label }}<span v-if="r.hint" class="ml-2 font-normal text-slate-500">{{ r.hint }}</span></span>
          <Check v-if="has(r.value)" :size="14" class="shrink-0" />
        </li>
      </ul>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue';
import { X, Check } from 'lucide-vue-next';

// modelValue: daftar entri teks ("1001" atau rentang "1010-1050"), format yang sama dengan yang diterima API addPins.
// users: [{ pin, name, department_name }]; PIN milik departemen lain tampil tapi tidak bisa dipilih.
const props = defineProps({
  modelValue: { type: Array, required: true },
  users: { type: Array, default: () => [] },
  exclude: { type: Array, default: () => [] },
  placeholder: { type: String, default: 'Search or type a PIN' },
  id: { type: String, default: undefined }
});
const emit = defineEmits(['update:modelValue']);

const uid = `pp-${Math.random().toString(36).slice(2, 7)}`;
const root = ref(null);
const panel = ref(null);
const input = ref(null);
const open = ref(false);
const active = ref(-1);
const query = ref('');
const panelStyle = ref({});

const has = (v) => props.modelValue.includes(v);
const entryRe = /^\d+(-\d+)?$/;

const rows = computed(() => {
  const q = query.value.trim().toLowerCase();
  const skip = new Set(props.exclude);
  const list = props.users
    .filter(u => u.pin && !skip.has(u.pin) && (q ? true : !u.department_name) && (!q || u.pin.includes(q) || (u.name || '').toLowerCase().includes(q)))
    .map(u => ({ value: u.pin, label: u.pin, hint: [u.name, u.department_name && `already in ${u.department_name}, remove it there first`].filter(Boolean).join(' · '), disabled: !!u.department_name }));
  const typed = query.value.trim();
  // PIN yang belum ada di master users tetap boleh diketik
  if (entryRe.test(typed) && !list.some(r => r.value === typed) && !skip.has(typed)) list.unshift({ value: typed, label: typed, hint: 'add as typed', typed: true });
  return list;
});
const available = computed(() => rows.value.filter(r => !r.disabled && !r.typed && !has(r.value)));

const place = () => {
  const r = root.value.getBoundingClientRect();
  const below = window.innerHeight - r.bottom;
  const style = { left: `${r.left}px`, width: `${r.width}px` };
  if (below < 220 && r.top > below) style.bottom = `${window.innerHeight - r.top + 6}px`; else style.top = `${r.bottom + 6}px`;
  panelStyle.value = style;
};
const show = () => { open.value = true; place(); if (active.value < 0 || active.value >= rows.value.length) active.value = rows.value.findIndex(r => !r.disabled); };

const set = (list) => emit('update:modelValue', list);
const toggle = (v) => set(has(v) ? props.modelValue.filter(x => x !== v) : [...props.modelValue, v]);
const remove = (v) => set(props.modelValue.filter(x => x !== v));
const selectAll = () => { set([...props.modelValue, ...available.value.map(r => r.value)]); query.value = ''; };

// Ketik/paste "1001, 1002 1003" lalu pemisah: tiap entri valid jadi chip
const commitTyped = (text) => {
  const found = text.split(/[\s,;]+/).filter(t => entryRe.test(t) && !has(t));
  if (found.length) set([...props.modelValue, ...new Set(found)]);
  return found.length > 0;
};
const onPaste = (e) => {
  const text = e.clipboardData.getData('text');
  if (/[\s,;]/.test(text.trim()) && commitTyped(text)) e.preventDefault();
};

const onKey = (e) => {
  if (e.key === 'Escape') { open.value = false; return; }
  if (e.key === 'Backspace' && !query.value && props.modelValue.length) { remove(props.modelValue[props.modelValue.length - 1]); return; }
  if (e.key === ',' || e.key === ';' || e.key === ' ') {
    if (commitTyped(query.value)) { e.preventDefault(); query.value = ''; }
    return;
  }
  if (!['ArrowDown', 'ArrowUp', 'Enter'].includes(e.key)) return;
  e.preventDefault();
  if (!open.value) { show(); return; }
  const n = rows.value.length;
  if (e.key === 'Enter') {
    const r = rows.value[active.value];
    if (r && !r.disabled) { toggle(r.value); query.value = ''; }
    return;
  }
  if (!n) return;
  const step = e.key === 'ArrowDown' ? 1 : -1;
  let i = active.value;
  for (let k = 0; k < n; k++) { i = (i + step + n) % n; if (!rows.value[i].disabled) break; }
  active.value = i;
};

const inside = (t) => root.value?.contains(t) || panel.value?.contains(t);
const onDocClick = (e) => { if (open.value && !inside(e.target)) open.value = false; };
const onScroll = (e) => { if (open.value && !(e.target instanceof Node && inside(e.target))) open.value = false; };
onMounted(() => {
  document.addEventListener('mousedown', onDocClick);
  window.addEventListener('scroll', onScroll, true);
  window.addEventListener('resize', onScroll);
});
onBeforeUnmount(() => {
  document.removeEventListener('mousedown', onDocClick);
  window.removeEventListener('scroll', onScroll, true);
  window.removeEventListener('resize', onScroll);
});
watch(active, (i) => { if (open.value) document.getElementById(`${uid}-${i}`)?.scrollIntoView({ block: 'nearest' }); });
watch(query, () => { active.value = rows.value.findIndex(r => !r.disabled); });
</script>
