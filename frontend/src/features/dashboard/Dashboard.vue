<template>
  <div class="dashboard-view space-y-8 animate-fade-in">

    <!-- KPI bulan berjalan; sumber angka sama dengan Dept Profiles -->
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-6">
      <div v-for="kpi in kpiCards" :key="kpi.label" class="stat-card glass p-6 rounded-[2rem] border-l-4 border-l-[#D72821]">
        <p class="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{{ kpi.label }}</p>
        <h3 class="text-3xl font-black mt-2 text-[#D72821] tabular-nums">{{ kpi.value }}</h3>
        <p class="mt-2 text-[11px] font-semibold text-slate-500">{{ kpi.note }}</p>
      </div>
    </div>

    <!-- Hal yang perlu ditindak -->
    <div class="glass p-8 rounded-[3rem]">
      <h4 class="text-xl font-black text-[#D72821] tracking-tight mb-6">Needs attention</h4>
      <div class="grid gap-6 md:grid-cols-3">
        <!-- Impor CDR -->
        <div class="rounded-[2rem] border border-slate-200 bg-slate-50/70 p-6 flex flex-col">
          <div class="flex items-center justify-between gap-3">
            <div class="flex items-center gap-3">
              <span class="w-10 h-10 rounded-2xl bg-[#D72821]/10 text-[#D72821] flex items-center justify-center"><Database class="w-5 h-5" /></span>
              <p class="text-sm font-black text-slate-800">CDR import</p>
            </div>
            <span class="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-wider" :class="alerts.import.problem_imports_24h ? 'bg-[#D72821]/10 text-[#D72821]' : 'bg-emerald-50 text-emerald-700'">
              <component :is="alerts.import.problem_imports_24h ? AlertTriangle : CheckCircle2" class="w-3 h-3" />{{ alerts.import.problem_imports_24h || 0 }}
            </span>
          </div>
          <p class="mt-5 text-3xl font-black tabular-nums" :class="alerts.import.problem_imports_24h ? 'text-[#D72821]' : 'text-slate-900'">{{ alerts.import.problem_imports_24h || 0 }}</p>
          <p class="text-xs font-semibold text-slate-500">failed or partial files in the last 24h</p>
          <dl class="mt-4 divide-y divide-slate-200 text-xs">
            <div class="flex justify-between gap-3 py-2"><dt class="text-slate-500">Last file imported</dt><dd class="font-bold text-slate-800 tabular-nums">{{ formatDateTime(alerts.import.last_import) }}</dd></div>
            <div class="flex justify-between gap-3 py-2"><dt class="text-slate-500">Latest call in data</dt><dd class="font-bold text-slate-800 tabular-nums">{{ formatDateTime(alerts.import.last_call) }}</dd></div>
          </dl>
          <router-link to="/import-monitor" class="mt-auto pt-4 text-[10px] font-black uppercase tracking-widest text-[#D72821] hover:underline">Open Import Monitor</router-link>
        </div>

        <!-- PIN yang sedang diblokir -->
        <div class="rounded-[2rem] border border-slate-200 bg-slate-50/70 p-6 flex flex-col">
          <div class="flex items-center justify-between gap-3">
            <div class="flex items-center gap-3">
              <span class="w-10 h-10 rounded-2xl bg-[#D72821]/10 text-[#D72821] flex items-center justify-center"><Lock class="w-5 h-5" /></span>
              <p class="text-sm font-black text-slate-800">Blocked PINs</p>
            </div>
            <span class="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-wider" :class="alerts.limited_pins.length ? 'bg-[#D72821]/10 text-[#D72821]' : 'bg-emerald-50 text-emerald-700'">
              <component :is="alerts.limited_pins.length ? AlertTriangle : CheckCircle2" class="w-3 h-3" />{{ alerts.limited_pins.length }}
            </span>
          </div>
          <p class="mt-5 text-3xl font-black tabular-nums" :class="alerts.limited_pins.length ? 'text-[#D72821]' : 'text-slate-900'">{{ alerts.limited_pins.length }}</p>
          <p class="text-xs font-semibold text-slate-500">PINs blocked right now</p>
          <ul v-if="alerts.limited_pins.length" class="mt-4 divide-y divide-slate-200 text-xs">
            <li v-for="p in alerts.limited_pins.slice(0, 3)" :key="p.pin" class="py-2">
              <div class="flex justify-between gap-3">
                <span class="font-bold text-slate-800 truncate">PIN {{ p.pin }}<span v-if="p.description" class="font-semibold text-slate-500"> · {{ p.description }}</span></span>
                <span class="shrink-0 text-slate-500 tabular-nums">{{ formatDateShort(p.since) }}</span>
              </div>
              <p class="text-slate-500 truncate">{{ p.department }} · {{ p.limit_reason === 'user' ? 'user quota used up' : 'department budget used up' }}</p>
            </li>
          </ul>
          <router-link to="/department-profiles" class="mt-auto pt-4 text-[10px] font-black uppercase tracking-widest text-[#D72821] hover:underline">
            Open Dept Profiles<span v-if="alerts.limited_pins.length > 3"> (+{{ alerts.limited_pins.length - 3 }} more)</span>
          </router-link>
        </div>

        <!-- Saldo sementara (top up) bulan ini -->
        <div class="rounded-[2rem] border border-slate-200 bg-slate-50/70 p-6 flex flex-col">
          <div class="flex items-center justify-between gap-3">
            <div class="flex items-center gap-3">
              <span class="w-10 h-10 rounded-2xl bg-[#D72821]/10 text-[#D72821] flex items-center justify-center"><Wallet class="w-5 h-5" /></span>
              <p class="text-sm font-black text-slate-800">Temporary balance</p>
            </div>
            <span class="rounded-full bg-slate-200/70 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-slate-600">{{ topupDepts.length }}</span>
          </div>
          <p class="mt-5 text-3xl font-black text-slate-900 tabular-nums">{{ rp(topupTotal) }}</p>
          <p class="text-xs font-semibold text-slate-500">added this month, expires at month end</p>
          <ul v-if="topupDepts.length" class="mt-4 space-y-3 text-xs">
            <li v-for="d in topupDepts.slice(0, 3)" :key="d.id">
              <div class="flex justify-between gap-3">
                <span class="font-bold text-slate-800 truncate">{{ d.name }}</span>
                <span class="shrink-0 text-slate-500 tabular-nums">{{ rp(d.topup_used) }} of {{ rp(d.topup_total) }}</span>
              </div>
              <div class="mt-1.5 h-1.5 rounded-full bg-slate-200 overflow-hidden">
                <div class="h-full rounded-full bg-[#D72821]" :style="{ width: `${Math.min(100, (d.topup_used / d.topup_total) * 100)}%` }"></div>
              </div>
            </li>
          </ul>
          <router-link to="/department-profiles" class="mt-auto pt-4 text-[10px] font-black uppercase tracking-widest text-[#D72821] hover:underline">Open Dept Profiles</router-link>
        </div>
      </div>
    </div>
    <!-- Budget departemen bulan berjalan, sumber yang sama dengan Dept Profiles -->
    <div v-if="budgetDepts.length" class="glass p-8 rounded-[3rem]">
      <div class="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h4 class="text-xl font-black text-[#D72821] tracking-tight">Department budgets this month</h4>
          <p class="mt-1 text-xs text-slate-500">{{ budgetDepts.filter(isLow).length }} at or below alert threshold · {{ budgetDepts.reduce((n, d) => n + d.limited_pins, 0) }} PIN limited</p>
        </div>
        <router-link to="/department-profiles" class="text-[10px] font-black uppercase tracking-widest text-[#D72821] hover:underline">
          Open Dept Profiles<span v-if="budgetDepts.length > 6"> (+{{ budgetDepts.length - 6 }} more)</span>
        </router-link>
      </div>
      <div class="grid gap-x-8 gap-y-5 sm:grid-cols-2 xl:grid-cols-3">
        <div v-for="d in budgetDepts.slice(0, 6)" :key="d.id">
          <div class="flex justify-between gap-3 text-xs font-bold">
            <span class="truncate text-slate-800 dark:text-slate-200">{{ d.name }}</span>
            <span class="tabular-nums" :class="isLow(d) ? 'text-[#D72821]' : 'text-slate-500'">{{ usedPct(d) }}%</span>
          </div>
          <div class="mt-2 h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden" role="progressbar" :aria-valuenow="Math.min(100, usedPct(d))" aria-valuemin="0" aria-valuemax="100" :aria-label="`${d.name} budget used`">
            <div class="h-full rounded-full" :class="isLow(d) ? 'bg-[#D72821]' : 'bg-emerald-500'" :style="{ width: Math.min(100, usedPct(d)) + '%' }"></div>
          </div>
          <p class="mt-1.5 text-[11px] text-slate-500 tabular-nums">Rp {{ d.usage.toLocaleString() }} of Rp {{ d.budget.toLocaleString() }} · left Rp {{ d.remaining.toLocaleString() }}<span v-if="d.limited_pins" class="font-bold text-[#D72821]"> · {{ d.limited_pins }} limited</span></p>
        </div>
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-3 gap-8">
      <!-- Biaya per jam (1 & 3 hari) atau per hari (seminggu & sebulan) sampai hari ini -->
      <div class="lg:col-span-2 glass p-8 rounded-[3rem] flex flex-col">
        <div class="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h4 class="text-xl font-black text-[#D72821] tracking-tight">Cost trend</h4>
            <p class="mt-1 text-xs text-slate-500 tabular-nums">{{ rp(trend.total) }} {{ trend.label }}</p>
          </div>
          <div class="flex gap-1.5" role="group" aria-label="Time range">
            <button v-for="r in RANGES" :key="r.days" type="button" @click="range = r.days" :aria-pressed="range === r.days"
              class="px-3 h-8 rounded-xl text-[11px] font-black transition-all"
              :class="range === r.days ? 'bg-[#D72821] text-white shadow-md shadow-[#D72821]/20' : 'bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-600 dark:text-slate-400'">{{ r.label }}</button>
          </div>
        </div>
        <div class="flex-1 min-h-[260px] flex gap-3">
          <div class="relative w-14 shrink-0">
            <span v-for="t in trend.ticks" :key="t" class="absolute right-0 translate-y-1/2 text-[10px] font-semibold text-slate-400 tabular-nums" :style="{ bottom: `${(t / trend.max) * 100}%` }">{{ compactRp(t) }}</span>
          </div>
          <div class="relative flex-1 cursor-crosshair" role="img" :aria-label="`Cost ${trend.label}: ${rp(trend.total)}`"
            @mousemove="onTrendMove" @mouseleave="hoverIdx = null">
            <div v-for="t in trend.ticks" :key="'g' + t" class="absolute inset-x-0 border-t" :class="t === 0 ? 'border-slate-300' : 'border-slate-100'" :style="{ bottom: `${(t / trend.max) * 100}%` }"></div>
            <svg class="absolute inset-0 w-full h-full overflow-visible pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none">
              <path v-if="trend.area" :d="trend.area" fill="#D72821" fill-opacity="0.08" />
              <polyline :points="trend.points" fill="none" stroke="#D72821" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round" />
            </svg>
            <template v-if="hovered">
              <div class="absolute inset-y-0 border-l border-dashed border-slate-400 pointer-events-none" :style="{ left: `${trend.x(hoverIdx)}%` }"></div>
              <span class="absolute w-2.5 h-2.5 -translate-x-1/2 translate-y-1/2 rounded-full bg-[#D72821] ring-2 ring-white pointer-events-none" :style="{ left: `${trend.x(hoverIdx)}%`, bottom: `${(hovered.cost / trend.max) * 100}%` }"></span>
              <div class="absolute top-0 z-10 whitespace-nowrap rounded-xl bg-slate-900 px-3 py-2 text-[11px] text-white shadow-lg tabular-nums pointer-events-none"
                :class="hoverIdx > trend.slots.length / 2 ? '-translate-x-full -ml-3' : 'ml-3'" :style="{ left: `${trend.x(hoverIdx)}%` }">
                {{ hovered.full }}: <span class="font-bold">{{ rp(hovered.cost) }}</span>
              </div>
            </template>
          </div>
        </div>
        <div class="relative h-4 mt-2 ml-[68px]">
          <span v-for="i in trend.tickIdx" :key="i" class="absolute -translate-x-1/2 whitespace-nowrap text-[10px] font-semibold text-slate-500 tabular-nums" :style="{ left: `${trend.x(i)}%` }">{{ trend.slots[i].short }}</span>
        </div>
      </div>

      <!-- Biaya per jenis panggilan bulan ini; warna tetap per jenis -->
      <div class="glass p-8 rounded-[3rem] flex flex-col">
        <h4 class="text-xl font-black text-[#D72821] tracking-tight mb-6">Cost by call type this month</h4>
        <p v-if="!callTypes.length" class="py-12 text-center text-slate-500 italic text-xs">No calls this month</p>
        <template v-else>
          <div class="relative mx-auto w-56 h-56">
            <svg viewBox="0 0 42 42" class="w-full h-full -rotate-90">
              <circle v-if="!donut.length" cx="21" cy="21" r="15.9155" fill="none" stroke="#e2e8f0" stroke-width="4" />
              <circle v-for="s in donut" :key="s.name" cx="21" cy="21" r="15.9155" fill="none" :stroke="s.color" stroke-width="4"
                :stroke-dasharray="`${s.len} ${100 - s.len}`" :stroke-dashoffset="-s.offset"
                class="transition-opacity cursor-pointer" :class="activeType && activeType !== s.name ? 'opacity-25' : ''"
                @mouseenter="activeType = s.name" @mouseleave="activeType = null" />
            </svg>
            <div class="absolute inset-0 flex flex-col items-center justify-center gap-0.5 px-10 text-center pointer-events-none">
              <p class="text-[10px] font-bold uppercase tracking-widest text-slate-500">{{ activeRow ? activeRow.name : 'Total' }}</p>
              <p class="text-base font-black text-slate-900 tabular-nums">{{ rp(activeRow ? activeRow.cost : callTypeTotal) }}</p>
              <p class="text-[11px] text-slate-500 tabular-nums">{{ (activeRow ? activeRow.calls : callTypes.reduce((n, t) => n + t.calls, 0)).toLocaleString() }} calls<template v-if="activeRow"> · {{ activeRow.share }}%</template></p>
            </div>
          </div>
          <ul class="mt-6 space-y-1">
            <li v-for="t in callTypes" :key="t.name" class="flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-xs transition-colors"
              :class="activeType === t.name ? 'bg-slate-100' : ''" @mouseenter="activeType = t.name" @mouseleave="activeType = null">
              <span class="flex items-center gap-2 font-bold text-slate-800"><span class="w-2.5 h-2.5 rounded-full shrink-0" :style="{ background: t.color }"></span>{{ t.name }}</span>
              <span class="shrink-0 text-slate-500 tabular-nums"><span class="font-bold text-slate-800">{{ rp(t.cost) }}</span> · {{ t.share }}%</span>
            </li>
          </ul>
        </template>
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-8">
      <!-- Top Callers: bar dibandingkan dengan pemakai #1; klik baris untuk rincian panggilan -->
      <div class="glass p-8 rounded-[3rem]">
        <h4 class="text-xl font-black text-[#D72821] tracking-tight">Highest usage this month</h4>
        <p class="mt-1 mb-6 text-xs text-slate-500">Total cost per PIN or extension. Click a row to see its calls.</p>
        <p v-if="topCallers.length === 0" class="py-12 text-center text-slate-500 italic text-xs">No usage this month</p>
        <ul v-else class="space-y-1">
          <li v-for="(caller, i) in topCallers" :key="caller.key || i">
            <button type="button" @click="openSpenderModal(caller)"
              class="group w-full flex items-center gap-4 rounded-2xl px-3 py-2.5 text-left text-xs transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D72821]/40">
              <span class="w-6 shrink-0 text-center font-black tabular-nums" :class="i < 3 ? 'text-[#D72821]' : 'text-slate-400'">{{ i + 1 }}</span>
              <span class="min-w-0 flex-1">
                <span class="flex justify-between gap-3">
                  <span class="font-bold text-slate-800 truncate">{{ spenderName(caller) }}<span class="font-semibold text-slate-500"> · {{ caller.department || 'No department' }}</span></span>
                  <span class="shrink-0 font-black text-slate-900 tabular-nums">{{ rp(parseFloat(caller.total_cost)) }}</span>
                </span>
                <span class="mt-1.5 block h-1.5 rounded-full bg-slate-100 overflow-hidden">
                  <span class="block h-full rounded-full bg-[#D72821]" :class="i < 3 ? '' : 'opacity-50'" :style="{ width: `${(parseFloat(caller.total_cost) / topCallerMax) * 100}%` }"></span>
                </span>
                <span class="mt-1 block text-slate-500 tabular-nums">{{ parseInt(caller.total_calls, 10).toLocaleString() }} calls<template v-if="totals.all_cost"> · {{ Math.round((parseFloat(caller.total_cost) / totals.all_cost) * 100) }}% of this month's cost</template></span>
              </span>
              <ChevronRight class="w-4 h-4 shrink-0 text-slate-400 transition-colors group-hover:text-[#D72821]" />
            </button>
          </li>
        </ul>
      </div>

      <!-- PIN yang pemakaiannya sudah >= 80% kuota user; diblokir otomatis saat 100% -->
      <div class="glass p-8 rounded-[3rem]">
        <h4 class="text-xl font-black text-[#D72821] tracking-tight">PINs near their quota</h4>
        <p class="mt-1 mb-6 text-xs text-slate-500">80% or more of the monthly user quota used. A PIN is blocked at 100%. · <router-link to="/department-profiles" class="font-bold text-[#D72821] hover:underline">Open Dept Profiles</router-link></p>
        <p v-if="!nearQuota.length" class="py-12 flex items-center justify-center gap-2 text-xs font-bold text-emerald-700"><CheckCircle2 class="w-4 h-4" />No PIN is near its quota</p>
        <ul v-else class="space-y-5">
          <li v-for="(p, i) in nearQuota.slice(0, 8)" :key="p.pin" class="flex items-center gap-4 text-xs">
            <span class="w-6 shrink-0 text-center font-black tabular-nums" :class="p.pct >= 100 ? 'text-[#D72821]' : 'text-amber-700'">{{ i + 1 }}</span>
            <div class="min-w-0 flex-1">
              <div class="flex justify-between gap-3">
                <span class="font-bold text-slate-800 truncate">{{ p.name || `PIN ${p.pin}` }}<span class="font-semibold text-slate-500"> · {{ p.department }}</span></span>
                <span class="shrink-0 font-black tabular-nums" :class="p.pct >= 100 ? 'text-[#D72821]' : 'text-amber-700'">{{ p.pct }}%</span>
              </div>
              <div class="mt-1.5 h-2 rounded-full bg-slate-200 overflow-hidden" role="progressbar" :aria-valuenow="Math.min(100, p.pct)" aria-valuemin="0" aria-valuemax="100" :aria-label="`PIN ${p.pin} quota used`">
                <div class="h-full rounded-full" :class="p.pct >= 100 ? 'bg-[#D72821]' : 'bg-amber-500'" :style="{ width: `${Math.min(100, p.pct)}%` }"></div>
              </div>
              <p class="mt-1 text-slate-500 tabular-nums">PIN {{ p.pin }} · {{ rp(p.used) }} of {{ rp(p.user_quota) }} · {{ p.used >= p.user_quota ? 'quota reached' : `${rp(p.user_quota - p.used)} left` }}</p>
            </div>
          </li>
        </ul>
        <p v-if="nearQuota.length > 8" class="mt-4 text-[11px] font-semibold text-slate-500">+{{ nearQuota.length - 8 }} more PINs in Dept Profiles</p>
      </div>
    </div>

    <!-- Modal: Detail Calls for Top Spender (Desain Premium & Glassmorphic Backdrop) -->
    <div v-if="isModalOpen" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-fade-in">
      <!-- Container Modal Box Utama (Menggunakan class .glass untuk menjamin integrasi tema Light/Dark yang presisi) -->
      <div class="glass rounded-[3rem] w-full max-w-4xl max-h-[80vh] flex flex-col shadow-2xl overflow-hidden transform scale-100 transition-all duration-300">
        
        
        <div class="p-8 border-b border-slate-100 dark:border-white/5 flex flex-col sm:flex-row justify-between items-start sm:items-center bg-slate-50/50 dark:bg-white/[0.01] gap-4">
          <div class="flex items-center gap-4">
            
            <div class="w-16 h-16 rounded-[1.5rem] bg-gradient-to-tr from-[#D72821] to-[#9e1b16] flex items-center justify-center text-2xl font-black text-white shadow-lg">
              {{ spenderName(selectedSpender).substring(0, 1).toUpperCase() }}
            </div>
            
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
          
          
          <div class="flex items-center gap-4 w-full sm:w-auto">
            
            <div class="relative w-full sm:w-64">
              <Search class="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#D72821] pointer-events-none" />
              <input 
                v-model="modalSearchQuery" 
                type="text" 
                placeholder="Search by destination or type..." 
                class="w-full bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-2xl py-2.5 pl-11 pr-4 text-xs font-bold outline-none focus:border-[#D72821]/50 focus:ring-4 focus:ring-[#D72821]/10 transition-all shadow-sm text-slate-900 dark:text-white" 
              />
            </div>
            
            <button @click="closeSpenderModal" class="p-2.5 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-500 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white transition-all">
              <X class="w-5 h-5" />
            </button>
          </div>
        </div>

        
        <div class="flex-1 overflow-y-auto p-8 space-y-8 custom-scrollbar">
          
          
          <div>
            <div class="flex items-center justify-between mb-4">
              <h4 class="text-xs font-black text-[#D72821] uppercase tracking-widest flex items-center gap-2">
                <span>Call Details Breakdown</span>
                <span class="px-2.5 py-0.5 bg-[#D72821]/15 text-[#D72821] rounded-full text-[10px] font-mono font-black border border-[#D72821]/10">
                  {{ filteredModalCalls.length }}
                </span>
              </h4>
            </div>

            
            <div v-if="isLoadingCalls" class="py-16 flex flex-col items-center justify-center gap-3 text-slate-500">
              <div class="w-8 h-8 border-4 border-[#D72821] border-t-transparent rounded-full animate-spin"></div>
              <p class="text-xs font-bold uppercase tracking-widest text-slate-600 dark:text-slate-400">Fetching calls data...</p>
            </div>

            
            <div v-else-if="filteredModalCalls.length === 0" class="py-16 text-center text-slate-500 italic text-xs border border-dashed border-slate-200 dark:border-white/10 rounded-2xl bg-slate-50/50 dark:bg-white/[0.01]">
              No calls matched your search criteria.
            </div>

            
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
                  
                  <tr v-for="(call, index) in paginatedModalCalls" :key="call.id" class="hover:bg-slate-50 dark:hover:bg-white/[0.01] transition-all">
                    
                    <td class="p-4 pl-6 text-slate-600 dark:text-slate-400 font-mono font-bold">
                      {{ (modalCurrentPage - 1) * modalItemsPerPage + index + 1 }}
                    </td>
                    
                    <td class="p-4">
                      
                      <div class="flex items-center gap-1.5 mb-1" title="Start Call (Dialing Time)">
                        <span class="w-1.5 h-1.5 rounded-full bg-[#D72821] shrink-0"></span>
                        <div class="text-[11px] font-bold text-[#D72821]">
                          {{ call.timeline?.dial_time ? formatTime(call.timeline.dial_time) : formatTime(call.normalized_time) }}
                        </div>
                        <div class="text-[8px] text-slate-600 dark:text-slate-400 uppercase font-mono font-black tracking-tighter">
                          Start
                        </div>
                      </div>
                      
                      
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
                      <div class="text-[10px] text-slate-500 font-black uppercase tracking-widest mt-1.5 pl-3">
                        {{ formatDateShort(call.normalized_time) }}
                      </div>
                    </td>
                    <!-- Kolom tujuan panggilan dengan nama berwarna merah Crimson Red (#D72821) sesuai request -->
                    <td class="p-4">
                      <!-- Menampilkan nama tujuan dengan warna merah Crimson Red yang kontras -->
                      <div v-if="call.destination_name" class="font-bold text-[#D72821] mb-0.5">
                        {{ call.destination_name }}
                      </div>
                      <!-- Menampilkan nomor ekstensi/telepon tujuan di bawahnya -->
                      <div class="font-mono" :class="call.destination_name ? 'text-[10px] text-slate-500 dark:text-slate-400 font-semibold' : 'text-sm font-black text-[#D72821]'">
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
                <ChevronLeft class="w-4 h-4" />
              </button>
              <button 
                @click="modalCurrentPage++" 
                :disabled="modalCurrentPage >= modalTotalPages"
                class="p-2.5 rounded-xl bg-[#D72821] text-white disabled:opacity-30 disabled:cursor-not-allowed hover:bg-[#b01e18] transition-all shadow-md shadow-[#D72821]/15 flex items-center justify-center border border-transparent"
              >
                <ChevronRight class="w-4 h-4" />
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
import { ref, onMounted, onUnmounted, computed, watch } from 'vue';
import { Search, AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, X, Database, Lock, Wallet } from 'lucide-vue-next';
import axios from '../../utils/axios';
import { store } from '../../store/billingStore';
import './Dashboard.css';

// Dashboard selalu bulan berjalan, tidak ikut filter periode di Cost Analytics
const now = new Date();
const curMonth = now.getMonth() + 1;
const curYear = now.getFullYear();
const today = now.getDate();
const monthQuery = (m, y) => `startMonth=${m}&startYear=${y}&endMonth=${m}&endYear=${y}`;
// Dari awal bulan ke-n sebelum bulan ini sampai akhir bulan ini; 2 bulan selalu cukup untuk 30 hari ke belakang
const sinceQuery = (n) => {
  const d = new Date(curYear, curMonth - 1 - n, 1);
  return `startMonth=${d.getMonth() + 1}&startYear=${d.getFullYear()}&endMonth=${curMonth}&endYear=${curYear}`;
};

const topCallers = ref([]);
const alerts = ref({ limited_pins: [], near_quota: [], import: {} });
const nearQuota = computed(() => alerts.value.near_quota.map(p => ({ ...p, pct: Math.floor((p.used / p.user_quota) * 100) })));
const totals = ref({ budget: 0, usage: 0, all_cost: 0 });
const dailyCost = ref([]);
const hourlyCost = ref([]);
const callTypeRows = ref([]);

// Departemen yang punya budget bulan ini, paling banyak terpakai dulu
const budgetDepts = ref([]);
const topupDepts = ref([]);
const usedPct = (d) => Math.round((d.usage / d.budget) * 100);
const isLow = (d) => d.remaining <= d.alert_threshold;
const fetchBudgets = async () => {
  try {
    const res = (await axios.get('/master/department-profiles')).data;
    budgetDepts.value = res.data.filter(d => d.budget > 0).sort((a, b) => usedPct(b) - usedPct(a));
    topupDepts.value = res.data.filter(d => d.topup_total > 0);
    totals.value = res.totals;
  } catch { budgetDepts.value = []; } // panel disembunyikan bila gagal, dashboard lain tetap jalan
};
const spenderName = (s) => s.name || (s.pin ? `PIN ${s.pin}` : `Ext ${s.caller_extension || '-'}`);

let refreshInterval;



const isModalOpen = ref(false);
const selectedSpender = ref({});
const spenderCalls = ref([]);
const isLoadingCalls = ref(false);

// Reactive state untuk input pencarian lokal di dalam modal
const modalSearchQuery = ref('');
// Reactive state untuk mencatat halaman paginasi aktif di dalam modal
const modalCurrentPage = ref(1);
// Konstanta untuk membatasi jumlah item panggilan yang tampil per halaman di modal
const modalItemsPerPage = 5;

/**
 * Properti terhitung (computed property) untuk memfilter daftar panggilan spender berdasarkan pencarian nomor tujuan atau tipe panggilan.
 * 
 * @returns {Array} Daftar panggilan spender yang telah terfilter
 */
const filteredModalCalls = computed(() => {
  // Jika query pencarian kosong, kembalikan daftar panggilan asli seluruhnya
  if (!modalSearchQuery.value) return spenderCalls.value;
  
  // Konversi input pencarian ke huruf kecil agar case-insensitive
  const q = modalSearchQuery.value.toLowerCase();
  
  // Memfilter panggilan berdasarkan kecocokan nomor tujuan atau tipe panggilan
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
  // Melakukan pembagian jumlah baris data dengan item per halaman dan dibulatkan ke atas
  return Math.ceil(filteredModalCalls.value.length / modalItemsPerPage) || 1;
});

/**
 * Properti terhitung (computed property) untuk memotong data panggilan dan mengembalikan hanya baris yang aktif di halaman terpilih.
 * 
 * @returns {Array} Potongan data panggilan untuk halaman aktif
 */
const paginatedModalCalls = computed(() => {
  // Menentukan indeks baris awal pemotongan data
  const start = (modalCurrentPage.value - 1) * modalItemsPerPage;
  // Memotong data dari indeks start hingga batas maksimum per halaman
  return filteredModalCalls.value.slice(start, start + modalItemsPerPage);
});

/**
 * Membuka modal rincian panggilan untuk spender terpilih.
 * Melakukan pemanggilan API ke backend untuk mengambil data riwayat panggilan secara detail.
 * 
 * @param {Object} spender - Objek data top spender yang dipilih dari UI
 * @returns {Promise<void>}
 */
const openSpenderModal = async (spender) => {
  // Menyimpan data spender yang diklik untuk ditampilkan detailnya di header modal
  selectedSpender.value = spender;
  // Menampilkan modal ke layar
  isModalOpen.value = true;
  // Mengaktifkan indikator loading selama proses pengambilan data berlangsung
  isLoadingCalls.value = true;
  
  // Mereset pencarian modal ke kosong agar fresh
  modalSearchQuery.value = '';
  // Mereset halaman paginasi modal kembali ke halaman 1
  modalCurrentPage.value = 1;
  
  try {
    // key = 'pin:<pin>' atau 'ext:<ekstensi>' (panggilan tanpa PIN)
    const response = await axios.get(`/reports/user-calls/${encodeURIComponent(spender.key)}?month=${curMonth}&year=${curYear}`);
    
    // Menyimpan data riwayat panggilan yang dikembalikan oleh server
    spenderCalls.value = response.data.data;
  } catch (err) {
    // Menangkap error jika proses pemanggilan API gagal dan mereset state data panggilan
    console.error('Failed to fetch spender call details', err);
    spenderCalls.value = [];
  } finally {
    // Menonaktifkan indikator loading setelah proses selesai
    isLoadingCalls.value = false;
  }
};

/**
 * Menutup modal rincian panggilan spender dan membersihkan state.
 */
const closeSpenderModal = () => {
  // Menyembunyikan modal dari layar
  isModalOpen.value = false;
  // Mereset objek spender yang terpilih
  selectedSpender.value = {};
  // Mengosongkan data riwayat panggilan agar tidak bocor ke penayangan berikutnya
  spenderCalls.value = [];
  // Mereset pencarian modal
  modalSearchQuery.value = '';
  // Mereset halaman modal
  modalCurrentPage.value = 1;
};

// Mengawasi perubahan input pencarian di modal untuk otomatis mengembalikan paginasi ke halaman 1
watch(modalSearchQuery, () => {
  modalCurrentPage.value = 1;
});

const rp = (n) => `Rp ${Math.round(n).toLocaleString()}`;

const kpiCards = computed(() => {
  const { budget, usage, all_cost } = totals.value;
  const atThreshold = budgetDepts.value.filter(isLow).length;
  return [
    { label: 'Cost this month', value: rp(all_cost), note: `${rp(usage)} counted against budgets` },
    { label: 'Budget used', value: budget ? `${Math.round((usage / budget) * 100)}%` : '-', note: budget ? `${rp(usage)} of ${rp(budget)}` : 'No department budgets set' },
    { label: 'Blocked PINs', value: alerts.value.limited_pins.length, note: `${atThreshold} department(s) at alert threshold` }
  ];
});

const compactRp = (n) => `Rp ${new Intl.NumberFormat('en', { notation: 'compact' }).format(n)}`;
// Langkah sumbu Y yang bulat (1/2/2.5/5 x 10^n) supaya label grid mudah dibaca
const niceStep = (v) => {
  if (v <= 0) return 1000;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 2.5, 5, 10].map(m => m * p).find(s => s >= v);
};
// Rentang dihitung mundur dari hari ini; 1 & 3 hari per jam, sisanya per hari
const RANGES = [{ days: 1, label: '1 day' }, { days: 3, label: '3 days' }, { days: 7, label: '1 week' }, { days: 30, label: '1 month' }];
const range = ref(7);
const pad = (n) => String(n).padStart(2, '0');
const dateKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const trend = computed(() => {
  const days = range.value;
  const hourly = days <= 3;
  const cost = new Map((hourly ? hourlyCost.value : dailyCost.value).map(r => [String(r.date).slice(0, hourly ? 13 : 10), parseFloat(r.total_cost) || 0]));
  const nowHour = new Date().getHours();
  const slots = [];
  for (let d = days - 1; d >= 0; d--) {
    const date = new Date(curYear, curMonth - 1, today - d);
    const dayShort = date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' });
    if (!hourly) {
      slots.push({ cost: cost.get(dateKey(date)) || 0, short: dayShort, full: date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) });
      continue;
    }
    for (let h = 0; h < 24; h++) {
      const future = d === 0 && h > nowHour;
      slots.push({
        cost: future ? null : cost.get(`${dateKey(date)} ${pad(h)}`) || 0,
        short: days === 1 ? `${pad(h)}:00` : h === 0 ? dayShort : `${pad(h)}:00`,
        full: `${dayShort} ${pad(h)}:00`
      });
    }
  }
  const step = niceStep(Math.max(0, ...slots.map(s => s.cost || 0)) / 4);
  const max = step * 4;
  const x = (i) => (i / (slots.length - 1)) * 100;
  const pts = slots.map((s, i) => (s.cost === null ? null : `${x(i)},${100 - (s.cost / max) * 100}`)).filter(Boolean);
  const last = pts.length - 1;
  // Label sumbu X: 1 hari tiap 3 jam, 3 hari tiap 12 jam, seminggu tiap hari, sebulan tiap 5 hari
  const every = { 1: 3, 3: 12, 7: 1, 30: 5 }[days];
  return {
    slots, max, x,
    total: Math.round(slots.reduce((s, v) => s + (v.cost || 0), 0)),
    label: days === 1 ? 'today' : `in the last ${RANGES.find(r => r.days === days).label.replace(/^1 /, '')}`,
    ticks: [0, step, step * 2, step * 3, max],
    points: pts.join(' '),
    area: `M ${x(0)},100 L ${pts.join(' L ')} L ${x(last)},100 Z`,
    tickIdx: slots.map((_, i) => i).filter(i => (days === 30 ? (slots.length - 1 - i) % every === 0 : i % every === 0))
  };
});
const hoverIdx = ref(null);
const hovered = computed(() => {
  const s = trend.value.slots[hoverIdx.value];
  return s && s.cost !== null ? s : null;
});
// Titik terdekat dari posisi kursor
const onTrendMove = (e) => {
  const r = e.currentTarget.getBoundingClientRect();
  const n = trend.value.slots.length;
  hoverIdx.value = Math.min(n - 1, Math.max(0, Math.round(((e.clientX - r.left) / r.width) * (n - 1))));
};

// Warna tetap per jenis panggilan (urutan ini juga urutan irisan) supaya warna tidak berubah saat datanya berubah
const TYPE_COLORS = { SLI: '#D72821', 'Mobile Phone': '#257de0', SLJJ: '#f2a600', Local: '#00b894', Internal: '#6a4ce2' };
const TYPE_ORDER = Object.keys(TYPE_COLORS);
const activeType = ref(null);
const callTypes = computed(() => {
  const rows = callTypeRows.value.map(r => ({ name: r.call_type || 'Unclassified', cost: Math.round(parseFloat(r.total_cost) || 0), calls: parseInt(r.total_calls, 10) || 0 }));
  const total = rows.reduce((s, r) => s + r.cost, 0);
  const rank = (name) => (TYPE_ORDER.includes(name) ? TYPE_ORDER.indexOf(name) : TYPE_ORDER.length);
  return rows
    .map(r => ({ ...r, color: TYPE_COLORS[r.name] || '#94a3b8', share: total ? Math.round((r.cost / total) * 100) : 0, frac: total ? r.cost / total : 0 }))
    .sort((a, b) => rank(a.name) - rank(b.name) || b.cost - a.cost);
});
const callTypeTotal = computed(() => callTypes.value.reduce((s, t) => s + t.cost, 0));
const activeRow = computed(() => callTypes.value.find(t => t.name === activeType.value) || null);
// Irisan donut pada lingkaran keliling 100; celah tipis antar irisan bila lebih dari satu
const donut = computed(() => {
  const slices = callTypes.value.filter(t => t.frac > 0);
  const gap = slices.length > 1 ? 0.6 : 0;
  let offset = 0;
  return slices.map(t => {
    const s = { name: t.name, color: t.color, offset, len: Math.max(0.1, t.frac * 100 - gap) };
    offset += t.frac * 100;
    return s;
  });
});
const topCallerMax = computed(() => Math.max(1, ...topCallers.value.map(c => parseFloat(c.total_cost) || 0)));
const topupTotal = computed(() => topupDepts.value.reduce((s, d) => s + d.topup_total, 0));

const fetchDashboardData = async () => {
  fetchBudgets();
  try {
    const [al, dc, hc, ct, tc] = await Promise.all([
      axios.get('/reports/dashboard-alerts'),
      axios.get(`/reports/utilization?${sinceQuery(2)}`),
      axios.get(`/reports/utilization?interval=hour&${sinceQuery(1)}`),
      axios.get(`/reports/summary?${monthQuery(curMonth, curYear)}`),
      axios.get(`/reports/top-callers?limit=10&${monthQuery(curMonth, curYear)}`)
    ]);
    alerts.value = al.data.data;
    dailyCost.value = dc.data.data;
    hourlyCost.value = hc.data.data;
    callTypeRows.value = ct.data.data;
    topCallers.value = tc.data.data;
  } catch (err) {
    console.error('Failed to fetch dashboard data', err);
  }
};

const formatTime = (isoString) => {
  if (!isoString) return '--:--';
  return new Date(isoString).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
};

const formatDateShort = (isoString) => {
  if (!isoString) return '--';
  return new Date(isoString).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
};

const formatDateTime = (isoString) => isoString ? `${formatDateShort(isoString)} ${formatTime(isoString)}` : '-';

onMounted(() => {
  fetchDashboardData();
  refreshInterval = setInterval(fetchDashboardData, 30000);
});

onUnmounted(() => {
  if (refreshInterval) clearInterval(refreshInterval);
});

watch(() => store.refreshCounter, fetchDashboardData);
</script>

<style scoped>
select {
  appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%23D72821'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M19 9l-7 7-7-7'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 0px center;
  background-size: 12px;
  padding-right: 15px;
}

.glass {
  background: rgba(255, 255, 255, 0.03);
  backdrop-filter: blur(20px);
  border: 1px solid rgba(255, 255, 255, 0.05);
}

.glass-red {
  background: linear-gradient(135deg, #D72821 0%, #9e1b16 100%);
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

.animate-fade-in {
  animation: fadeIn 0.8s ease-out;
}

@keyframes fadeIn {
  from { opacity: 0; transform: translateY(20px); }
  to { opacity: 1; transform: translateY(0); }
}

.animate-slide-up {
  animation: slideUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards;
  opacity: 0;
}

@keyframes slideUp {
  from { opacity: 0; transform: translateY(30px); }
  to { opacity: 1; transform: translateY(0); }
}

.scroll-mask {
  mask-image: linear-gradient(to bottom, black 80%, transparent 100%);
}
</style>
