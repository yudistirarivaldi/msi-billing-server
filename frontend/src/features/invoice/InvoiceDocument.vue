<template>
  <Teleport to="body">
    <div v-if="show" class="invoice-overlay fixed inset-0 z-[100] overflow-auto bg-slate-900/60 p-4 md:p-8">
      <div class="no-print mx-auto mb-4 flex max-w-[210mm] items-center justify-between">
        <button @click="$emit('close')" class="flex items-center gap-2 rounded-xl bg-white/90 px-4 py-2.5 text-xs font-black uppercase tracking-wider text-slate-700 hover:bg-white transition-all">
          <X class="h-4 w-4" /> Close
        </button>
        <button @click="print" :disabled="!doc" class="flex items-center gap-2 rounded-xl bg-[#D72821] px-5 py-2.5 text-xs font-black uppercase tracking-wider text-white shadow-lg shadow-[#D72821]/30 hover:bg-[#b01e19] disabled:opacity-40 disabled:cursor-not-allowed transition-all">
          <Printer class="h-4 w-4" /> Print / Save as PDF
        </button>
      </div>

      <div id="invoice-print" class="invoice-paper mx-auto max-w-[210mm] bg-white p-[15mm] text-slate-900 shadow-2xl">
        <div v-if="isLoading" class="py-24 text-center text-sm text-slate-500">Loading invoice...</div>
        <div v-else-if="error" class="py-24 text-center text-sm text-[#D72821]">{{ error }}</div>
        <template v-else-if="doc">
          <header class="flex items-start justify-between gap-6 border-b-2 border-slate-900 pb-5">
            <div>
              <h1 class="text-3xl font-black tracking-tight text-[#D72821]">INVOICE</h1>
              <p class="mt-1 text-sm text-slate-600">Telephone Usage Charges</p>
            </div>
            <dl class="grid grid-cols-[auto_auto] gap-x-4 gap-y-1 text-right text-xs">
              <dt class="text-slate-500">Invoice No.</dt><dd class="font-bold tabular-nums">{{ invoiceNumber }}</dd>
              <dt class="text-slate-500">Issue Date</dt><dd class="font-bold">{{ issueDate }}</dd>
              <dt class="text-slate-500">Period</dt><dd class="font-bold">{{ periodLabel }}</dd>
            </dl>
          </header>

          <section class="mt-6">
            <p class="text-[10px] font-bold uppercase tracking-widest text-slate-500">Billed to</p>
            <p class="mt-1 text-lg font-black">{{ doc.entity.name }}</p>
            <dl class="mt-1 grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5 text-xs text-slate-700">
              <template v-if="doc.type === 'user'">
                <template v-if="doc.entity.pin"><dt class="text-slate-500">PIN</dt><dd>{{ doc.entity.pin }}</dd></template>
                <template v-else-if="doc.entity.extension"><dt class="text-slate-500">Extension</dt><dd>{{ doc.entity.extension }}</dd></template>
                <template v-if="doc.entity.team"><dt class="text-slate-500">Team</dt><dd>{{ doc.entity.team }}</dd></template>
                <template v-if="doc.entity.department"><dt class="text-slate-500">Department</dt><dd>{{ doc.entity.department }}</dd></template>
              </template>
              <template v-else>
                <template v-if="doc.entity.code"><dt class="text-slate-500">Code</dt><dd>{{ doc.entity.code }}</dd></template>
                <template v-if="doc.entity.pic_name"><dt class="text-slate-500">PIC</dt><dd>{{ doc.entity.pic_name }}</dd></template>
                <template v-if="doc.entity.pic_email"><dt class="text-slate-500">PIC email</dt><dd>{{ doc.entity.pic_email }}</dd></template>
                <template v-if="doc.entity.department"><dt class="text-slate-500">Department</dt><dd>{{ doc.entity.department }}</dd></template>
              </template>
            </dl>
          </section>

          <section class="mt-8">
            <h2 class="mb-2 text-xs font-black uppercase tracking-widest">Summary by Call Type</h2>
            <table class="w-full text-xs">
              <thead>
                <tr class="border-b border-slate-300 text-left text-[10px] uppercase tracking-wider text-slate-500">
                  <th class="py-2">Type</th>
                  <th class="py-2 text-right">Calls</th>
                  <th class="py-2 text-right">Duration (h:m:s)</th>
                  <th class="py-2 text-right">Cost</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="r in doc.byType" :key="r.call_type" class="border-b border-slate-100">
                  <td class="py-1.5">{{ r.call_type }}</td>
                  <td class="py-1.5 text-right tabular-nums">{{ r.total_calls }}</td>
                  <td class="py-1.5 text-right tabular-nums">{{ formatDuration(r.total_duration) }}</td>
                  <td class="py-1.5 text-right tabular-nums">{{ rupiah(r.total_cost) }}</td>
                </tr>
                <tr v-if="doc.byType.length === 0">
                  <td colspan="4" class="py-4 text-center italic text-slate-500">No calls in this period</td>
                </tr>
              </tbody>
              <tfoot>
                <tr class="border-t-2 border-slate-900 font-black">
                  <td class="py-2">Total Due</td>
                  <td class="py-2 text-right tabular-nums">{{ doc.totals.calls }}</td>
                  <td class="py-2 text-right tabular-nums">{{ formatDuration(doc.totals.duration) }}</td>
                  <td class="py-2 text-right text-base tabular-nums text-[#D72821]">{{ rupiah(doc.totals.cost) }}</td>
                </tr>
              </tfoot>
            </table>
          </section>

          <section v-if="doc.budget" class="mt-8">
            <h2 class="mb-2 text-xs font-black uppercase tracking-widest">Budget Summary</h2>
            <table class="w-full text-xs">
              <tbody>
                <tr class="border-b border-slate-100"><td class="py-1.5 text-slate-500">Monthly budget</td><td class="py-1.5 text-right tabular-nums text-slate-500">{{ rupiah(doc.budget.base) }}</td></tr>
                <tr class="border-b border-slate-300"><td class="py-1.5 text-slate-500">Temporary balance given</td><td class="py-1.5 text-right tabular-nums text-slate-500">{{ rupiah(doc.budget.topup) }}<span v-if="doc.budget.topup > doc.budget.topup_used"> ({{ rupiah(doc.budget.topup - doc.budget.topup_used) }} unused, not billed)</span></td></tr>
                <tr class="border-b border-slate-100"><td class="py-1.5">Usage within budget</td><td class="py-1.5 text-right tabular-nums">{{ rupiah(doc.budget.within_budget) }}</td></tr>
                <tr class="border-b border-slate-100 font-bold"><td class="py-1.5">Temporary balance used</td><td class="py-1.5 text-right tabular-nums">{{ rupiah(doc.budget.topup_used) }}</td></tr>
                <tr v-if="doc.budget.over_limit > 0" class="border-b border-slate-100"><td class="py-1.5">Over the limit (calls made before the PINs were limited)</td><td class="py-1.5 text-right tabular-nums">{{ rupiah(doc.budget.over_limit) }}</td></tr>
                <tr v-if="doc.budget.excluded > 0" class="border-b border-slate-100"><td class="py-1.5">Excl. dept PINs (not counted in the budget)</td><td class="py-1.5 text-right tabular-nums">{{ rupiah(doc.budget.excluded) }}</td></tr>
                <tr v-if="doc.budget.no_budget > 0" class="border-b border-slate-100"><td class="py-1.5">Months without a budget</td><td class="py-1.5 text-right tabular-nums">{{ rupiah(doc.budget.no_budget) }}</td></tr>
              </tbody>
              <tfoot>
                <tr class="border-t-2 border-slate-900 font-black">
                  <td class="py-2">Total Due</td>
                  <td class="py-2 text-right tabular-nums text-[#D72821]">{{ rupiah(doc.budget.within_budget + doc.budget.topup_used + doc.budget.over_limit + doc.budget.excluded + doc.budget.no_budget) }}</td>
                </tr>
              </tfoot>
            </table>
          </section>

          <section v-if="doc.quota?.length" class="mt-8">
            <h2 class="mb-2 text-xs font-black uppercase tracking-widest">User Quota Summary</h2>
            <table class="w-full text-xs">
              <thead>
                <tr class="border-b border-slate-300 text-left text-[10px] uppercase tracking-wider text-slate-500">
                  <th class="py-2">Month</th>
                  <th class="py-2 text-right">Monthly quota</th>
                  <th class="py-2 text-right">Counted to quota</th>
                  <th class="py-2 text-right">While Excl. user</th>
                  <th class="py-2 text-right">Over quota</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="q in doc.quota" :key="q.period" class="border-b border-slate-100">
                  <td class="py-1.5">{{ monthName(q.period) }}</td>
                  <td class="py-1.5 text-right tabular-nums">{{ q.quota === null ? 'No quota' : rupiah(q.quota) }}</td>
                  <td class="py-1.5 text-right tabular-nums">{{ rupiah(q.used) }}</td>
                  <td class="py-1.5 text-right tabular-nums">{{ rupiah(q.excluded) }}</td>
                  <td class="py-1.5 text-right tabular-nums" :class="q.over > 0 ? 'font-bold text-[#D72821]' : ''">{{ rupiah(q.over) }}</td>
                </tr>
              </tbody>
            </table>
            <p class="mt-1 text-[10px] text-slate-500">Over quota = calls made before the PIN was limited in CUCM.</p>
          </section>

          <section v-if="doc.topups?.length" class="mt-8">
            <h2 class="mb-2 text-xs font-black uppercase tracking-widest">Temporary Balance Log</h2>
            <table class="w-full text-xs">
              <thead>
                <tr class="border-b border-slate-300 text-left text-[10px] uppercase tracking-wider text-slate-500">
                  <th class="py-2">Date &amp; Time</th>
                  <th class="py-2">Note</th>
                  <th class="py-2">Given by</th>
                  <th class="py-2">Valid until</th>
                  <th class="py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(t, i) in doc.topups" :key="i" class="border-b border-slate-100">
                  <td class="py-1.5 tabular-nums">{{ new Date(t.created_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) }}</td>
                  <td class="py-1.5">{{ t.note || '-' }}</td>
                  <td class="py-1.5 font-bold">{{ t.created_by || '-' }}</td>
                  <td class="py-1.5 tabular-nums">{{ t.expires_at ? new Date(t.expires_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : 'End of month' }}<span v-if="t.used_amount !== null" class="block text-[10px] text-slate-500">expired · used {{ rupiah(t.used_amount) }}</span></td>
                  <td class="py-1.5 text-right tabular-nums">{{ rupiah(t.amount) }}</td>
                </tr>
              </tbody>
            </table>
          </section>

          <section v-if="doc.members" class="mt-8">
            <h2 class="mb-2 text-xs font-black uppercase tracking-widest">Details by User</h2>
            <table class="w-full text-xs">
              <thead>
                <tr class="border-b border-slate-300 text-left text-[10px] uppercase tracking-wider text-slate-500">
                  <th class="py-2 w-8">#</th>
                  <th class="py-2">Name</th>
                  <th class="py-2">PIN / Ext</th>
                  <th class="py-2 text-right">Calls</th>
                  <th class="py-2 text-right">Duration (h:m:s)</th>
                  <th class="py-2 text-right">Quota</th>
                  <th class="py-2 text-right">Over quota</th>
                  <th class="py-2 text-right">Cost</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(m, i) in doc.members" :key="i" class="border-b border-slate-100">
                  <td class="py-1.5 tabular-nums text-slate-500">{{ i + 1 }}</td>
                  <td class="py-1.5">{{ m.name || 'Unregistered' }}</td>
                  <!-- PIN anggota disamarkan: dokumen departemen dibagikan ke PIC -->
                  <td class="py-1.5 tabular-nums">{{ callerOf(m) }}</td>
                  <td class="py-1.5 text-right tabular-nums">{{ m.total_calls }}</td>
                  <td class="py-1.5 text-right tabular-nums">{{ formatDuration(m.total_duration) }}</td>
                  <td class="py-1.5 text-right tabular-nums">{{ m.quota === null ? '-' : rupiah(m.quota) }}</td>
                  <td class="py-1.5 text-right tabular-nums" :class="m.over_quota > 0 ? 'font-bold text-[#D72821]' : ''">{{ m.quota === null ? '-' : rupiah(m.over_quota) }}</td>
                  <td class="py-1.5 text-right tabular-nums">{{ rupiah(m.total_cost) }}</td>
                </tr>
              </tbody>
            </table>
          </section>


          <!-- Rincian panggilan: satu bagian per kategori (call type), urutan sama dengan ringkasan -->
          <section v-for="g in callGroups" :key="g.type" class="mt-8">
            <div class="mb-2 flex items-baseline justify-between gap-4">
              <h2 class="text-xs font-black uppercase tracking-widest">Call Details · {{ g.type }}</h2>
              <p class="text-[11px] text-slate-500 tabular-nums">{{ g.calls.length }} calls · {{ formatDuration(g.duration) }} · <span class="font-bold text-slate-900">{{ rupiah(g.cost) }}</span></p>
            </div>
            <table class="w-full text-[11px]">
              <thead>
                <tr class="border-b border-slate-300 text-left text-[10px] uppercase tracking-wider text-slate-500">
                  <th class="py-2 w-8">#</th>
                  <th class="py-2">Date &amp; Time</th>
                  <th v-if="doc.type === 'dept'" class="py-2">User</th>
                  <th class="py-2">Destination</th>
                  <th class="py-2 text-right">Duration (h:m:s)</th>
                  <th class="py-2 text-right">Cost</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(c, i) in g.calls" :key="i" class="border-b border-slate-100">
                  <td class="py-1 tabular-nums text-slate-500">{{ i + 1 }}</td>
                  <td class="py-1 tabular-nums whitespace-nowrap">{{ formatDateTime(c.normalized_time) }}</td>
                  <td v-if="doc.type === 'dept'" class="py-1">{{ c.name || 'Unregistered' }} <span class="tabular-nums text-slate-500">{{ callerOf(c) }}</span></td>
                  <td class="py-1 tabular-nums">{{ c.destination_number }}</td>
                  <td class="py-1 text-right tabular-nums">{{ formatDuration(c.duration) }}</td>
                  <td class="py-1 text-right tabular-nums">{{ rupiah(c.cost) }}</td>
                </tr>
              </tbody>
              <tfoot>
                <tr class="border-t-2 border-slate-900 font-bold">
                  <td :colspan="doc.type === 'dept' ? 4 : 3" class="py-1.5">Subtotal {{ g.type }}</td>
                  <td class="py-1.5 text-right tabular-nums">{{ formatDuration(g.duration) }}</td>
                  <td class="py-1.5 text-right tabular-nums">{{ rupiah(g.cost) }}</td>
                </tr>
              </tfoot>
            </table>
          </section>

          <footer class="mt-10 border-t border-slate-200 pt-3 text-[10px] text-slate-500">
            This document was generated automatically by the billing system on {{ issueDate }}. Charges are calculated from Cisco CUCM CDR records using the call type rates, or the department's custom rates where set.
          </footer>
        </template>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, computed, watch } from 'vue';
