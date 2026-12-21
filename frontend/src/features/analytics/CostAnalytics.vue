<template>
  <div class="space-y-8 animate-fade-in">
    <!-- Header Section -->
    <div class="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6 mb-6">
      <h2 class="text-2xl font-black text-slate-900 dark:text-white tracking-tight"></h2>
      
      <div class="flex flex-col items-start lg:items-end gap-2">
      <!-- Period Filter: bulan (rentang), minggu (Senin-Minggu) atau hari -->
      <div class="glass p-1.5 rounded-2xl flex flex-wrap items-center gap-2 relative z-30 shadow-sm border border-[#D72821]/10">
        <div class="flex gap-1 p-1" role="group" aria-label="Period type">
          <button v-for="m in periodModes" :key="m.value" type="button" @click="setMode(m.value)" :aria-pressed="mode === m.value"
                  class="px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-colors"
                  :class="mode === m.value ? 'bg-[#D72821] text-white' : 'text-slate-500 hover:text-[#D72821]'">{{ m.label }}</button>
        </div>
        <div v-if="mode !== 'month'" class="flex items-center gap-2 px-3 py-1 border-l border-slate-200 dark:border-white/10">
          <button type="button" @click="shift(-1)" :aria-label="`Previous ${mode}`" class="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"><ChevronLeftIcon class="w-4 h-4" /></button>
          <input v-model="day" type="date" required :aria-label="mode === 'week' ? 'A day in the week' : 'Day'"
                 class="bg-transparent text-xs font-black text-[#D72821] outline-none focus-visible:ring-2 focus-visible:ring-[#D72821]/30 rounded-md">
          <button type="button" @click="shift(1)" :aria-label="`Next ${mode}`" class="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"><ChevronRightIcon class="w-4 h-4" /></button>
          <span v-if="mode === 'week'" class="text-[11px] font-bold text-slate-500 tabular-nums whitespace-nowrap">{{ rangeLabel }}</span>
        </div>
        <template v-else>
        <div class="flex items-center gap-2 px-3 border-x border-slate-200 dark:border-white/10 py-1">
          <span class="text-[10px] font-black text-slate-600 dark:text-slate-400 uppercase tracking-tighter mr-1">From</span>
          <BaseSelect inline :modelValue="store.startMonth" @update:modelValue="v => store.setStartMonth(v)" :options="monthOptions" aria-label="startMonth" />
          <BaseSelect inline :modelValue="store.startYear" @update:modelValue="v => store.setStartYear(v)" :options="yearOptions" aria-label="startYear" />
        </div>

        <div class="flex items-center gap-2 px-3 py-1">
          <span class="text-[10px] font-black text-slate-600 dark:text-slate-400 uppercase tracking-tighter mr-1">To</span>
          <BaseSelect inline :modelValue="store.endMonth" @update:modelValue="v => store.setEndMonth(v)" :options="monthOptions" aria-label="endMonth" />
          <BaseSelect inline :modelValue="store.endYear" @update:modelValue="v => store.setEndYear(v)" :options="yearOptions" aria-label="endYear" />
        </div>
        </template>
      </div>
      <p v-if="prevRange" class="px-2 text-[11px] text-slate-500 lg:text-right">Changes compare with {{ prevLabel }}<template v-if="prevRange.partial">, the same number of days because this period is still running</template>.</p>
      </div>
    </div>


    <!-- Main KPIs -->
    <div class="grid grid-cols-1 md:grid-cols-4 gap-6">
      <div v-for="kpi in kpiData" :key="kpi.label" class="stat-card glass p-6 rounded-[2rem] border-l-4 border-l-[#D72821] transition-all hover:translate-y-[-4px]">
        <p class="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{{ kpi.label }}</p>
        <h3 class="text-2xl font-black mt-2 text-[#D72821] tabular-nums">{{ kpi.value }}</h3>
        <p v-if="kpi.change" class="mt-1 text-[11px] font-bold tabular-nums" :class="kpi.change.cls">{{ kpi.change.text }} <span class="font-semibold text-slate-500">vs {{ kpi.was }}</span></p>
        <p v-else-if="kpi.was" class="mt-1 text-[11px] font-semibold text-slate-500">was {{ kpi.was }}</p>
      </div>
    </div>

    <!-- Biaya per jam/hari/bulan, bertumpuk per tipe; garis putus-putus = periode sebelumnya pada posisi yang sama -->
    <div class="glass rounded-[3rem] p-8 border border-white/5 shadow-2xl">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h3 class="text-xl font-black text-[#D72821] tracking-tight">Cost over time</h3>
          <p class="mt-1 text-xs text-slate-500">Cost per {{ chart.unit }} by call type, WIB.<template v-if="chart.hasPrev"> The dashed line is the previous period at the same position.</template></p>
        </div>
        <div class="flex flex-wrap gap-x-4 gap-y-1 text-[10px] font-semibold text-slate-500">
          <span v-for="t in chart.types" :key="t" class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-sm" :style="{ background: typeColor(t) }"></span>{{ t }}</span>
          <span v-if="chart.hasPrev" class="inline-flex items-center gap-1.5"><span class="w-4 border-t-2 border-dashed border-slate-500"></span>Previous period</span>
        </div>
      </div>
      <p v-if="!chart.total && !chart.hasPrev" class="py-16 text-center text-xs italic text-slate-500">No cost in this period</p>
      <template v-else>
        <div class="mt-6 flex gap-3 h-64">
          <div class="relative w-14 shrink-0">
            <span v-for="t in chart.ticks" :key="t" class="absolute right-0 translate-y-1/2 text-[10px] font-semibold text-slate-500 tabular-nums" :style="{ bottom: `${(t / chart.max) * 100}%` }">{{ compactRp(t) }}</span>
          </div>
          <div class="relative flex-1 min-w-0" role="img" :aria-label="chart.summary" @mouseleave="hoverSlot = null">
            <div v-for="t in chart.ticks" :key="'g' + t" class="absolute inset-x-0 border-t" :class="t === 0 ? 'border-slate-300 dark:border-white/20' : 'border-slate-100 dark:border-white/5'" :style="{ bottom: `${(t / chart.max) * 100}%` }"></div>
            <div class="absolute inset-0 flex items-stretch gap-0.5">
              <div v-for="(sl, i) in chart.slots" :key="sl.key" class="relative flex-1 flex flex-col-reverse" :class="hoverSlot === i ? 'bg-slate-100 dark:bg-white/5' : ''" @mouseenter="hoverSlot = i">
                <div v-for="g in sl.segs" :key="g.type" class="w-full border-t-2 border-white dark:border-slate-900 last:rounded-t-[4px]" :style="{ height: `${(g.cost / chart.max) * 100}%`, background: typeColor(g.type) }"></div>
              </div>
            </div>
            <svg v-if="chart.hasPrev" class="absolute inset-0 w-full h-full overflow-visible pointer-events-none" :viewBox="`0 0 ${chart.slots.length} 100`" preserveAspectRatio="none" aria-hidden="true">
              <polyline :points="chart.prevLine" fill="none" stroke="#64748b" stroke-width="2" stroke-dasharray="5 4" vector-effect="non-scaling-stroke" stroke-linejoin="round" />
            </svg>
            <div v-if="hoverSlot !== null && chart.slots[hoverSlot]" class="absolute top-0 z-10 whitespace-nowrap rounded-xl bg-slate-900 px-3 py-2 text-[11px] text-white shadow-lg tabular-nums pointer-events-none"
                 :class="hoverSlot > chart.slots.length / 2 ? '-translate-x-full -ml-2' : 'ml-2'" :style="{ left: `${((hoverSlot + (hoverSlot > chart.slots.length / 2 ? 0 : 1)) / chart.slots.length) * 100}%` }">
              <p class="font-bold">{{ chart.slots[hoverSlot].full }}</p>
              <p>Total Rp {{ chart.slots[hoverSlot].total.toLocaleString() }}</p>
              <p v-for="g in [...chart.slots[hoverSlot].segs].reverse()" :key="g.type" class="flex items-center gap-1.5"><span class="w-2 h-2 rounded-sm" :style="{ background: typeColor(g.type) }"></span>{{ g.type }} Rp {{ g.cost.toLocaleString() }}</p>
              <p v-if="chart.slots[hoverSlot].prev !== null" class="mt-1 text-slate-300">Previous period Rp {{ chart.slots[hoverSlot].prev.toLocaleString() }}</p>
            </div>
          </div>
        </div>
        <div class="relative h-4 mt-2 ml-[68px]">
          <span v-for="i in chart.tickIdx" :key="i" class="absolute -translate-x-1/2 whitespace-nowrap text-[10px] font-semibold text-slate-500 tabular-nums" :style="{ left: `${((i + 0.5) / chart.slots.length) * 100}%` }">{{ chart.slots[i].short }}</span>
        </div>
      </template>
    </div>

    <!-- Biaya yang tidak dihentikan budget departemen -->
    <div class="glass rounded-[3rem] p-8 border border-white/5 shadow-2xl">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h3 class="text-xl font-black text-[#D72821] tracking-tight">Outside budget control</h3>
          <p class="mt-1 text-xs text-slate-500">Cost that no department budget stops. Within budget and temp. balance used are the controlled part.</p>
        </div>
        <div class="text-right">
          <p class="text-2xl font-black text-[#D72821] tabular-nums">Rp {{ control.outside.toLocaleString() }}</p>
          <p class="text-[11px] font-bold text-slate-500 tabular-nums">{{ control.pct(control.outside) }}% of Rp {{ control.total.toLocaleString() }}</p>
        </div>
      </div>
      <div class="mt-6 flex h-4 gap-0.5 rounded-full overflow-hidden bg-slate-100 dark:bg-white/5" role="img"
           :aria-label="control.parts.map(p => `${p.label} Rp ${p.value.toLocaleString()}`).join(', ')">
        <div v-for="p in control.parts.filter(p => p.value > 0)" :key="p.key" :class="p.color" :style="{ width: `${control.pct(p.value, 1)}%` }" :title="`${p.label}: Rp ${p.value.toLocaleString()}`"></div>
      </div>
      <ul class="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-3">
        <li v-for="p in control.parts" :key="p.key" class="flex items-start gap-2.5">
          <span class="mt-1 w-2.5 h-2.5 rounded-full shrink-0" :class="p.color"></span>
          <div class="min-w-0 flex-1">
            <div class="flex justify-between gap-3 text-xs">
              <span class="font-bold text-slate-800 dark:text-slate-200">{{ p.label }}</span>
              <span class="font-black tabular-nums" :class="!p.inside && p.value ? 'text-[#D72821]' : 'text-slate-700 dark:text-slate-300'">Rp {{ p.value.toLocaleString() }}</span>
            </div>
            <p class="text-[10px] text-slate-500">{{ p.inside ? 'Controlled' : 'Outside budget' }} · {{ control.pct(p.value) }}%<template v-if="p.hint"> · {{ p.hint }}</template></p>
          </div>
        </li>
      </ul>
      <p v-if="mode !== 'month'" class="mt-4 text-[11px] text-slate-500">The budget is monthly, so Week and Day cannot split cost into within budget and over the limit. Use Month for that split.</p>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-3 gap-8">
      <!-- Breakdown Section -->
      <div class="lg:col-span-2 glass rounded-[3rem] p-8 overflow-hidden flex flex-col border border-white/5 shadow-2xl">
        <div class="flex items-center gap-4 mb-10">
          <h3 class="text-xl font-black text-[#D72821] tracking-tight">Cost Breakdown</h3>
          <span v-if="prevRange" class="ml-auto inline-flex items-center gap-1.5 text-[10px] font-semibold text-slate-500"><span class="w-0.5 h-3 bg-slate-800 dark:bg-white"></span>Previous period</span>
        </div>

        <div class="space-y-10 flex-1 px-2">
          <div v-for="item in summary" :key="item.call_type" class="group">
            <div class="flex justify-between items-end mb-3">
              <div>
                <p class="text-[13px] font-black text-[#D72821] uppercase tracking-wider mb-1">{{ item.call_type }}</p>
                <p class="text-[10px] font-bold text-slate-500 uppercase tracking-tighter">{{ item.total_calls }} calls • {{ formatDuration(item.total_duration) }}</p>
              </div>
              <div class="text-right">
                <p class="text-sm font-black text-[#D72821] tabular-nums">Rp {{ parseFloat(item.total_cost).toLocaleString() }}</p>
                <p class="text-[10px] font-bold text-slate-600 dark:text-slate-400 italic">{{ getPercent(item.total_cost) }}% of period</p>
                <p v-if="typeChange(item)" class="text-[10px] font-bold tabular-nums" :class="typeChange(item).cls">{{ typeChange(item).text }} <span class="font-semibold text-slate-500">vs prev</span></p>
              </div>
            </div>
            
            <!-- PREMIUM PROGRESS BAR -->
            <div class="relative h-3 bg-slate-100 dark:bg-white/[0.03] rounded-full overflow-hidden shadow-inner border border-white/5">
              <div 
                class="absolute inset-y-0 left-0 bg-gradient-to-r from-[#D72821] to-[#ff4d4d] rounded-full transition-all duration-1000 ease-out flex items-center justify-end"
                :style="{ width: getPercent(item.total_cost) + '%' }"
              >
                <!-- Animated Shine -->
                <div class="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent shine-animation"></div>
                <!-- End Pointer Glow -->
                <div class="w-1.5 h-1.5 bg-white rounded-full mr-1 shadow-[0_0_10px_#fff]"></div>
              </div>
              <div v-if="prevTypeCost(item)" class="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-slate-800 dark:bg-white" :style="{ left: `${Math.min(99.5, (prevTypeCost(item) / (totalMonthlyCost || 1)) * 100)}%` }" :title="`Previous period Rp ${prevTypeCost(item).toLocaleString()}`"></div>
            </div>
          </div>

          <div v-if="summary.length === 0" class="h-full flex flex-col items-center justify-center text-slate-500 py-20">
            <p class="text-xs italic">No breakdown data available for this period</p>
          </div>
        </div>
      </div>

      <!-- Top Spenders Section -->
      <div class="glass rounded-[3rem] p-8 border border-white/5 shadow-2xl">
        <div class="flex items-center gap-4 mb-10">
          <div>
            <h4 class="text-xl font-black text-[#D72821] tracking-tight">Top Spenders</h4>
            <p class="text-[10px] text-[#D72821] font-black uppercase tracking-widest mt-0.5">Highest usage individuals</p>
          </div>
        </div>

        <div class="space-y-4">
          <!-- Setiap baris top spender dapat diklik untuk memunculkan modal rincian panggilan dengan range tanggal terfilter -->
          <div v-for="(user, i) in topCallers" :key="i" 
            @click="openSpenderModal(user)"
            class="flex items-center justify-between p-4 bg-white/5 rounded-[2rem] border border-white/5 hover:border-[#D72821] hover:scale-[1.02] active:scale-[0.98] cursor-pointer transition-all group"
          >
            <div class="flex items-center gap-4 min-w-0">
              <div class="w-10 h-10 shrink-0 rounded-2xl bg-[#D72821]/10 flex items-center justify-center text-xs font-black text-[#B91D18] group-hover:bg-[#D72821] group-hover:text-white transition-all shadow-inner">
                {{ spenderName(user).substring(0, 1).toUpperCase() }}
              </div>
              <div class="min-w-0">
                <p class="text-xs font-black text-[#D72821] truncate">{{ spenderName(user) }}</p>
                <p class="text-[9px] text-slate-500 font-black uppercase tracking-tighter">{{ user.department || 'No department' }} • {{ user.total_calls }} calls</p>
              </div>
            </div>
            <div class="text-right shrink-0">
              <p class="text-xs font-black text-[#D72821] tabular-nums">Rp {{ parseFloat(user.total_cost).toLocaleString() }}</p>
              <p class="text-[9px] text-slate-600 dark:text-slate-400 font-bold uppercase tracking-widest">{{ Math.floor(user.total_duration / 60) }} min</p>
            </div>
          </div>
          
          <div v-if="topCallers.length === 0" class="py-20 text-center space-y-4">
            <p class="text-slate-500 text-xs italic">No top caller records found</p>
          </div>
        </div>
      </div>
    </div>

    <!-- Kapan biaya terjadi: hari x jam (WIB), warna makin gelap makin mahal -->
    <div v-if="mode !== 'day'" class="glass rounded-[3rem] p-8 border border-white/5 shadow-2xl">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h3 class="text-xl font-black text-[#D72821] tracking-tight">When the cost happens</h3>
          <p class="mt-1 text-xs text-slate-500">Cost by weekday and hour, WIB. Darker is more expensive.</p>
        </div>
        <div class="text-right">
          <p class="text-2xl font-black text-[#D72821] tabular-nums">Rp {{ heat.offHours.toLocaleString() }}</p>
          <p class="text-[11px] font-bold text-slate-500 tabular-nums">{{ heat.total ? Math.round((heat.offHours / heat.total) * 100) : 0 }}% outside Mon–Fri 08:00–17:00</p>
        </div>
      </div>
      <p class="mt-5 h-4 text-[11px] font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
        <template v-if="hoverCell">{{ heat.days[hoverCell.d] }} {{ pad(hoverCell.h) }}:00–{{ pad(hoverCell.h + 1) }}:00 · Rp {{ heat.cells[hoverCell.d][hoverCell.h].cost.toLocaleString() }} · {{ heat.cells[hoverCell.d][hoverCell.h].calls }} calls</template>
        <span v-else class="font-normal text-slate-500">Point at a cell for its cost.</span>
      </p>
      <div class="mt-2 overflow-x-auto">
        <div class="min-w-[36rem] grid gap-0.5" style="grid-template-columns: 2.5rem repeat(24, minmax(0, 1fr))" role="img" :aria-label="`Cost by weekday and hour. Rp ${heat.offHours.toLocaleString()} outside Monday to Friday 08:00 to 17:00.`" @mouseleave="hoverCell = null">
          <template v-for="(row, d) in heat.cells" :key="d">
            <span class="pr-2 text-right text-[10px] font-semibold text-slate-500 leading-6">{{ heat.days[d] }}</span>
            <div v-for="(c, h) in row" :key="h" class="h-6 rounded-[3px]" :class="[c.cost ? '' : 'bg-slate-100 dark:bg-white/5', hoverCell && hoverCell.d === d && hoverCell.h === h ? 'ring-2 ring-slate-900 dark:ring-white' : '']"
                 :style="c.cost ? { background: `rgba(215, 40, 33, ${0.15 + 0.85 * (c.cost / heat.max)})` } : null" @mouseenter="hoverCell = { d, h }"></div>
          </template>
          <span></span>
          <span v-for="h in 24" :key="'h' + h" class="text-center text-[9px] font-semibold text-slate-500 tabular-nums">{{ (h - 1) % 3 === 0 ? pad(h - 1) : '' }}</span>
        </div>
      </div>
      <div class="mt-3 flex items-center justify-end gap-1.5 text-[10px] font-semibold text-slate-500">
        <span>Rp 0</span>
        <span v-for="a in [0.15, 0.36, 0.58, 0.79, 1]" :key="a" class="w-5 h-3 rounded-[3px]" :style="{ background: `rgba(215, 40, 33, ${a})` }"></span>
        <span class="tabular-nums">Rp {{ heat.max.toLocaleString() }}</span>
      </div>
    </div>

    <!-- Penyebab biaya: tujuan dengan total terbesar dan panggilan satuan termahal -->
    <div class="grid grid-cols-1 2xl:grid-cols-2 gap-8">
      <div class="glass rounded-[3rem] p-8 border border-white/5 shadow-2xl min-w-0">
        <h3 class="text-xl font-black text-[#D72821] tracking-tight">Top destinations</h3>
        <p class="mt-1 mb-5 text-xs text-slate-500">Numbers with the highest total cost in the period. Free calls are left out.</p>
        <div class="overflow-x-auto">
          <table class="w-full min-w-[34rem] text-left text-sm">
            <thead class="bg-slate-50 dark:bg-white/[0.02] text-[10px] text-slate-600 dark:text-slate-400 uppercase tracking-widest">
              <tr><th class="p-3 w-8">#</th><th class="p-3">Destination</th><th class="p-3 text-right">Calls</th><th class="p-3">Called by</th><th class="p-3 text-right">Cost</th></tr>
            </thead>
            <tbody class="divide-y divide-slate-200 dark:divide-white/5">
              <tr v-for="(d, i) in drivers.destinations" :key="d.destination || i">
                <td class="p-3 text-[11px] text-slate-500 tabular-nums">{{ i + 1 }}</td>
                <td class="p-3">
                  <p class="text-xs font-bold text-slate-800 dark:text-slate-200 tabular-nums">{{ d.destination || '-' }}</p>
                  <p class="text-[10px] text-slate-500">{{ d.call_type }}</p>
                </td>
                <td class="p-3 text-xs text-right tabular-nums text-slate-700 dark:text-slate-300">{{ d.total_calls }}<span class="block text-[10px] text-slate-500">{{ formatDuration(parseInt(d.total_duration, 10) || 0) }}</span></td>
                <td class="p-3 text-xs text-slate-700 dark:text-slate-300">{{ d.callers.slice(0, 2).join(', ') }}<span v-if="d.callers.length > 2" class="text-slate-500"> +{{ d.callers.length - 2 }}</span></td>
                <td class="p-3 text-xs text-right tabular-nums font-black text-[#D72821]">Rp {{ parseFloat(d.total_cost).toLocaleString() }}<span class="block text-[10px] font-semibold text-slate-500">{{ getPercent(d.total_cost) }}% of period</span>
                  <div class="mt-1 ml-auto w-28 h-1.5 rounded-full bg-slate-100 dark:bg-white/5"><div class="h-full rounded-full bg-[#D72821]" :style="{ width: `${(parseFloat(d.total_cost) / (parseFloat(drivers.destinations[0].total_cost) || 1)) * 100}%` }"></div></div>
                </td>
              </tr>
              <tr v-if="drivers.destinations.length === 0"><td colspan="5" class="p-10 text-center text-xs italic text-slate-500">No paid calls in this period</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="glass rounded-[3rem] p-8 border border-white/5 shadow-2xl min-w-0">
        <h3 class="text-xl font-black text-[#D72821] tracking-tight">Priciest calls</h3>
        <p class="mt-1 mb-5 text-xs text-slate-500">Single calls with the highest cost. Times are WIB.</p>
        <div class="overflow-x-auto">
          <table class="w-full min-w-[34rem] text-left text-sm">
            <thead class="bg-slate-50 dark:bg-white/[0.02] text-[10px] text-slate-600 dark:text-slate-400 uppercase tracking-widest">
              <tr><th class="p-3">Time</th><th class="p-3">Caller</th><th class="p-3">Destination</th><th class="p-3 text-right">Duration</th><th class="p-3 text-right">Cost</th></tr>
            </thead>
            <tbody class="divide-y divide-slate-200 dark:divide-white/5">
              <tr v-for="c in drivers.calls" :key="c.id">
                <td class="p-3 text-[11px] text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">{{ callTime(c.normalized_time) }}</td>
                <td class="p-3">
                  <p class="text-xs font-bold text-slate-800 dark:text-slate-200">{{ c.caller }}</p>
                  <p class="text-[10px] text-slate-500">{{ c.department || 'No department' }}<template v-if="c.is_excluded"> · Excl. dept</template></p>
                </td>
                <td class="p-3">
                  <p class="text-xs text-slate-700 dark:text-slate-300 tabular-nums">{{ c.destination || '-' }}</p>
                  <p class="text-[10px] text-slate-500">{{ c.call_type }}</p>
                </td>
                <td class="p-3 text-xs text-right tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">{{ formatDuration(c.duration) }}</td>
                <td class="p-3 text-xs text-right tabular-nums font-black text-[#D72821] whitespace-nowrap">Rp {{ parseFloat(c.cost).toLocaleString() }}</td>
              </tr>
              <tr v-if="drivers.calls.length === 0"><td colspan="5" class="p-10 text-center text-xs italic text-slate-500">No paid calls in this period</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- Biaya per departemen: sama dengan Invoice Per Department, dipecah menurut budget -->
    <div class="glass rounded-[3rem] p-8 border border-white/5 shadow-2xl">
      <div class="mb-6">
        <h3 class="text-xl font-black text-[#D72821] tracking-tight">Cost by Department</h3>
        <p class="mt-1 text-xs text-slate-500">All calls in the period. The bar shows each department's cost, coloured as in Outside budget control. Temp. balance used and over the limit come from each month's budget; Excl. dept PINs do not use the budget.<template v-if="mode !== 'month'"> Budget columns are shown for the Month filter only.</template></p>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full min-w-[46rem] text-left text-sm">
          <thead class="bg-slate-50 dark:bg-white/[0.02] text-[10px] text-slate-600 dark:text-slate-400 uppercase tracking-widest">
            <tr>
              <th class="p-4">Department</th>
              <th class="p-4 text-right">Cost</th>
              <th v-if="prevRange" class="p-4 text-right">vs prev</th>
              <th class="p-4 text-right">Budget</th>
              <th class="p-4 text-right">Temp. balance used</th>
              <th class="p-4 text-right">Over limit</th>
              <th class="p-4 text-right">Excl. dept PINs</th>
              <th class="p-4 text-right" title="Usage counted in the budget, against budget + temporary balance">Budget used</th>
              <th class="p-4 w-48">Share and make-up</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200 dark:divide-white/5 whitespace-nowrap">
            <tr v-for="d in deptCosts" :key="d.department_id || 'none'">
              <td class="p-4 text-xs font-bold text-slate-800 dark:text-slate-200">{{ d.department || 'No department' }}</td>
              <td class="p-4 text-xs text-right tabular-nums font-black text-[#D72821]">Rp {{ parseFloat(d.total_cost).toLocaleString() }}</td>
              <td v-if="prevRange" class="p-4 text-xs text-right tabular-nums font-bold whitespace-nowrap" :class="deptChange(d)?.cls" :title="`Previous period Rp ${prevDeptCost(d).toLocaleString()}`">{{ deptChange(d)?.text || '-' }}</td>
              <td class="p-4 text-xs text-right tabular-nums">{{ d.budget ? `Rp ${d.budget.base.toLocaleString()}` : '-' }}</td>
              <td class="p-4 text-xs text-right tabular-nums">{{ d.budget ? `Rp ${d.budget.topup_used.toLocaleString()}` : '-' }}</td>
              <td class="p-4 text-xs text-right tabular-nums" :class="d.budget?.over_limit ? 'font-bold text-[#D72821]' : ''">{{ d.budget ? `Rp ${d.budget.over_limit.toLocaleString()}` : '-' }}</td>
              <td class="p-4 text-xs text-right tabular-nums">{{ d.budget ? `Rp ${d.budget.excluded.toLocaleString()}` : '-' }}</td>
              <td class="p-4 text-xs text-right tabular-nums font-bold" :class="budgetUsed(d) >= 100 ? 'text-[#D72821]' : budgetUsed(d) >= 80 ? 'text-amber-700 dark:text-amber-400' : 'text-slate-700 dark:text-slate-300'">{{ budgetUsed(d) === null ? '-' : `${budgetUsed(d)}%` }}</td>
              <td class="p-4">
                <div class="flex items-center gap-2">
                  <div class="h-2.5 flex-1 flex gap-px rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden" role="img" :aria-label="partsOf(d).map(p => `${p.label} Rp ${p.value.toLocaleString()}`).join(', ')">
                    <div v-for="p in partsOf(d)" :key="p.key" :class="p.color" :style="{ width: `${(p.value / deptMax) * 100}%` }" :title="`${p.label}: Rp ${p.value.toLocaleString()}`"></div>
                  </div>
                  <span class="w-9 text-right text-[10px] font-bold tabular-nums text-slate-500">{{ deptShare(d) }}%</span>
                </div>
              </td>
            </tr>
            <tr v-if="deptCosts.length === 0">
              <td :colspan="prevRange ? 9 : 8" class="p-10 text-center text-xs italic text-slate-500">No department cost in this period</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Modal: Detail Calls for Top Spender (Desain Premium & Glassmorphic Backdrop) -->
    <div v-if="isModalOpen" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-fade-in">
      <!-- Container Modal Box Utama (Menggunakan class .glass untuk menjamin integrasi tema Light/Dark yang presisi) -->
      <div class="glass rounded-[3rem] w-full max-w-4xl max-h-[80vh] flex flex-col shadow-2xl overflow-hidden transform scale-100 transition-all duration-300">
        
        <!-- Header Modal: Profil Singkat Spender & Kolom Pencarian Lokal -->
        <div class="p-8 border-b border-slate-100 dark:border-white/5 flex flex-col sm:flex-row justify-between items-start sm:items-center bg-slate-50/50 dark:bg-white/[0.01] gap-4">
          <div class="flex items-center gap-4">
            <!-- Avatar Inisial User dengan Gradasi Merah Premium -->
            <div class="w-16 h-16 rounded-[1.5rem] bg-gradient-to-tr from-[#D72821] to-[#9e1b16] flex items-center justify-center text-2xl font-black text-white shadow-lg">
              {{ spenderName(selectedSpender).substring(0, 1).toUpperCase() }}
            </div>
            <!-- Informasi Kontak & Departemen -->
            <div>
              <h3 class="text-2xl font-black text-[#D72821] leading-tight">
                {{ spenderName(selectedSpender) }}
              </h3>
              <p class="text-xs text-slate-500 font-bold uppercase tracking-widest mt-1">
                {{ selectedSpender.department || 'NO DEPARTMENT' }}
              </p>
              <div class="flex gap-2 mt-2">
                <span class="px-2.5 py-0.5 bg-[#D72821]/10 text-[#D72821] rounded-md text-[9px] font-bold tracking-wider uppercase">
                  PIN: {{ selectedSpender.pin || 'N/A' }}
                </span>
              </div>
            </div>
          </div>
          
          <!-- Bagian Kanan Header: Input Pencarian & Tombol Close -->
          <div class="flex items-center gap-4 w-full sm:w-auto">
            <!-- Input Pencarian calls di dalam Modal -->
            <div class="relative w-full sm:w-64">
              <SearchIcon class="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#D72821] pointer-events-none" />
              <input 
                v-model="modalSearchQuery" 
                type="text" 
                placeholder="Search by destination or type..." 
                class="w-full bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-2xl py-2.5 pl-11 pr-4 text-xs font-bold outline-none focus:border-[#D72821]/50 focus:ring-4 focus:ring-[#D72821]/10 transition-all shadow-sm text-slate-900 dark:text-white" 
              />
            </div>
            <!-- Tombol Close (Silang) -->
            <button @click="closeSpenderModal" class="p-2.5 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-500 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white transition-all">
              <XIcon class="w-5 h-5" />
            </button>
          </div>
        </div>

        <!-- Body Modal: Tabel Detail Riwayat Panggilan Terfilter & Terpaginasi -->
        <div class="flex-1 overflow-y-auto p-8 space-y-8 custom-scrollbar">
          
          <!-- Section Tabel Rincian Panggilan -->
          <div>
            <div class="flex items-center justify-between mb-4">
              <h4 class="text-xs font-black text-[#D72821] uppercase tracking-widest flex items-center gap-2">
                <span>Call Details Breakdown</span>
                <span class="px-2.5 py-0.5 bg-[#D72821]/15 text-[#D72821] rounded-full text-[10px] font-mono font-black border border-[#D72821]/10">
                  {{ filteredModalCalls.length }}
                </span>
              </h4>
            </div>

            <!-- Animasi Loading Spinner Saat Mengambil Data -->
            <div v-if="isLoadingCalls" class="py-16 flex flex-col items-center justify-center gap-3 text-slate-500">
              <div class="w-8 h-8 border-4 border-[#D72821] border-t-transparent rounded-full animate-spin"></div>
              <p class="text-xs font-bold uppercase tracking-widest text-slate-600 dark:text-slate-400">Fetching calls data...</p>
            </div>

            <!-- Tampilan Jika Data Kosong -->
            <div v-else-if="filteredModalCalls.length === 0" class="py-16 text-center text-slate-500 italic text-xs border border-dashed border-slate-200 dark:border-white/10 rounded-2xl bg-slate-50/50 dark:bg-white/[0.01]">
              No calls matched your search criteria.
            </div>

            <!-- Tabel Rincian Riwayat Panggilan Secara Detail -->
            <div v-else class="border border-slate-100 dark:border-white/5 rounded-2xl overflow-hidden shadow-sm">
              <table class="w-full text-left text-xs">
                <thead class="bg-slate-50 dark:bg-white/[0.02] text-[10px] text-slate-600 dark:text-slate-400 uppercase tracking-widest font-bold border-b border-slate-100 dark:border-white/5">
                  <tr>
                    <th class="p-4 pl-6 w-16">#</th>
                    <th class="p-4">Time (Start / End)</th>
                    <th class="p-4">Destination</th>
                    <th class="p-4 text-center">Type</th>
                    <th class="p-4 text-center">Duration</th>
                    <th class="p-4 text-right pr-6">Cost</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 dark:divide-white/5">
                  <!-- Melakukan perulangan untuk setiap panggilan terpaginasi dari hasil filter -->
                  <tr v-for="(call, index) in paginatedModalCalls" :key="call.id" class="hover:bg-slate-50 dark:hover:bg-white/[0.01] transition-all">
                    <!-- Kolom nomor urut baris (1-indexed berdasarkan posisi halaman) -->
                    <td class="p-4 pl-6 text-slate-600 dark:text-slate-400 font-mono font-bold">
                      {{ (modalCurrentPage - 1) * modalItemsPerPage + index + 1 }}
                    </td>
                    <!-- Kolom rincian waktu mulai (Start Call) dan waktu berakhir (End Call) hasil konversi epoch Cisco -->
                    <td class="p-4">
                      <!-- Waktu Mulai Panggilan (Start Call) dari dial_time atau fallback normalized_time dengan warna merah Crimson Red -->
                      <div class="flex items-center gap-1.5 mb-1" title="Start Call (Dialing Time)">
                        <span class="w-1.5 h-1.5 rounded-full bg-[#D72821] shrink-0"></span>
                        <div class="text-[11px] font-bold text-[#D72821]">
                          {{ call.timeline?.dial_time ? formatTime(call.timeline.dial_time) : formatTime(call.normalized_time) }}
                        </div>
                        <div class="text-[8px] text-slate-600 dark:text-slate-400 uppercase font-mono font-black tracking-tighter">
                          Start
                        </div>
                      </div>
                      
                      <!-- Waktu Selesai Panggilan (End Call) dari disconnect_time atau fallback normalized_time dengan warna merah Crimson Red -->
                      <div class="flex items-center gap-1.5" title="End Call (Disconnect Time)">
                        <span class="w-1.5 h-1.5 rounded-full bg-[#D72821] shrink-0"></span>
                        <div class="text-[11px] font-bold text-[#D72821]">
                          {{ call.timeline?.disconnect_time ? formatTime(call.timeline.disconnect_time) : formatTime(call.normalized_time) }}
                        </div>
                        <div class="text-[8px] text-slate-600 dark:text-slate-400 uppercase font-mono font-black tracking-tighter">
                          End
                        </div>
                      </div>
                      
                      <!-- Tanggal singkat dilakukannya panggilan -->
                      <div class="text-[8px] text-slate-500 font-black uppercase tracking-widest mt-1.5 pl-3">
                        {{ formatDateShort(call.normalized_time) }}
                      </div>
                    </td>
                    <!-- Kolom tujuan panggilan dengan nama berwarna merah Crimson Red (#D72821) -->
                    <td class="p-4">
                      <!-- Menampilkan nama tujuan dengan warna merah Crimson Red yang kontras -->
                      <div v-if="call.destination_name" class="font-bold text-[#D72821] mb-0.5">
                        {{ call.destination_name }}
                      </div>
                      <!-- Menampilkan nomor ekstensi/telepon tujuan di bawahnya -->
                      <div class="font-mono text-[10px]" :class="call.destination_name ? 'text-slate-500 dark:text-slate-400 font-semibold' : 'font-bold text-slate-800 dark:text-slate-200'">
                        {{ call.destination_number }}
                      </div>
                    </td>
                    <!-- Kolom kategori / tipe panggilan -->
                    <td class="p-4 text-center">
                      <span class="px-2 py-0.5 rounded-lg text-[9px] font-black bg-[#D72821]/10 text-[#D72821] uppercase border border-[#D72821]/10">
                        {{ call.call_type }}
                      </span>
                    </td>
                    <!-- Kolom durasi panggilan dengan teks yang lebih kontras (semi-bold) agar tidak samar -->
                    <td class="p-4 text-center text-slate-800 dark:text-slate-400 font-semibold">
                      {{ Math.floor(call.duration / 60) }}m {{ call.duration % 60 }}s
                    </td>
                    <!-- Kolom biaya panggilan terformat rupiah -->
                    <td class="p-4 text-right pr-6 font-black text-[#D72821]">
                      Rp {{ parseFloat(call.cost).toLocaleString() }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

        </div>

        <!-- Footer Modal: Kontrol Paginasi & Tombol Penutup -->
        <div class="p-6 border-t border-slate-100 dark:border-white/5 flex flex-row justify-between items-center bg-slate-50/50 dark:bg-white/[0.01]">
          <!-- Teks Keterangan Halaman Paginasi -->
          <span class="text-[10px] text-slate-500 dark:text-slate-400 uppercase tracking-widest font-bold">
            Page {{ modalCurrentPage }} of {{ modalTotalPages }}
          </span>
          
          <div class="flex items-center gap-4">
            <!-- Navigasi Paginasi Halaman (Sebelumnya / Selanjutnya) dengan Warna Crimson Red Premium -->
            <div class="flex gap-2">
              <button 
                @click="modalCurrentPage--" 
                :disabled="modalCurrentPage === 1"
                class="p-2.5 rounded-xl bg-[#D72821] text-white disabled:opacity-30 disabled:cursor-not-allowed hover:bg-[#b01e18] transition-all shadow-md shadow-[#D72821]/15 flex items-center justify-center border border-transparent"
              >
                <ChevronLeftIcon class="w-4 h-4" />
              </button>
              <button 
                @click="modalCurrentPage++" 
                :disabled="modalCurrentPage >= modalTotalPages"
                class="p-2.5 rounded-xl bg-[#D72821] text-white disabled:opacity-30 disabled:cursor-not-allowed hover:bg-[#b01e18] transition-all shadow-md shadow-[#D72821]/15 flex items-center justify-center border border-transparent"
              >
                <ChevronRightIcon class="w-4 h-4" />
              </button>
            </div>
            
            <div class="h-6 w-px bg-slate-200 dark:bg-white/10"></div>
            
            <!-- Tombol Close Utama -->
            <button @click="closeSpenderModal" class="px-6 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/5 text-slate-700 dark:text-slate-350 text-xs font-black uppercase tracking-wider transition-all">
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue';
import { 
  PieChart, Trophy, DollarSign, TrendingDown, Zap, Calendar, Phone, Clock, ArrowUpRight,
  Search as SearchIcon, X as XIcon, ChevronLeft as ChevronLeftIcon, ChevronRight as ChevronRightIcon
} from 'lucide-vue-next';
import axios from '../../utils/axios';
import { store, monthOptions, yearOptions } from '../../store/billingStore';
import BaseSelect from '../../components/BaseSelect.vue';
import { typeColor, TYPE_ORDER } from '../../utils/callTypeColors';

const summary = ref([]);
const topCallers = ref([]);
const deptCosts = ref([]);
const drivers = ref({ destinations: [], calls: [] });
const prevSummary = ref([]);
const prevDept = ref([]);
const timeline = ref({ unit: 'day', series: [], heatmap: [] });
const prevTimeline = ref(null);
const deptShare = (d) => Math.round((parseFloat(d.total_cost) / (totalMonthlyCost.value || 1)) * 100);
// Bagian biaya yang memakai jatah (dalam budget, temp. balance terpakai, lewat batas) dibanding budget + temp. balance. Exclude tidak dihitung.
const budgetUsed = (d) => {
  const b = d.budget;
  if (!b || b.base + b.topup <= 0) return null;
  return Math.round(((b.within_budget + b.topup_used + b.over_limit) / (b.base + b.topup)) * 100);
};
const spenderName = (s) => s.name || (s.pin ? `PIN ${s.pin}` : `Ext ${s.caller_extension || '-'}`);

// Spender modal reactive states
const isModalOpen = ref(false);
const selectedSpender = ref({});
const spenderCalls = ref([]);
const isLoadingCalls = ref(false);

// Reactive state untuk input pencarian lokal di dalam modal
const modalSearchQuery = ref('');
// Reactive state untuk mencatat halaman paginasi aktif di dalam modal
const modalCurrentPage = ref(1);
// Konstanta untuk membatasi jumlah item panggilan yang tampil per halaman di modal
const modalItemsPerPage = ref(5);

/**
 * Properti terhitung (computed property) untuk memfilter daftar panggilan spender berdasarkan pencarian nomor tujuan atau tipe panggilan.
 * 
 * @returns {Array} Daftar panggilan spender yang telah terfilter
 */
const filteredModalCalls = computed(() => {
  if (!modalSearchQuery.value) return spenderCalls.value;
  const q = modalSearchQuery.value.toLowerCase();
  return spenderCalls.value.filter(call => 
    (call.destination_number || '').toLowerCase().includes(q) ||
    (call.call_type || '').toLowerCase().includes(q)
  );
});

/**
 * Properti terhitung (computed property) untuk menghitung total halaman paginasi di modal berdasarkan jumlah data yang terfilter.
 * 
 * @returns {number} Jumlah total halaman paginasi
 */
const modalTotalPages = computed(() => {
  return Math.ceil(filteredModalCalls.value.length / modalItemsPerPage.value) || 1;
});

/**
 * Properti terhitung (computed property) untuk memotong data panggilan dan mengembalikan hanya baris yang aktif di halaman terpilih.
 * 
 * @returns {Array} Potongan data panggilan untuk halaman aktif
 */
const paginatedModalCalls = computed(() => {
  const start = (modalCurrentPage.value - 1) * modalItemsPerPage.value;
  return filteredModalCalls.value.slice(start, start + modalItemsPerPage.value);
});

/**
 * Membuka modal rincian panggilan untuk spender terpilih dengan parameter filter range dari store.
 * Melakukan pemanggilan API ke backend untuk mengambil data riwayat panggilan secara detail.
 * 
 * @param {Object} spender - Objek data top spender yang dipilih dari UI
 * @returns {Promise<void>}
 */
const openSpenderModal = async (spender) => {
  selectedSpender.value = spender;
  isModalOpen.value = true;
  isLoadingCalls.value = true;
  modalSearchQuery.value = '';
  modalCurrentPage.value = 1;
  try {
    // key = 'pin:<pin>' atau 'ext:<ekstensi>' (panggilan tanpa PIN)
    const response = await axios.get(`/reports/user-calls/${encodeURIComponent(spender.key)}?${periodQuery.value}`);
    spenderCalls.value = response.data.data;
  } catch (err) {
    console.error('Failed to fetch spender call details', err);
    spenderCalls.value = [];
  } finally {
    isLoadingCalls.value = false;
  }
};

/**
 * Menutup modal rincian panggilan spender dan mengosongkan state detail panggilan.
 */
const closeSpenderModal = () => {
  isModalOpen.value = false;
  selectedSpender.value = {};
  spenderCalls.value = [];
};

/**
 * Helper untuk format waktu dari ISO String ke format hh:mm
 */
const formatTime = (isoString) => {
  if (!isoString) return '--:--';
  return new Date(isoString).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
};

/**
 * Helper untuk format tanggal pendek dari ISO String ke format dd mmm
 */
const formatDateShort = (isoString) => {
  if (!isoString) return '--';
  return new Date(isoString).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
};

// Periode: 'month' = rentang bulan dari store (dipakai halaman lain juga); 'week' = Senin-Minggu yang memuat `day`; 'day' = satu hari.
const periodModes = [{ value: 'month', label: 'Month' }, { value: 'week', label: 'Week' }, { value: 'day', label: 'Day' }];
const mode = ref('month');
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const day = ref(ymd(new Date()));
const setMode = (m) => { mode.value = m; if (!day.value) day.value = ymd(new Date()); };
const dayRange = computed(() => {
  if (mode.value === 'month' || !day.value) return null;
  const d = new Date(`${day.value}T00:00:00`);
  if (mode.value === 'day') return { start: d, end: d };
  const start = new Date(d);
  start.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  return { start, end };
});
const shift = (dir) => {
  const d = new Date(`${day.value || ymd(new Date())}T00:00:00`);
  d.setDate(d.getDate() + dir * (mode.value === 'week' ? 7 : 1));
  day.value = ymd(d);
};
const rangeLabel = computed(() => {
  const r = dayRange.value;
  if (!r) return '';
  const f = (d, opts) => d.toLocaleDateString('en-GB', opts);
  const opts = { weekday: 'short', day: 'numeric', month: 'short' };
  return `${f(r.start, opts)} – ${f(r.end, opts)} ${r.end.getFullYear()}`;
});
const periodQuery = computed(() => (dayRange.value
  ? `startDate=${ymd(dayRange.value.start)}&endDate=${ymd(dayRange.value.end)}`
  : `startMonth=${store.startMonth}&startYear=${store.startYear}&endMonth=${store.endMonth}&endYear=${store.endYear}`));

// Periode pembanding: rentang sepanjang periode terpilih, tepat sebelumnya. Periode yang masih berjalan dibanding
// dengan jumlah hari yang sama (1-21 Des vs 1-21 Nov), supaya bulan berjalan tidak selalu tampak turun.
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const daysBetween = (a, b) => Math.round((b - a) / 86400000);
const periodRange = computed(() => dayRange.value || {
  start: new Date(Number(store.startYear), Number(store.startMonth) - 1, 1),
  end: new Date(Number(store.endYear), Number(store.endMonth), 0)
});
const prevRange = computed(() => {
  const sM = Number(store.startMonth), sY = Number(store.startYear);
  const { start, end } = periodRange.value;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  if (start > today || end < start) return null;
  let pStart, pEnd;
  if (mode.value === 'month') {
    const n = (Number(store.endYear) * 12 + Number(store.endMonth)) - (sY * 12 + sM) + 1;
    pStart = new Date(sY, sM - 1 - n, 1);
    pEnd = new Date(sY, sM - 1, 0);
  } else {
    pStart = addDays(start, -(daysBetween(start, end) + 1));
    pEnd = addDays(start, -1);
  }
  const partial = end > today;
  if (partial) { const cut = addDays(pStart, daysBetween(start, today)); if (cut < pEnd) pEnd = cut; }
  return { start: pStart, end: pEnd, partial };
});
const prevLabel = computed(() => {
  const r = prevRange.value;
  if (!r) return '';
  const f = (d) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  return r.start.getTime() === r.end.getTime() ? f(r.start) : `${f(r.start)} – ${f(r.end)}`;
});
const prevQuery = computed(() => prevRange.value && `startDate=${ymd(prevRange.value.start)}&endDate=${ymd(prevRange.value.end)}`);

// Perubahan terhadap periode sebelumnya. Naiknya biaya merah, turun hijau; metrik non-biaya netral.
const change = (cur, prev, cost = true) => {
  if (!prevRange.value || (!cur && !prev)) return null;
  if (!prev) return { text: 'New', cls: 'text-slate-600 dark:text-slate-400' };
  const pct = Math.round(((cur - prev) / prev) * 100);
  if (pct === 0) return { text: 'No change', cls: 'text-slate-600 dark:text-slate-400' };
  const cls = !cost ? 'text-slate-600 dark:text-slate-400' : pct > 0 ? 'text-[#D72821]' : 'text-emerald-700 dark:text-emerald-400';
  return { text: `${pct > 0 ? '▲' : '▼'} ${Math.abs(pct)}%`, cls };
};
const sumOf = (rows, k) => rows.reduce((a, r) => a + (parseFloat(r[k]) || 0), 0);
const typeChange = (item) => change(parseFloat(item.total_cost), parseFloat(prevSummary.value.find(p => p.call_type === item.call_type)?.total_cost) || 0);
const prevDeptCost = (d) => parseFloat(prevDept.value.find(p => p.department_id === d.department_id)?.total_cost) || 0;
const deptChange = (d) => change(parseFloat(d.total_cost), prevDeptCost(d));

// Biaya menurut kendali budget. Bulan: pecahan dari rekap budget (sama dengan tabel departemen); minggu/hari tanpa pecahan budget.
const PARTS = [
  { key: 'within', label: 'Within budget', inside: true, color: 'bg-emerald-600' },
  { key: 'topup', label: 'Temp. balance used', inside: true, color: 'bg-emerald-300' },
  { key: 'dept', label: 'Department PINs', hint: 'counted in the monthly budget', inside: true, color: 'bg-emerald-600' },
  { key: 'over', label: 'Over the limit', hint: 'calls before the PIN was limited', color: 'bg-[#D72821]' },
  { key: 'excl', label: 'Excl. dept PINs', hint: 'never limited by the budget', color: 'bg-amber-500' },
  { key: 'noBudget', label: 'Department without budget', color: 'bg-slate-600' },
  { key: 'noDept', label: 'No department', hint: 'PIN or extension in no department', color: 'bg-slate-300' }
];
// Biaya satu baris departemen dipecah menurut kendali budget: { key: nilai }
const splitDept = (d) => {
  const cost = parseFloat(d.total_cost) || 0;
  const ex = parseFloat(d.excluded_cost) || 0;
  const b = d.budget;
  if (!d.department_id) return { noDept: cost };
  if (mode.value !== 'month') return { dept: cost - ex, excl: ex };
  if (b) return { within: b.within_budget, topup: b.topup_used, over: b.over_limit, excl: b.excluded, noBudget: b.no_budget };
  return { excl: ex, noBudget: cost - ex };
};
const partsOf = (d) => { const s = splitDept(d); return PARTS.filter(p => s[p.key] > 0).map(p => ({ ...p, value: s[p.key] })); };
const deptMax = computed(() => Math.max(1, ...deptCosts.value.map(d => parseFloat(d.total_cost) || 0)));
const control = computed(() => {
  const s = {};
  for (const d of deptCosts.value) for (const [k, v] of Object.entries(splitDept(d))) s[k] = (s[k] || 0) + v;
  const keys = mode.value === 'month' ? ['within', 'topup', 'over', 'excl', 'noBudget', 'noDept'] : ['dept', 'excl', 'noDept'];
  const parts = PARTS.filter(p => keys.includes(p.key)).map(p => ({ ...p, value: s[p.key] || 0 }));
  const total = parts.reduce((a, p) => a + p.value, 0);
  return {
    parts, total,
    outside: parts.filter(p => !p.inside).reduce((a, p) => a + p.value, 0),
    pct: (v, digits = 0) => (total ? ((v / total) * 100).toFixed(digits) : 0)
  };
});

const prevTypeCost = (item) => parseFloat(prevSummary.value.find(p => p.call_type === item.call_type)?.total_cost) || 0;

const compactRp = (n) => `Rp ${new Intl.NumberFormat('en', { notation: 'compact' }).format(n)}`;
const niceStep = (v) => {
  if (v <= 0) return 1000;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 2.5, 5, 10].map(m => m * p).find(x => x >= v);
};

// Slot waktu lengkap (yang kosong tetap ada) dari awal periode; kunci sama dengan bucket API (YYYY-MM-DDTHH:00, WIB)
const slotAt = (base, unit, i) => (unit === 'hour' ? new Date(base.getFullYear(), base.getMonth(), base.getDate(), i)
  : unit === 'day' ? addDays(base, i) : new Date(base.getFullYear(), base.getMonth() + i, 1));
const slotKey = (d) => `${ymd(d)}T${pad(d.getHours())}:00`;
const hoverSlot = ref(null);
const chart = computed(() => {
  const { unit, series } = timeline.value;
  const { start, end } = periodRange.value;
  const n = unit === 'hour' ? 24 : unit === 'day' ? daysBetween(start, end) + 1
    : (end.getFullYear() * 12 + end.getMonth()) - (start.getFullYear() * 12 + start.getMonth()) + 1;
  const byKey = new Map();
  for (const r of series) {
    const m = byKey.get(r.bucket) || {};
    m[r.call_type] = (m[r.call_type] || 0) + (parseFloat(r.total_cost) || 0);
    byKey.set(r.bucket, m);
  }
  const pr = prevRange.value;
  const hasPrev = !!(pr && prevTimeline.value && prevTimeline.value.unit === unit);
  const prevByKey = new Map();
  if (hasPrev) for (const r of prevTimeline.value.series) prevByKey.set(r.bucket, (prevByKey.get(r.bucket) || 0) + (parseFloat(r.total_cost) || 0));
  const rank = (t) => (TYPE_ORDER.includes(t) ? TYPE_ORDER.indexOf(t) : 99);
  const types = new Set();
  const fmt = (d, o) => d.toLocaleDateString('en-GB', o);
  const slots = Array.from({ length: n }, (_, i) => {
    const d = slotAt(start, unit, i);
    const m = byKey.get(slotKey(d)) || {};
    const segs = Object.entries(m).filter(([, c]) => c > 0).sort((a, b) => rank(a[0]) - rank(b[0]) || a[0].localeCompare(b[0])).map(([type, cost]) => ({ type, cost }));
    segs.forEach(g => types.add(g.type));
    const pd = slotAt(pr ? pr.start : start, unit, i);
    // Periode pembanding bisa lebih pendek (hari yang sama banyaknya): di luar itu tidak ada garis
    const prev = hasPrev && pd <= pr.end ? prevByKey.get(slotKey(pd)) || 0 : null;
    return {
      key: slotKey(d), segs, prev, total: segs.reduce((a, g) => a + g.cost, 0),
      short: unit === 'hour' ? pad(i) : unit === 'day' ? String(d.getDate()) : fmt(d, { month: 'short' }),
      full: unit === 'hour' ? `${pad(i)}:00–${pad(i + 1)}:00, ${fmt(d, { weekday: 'short', day: 'numeric', month: 'short' })}`
        : unit === 'day' ? `${fmt(d, { weekday: 'short', day: 'numeric', month: 'short' })} ${d.getFullYear()}` : `${fmt(d, { month: 'long' })} ${d.getFullYear()}`
    };
  });
  const top = Math.max(0, ...slots.map(sl => Math.max(sl.total, sl.prev || 0)));
  const step = niceStep(top / 4);
  const max = step * 4;
  const prevPts = slots.map((sl, i) => (sl.prev === null ? null : `${i + 0.5},${100 - (sl.prev / max) * 100}`)).filter(Boolean);
  const every = Math.ceil(n / 8);
  const total = slots.reduce((a, sl) => a + sl.total, 0);
  const peak = slots.reduce((a, sl) => (sl.total > (a?.total || 0) ? sl : a), null);
  return {
    unit, slots, max, ticks: [0, step, step * 2, step * 3, max], total,
    types: [...types].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b)),
    hasPrev: hasPrev && prevPts.length > 0, prevLine: prevPts.join(' '),
    tickIdx: slots.map((_, i) => i).filter(i => i % every === 0),
    summary: `Cost per ${unit}: total Rp ${total.toLocaleString()}${peak ? `, highest ${peak.full} Rp ${peak.total.toLocaleString()}` : ''}`
  };
});

