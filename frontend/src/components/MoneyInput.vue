<template>
  <input v-bind="$attrs" type="text" :inputmode="decimals ? 'decimal' : 'numeric'" :value="text" @input="onInput" @change="emit('change', parse(text))">
</template>

<script setup>
// Input nominal rupiah: tampil "Rp 10,000,000" saat diketik, v-model tetap angka (null = kosong).
// decimals > 0 mengizinkan pecahan dengan titik, mis. tarif per detik "Rp 2.5".
import { ref, watch } from 'vue';

defineOptions({ inheritAttrs: false });
const props = defineProps({
  modelValue: { type: [Number, String], default: null },
  decimals: { type: Number, default: 0 }
});
const emit = defineEmits(['update:modelValue', 'change']);

const PREFIX = 'Rp ';
const keep = () => (props.decimals ? /[\d.]/ : /\d/);
// Sisakan angka dan satu titik desimal (maks. `decimals` digit di belakangnya)
const clean = (s) => {
  let t = [...String(s)].filter(c => keep().test(c)).join('');
  const i = t.indexOf('.');
  if (i >= 0) t = t.slice(0, i + 1) + t.slice(i + 1).replace(/\./g, '').slice(0, props.decimals);
  return t;
};
const show = (t) => {
  if (t === '') return '';
  const [whole, frac] = t.split('.');
  return PREFIX + Number(whole || 0).toLocaleString('en-US') + (frac === undefined ? '' : '.' + frac);
};
const parse = (s) => { const t = clean(s); return t === '' || t === '.' ? null : Number(t); };
const toNum = (v) => (v === null || v === undefined || v === '' ? null : Number(v));

// Teks yang sedang diketik ("Rp 2." atau "Rp 2.50") dipertahankan selama angkanya sama dengan v-model
const text = ref('');
watch(() => props.modelValue, (v) => {
  const n = toNum(v);
  if (parse(text.value) !== n) text.value = n === null ? '' : show(clean(props.decimals ? n : Math.round(n)));
}, { immediate: true });

const onInput = (e) => {
  const el = e.target;
  const before = clean(el.value.slice(0, el.selectionStart)).length;
  text.value = el.value = show(clean(el.value));
  // Kursor tetap setelah digit yang sama, bukan loncat ke akhir saat koma bertambah
  let pos = PREFIX.length, seen = 0;
  while (pos < el.value.length && seen < before) if (keep().test(el.value[pos++])) seen++;
  if (el.value) el.setSelectionRange(pos, pos);
  emit('update:modelValue', parse(text.value));
};
</script>