import { X, Printer } from 'lucide-vue-next';
import axios from '../../utils/axios';
import { store } from '../../store/billingStore';

const props = defineProps({
  show: { type: Boolean, default: false },
  type: { type: String, default: 'user' },
  id: { type: String, default: '' }
});
defineEmits(['close']);

const doc = ref(null);
const isLoading = ref(false);
const error = ref('');

const fetchDetail = async () => {
  doc.value = null;
  error.value = '';
  isLoading.value = true;
  try {
    const res = await axios.get('/reports/invoice-detail', {
      params: { type: props.type, id: props.id, startMonth: store.startMonth, startYear: store.startYear, endMonth: store.endMonth, endYear: store.endYear }
    });
    doc.value = res.data.data;
  } catch (err) {
    error.value = err.response?.data?.message || 'Failed to load invoice';
  } finally {
    isLoading.value = false;
  }
};

watch(() => props.show, (v) => { if (v) fetchDetail(); }, { immediate: true });

const pad = (n) => String(n).padStart(2, '0');
const typeCode = { user: 'U', dept: 'D' };

// Belum ada tabel invoice: nomor dibentuk dari jenis, periode, dan kode penerima sehingga selalu sama untuk periode yang sama.
const invoiceNumber = computed(() => {
  if (!doc.value) return '';
  const code = doc.value.entity.code || doc.value.entity.pin || doc.value.entity.extension || 'NA';
  return `INV/${typeCode[doc.value.type]}/${store.startYear}${pad(store.startMonth)}-${store.endYear}${pad(store.endMonth)}/${code}`;
});