// Heatmap hari x jam. Di luar jam kerja = Sabtu, Minggu, atau sebelum 08:00 / sejak 17:00.
const hoverCell = ref(null);
const heat = computed(() => {
  const cells = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => ({ cost: 0, calls: 0 })));
  for (const r of timeline.value.heatmap) cells[r.dow - 1][r.hour] = { cost: parseFloat(r.total_cost) || 0, calls: parseInt(r.total_calls, 10) || 0 };
  let total = 0, offHours = 0, max = 0;
  cells.forEach((row, d) => row.forEach((c, h) => {
    total += c.cost;
    if (d >= 5 || h < 8 || h >= 17) offHours += c.cost;
    max = Math.max(max, c.cost);
  }));
  return { cells, total, offHours, max, days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] };
});

const callTime = (iso) => `${new Date(iso).toLocaleDateString('en-GB', { timeZone: 'Asia/Jakarta', day: '2-digit', month: 'short' })}, ${new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit' })}`;

const fetchAnalytics = async () => {
  try {
    const prev = prevQuery.value;
    const [s, t, d, c, tl, ps, pd, ptl] = await Promise.all([
      axios.get(`/reports/summary?${periodQuery.value}`),
      axios.get(`/reports/top-callers?limit=5&${periodQuery.value}`),
      axios.get(`/reports/invoice-dept?${periodQuery.value}`),
      axios.get(`/reports/cost-drivers?limit=10&${periodQuery.value}`),
      axios.get(`/reports/cost-timeline?${periodQuery.value}`),
      prev ? axios.get(`/reports/summary?${prev}`) : null,
      prev ? axios.get(`/reports/invoice-dept?${prev}`) : null,
      prev ? axios.get(`/reports/cost-timeline?${prev}`) : null
    ]);
    timeline.value = tl.data.data;
    prevTimeline.value = ptl ? ptl.data.data : null;
    deptCosts.value = d.data.data;
    summary.value = s.data.data;
    topCallers.value = t.data.data;
    drivers.value = c.data.data;
    prevSummary.value = ps ? ps.data.data : [];
    prevDept.value = pd ? pd.data.data : [];
  } catch (err) {
    console.error('Failed to fetch analytics data', err);
  }
};

const totalMonthlyCost = computed(() => summary.value.reduce((acc, curr) => acc + parseFloat(curr.total_cost), 0));
const totalCalls = computed(() => summary.value.reduce((acc, curr) => acc + parseInt(curr.total_calls), 0));
const avgCostPerCall = computed(() => totalCalls.value === 0 ? 0 : Math.round(totalMonthlyCost.value / totalCalls.value));
const peakCallType = computed(() => {
  if (summary.value.length === 0) return '-';
  const peak = [...summary.value].sort((a, b) => parseFloat(b.total_cost) - parseFloat(a.total_cost))[0];
  return peak.call_type;
});

const kpiData = computed(() => {
  const pCost = sumOf(prevSummary.value, 'total_cost');
  const pCalls = sumOf(prevSummary.value, 'total_calls');
  const pAvg = pCalls ? Math.round(pCost / pCalls) : 0;
  const pPeak = [...prevSummary.value].sort((a, b) => parseFloat(b.total_cost) - parseFloat(a.total_cost))[0]?.call_type;
  const has = !!prevRange.value;
  return [
    { label: 'Total Period Cost', value: `Rp ${totalMonthlyCost.value.toLocaleString()}`, change: pCost ? change(totalMonthlyCost.value, pCost) : null, was: has && `Rp ${pCost.toLocaleString()}` },
    { label: 'Total Success Calls', value: totalCalls.value.toLocaleString(), change: pCalls ? change(totalCalls.value, pCalls, false) : null, was: has && pCalls.toLocaleString() },
    { label: 'Avg Cost / Call', value: `Rp ${avgCostPerCall.value.toLocaleString()}`, change: pAvg ? change(avgCostPerCall.value, pAvg) : null, was: has && `Rp ${pAvg.toLocaleString()}` },
    { label: 'Peak Call Type', value: peakCallType.value, was: has && pPeak && pPeak !== peakCallType.value ? pPeak : '' }
  ];
});