const issueDate = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' });

const periodLabel = computed(() => {
  const fmt = (m, y) => new Date(y, m - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  const a = fmt(store.startMonth, store.startYear);
  const b = fmt(store.endMonth, store.endYear);
  return a === b ? a : `${a} - ${b}`;
});

const rupiah = (n) => `Rp ${parseFloat(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
const formatDuration = (sec) => {
  const s = parseInt(sec) || 0;
  return `${Math.floor(s / 3600)}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
};
const formatDateTime = (iso) => iso
  ? new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
  : '-';

const monthName = (period) => new Date(`${period}-01T00:00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

const callerOf = (m) => (m.pin ? `PIN ${m.pin}` : `Ext ${m.caller_extension || '-'}`);
// Rincian panggilan (invoice user: lines, departemen: details) per kategori, urutan sama dengan ringkasan (biaya terbesar dulu)
const callGroups = computed(() => {
  const d = doc.value?.lines || doc.value?.details;
  if (!d?.length) return [];
  return doc.value.byType.map((t) => {
    const calls = d.filter(c => c.call_type === t.call_type);
    return { type: t.call_type || 'Unknown', calls, duration: calls.reduce((n, c) => n + (c.duration || 0), 0), cost: calls.reduce((n, c) => n + parseFloat(c.cost || 0), 0) };
  }).filter(g => g.calls.length);
});

// Nama file "Save as PDF" diambil browser dari judul halaman: Invoice - <penerima> - <periode> - <tanggal cetak>
const pdfName = computed(() => {
  if (!doc.value) return 'Invoice';
  const today = new Date();
  return `Invoice - ${doc.value.entity.name} - ${periodLabel.value} - ${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`
    .replace(/[\\/:*?"<>|]/g, '-');
});

const print = () => {
  const title = document.title;
  document.title = pdfName.value;
  window.addEventListener('afterprint', () => { document.title = title; }, { once: true });
  window.print();
};
</script>

<style>
@page { size: A4; margin: 12mm; }

@media print {
  /* Sembunyikan seluruh aplikasi; invoice di-teleport ke body sehingga tetap tercetak tanpa halaman kosong. */
  #app, .no-print { display: none !important; }
  html, body { background: #fff !important; height: auto !important; overflow: visible !important; }
  .invoice-overlay { position: static !important; padding: 0 !important; overflow: visible !important; background: #fff !important; }
  .invoice-paper { max-width: none !important; padding: 0 !important; box-shadow: none !important; }
  .invoice-paper thead { display: table-header-group; }
  .invoice-paper tr, .invoice-paper section > h2 { break-inside: avoid; }
}
</style>