const getPercent = (cost) => {
  const total = totalMonthlyCost.value || 1;
  return (parseFloat(cost) / total * 100).toFixed(0);
};

const formatDuration = (sec) => `${Math.floor(sec / 60)}m ${sec % 60}s`;

onMounted(fetchAnalytics);
watch(periodQuery, fetchAnalytics);
watch(modalSearchQuery, () => {
  modalCurrentPage.value = 1;
});
</script>

<style scoped>
.animate-fade-in {
  animation: fadeIn 0.8s ease-out;
}

@keyframes fadeIn {
  from { opacity: 0; transform: translateY(20px); }
  to { opacity: 1; transform: translateY(0); }
}

select {
  appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%23D72821'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M19 9l-7 7-7-7'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 0px center;
  background-size: 12px;
  padding-right: 15px;
}

.stat-card {
  background: rgba(255, 255, 255, 0.03);
  backdrop-filter: blur(20px);
  border: 1px solid rgba(255, 255, 255, 0.05);
}

.shine-animation {
  animation: shine 3s infinite linear;
  width: 200%;
}

@keyframes shine {
  from { transform: translateX(-100%); }
  to { transform: translateX(100%); }
}

.glass {
  background: rgba(255, 255, 255, 0.03);
  backdrop-filter: blur(20px);
  border: 1px solid rgba(255, 255, 255, 0.05);
}

.custom-scrollbar::-webkit-scrollbar {
  width: 4px;
}
.custom-scrollbar::-webkit-scrollbar-track {
  background: transparent;
}
.custom-scrollbar::-webkit-scrollbar-thumb {
  background: rgba(215, 40, 33, 0.2);
  border-radius: 10px;
}
</style>
