<template>
  <div class="space-y-8 relative animate-fade-in">
    <!-- Notification Toast -->
    <div v-if="notification" class="fixed top-8 right-8 z-[100] px-6 py-4 rounded-2xl shadow-2xl border border-white/20 animate-fade-in flex items-center gap-3 max-w-md"
         :class="notification.type === 'success' ? 'bg-emerald-500 text-white' : 'bg-[#D72821] text-white'">
      <CheckCircle2 v-if="notification.type === 'success'" class="w-5 h-5 flex-shrink-0" />
      <AlertCircle v-else class="w-5 h-5 flex-shrink-0" />
      <p class="font-black tracking-wide text-sm">{{ notification.message }}</p>
    </div>


    <div class="flex flex-wrap justify-between items-end gap-4">
      <div class="relative">
        <span class="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Period</span>
        <button type="button" @click="showMonthPicker = !showMonthPicker" :aria-expanded="showMonthPicker"
                class="px-4 py-2.5 min-w-40 text-left bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-sm font-bold text-slate-900 dark:text-white outline-none focus:border-[#D72821]/50">
          {{ monthNames[pickMonth] }} {{ pickYear }}
        </button>
        <template v-if="showMonthPicker">
          <div class="fixed inset-0 z-20" @click="showMonthPicker = false"></div>
          <div class="absolute left-0 top-full mt-2 z-30 w-64 p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-xl">
            <div class="flex items-center justify-between mb-2">
              <button type="button" @click="pickYear--; fetchProfiles()" aria-label="Previous year" class="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"><ChevronLeft :size="16" /></button>
              <span class="text-sm font-black text-slate-900 dark:text-white">{{ pickYear }}</span>
              <button type="button" @click="pickYear++; fetchProfiles()" aria-label="Next year" class="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"><ChevronRight :size="16" /></button>
            </div>
            <div class="grid grid-cols-3 gap-1.5">
              <button v-for="(m, i) in monthNames" :key="m" type="button" @click="chooseMonth(i)"
                      class="py-2 rounded-lg text-xs font-bold transition-colors"
                      :class="i === pickMonth ? 'bg-[#D72821] text-white' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10'">{{ m.slice(0, 3) }}</button>
            </div>
          </div>
        </template>
      </div>
      <button @click="openModal()"
              class="flex items-center gap-3 bg-[#D72821] hover:bg-[#b01e19] text-white px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all shadow-lg shadow-[#D72821]/30 hover:scale-105 active:scale-95">
        <span>Add Department Profile</span>
      </button>
    </div>

    <!-- Totals across all departments -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <div v-for="stat in stats" :key="stat.label" class="glass rounded-2xl p-5 border border-slate-200 dark:border-white/10">
        <p class="text-[10px] font-black text-slate-500 uppercase tracking-widest">{{ stat.label }}</p>
        <p class="mt-2 text-xl font-black" :class="stat.warn ? 'text-[#D72821]' : 'text-slate-900 dark:text-white'">{{ stat.value }}</p>
        <p v-if="stat.note" class="mt-1 text-[11px] text-slate-500">{{ stat.note }}</p>
      </div>
    </div>

    <div class="glass rounded-[2rem] overflow-hidden border border-slate-200 dark:border-white/10">
      <div class="p-6 border-b border-slate-200 dark:border-white/5 flex flex-wrap justify-between items-center gap-4">
        <h4 class="text-xl font-black text-[#D72821] tracking-tight">Department Profiles</h4>
        <div class="flex flex-wrap items-center gap-3">
          <div class="relative w-full sm:w-56">
            <Search class="absolute left-4 top-1/2 -translate-y-1/2 w-3 h-3 text-[#D72821]" />
            <input v-model="searchQuery" type="text" placeholder="Search department..." aria-label="Search department"
                   class="w-full bg-white dark:bg-white/5 border border-[#D72821]/30 dark:border-white/10 rounded-xl py-2 pl-10 pr-4 text-xs text-slate-900 dark:text-white outline-none focus:border-[#D72821] transition-all shadow-sm" />
          </div>
          <div class="flex rounded-xl border border-slate-200 dark:border-white/10 overflow-hidden" role="group" aria-label="View">
            <button v-for="v in views" :key="v.value" type="button" @click="setView(v.value)" :aria-pressed="view === v.value"
                    class="flex items-center gap-2 px-3 py-2 text-[10px] font-black uppercase tracking-wider transition-all"
                    :class="view === v.value ? 'bg-[#D72821] text-white' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5'">
              <component :is="v.icon" class="w-4 h-4" />{{ v.label }}
            </button>
          </div>
        </div>
      </div>

      <p v-if="filtered.length === 0" class="p-8 text-center text-slate-500 text-sm">No department profiles found.</p>

      <!-- Grid view -->
      <div v-else-if="view === 'grid'" class="p-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <div v-for="d in paged" :key="d.id" class="rounded-2xl p-5 border border-slate-200 dark:border-white/10 bg-white/50 dark:bg-white/[0.02] flex flex-col gap-4">
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <p class="text-sm font-black text-slate-900 dark:text-white truncate">{{ d.name }}</p>
              
            </div>
            <div class="flex gap-2 flex-shrink-0">
              <button @click="openModal(d)" class="p-2 rounded-xl bg-blue-500/10 text-blue-500 hover:bg-blue-500 hover:text-white transition-all" title="Edit" :aria-label="`Edit ${d.name}`"><Pencil class="w-4 h-4" /></button>
              <button @click="askDelete(d.id)" class="p-2 rounded-xl bg-[#D72821]/10 text-[#D72821] hover:bg-[#D72821] hover:text-white transition-all" title="Delete" :aria-label="`Delete ${d.name}`"><Trash2 class="w-4 h-4" /></button>
            </div>
          </div>
          <p class="text-xs text-slate-600 dark:text-slate-400">PIC: {{ d.pic_name || '-' }}<span v-if="d.pic_email"> · {{ d.pic_email }}</span></p>
          <div>
            <div class="flex justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
              <span>{{ rp(d.usage) }}</span>
              <span class="text-slate-500">{{ d.budget > 0 ? `of ${rp(d.budget)}` : 'No budget set' }}</span>
            </div>
            <div v-if="d.budget > 0" class="mt-2 h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden" role="progressbar" :aria-valuenow="percent(d)" aria-valuemin="0" aria-valuemax="100" :aria-label="`${d.name} budget used`">
              <div class="h-full rounded-full" :class="isLow(d) ? 'bg-[#D72821]' : 'bg-emerald-500'" :style="{ width: percent(d) + '%' }"></div>
            </div>
            <p v-if="d.budget > 0" class="mt-1.5 text-[11px]" :class="isLow(d) ? 'text-[#D72821] font-bold' : 'text-slate-500'">Remaining {{ rp(d.remaining) }}<span v-if="d.topup_count" class="font-normal text-slate-500"> · incl. {{ d.topup_count }} temp. balance ({{ rp(d.topup_total) }})</span></p>
          </div>
          <div class="mt-auto flex flex-wrap items-center justify-between gap-2">
            <p class="text-[11px] text-slate-500">{{ d.pin_count }} PIN · {{ d.total_calls }} calls this period<span v-if="d.limited_pins" class="font-bold text-[#D72821]"> · {{ d.limited_pins }} limited</span></p>
            <div class="flex gap-2">
              <button @click="openTopup(d)" :class="actionBtn">Temp. balance</button>
            </div>
          </div>
        </div>
      </div>

      <!-- List view -->
      <div v-else class="overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="bg-slate-50 dark:bg-white/[0.02] text-[10px] text-slate-600 dark:text-slate-400 uppercase tracking-widest font-bold">
            <tr>
              <th class="p-4 pl-8 w-12">#</th>
              <th class="p-4">Name</th>
              <th class="p-4">PIC</th>
              <th class="p-4 text-right">Budget</th>
              <th class="p-4 text-right">Used</th>
              <th class="p-4 text-right">Remaining</th>
              <th class="p-4 text-right">PIN</th>
              <th class="p-4 text-right pr-8">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200 dark:divide-white/5">
            <tr v-for="(d, i) in paged" :key="d.id" class="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-all">
              <td class="p-4 pl-8 text-slate-500 text-[10px] tabular-nums">{{ (currentPage - 1) * perPage + i + 1 }}</td>
              <td class="p-4 text-xs font-semibold text-slate-800 dark:text-slate-300">{{ d.name }}</td>
              <td class="p-4 text-xs text-slate-600 dark:text-slate-400">{{ d.pic_name || '-' }}</td>
              <td class="p-4 text-xs text-right whitespace-nowrap">{{ d.budget > 0 ? rp(d.budget) : '-' }}<span v-if="d.topup_count" class="block text-[10px] text-slate-500">incl. {{ d.topup_count }} temp. balance</span></td>
              <td class="p-4 text-xs text-right whitespace-nowrap">{{ rp(d.usage) }}</td>
              <td class="p-4 text-xs text-right whitespace-nowrap font-bold" :class="isLow(d) ? 'text-[#D72821]' : ''">{{ d.budget > 0 ? rp(d.remaining) : '-' }}</td>
              <td class="p-4 text-xs text-right whitespace-nowrap">{{ d.pin_count }}<span v-if="d.limited_pins" class="block font-bold text-[#D72821]">{{ d.limited_pins }} limited</span></td>
              <td class="p-4 pr-8 text-right whitespace-nowrap">
                <button @click="openTopup(d)" :class="[actionBtn, 'mr-2']">Temp. balance</button>
                <button @click="openModal(d)" class="p-2 mr-2 rounded-xl bg-blue-500/10 text-blue-500 hover:bg-blue-500 hover:text-white transition-all" title="Edit" :aria-label="`Edit ${d.name}`"><Pencil class="w-4 h-4" /></button>
                <button @click="askDelete(d.id)" class="p-2 rounded-xl bg-[#D72821]/10 text-[#D72821] hover:bg-[#D72821] hover:text-white transition-all" title="Delete" :aria-label="`Delete ${d.name}`"><Trash2 class="w-4 h-4" /></button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Pagination Footer -->
      <div v-if="filtered.length > 0" class="p-6 border-t border-slate-100 dark:border-white/5 flex justify-between items-center bg-slate-50/50 dark:bg-white/[0.01]">
        <span class="text-[10px] text-slate-500 dark:text-slate-400 uppercase tracking-widest font-bold">
          Page {{ currentPage }} of {{ totalPages }}
        </span>
        <div class="flex items-center gap-2">
          <button @click="currentPage--" :disabled="currentPage === 1" aria-label="Previous page"
                  class="p-2.5 rounded-xl bg-[#D72821] text-white disabled:opacity-30 disabled:cursor-not-allowed hover:bg-[#b01e18] transition-all shadow-md shadow-[#D72821]/15 flex items-center justify-center border border-transparent">
            <ChevronLeft class="w-4 h-4" />
          </button>
          <div class="flex gap-1.5 px-2">
            <button v-for="page in visiblePages" :key="page" @click="currentPage = page"
                    class="w-9 h-9 rounded-xl flex items-center justify-center text-xs font-black transition-all"
                    :class="currentPage === page ? 'bg-[#D72821] text-white shadow-md shadow-[#D72821]/20' : 'bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-600 dark:text-slate-400'">
              {{ page }}
            </button>
          </div>
          <button @click="currentPage++" :disabled="currentPage >= totalPages" aria-label="Next page"
                  class="p-2.5 rounded-xl bg-[#D72821] text-white disabled:opacity-30 disabled:cursor-not-allowed hover:bg-[#b01e18] transition-all shadow-md shadow-[#D72821]/15 flex items-center justify-center border border-transparent">
            <ChevronRight class="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>

    <!-- Modal Form -->
    <div v-if="showModal" class="fixed inset-0 flex items-center justify-center z-50 p-4 bg-slate-900/20 backdrop-blur-sm animate-fade-in">
      <div class="modal-bg bg-[#111111] rounded-[2rem] w-full max-w-[90rem] overflow-visible shadow-2xl border border-white/10">
        <div class="modal-header rounded-t-[2rem] p-6 border-b border-white/5 flex justify-between items-center bg-white/[0.01]">
          <h2 class="text-xl font-black text-[#D72821] tracking-tight">{{ form.id ? 'Edit Department Profile' : 'Add Department Profile' }}</h2>
          <RouterLink v-if="form.id" :to="{ path: '/invoice', query: { type: 'dept', open: form.id } }" @click="usePeriod"
                      class="ml-auto mr-3 text-[10px] font-black uppercase tracking-widest text-[#D72821] hover:underline" :title="`Department invoice for ${monthNames[pickMonth]} ${pickYear}`">Open invoice</RouterLink>
          <button @click="showModal = false" class="p-2 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-500 transition-all" aria-label="Close"><X class="w-4 h-4" /></button>
        </div>
        <form @submit.prevent="saveProfile" @invalid.capture="tab = 'settings'" class="p-6 space-y-6 max-h-[88vh] overflow-y-auto">
          <div class="flex gap-6 border-b border-white/10" role="tablist">
            <button v-for="t in tabs" :key="t.value" type="button" role="tab" :aria-selected="tab === t.value" @click="tab = t.value"
                    class="-mb-px pb-3 text-[11px] font-black uppercase tracking-widest border-b-2 transition-colors"
                    :class="tab === t.value ? 'border-[#D72821] text-[#D72821]' : 'border-transparent text-slate-500 hover:text-slate-400'">{{ t.label }}</button>
          </div>

          <div v-show="tab === 'settings'" class="grid grid-cols-1 gap-x-10 gap-y-6 lg:grid-cols-2">
          <section class="space-y-4">
            <h3 class="text-[11px] font-black uppercase tracking-widest text-[#D72821]">Profile</h3>
            <div>
              <label class="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5" for="f-name">Department name</label>
              <input id="f-name" v-model="form.name" type="text" maxlength="255" required :class="inputClass">
            </div>
            <div class="grid sm:grid-cols-2 gap-4">
              <div>
                <label class="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5" for="f-pic">PIC name</label>
                <input id="f-pic" v-model="form.pic_name" type="text" maxlength="255" :class="inputClass">
              </div>
              <div>
                <label class="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5" for="f-email">PIC email (alerts)</label>
                <input id="f-email" v-model="form.pic_email" type="email" maxlength="255" :class="inputClass">
              </div>
            </div>
            <div>
              <label class="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5" for="f-teams">Teams</label>
              <div v-if="deptTeams.length || teamAdds.length" class="flex flex-wrap gap-1.5 mb-2">
                <span v-for="t in deptTeams" :key="t.id" class="px-2.5 py-0.5 rounded-lg bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-300 text-xs font-bold">{{ t.name }}</span>
                <span v-for="(t, i) in teamAdds" :key="t.id || `new-${t.name}`" class="inline-flex items-center gap-1 pl-2.5 pr-1 py-0.5 rounded-lg bg-[#D72821]/10 text-[#D72821] text-xs font-bold">
                  {{ t.name }}<span class="font-normal">{{ t.id ? `· from ${t.from}` : '· new' }}</span>
                  <button type="button" @click="teamAdds.splice(i, 1)" :aria-label="`Remove ${t.name}`" class="p-0.5 rounded hover:bg-[#D72821] hover:text-white"><X :size="12" /></button>
                </span>
              </div>
              <BaseSelect id="f-teams" :model-value="null" :options="teamOptions" searchable creatable aria-label="Team"
                          placeholder="Add a team: pick one or type a new name" @update:model-value="addTeam" @create="newTeam" />
              <p class="mt-1 text-[11px] text-slate-500">Saved with the profile. A team picked from another department moves here with its users. From then on, their calls whose PIN is not in a department count here; earlier calls stay with the old department. Move their PINs in the PINs tab too. Delete a team in the Teams menu.</p>
            </div>
          </section>

          <section class="space-y-4">
            <h3 class="text-[11px] font-black uppercase tracking-widest text-[#D72821]">Budget</h3>
            <div class="grid sm:grid-cols-2 gap-4 items-start">
              <div>
                <label class="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5" for="f-budget">Monthly budget (Rp)</label>
                <MoneyInput id="f-budget" v-model="form.monthly_budget" required :class="inputClass" />
                <p v-for="u in (form.id ? detail?.upcoming_budgets || [] : [])" :key="u.period" class="mt-1 text-[11px] font-bold text-amber-700 dark:text-amber-400">Scheduled: {{ rp(u.amount) }} from {{ periodLabel(u.period) }}</p>
              </div>
              <div>
                <label class="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5" for="f-threshold">Alert threshold (Rp)</label>
                <MoneyInput id="f-threshold" v-model="form.alert_threshold" required :class="inputClass" />
              </div>
            </div>
            <div>
              <label class="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5" for="f-enforce">Enforcing level when quota is used up</label>
              <BaseSelect id="f-enforce" v-model="form.enforce_level" :options="[{ value: null, label: 'Server default (level 0 unless set on the server)' }, ...levelOptions(form.enforce_level)]" />
            </div>
          </section>

          <section class="space-y-3 lg:col-span-2">
            <h3 class="text-[11px] font-black uppercase tracking-widest text-[#D72821]">Call rates</h3>
            <p class="text-xs text-slate-500">Default follows the Call Category menu. Custom sets this department's own rate per second. A change applies to calls imported after saving; calls already billed keep their cost.</p>
            <p v-if="!form.id" class="text-xs text-slate-500">Save the profile first to set custom rates.</p>
            <ul v-else class="divide-y divide-slate-200 dark:divide-white/10 rounded-xl border border-slate-200 dark:border-white/10 text-xs">
              <li v-for="r in rates" :key="r.call_type_id" class="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5">
                <span class="w-28 font-bold text-slate-800 dark:text-slate-200">{{ r.name }}</span>
                <div class="flex gap-1" role="group" :aria-label="`${r.name} rate`">
                  <button v-for="m in ['default', 'custom']" :key="m" type="button" @click="r.mode = m" :aria-pressed="r.mode === m"
                          class="px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-colors"
                          :class="r.mode === m ? 'bg-[#D72821] text-white' : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-400 hover:text-[#D72821]'">{{ m }}</button>
                </div>
                <span v-if="r.mode === 'default'" class="tabular-nums text-slate-600 dark:text-slate-400">{{ rateText(r.default_rate) }}</span>
                <div v-else class="flex items-center gap-2">
                  <div class="w-36"><MoneyInput :id="`rate-${r.call_type_id}`" v-model="r.value" :decimals="4" required :aria-label="`${r.name} custom rate per second`" :class="inputClass" /></div>
                  <span class="text-slate-500">/s · default {{ rateText(r.default_rate) }}</span>
                </div>
              </li>
              <li v-if="!rates.length" class="px-4 py-2.5 text-slate-500">No billable call type. Add one in the Call Category menu.</li>
            </ul>
          </section>

          <section v-if="form.id" class="space-y-3 lg:col-span-2">
            <div class="flex items-center justify-between gap-3">
              <h3 class="text-[11px] font-black uppercase tracking-widest text-[#D72821]">Temporary balance · {{ monthNames[pickMonth] }} {{ pickYear }}<span class="text-slate-500"> ({{ topups.length }} · {{ rp(topups.reduce((s, t) => s + t.amount, 0)) }}<template v-if="detail && topups.length"> · used {{ rp(detail.topup_used) }}<template v-if="expiredLost"> · {{ rp(expiredLost) }} lost on expiry</template> · unused {{ rp(detail.topup_total - detail.topup_used) }} is lost at reset</template>)</span></h3>
              <button type="button" @click="openTopup(detail)" :class="actionBtn">Temp. balance</button>
            </div>
            <p v-if="topups.length === 0" class="text-xs text-slate-500">No temporary balance this period.</p>
            <ul v-else class="divide-y divide-slate-200 dark:divide-white/10 rounded-xl border border-slate-200 dark:border-white/10 text-xs">
              <li v-for="t in topups" :key="t.id" class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2.5">
                <span class="font-bold tabular-nums text-slate-800 dark:text-slate-200">{{ rp(t.amount) }}</span>
                <span class="min-w-0 flex-1 truncate text-slate-500">{{ t.note || '-' }}</span>
                <span class="whitespace-nowrap text-slate-500">{{ t.created_by || '-' }} · {{ new Date(t.created_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) }}</span>
                <span class="basis-full text-[11px] font-semibold" :class="topupState(t).active ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500'">{{ topupState(t).text }}</span>
              </li>
            </ul>
          </section>
          <section v-else class="space-y-1 lg:col-span-2">
            <h3 class="text-[11px] font-black uppercase tracking-widest text-[#D72821]">Temporary balance</h3>
            <p class="text-xs text-slate-500">Advance for the current month when the budget runs out. Save the profile first, then add it with the Temp. balance button here.</p>
          </section>


          </div>

          <div v-show="tab === 'pins'" class="space-y-6 min-w-0">
          <section>
            <h3 class="mb-3 text-[11px] font-black uppercase tracking-widest text-[#D72821]"><label for="f-pins">Add PINs</label></h3>
            <PinPicker id="f-pins" v-model="pinsList" :users="allUsers" :exclude="pins.map(p => p.pin)" placeholder="Search a PIN or name, or type PINs / a range like 1010-1050" />
            <p v-if="pinResult" class="mt-1.5 text-[11px] text-amber-700">{{ pinResult }}</p>
          </section>

          <div v-if="form.id" class="rounded-2xl border border-slate-200 dark:border-white/10 overflow-hidden">
            <div class="flex flex-wrap items-center justify-between gap-3 p-4 border-b border-slate-200 dark:border-white/10">
              <div class="min-w-0">
                <h3 class="text-[11px] font-black uppercase tracking-widest text-[#D72821]">PINs of this department ({{ pins.length }})</h3>
                <p class="mt-1 text-[10px] text-slate-500">Usage for {{ monthNames[pickMonth] }} {{ pickYear }} · PIN = authorizationCodeValue · Description = authCodeDescription · Level = authorizationLevel in CUCM · Owner = name in Users Profile. Changing Owner or Level here saves to Users Profile; a level change is written to CUCM.</p>
                <p class="mt-1 text-[10px] text-slate-500">A PIN can call only while both its user quota and the department budget have room. Excl. dept: keeps calling when the department budget is used up, and its calls do not use the budget. Excl. user: its user quota does not apply. Tick both for unlimited. Usage is always recorded. The same boxes are in the Users Profile menu.</p>
              </div>
              <div class="flex items-center gap-4">
                <input v-if="pins.length" v-model="pinQuery" type="text" placeholder="Search PIN or description" aria-label="Search PIN or description"
                       class="modal-input w-56 px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-xs text-white outline-none focus:border-[#D72821]/50">
              </div>
            </div>
            <p v-if="pins.length === 0" class="p-6 text-xs text-slate-500">No PINs yet.</p>
            <p v-else-if="shownPins.length === 0" class="p-6 text-xs text-slate-500">No PIN matches.</p>
            <div v-else class="overflow-x-auto">
              <table class="w-full min-w-[62rem] text-left text-sm">
                <thead class="bg-slate-50 dark:bg-white/[0.02] text-slate-600 dark:text-slate-400">
                  <tr>
                    <th class="p-3 text-[10px] font-bold uppercase tracking-widest pl-4 w-10">#</th>
                    <th class="p-3 text-[10px] font-bold uppercase tracking-widest">PIN</th>
                    <th class="p-3 text-[10px] font-bold uppercase tracking-widest">Owner</th>
                    <th class="p-3 text-[10px] font-bold uppercase tracking-widest" title="Team of the PIN's user (Users Profile)">Team</th>
                    <th class="p-3 text-[10px] font-bold uppercase tracking-widest">Description</th>
                    <th class="p-3 text-[10px] font-bold uppercase tracking-widest">Level</th>
                    <th class="p-3 text-[10px] font-bold uppercase tracking-widest">User quota (Rp)</th>
                    <th class="p-3 text-[10px] font-bold uppercase tracking-widest text-right">Usage</th>
                    <th class="p-3 text-[10px] font-bold uppercase tracking-widest text-center" title="Not limited by the department budget; its calls do not use the budget">Excl. dept</th>
                    <th class="p-3 text-[10px] font-bold uppercase tracking-widest text-center" title="Its user quota does not apply">Excl. user</th>
                    <th class="p-3 text-[10px] font-bold uppercase tracking-widest pr-4 w-12"><span class="sr-only">Remove</span></th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-200 dark:divide-white/5">
                  <template v-for="(p, i) in shownPins" :key="p.id">
                  <tr class="align-top hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-all">
                    <td class="p-3 pl-4 text-[10px] text-slate-500 tabular-nums">{{ i + 1 }}</td>
                    <td class="p-3 text-sm font-black tabular-nums text-[#D72821] whitespace-nowrap">
                      <button type="button" @click="openCalls(p)" class="hover:underline" :title="`Show calls of PIN ${p.pin}`">{{ p.pin }}</button>
                      <span v-if="p.is_limited" class="block text-[9px] font-black uppercase tracking-wider text-[#D72821]">{{ p.limit_reason === 'user' ? 'Limited · user quota' : 'Limited' }}</span>
                    </td>
                    <td class="p-3 text-xs font-bold whitespace-nowrap">
                      <div class="flex items-center gap-1">
                        <input v-if="p.user_id" type="text" maxlength="255" :value="p.owner_name || ''" placeholder="No name" :aria-label="`Name of PIN ${p.pin} in Users Profile`"
                               @change="saveUser(p, { name: $event.target.value })"
                               class="modal-input w-full min-w-36 px-3 py-1.5 bg-white/5 border border-white/10 rounded-lg text-xs font-bold text-white outline-none focus:border-[#D72821]/50">
                        <span v-else class="text-slate-500" title="This PIN is not in Users Profile: run Sync from CUCM in Users Profile">Not in Users Profile</span>
                        <button type="button" @click="openPin = openPin === p.id ? null : p.id" :aria-expanded="openPin === p.id" :aria-label="`Calls by type and links for PIN ${p.pin}`"
                                class="p-1 rounded-lg text-slate-500 hover:text-[#D72821] hover:bg-[#D72821]/10" title="Calls by type and links">
                          <ChevronDown class="w-3.5 h-3.5 transition-transform" :class="openPin === p.id && 'rotate-180'" />
                        </button>
                      </div>
                    </td>
                    <td class="p-3">
                      <BaseSelect v-if="p.user_id" inline :modelValue="p.team_id" :options="pinTeamOptions(p)" placeholder="No team"
                                  @update:modelValue="v => v !== p.team_id && savePin(p, { team_id: v })" :aria-label="`Team of PIN ${p.pin}`" />
                      <span v-else class="text-xs text-slate-500" title="No user for this PIN in Users Profile">-</span>
                    </td>
                    <td class="p-3">
                      <input :id="`pd-${p.id}`" type="text" maxlength="100" :value="p.description || ''" placeholder="-" aria-label="Description (authCodeDescription)"
                             @change="savePin(p, { description: $event.target.value })"
                             class="modal-input w-full min-w-36 px-3 py-1.5 bg-white/5 border border-white/10 rounded-lg text-xs font-bold text-white outline-none focus:border-[#D72821]/50">
                    </td>
                    <td class="p-3">
                      <template v-if="p.user_id">
                        <span v-if="p.is_limited && p.limited_level !== null" class="block px-2 text-xs font-bold whitespace-nowrap text-[#D72821]" title="Current level in CUCM while limited">{{ levelInfo(p.limited_level).text }} · limited</span>
                        <span v-if="p.is_limited" class="block px-2 text-[10px] text-slate-500">Given back when unlocked:</span>
                        <BaseSelect inline :modelValue="p.authorization_level" :options="levelOptions(p.authorization_level)" placeholder="-"
                                    @update:modelValue="v => v !== p.authorization_level && (levelChange = { pin: p, level: v })" :aria-label="`Level of PIN ${p.pin}`" />
                        <RouterLink v-if="levelInfo(p.authorization_level)?.missing" to="/master-call-types" class="block px-2 text-[10px] font-bold text-amber-700 dark:text-amber-400 hover:underline" title="No call type rule for this level: calls are billed Rp 0">Set rate in Call Category</RouterLink>
                      </template>
                      <template v-else-if="p.is_limited && p.limited_level !== null">
                        <span class="block text-xs font-bold whitespace-nowrap text-[#D72821]" title="Current level in CUCM while limited">{{ levelInfo(p.limited_level).text }}</span>
                        <span class="block text-[10px] text-slate-500 whitespace-nowrap" title="Level given back when the PIN is unlocked">was {{ levelInfo(p.authorization_level)?.text ?? '-' }}</span>
                      </template>
                      <span v-else-if="levelInfo(p.authorization_level)" class="text-xs font-bold whitespace-nowrap"
                            :class="levelInfo(p.authorization_level).missing ? 'text-amber-700 dark:text-amber-400' : 'text-slate-700 dark:text-slate-300'"
                            :title="levelInfo(p.authorization_level).missing ? 'No call type rule for this level in Call Category: calls are billed Rp 0' : 'From CUCM (Sync from CUCM in Users Profile)'">{{ levelInfo(p.authorization_level).text }}</span>
                      <span v-else class="text-xs text-slate-500">-</span>
                    </td>
                    <td class="p-3">
                      <MoneyInput :id="`pq-${p.id}`" v-model="p.user_quota" :disabled="p.is_user_excluded"
                             :placeholder="p.is_user_excluded ? 'Unlimited' : 'No quota'"
                             aria-label="User quota per month in Rp, empty means no quota"
                             @change="savePin(p, { user_quota: $event })"
                             class="modal-input w-36 px-2 py-1.5 bg-white/5 border border-white/10 rounded-lg text-xs font-bold text-white outline-none focus:border-[#D72821]/50 disabled:opacity-50" />
                    </td>
                    <td class="p-3 text-right text-[11px] text-slate-500 whitespace-nowrap">
                      <span class="block text-xs font-bold text-slate-700 dark:text-slate-300">{{ rp(p.cost) }}</span>
                      {{ p.calls }} calls · {{ minutes(p.duration) }}
                    </td>
                    <td class="p-3 text-center">
                      <input type="checkbox" :checked="p.is_excluded" @change="togglePin(p, 'is_excluded', $event.target.checked)" :aria-label="`Exclude PIN ${p.pin} from the department budget`" class="w-4 h-4 accent-[#D72821]">
                    </td>
                    <td class="p-3 text-center">
                      <input type="checkbox" :checked="p.is_user_excluded" @change="togglePin(p, 'is_user_excluded', $event.target.checked)" :aria-label="`Exclude PIN ${p.pin} from its user quota`" class="w-4 h-4 accent-[#D72821]">
                    </td>
                    <td class="p-3 pr-4 text-right">
                      <button type="button" @click="pinMove = { pin: p, department_id: null, team_id: null }" :disabled="p.is_limited" class="mb-1 p-1.5 rounded-lg bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:bg-[#D72821] hover:text-white transition-all disabled:opacity-40 disabled:cursor-not-allowed" :title="p.is_limited ? 'Unlock the PIN first: raise its user quota, tick Exclude or add temporary balance' : 'Move to another department'" :aria-label="`Move PIN ${p.pin} to another department`"><ArrowRightLeft class="w-3.5 h-3.5" /></button>
                      <button type="button" @click="pinToRemove = p" :disabled="p.is_limited" class="p-1.5 rounded-lg bg-[#D72821]/10 text-[#D72821] hover:bg-[#D72821] hover:text-white transition-all disabled:opacity-40 disabled:cursor-not-allowed" :title="p.is_limited ? 'Unlock the PIN first: raise its user quota, tick Exclude or add temporary balance' : 'Remove PIN'" aria-label="Remove PIN"><Trash2 class="w-3.5 h-3.5" /></button>
                    </td>
                  </tr>
                  <tr :class="openPin === p.id ? 'bg-slate-50/60 dark:bg-white/[0.02]' : '!border-0'">
                    <td colspan="11" class="p-0">
                      <div class="grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none"
                           :class="openPin === p.id ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'" :inert="openPin !== p.id">
                        <div class="overflow-hidden">
                          <div class="px-4 pb-4 pt-2">
                            <div class="mb-2 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
                              <p class="text-[10px] font-black uppercase tracking-widest text-slate-500">Calls by type · {{ p.owner_name || p.description || p.pin }} · {{ monthNames[pickMonth] }} {{ pickYear }}</p>
                              <nav class="flex gap-4 text-[10px] font-black uppercase tracking-widest" :aria-label="`Open PIN ${p.pin} in`">
                                <RouterLink :to="{ path: '/invoice', query: { type: 'user', open: `pin:${p.pin}` } }" @click="usePeriod" class="text-[#D72821] hover:underline">Invoice</RouterLink>
                                <RouterLink :to="{ path: '/call-logs', query: { q: p.pin } }" @click="usePeriod" class="text-[#D72821] hover:underline">Call Logs</RouterLink>
                                <RouterLink :to="{ path: '/master-users', query: { q: p.pin } }" class="text-[#D72821] hover:underline">Users Profile</RouterLink>
                              </nav>
                            </div>
                            <p v-if="p.by_type.length === 0" class="text-xs text-slate-500">No calls this period.</p>
                            <div v-else :class="[tblWrap, 'max-w-3xl bg-white dark:bg-transparent']">
                              <table class="w-full text-xs">
                                <thead><tr :class="tblHead">
                                  <th class="px-4 py-2.5">Type</th><th class="px-4 py-2.5 text-right">Calls</th><th class="px-4 py-2.5 text-right">Duration</th><th class="px-4 py-2.5 text-right">Cost</th><th class="px-4 py-2.5 w-1/4">Share</th>
                                </tr></thead>
                                <tbody :class="tblBody">
                                  <tr v-for="t in p.by_type" :key="t.call_type" :class="tblRow">
                                    <td class="px-4 py-2.5 font-bold text-slate-700 dark:text-slate-300">{{ t.call_type }}</td>
                                    <td class="px-4 py-2.5 text-right tabular-nums text-slate-500">{{ t.calls }}</td>
                                    <td class="px-4 py-2.5 text-right tabular-nums text-slate-500">{{ minutes(t.duration) }}</td>
                                    <td class="px-4 py-2.5 text-right tabular-nums font-bold text-slate-700 dark:text-slate-300">{{ rp(t.cost) }}</td>
                                    <td class="px-4 py-2.5"><div :class="barTrack"><div class="h-1.5 rounded-full bg-[#D72821]/70" :style="{ width: share(t.cost, p.cost) }"></div></div></td>
                                  </tr>
                                </tbody>
                                <tfoot><tr :class="tblFoot">
                                  <td class="px-4 py-2.5">Total</td><td class="px-4 py-2.5 text-right tabular-nums">{{ p.calls }}</td><td class="px-4 py-2.5 text-right tabular-nums">{{ minutes(p.duration) }}</td><td class="px-4 py-2.5 text-right tabular-nums">{{ rp(p.cost) }}</td><td></td>
                                </tr></tfoot>
                              </table>
                            </div>
                          </div>
                        </div>
                      </div>
                    </td>
                  </tr>
                  </template>
                </tbody>
              </table>
            </div>
          </div>

          </div>

          <div v-if="form.id" v-show="tab === 'usage'" class="space-y-6 min-w-0">
            <p class="text-[11px] text-slate-500">{{ monthNames[pickMonth] }} {{ pickYear }}. All PINs of this department, including PINs marked Exclude. Days are in WIB.</p>
            <div class="grid grid-cols-2 xl:grid-cols-5 gap-4">
              <div v-for="stat in detailStats" :key="stat.label" class="glass rounded-2xl p-5 border border-slate-200 dark:border-white/10">
                <p class="text-[10px] font-black text-slate-500 uppercase tracking-widest">{{ stat.label }}</p>
                <p class="mt-1.5 text-lg font-black" :class="stat.warn ? 'text-[#D72821]' : 'text-slate-900 dark:text-white'">{{ stat.value }}</p>
                <p v-if="stat.note" class="mt-0.5 text-[11px] text-slate-500">{{ stat.note }}</p>
              </div>
            </div>
            <div v-if="detail && detail.budget > 0">
              <div class="flex justify-between text-[11px] font-bold text-slate-600 dark:text-slate-400 tabular-nums">
                <span>Used {{ rp(detail.usage) }} of {{ rp(detail.budget) }} ({{ Math.round((detail.usage / detail.budget) * 100) }}%)</span>
                <span v-if="detail.remaining <= 0" class="text-[#D72821]">Budget used up</span>
              </div>
              <div class="relative mt-2 h-3 rounded-full bg-slate-100 dark:bg-white/5 overflow-hidden" role="progressbar" :aria-valuenow="Math.round((detail.usage / detail.budget) * 100)" aria-valuemin="0" aria-valuemax="100" aria-label="Budget used">
                <div class="h-full rounded-full" :class="isLow(detail) ? 'bg-[#D72821]' : 'bg-emerald-500'" :style="{ width: Math.min(100, (detail.usage / detail.budget) * 100) + '%' }"></div>
                <div v-if="detail.topup_total" class="absolute inset-y-0 border-l-2 border-white dark:border-slate-900" :style="{ left: ((detail.budget - detail.topup_total) / detail.budget) * 100 + '%' }" title="Monthly budget ends here; the rest is temporary balance"></div>
              </div>
              <p v-if="detail.topup_total" class="mt-1 text-[11px] text-slate-500">The line marks the end of the monthly budget; after it is temporary balance.</p>
            </div>
            <p v-if="!usage" class="text-xs text-slate-500">Loading...</p>
            <p v-else-if="usage.calls.length === 0" class="text-xs text-slate-500">No calls this period.</p>
            <template v-else>
              <!-- Filter berlaku ke semua grafik dan tabel; klik di grafik juga mengisi filter -->
              <div class="space-y-2">
                <div class="flex flex-wrap items-center gap-2">
                  <div class="flex flex-wrap gap-2" role="group" aria-label="Filter by call type">
                    <button v-for="t in [null, ...usageTypes]" :key="t || 'all'" type="button" @click="fType = t" :aria-pressed="fType === t"
                            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest border transition-colors"
                            :class="fType === t ? 'bg-[#D72821] border-[#D72821] text-white' : 'border-slate-200 dark:border-white/10 text-slate-500 hover:text-[#D72821]'">
                      <span v-if="t" class="w-2 h-2 rounded-full ring-1 ring-white/70" :style="{ background: typeColor(t) }"></span>{{ t || 'All types' }}
                    </button>
                  </div>
                  <BaseSelect inline searchable v-model="fPin" :options="callerOptions" placeholder="All PINs" aria-label="Filter by PIN" />
                  <button v-if="fDay" type="button" @click="fDay = null" :aria-label="`Remove day ${fDay} filter`"
                          class="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest bg-[#D72821] text-white">
                    {{ dayLabel(fDay) }} <X class="w-3 h-3" />
                  </button>
                  <button v-if="fType || fPin || fDay" type="button" @click="resetUsageFilters" class="ml-1 text-[10px] font-black uppercase tracking-widest text-[#D72821] hover:underline">Clear filters</button>
                </div>
                <p class="text-[11px] text-slate-500 tabular-nums">
                  {{ fType || fPin || fDay ? 'Filtered:' : 'All calls:' }} {{ shownCalls.length }} calls · {{ minutes(sumBy(shownCalls, c => c.duration)) }} · {{ rp(sumBy(shownCalls, c => c.cost)) }}.
                  Click a day, PIN or call type in the charts to filter.
                </p>
              </div>

              <div class="grid grid-cols-1 xl:grid-cols-2 gap-4">
                <section class="rounded-2xl border border-slate-200 dark:border-white/10 p-5 min-w-0">
                  <div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <h4 :class="chartTitle">Budget</h4>
                    <p class="text-[11px] text-slate-500">{{ burn.note }}</p>
                  </div>
                  <!-- Bullet chart: bar = nilai, garis gelap = budget -->
                  <div class="mt-4 space-y-4" role="img" :aria-label="burn.rows.map(r => `${r.label}: ${r.text}`).join('; ')">
                    <div v-for="r in burn.rows" :key="r.key">
                      <div class="flex flex-wrap items-baseline justify-between gap-x-3 text-[11px]">
                        <span class="font-bold text-slate-700 dark:text-slate-300">{{ r.label }}</span>
                        <span class="text-slate-500 tabular-nums">{{ r.text }}</span>
                      </div>
                      <div class="relative mt-1.5 h-3 rounded-full bg-slate-100 dark:bg-white/5">
                        <div class="absolute inset-y-0 left-0 rounded-full" :class="r.bar" :style="{ width: pct(r.value, burn.max), minWidth: r.value > 0 ? '4px' : 0 }"></div>
                        <div v-if="burn.budget" class="absolute -inset-y-1 w-0.5 -translate-x-1/2 bg-slate-800 dark:bg-white" :style="{ left: pct(burn.budget, burn.max) }"></div>
                      </div>
                    </div>
                  </div>
                  <div class="relative h-4 mt-2">
                    <span v-for="(t, i) in burn.ticks" :key="t" class="absolute whitespace-nowrap text-[10px] font-semibold text-slate-500 tabular-nums"
                          :class="i === 0 ? '' : '-translate-x-1/2'" :style="{ left: pct(t, burn.max) }">{{ compactRp(t) }}</span>
                  </div>
                  <p v-if="burn.budget" class="mt-2 inline-flex items-center gap-1.5 text-[10px] font-semibold text-slate-500"><span class="w-0.5 h-3 bg-slate-800 dark:bg-white"></span>Budget {{ rp(burn.budget) }}</p>
                </section>

                <section class="rounded-2xl border border-slate-200 dark:border-white/10 p-5 min-w-0">
                  <div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <h4 :class="chartTitle">Cost by day</h4>
                    <p class="text-[11px] text-slate-500">Click a day to filter</p>
                  </div>
                  <div class="mt-3 flex gap-3 h-44">
                    <div class="relative w-14 shrink-0">
                      <span v-for="t in dayChart.ticks" :key="t" class="absolute right-0 translate-y-1/2 text-[10px] font-semibold text-slate-500 tabular-nums" :style="{ bottom: `${(t / dayChart.max) * 100}%` }">{{ compactRp(t) }}</span>
                    </div>
                    <div class="relative flex-1">
                      <div v-for="t in dayChart.ticks" :key="'g' + t" class="absolute inset-x-0 border-t" :class="t === 0 ? 'border-slate-300 dark:border-white/20' : 'border-slate-100 dark:border-white/5'" :style="{ bottom: `${(t / dayChart.max) * 100}%` }"></div>
                      <div class="absolute inset-0 flex items-end gap-0.5" @mouseleave="hoverDay = null">
                        <button v-for="d in dayChart.days" :key="d.day" type="button" class="flex-1 h-full flex flex-col justify-end transition-opacity focus-visible:outline-2 focus-visible:outline-[#D72821]"
                                :class="fDay && fDay !== d.day ? 'opacity-30' : ''" @mouseenter="hoverDay = d" @focus="hoverDay = d" @blur="hoverDay = null"
                                @click="fDay = fDay === d.day ? null : d.day" :aria-pressed="fDay === d.day" :aria-label="`${dayLabel(d.day)}: ${rp(d.cost)}, ${d.calls} calls`">
                          <span class="w-full flex flex-col-reverse gap-px rounded-t overflow-hidden" :style="{ height: d.cost > 0 ? `max(2px, ${(d.cost / dayChart.max) * 100}%)` : '0' }">
                            <span v-for="s in d.segs" :key="s.type" class="block basis-0 min-h-0" :style="{ flexGrow: s.cost, background: typeColor(s.type) }"></span>
                          </span>
                        </button>
                      </div>
                      <div v-if="hoverDay" class="absolute top-0 z-10 whitespace-nowrap rounded-xl bg-slate-900 px-3 py-2 text-[11px] text-white shadow-lg tabular-nums pointer-events-none"
                           :class="hoverDay.day > dayChart.days.length / 2 ? '-translate-x-full' : ''" :style="{ left: `${((hoverDay.day - 0.5) / dayChart.days.length) * 100}%` }">
                        <p class="font-bold">{{ dayLabel(hoverDay.day) }}</p>
                        <p>{{ rp(hoverDay.cost) }} · {{ hoverDay.calls }} calls · {{ minutes(hoverDay.duration) }}</p>
                        <p v-for="s in hoverDay.segs" :key="s.type" class="flex items-center gap-1.5"><span class="w-2 h-2 rounded-full" :style="{ background: typeColor(s.type) }"></span>{{ s.type }} {{ rp(s.cost) }}</p>
                      </div>
                    </div>
                  </div>
                  <div class="relative h-4 mt-2 ml-[68px]">
                    <span v-for="d in dayTicks" :key="d" class="absolute -translate-x-1/2 text-[10px] font-semibold text-slate-500 tabular-nums" :style="{ left: `${((d - 0.5) / dayChart.days.length) * 100}%` }">{{ d }}</span>
                  </div>
                </section>

                <section class="rounded-2xl border border-slate-200 dark:border-white/10 p-5 min-w-0">
                  <div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <h4 :class="chartTitle">Cost by PIN</h4>
                    <p class="text-[11px] text-slate-500">Click a PIN to filter<template v-if="!fType && !fDay"> · black line = user quota</template></p>
                  </div>
                  <ul class="mt-3 space-y-1">
                    <li v-for="r in showAllPins ? pinChart.rows : pinChart.rows.slice(0, 8)" :key="r.key">
                      <button type="button" @click="fPin = fPin === r.key ? null : r.key" :aria-pressed="fPin === r.key"
                              class="w-full rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-white/[0.03]" :class="fPin && fPin !== r.key ? 'opacity-40' : ''">
                        <span class="flex justify-between gap-3 text-[11px]">
                          <span class="min-w-0 truncate font-bold text-slate-700 dark:text-slate-300">{{ r.label }}<span v-if="r.status" class="ml-1.5 text-[9px] font-black uppercase tracking-wider text-[#D72821]">{{ r.status }}</span></span>
                          <span class="shrink-0 tabular-nums font-bold text-slate-700 dark:text-slate-300">{{ rp(r.cost) }}<span v-if="r.quota !== null" class="font-semibold text-slate-500"> / {{ rp(r.quota) }}</span><span class="font-semibold text-slate-500"> · {{ r.count }} calls</span></span>
                        </span>
                        <span class="relative mt-1 block h-2 rounded-full bg-slate-100 dark:bg-white/5">
                          <span class="flex h-full gap-px rounded-full overflow-hidden" :style="{ width: pct(r.cost, pinChart.max) }">
                            <span v-for="s in r.segs" :key="s.type" class="block h-full basis-0" :style="{ flexGrow: s.cost, background: typeColor(s.type) }"></span>
                          </span>
                          <span v-if="r.quota !== null" class="absolute -top-0.5 -bottom-0.5 w-0.5 rounded bg-slate-800 dark:bg-white" :style="{ left: pct(r.quota, pinChart.max) }" :title="`User quota ${rp(r.quota)}`"></span>
                        </span>
                      </button>
                    </li>
                  </ul>
                  <button v-if="pinChart.rows.length > 8" type="button" @click="showAllPins = !showAllPins" class="mt-2 px-2 text-[10px] font-black uppercase tracking-widest text-[#D72821] hover:underline">
                    {{ showAllPins ? 'Show top 8' : `Show all ${pinChart.rows.length} PINs` }}
                  </button>
                </section>

                <section class="rounded-2xl border border-slate-200 dark:border-white/10 p-5 min-w-0">
                  <div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <h4 :class="chartTitle">Cost by call type</h4>
                    <p class="text-[11px] text-slate-500">Click a type to filter</p>
                  </div>
                  <ul class="mt-3 space-y-1">
                    <li v-for="t in typeChart.rows" :key="t.type">
                      <button type="button" @click="fType = fType === t.type ? null : t.type" :aria-pressed="fType === t.type"
                              class="w-full rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-white/[0.03]" :class="fType && fType !== t.type ? 'opacity-40' : ''">
                        <span class="flex justify-between gap-3 text-[11px]">
                          <span class="inline-flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-300"><span class="w-2.5 h-2.5 rounded-full" :style="{ background: typeColor(t.type) }"></span>{{ t.type }}</span>
                          <span class="tabular-nums font-bold text-slate-700 dark:text-slate-300">{{ rp(t.cost) }}<span class="font-semibold text-slate-500"> · {{ t.calls }} calls · {{ minutes(t.duration) }} · {{ share(t.cost, typeChart.total) }}</span></span>
                        </span>
                        <span class="mt-1 block h-2 rounded-full bg-slate-100 dark:bg-white/5"><span class="block h-full rounded-full" :style="{ width: pct(t.cost, typeChart.max), background: typeColor(t.type) }"></span></span>
                      </button>
                    </li>
                  </ul>
                  <p class="mt-2 px-2 flex justify-between text-[11px] font-black text-slate-700 dark:text-slate-300 tabular-nums">
                    <span>Total</span><span>{{ rp(typeChart.total) }} · {{ sumBy(typeChart.rows, t => t.calls) }} calls</span>
                  </p>
                </section>
              </div>

              <section class="space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-3">
                  <h4 :class="chartTitle">Call details <span class="normal-case tracking-normal font-semibold">· {{ tableCalls.length }} calls · {{ rp(sumBy(tableCalls, c => c.cost)) }}</span></h4>
                  <input v-model="callQuery" type="search" placeholder="Search destination, PIN or owner" aria-label="Search calls"
                         class="modal-input w-64 px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-xs text-white outline-none focus:border-[#D72821]/50">
                </div>
                <p v-if="tableCalls.length === 0" class="text-xs text-slate-500">No calls match the filters.</p>
                <div v-else :class="tblWrap">
                  <table class="w-full min-w-[44rem] text-xs">
                    <thead><tr :class="tblHead">
                      <th class="px-4 py-2.5 w-10">#</th><th class="px-4 py-2.5">Time (WIB)</th><th class="px-4 py-2.5">PIN · Owner</th><th class="px-4 py-2.5">Destination</th><th class="px-4 py-2.5">Type</th><th class="px-4 py-2.5 text-right">Duration</th><th class="px-4 py-2.5 text-right">Cost</th>
                    </tr></thead>
                    <tbody :class="tblBody">
                      <tr v-for="(c, i) in pagedCalls" :key="c.id" :class="tblRow">
                        <td class="px-4 py-2.5 tabular-nums text-slate-500">{{ (callPage - 1) * CALLS_PER_PAGE + i + 1 }}</td>
                        <td class="px-4 py-2.5 whitespace-nowrap tabular-nums text-slate-600 dark:text-slate-400">{{ callTime(c.normalized_time) }}</td>
                        <td class="px-4 py-2.5 font-bold text-slate-700 dark:text-slate-300">{{ callerLabel(c) }}</td>
                        <td class="px-4 py-2.5 font-mono text-slate-700 dark:text-slate-300">{{ c.destination_number || '-' }}</td>
                        <td class="px-4 py-2.5 whitespace-nowrap">
                          <span class="inline-flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-300"><span class="w-2 h-2 rounded-full" :style="{ background: typeColor(typeOf(c)) }"></span>{{ typeOf(c) }}</span>
                          <span v-if="c.is_excluded || c.is_user_excluded" class="block text-[9px] font-bold uppercase text-slate-500" title="Exclude status of the PIN when this call was imported">{{ c.is_excluded && c.is_user_excluded ? 'Exclude' : c.is_excluded ? 'Excl. dept' : 'Excl. user' }}</span>
                        </td>
                        <td class="px-4 py-2.5 text-right tabular-nums text-slate-500">{{ minutes(c.duration) }}</td>
                        <td class="px-4 py-2.5 text-right tabular-nums font-bold text-slate-700 dark:text-slate-300">{{ rp(c.cost) }}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <div v-if="tableCalls.length" class="flex flex-wrap items-center justify-between gap-3">
                  <span class="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Page {{ callPage }} of {{ callPages }} · {{ tableCalls.length }} calls</span>
                  <div class="flex items-center gap-1.5">
                    <button type="button" @click="callPage--" :disabled="callPage === 1" aria-label="Previous calls page"
                            class="p-2 rounded-lg bg-[#D72821] text-white disabled:opacity-30 disabled:cursor-not-allowed hover:bg-[#b01e18] transition-all"><ChevronLeft class="w-4 h-4" /></button>
                    <button v-for="n in callPageList" :key="n" type="button" @click="callPage = n" :aria-current="callPage === n ? 'page' : undefined"
                            class="w-8 h-8 rounded-lg text-xs font-black transition-all"
                            :class="callPage === n ? 'bg-[#D72821] text-white' : 'bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-600 dark:text-slate-400'">{{ n }}</button>
                    <button type="button" @click="callPage++" :disabled="callPage >= callPages" aria-label="Next calls page"
                            class="p-2 rounded-lg bg-[#D72821] text-white disabled:opacity-30 disabled:cursor-not-allowed hover:bg-[#b01e18] transition-all"><ChevronRight class="w-4 h-4" /></button>
                  </div>
                </div>
              </section>
            </template>
          </div>

          <p v-if="!form.id" v-show="tab === 'usage' || tab === 'events'" class="text-xs text-slate-500">Save the profile first. Usage and Event Logs fill in once the department has PINs and activity.</p>

          <div v-if="form.id" v-show="tab === 'events'" class="space-y-3 min-w-0">
            <p class="text-[11px] text-slate-500">Temporary balance, Limit and Restore, PIN changes (user quota, Exclude) and budget changes. By = the account that made the change; "system" = done automatically after a CDR import, the CUCM auto sync or the monthly reset.</p>
            <p v-if="!events" class="text-xs text-slate-500">Loading...</p>
            <p v-else-if="events.length === 0" class="text-xs text-slate-500">No events yet. Only actions from now on are recorded.</p>
            <template v-else>
              <div class="flex flex-wrap items-center justify-between gap-3">
              <div class="flex flex-wrap gap-2" role="group" aria-label="Filter events">
                <button v-for="f in eventFilters" :key="f.value" type="button" @click="eventFilter = f.value" :aria-pressed="eventFilter === f.value"
                        class="px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest border transition-colors"
                        :class="eventFilter === f.value ? 'bg-[#D72821] border-[#D72821] text-white' : 'border-slate-200 dark:border-white/10 text-slate-500 hover:text-[#D72821]'">
                  {{ f.label }} ({{ events.filter(f.match).length }})
                </button>
              </div>
              <input v-model="eventQuery" type="search" placeholder="Search detail, PIN or by" aria-label="Search events"
                     class="modal-input w-64 px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-xs text-white outline-none focus:border-[#D72821]/50">
              </div>
              <p v-if="shownEvents.length === 0" class="text-xs text-slate-500">{{ eventQuery ? 'No events match the search.' : 'No events for this filter.' }}</p>
              <div v-else :class="tblWrap">
                <table class="w-full min-w-[44rem] text-xs">
                  <thead><tr :class="tblHead">
                    <th class="px-4 py-2.5 w-40">Time</th><th class="px-4 py-2.5 w-28">Scope</th><th class="px-4 py-2.5 w-32">Type</th><th class="px-4 py-2.5">Detail</th><th class="px-4 py-2.5 w-32">By</th>
                  </tr></thead>
                  <tbody :class="tblBody">
                    <tr v-for="e in pagedEvents" :key="e.id" :class="tblRow">
                      <td class="px-4 py-2.5 whitespace-nowrap tabular-nums text-slate-500">{{ new Date(e.created_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) }}</td>
                      <td class="px-4 py-2.5 whitespace-nowrap font-bold text-slate-700 dark:text-slate-300">{{ eventScopes[scopeOf(e)] }}</td>
                      <td class="px-4 py-2.5"><span :class="[badgeClass, 'whitespace-nowrap']">{{ eventLabels[e.type] || e.type }}</span></td>
                      <td class="px-4 py-2.5 text-slate-700 dark:text-slate-300">{{ e.message }}</td>
                      <td class="px-4 py-2.5 whitespace-nowrap font-bold" :class="e.created_by && e.created_by !== 'system' ? 'text-slate-700 dark:text-slate-300' : 'text-slate-500'">{{ e.created_by || 'system' }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div v-if="eventPages > 1" class="flex flex-wrap items-center justify-between gap-3">
                <span class="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Page {{ eventPage }} of {{ eventPages }} · {{ shownEvents.length }} events</span>
                <div class="flex items-center gap-1.5">
                  <button type="button" @click="eventPage--" :disabled="eventPage === 1" aria-label="Previous events page"
                          class="p-2 rounded-lg bg-[#D72821] text-white disabled:opacity-30 disabled:cursor-not-allowed hover:bg-[#b01e18] transition-all"><ChevronLeft class="w-4 h-4" /></button>
                  <button v-for="n in eventPageList" :key="n" type="button" @click="eventPage = n" :aria-current="eventPage === n ? 'page' : undefined"
                          class="w-8 h-8 rounded-lg text-xs font-black transition-all"
                          :class="eventPage === n ? 'bg-[#D72821] text-white' : 'bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-600 dark:text-slate-400'">{{ n }}</button>
                  <button type="button" @click="eventPage++" :disabled="eventPage >= eventPages" aria-label="Next events page"
                          class="p-2 rounded-lg bg-[#D72821] text-white disabled:opacity-30 disabled:cursor-not-allowed hover:bg-[#b01e18] transition-all"><ChevronRight class="w-4 h-4" /></button>
                </div>
              </div>
            </template>
          </div>

          <div class="pt-4 flex justify-end gap-3">
            <button type="button" @click="showModal = false" class="px-5 py-2.5 text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5 rounded-xl transition-all">Close</button>
            <button type="submit" class="bg-[#D72821] hover:bg-[#b01e18] text-white px-5 py-2.5 text-xs font-black uppercase tracking-wider rounded-xl transition-all shadow-md shadow-[#D72821]/20">Save Profile</button>
          </div>
        </form>
      </div>
    </div>

    <div v-if="topup" class="fixed inset-0 flex items-center justify-center z-[60] p-4 bg-slate-900/20 backdrop-blur-sm animate-fade-in">
      <div class="modal-bg bg-[#111111] rounded-[2rem] w-full max-w-md shadow-2xl border border-white/10">
        <div class="modal-header rounded-t-[2rem] p-6 border-b border-white/5 flex justify-between items-center bg-white/[0.01]">
          <h2 class="text-xl font-black text-[#D72821] tracking-tight">Temporary balance · {{ topup.dept.name }}</h2>
          <button @click="topup = null" class="p-2 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-500 transition-all" aria-label="Close"><X class="w-4 h-4" /></button>
        </div>
        <form @submit.prevent="saveTopup" class="p-6 space-y-5">
          <p class="text-[11px] text-slate-500">Advance for this month only. The invoice still counts real usage; whatever is unused when it ends is lost, but the record stays in Event Logs. Limited PINs are restored when the remaining budget becomes positive, and limited again if the budget runs out after it ends.</p>
          <div>
            <label class="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5" for="t-amount">Amount (Rp)</label>
            <MoneyInput id="t-amount" v-model="topup.amount" required :class="inputClass" />
          </div>
          <div>
            <label class="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5" for="t-note">Note (optional)</label>
            <input id="t-note" v-model="topup.note" type="text" maxlength="255" :class="inputClass">
          </div>
          <fieldset>
            <legend class="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Valid until</legend>
            <button type="button" @click="topup.until = ''" :aria-pressed="!topup.until"
                    class="px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest border transition-colors"
                    :class="!topup.until ? 'bg-[#D72821] border-[#D72821] text-white' : 'border-slate-200 dark:border-white/10 text-slate-500 hover:text-[#D72821]'">End of month</button>
            <input v-model="topup.until" type="datetime-local" :min="localInput(new Date())" :max="localInput(monthEnd())" aria-label="Valid until, date and time" :class="[inputClass, 'mt-2']">
            <p class="mt-1.5 text-[11px]" :class="topupEnds(topup.until).bad ? 'font-bold text-[#D72821]' : 'text-slate-500'">{{ topupEnds(topup.until).text }}</p>
          </fieldset>
          <div class="pt-2 flex justify-end gap-3">
            <button type="button" @click="topup = null" class="px-5 py-2.5 text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5 rounded-xl transition-all">Cancel</button>
            <button type="submit" :disabled="isActing" class="bg-[#D72821] hover:bg-[#b01e18] disabled:opacity-50 text-white px-5 py-2.5 text-xs font-black uppercase tracking-wider rounded-xl transition-all shadow-md shadow-[#D72821]/20">Save</button>
          </div>
        </form>
      </div>
    </div>

    <CallsModal v-if="callsOf" :caller="callsOf" :month="pickMonth + 1" :year="pickYear" @close="callsOf = null" />
    <ConfirmModal
      :show="!!levelChange"
      title="Change Level"
      :message="levelChange ? `PIN ${levelChange.pin.pin}: level ${levelInfo(levelChange.pin.authorization_level)?.text ?? '-'} to ${levelInfo(levelChange.level).text}. ${levelChange.pin.is_limited ? 'The PIN is limited, so CUCM gets the new level when it is unlocked.' : 'This changes the FAC in CUCM now.'}` : ''"
      confirmText="Change Level"
      :isLoading="isActing"
      @confirm="saveUser(levelChange.pin, { authorization_level: levelChange.level })"
      @cancel="levelChange = null"
    />
    <ConfirmModal
      :show="!!pinMove"
      title="Move PIN"
      :message="pinMove ? `PIN ${pinMove.pin.pin}${pinMove.pin.owner_name ? ` (${pinMove.pin.owner_name})` : ''} moves from ${form.name} with its user quota and Exclude settings. Calls already billed stay in ${form.name}.` : ''"
      confirmText="Move PIN"
      :isLoading="isActing"
      @confirm="movePin"
      @cancel="pinMove = null"
    >
      <div v-if="pinMove" class="w-full space-y-3 text-left">
        <div>
          <label class="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5" for="mv-dept">Department</label>
          <BaseSelect id="mv-dept" v-model="pinMove.department_id" :options="moveDeptOptions" searchable placeholder="Choose a department"
                      @update:modelValue="pinMove.team_id = null" />
        </div>
        <div v-if="pinMove.pin.user_id">
          <label class="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5" for="mv-team">Team</label>
          <BaseSelect id="mv-team" v-model="pinMove.team_id" :options="moveTeamOptions" placeholder="No team" />
        </div>
      </div>
    </ConfirmModal>
    <ConfirmModal
      :show="!!pinToRemove"
      title="Remove PIN"
      :message="pinToRemove ? `PIN ${pinToRemove.pin}${pinToRemove.owner_name ? ` (${pinToRemove.owner_name})` : ''} leaves ${form.name}. Calls already billed stay here. Its user quota and Exclude settings are cleared. To move it, add it in the PINs tab of the other department.` : ''"
      confirmText="Remove PIN"
      :isLoading="isActing"
      @confirm="removePin"
      @cancel="pinToRemove = null"
    />
    <ConfirmModal
      :show="showConfirmModal"
      title="Delete Department Profile"
      message="Deleting a department also removes its PINs and call type rates. Calls already billed keep their cost. This cannot be undone."
      confirmText="Delete Department Profile"
      :isLoading="isDeleting"
      @confirm="executeDelete"
      @cancel="showConfirmModal = false; itemToDelete = null"
    />
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue';
import { LayoutGrid, Pencil, Trash2, X, ArrowRightLeft, CheckCircle2, AlertCircle, Search, List, ChevronLeft, ChevronRight, ChevronDown } from 'lucide-vue-next';
import axios from '../../utils/axios';
import ConfirmModal from '../../components/ConfirmModal.vue';
import PinPicker from '../../components/PinPicker.vue';
import MoneyInput from '../../components/MoneyInput.vue';
import CallsModal from '../../components/CallsModal.vue';
import BaseSelect from '../../components/BaseSelect.vue';
import { typeColor, TYPE_ORDER } from '../../utils/callTypeColors';
import { store } from '../../store/billingStore';

const apiBase = '/master/department-profiles';
const now = new Date();
const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const pickMonth = ref(now.getMonth());
const pickYear = ref(now.getFullYear());
const showMonthPicker = ref(false);
const chooseMonth = (i) => { pickMonth.value = i; showMonthPicker.value = false; fetchProfiles(); };
const report = ref({ data: [], unmapped: { total_cost: 0, total_calls: 0 }, totals: { budget: 0, usage: 0, remaining: 0, all_cost: 0 } });
const callTypes = ref([]);
const searchQuery = ref('');

const views = [
  { value: 'grid', label: 'Grid', icon: LayoutGrid },
  { value: 'list', label: 'List', icon: List }
];
const view = ref(localStorage.getItem('deptProfilesView') === 'list' ? 'list' : 'grid');
const setView = (v) => { view.value = v; localStorage.setItem('deptProfilesView', v); };

const notification = ref(null);
let notificationTimer;
const showNotification = (message, type = 'success') => {
  notification.value = { message, type };
  clearTimeout(notificationTimer); // timer toast sebelumnya tidak boleh menutup toast yang baru
  notificationTimer = setTimeout(() => { notification.value = null; }, 4000);
};

const rp = (n) => `Rp ${Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
const percent = (d) => Math.min(100, Math.round((d.usage / d.budget) * 100));
const isLow = (d) => d.budget > 0 && d.remaining <= d.alert_threshold;
const badgeClass = 'px-2 py-0.5 rounded-lg text-[9px] font-bold uppercase border bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-white/10';
const inputClass = 'modal-input w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm font-bold text-white outline-none focus:border-[#D72821]/50 focus:ring-4 focus:ring-[#D72821]/10 transition-all';

const stats = computed(() => {
  const t = report.value.totals;
  const un = report.value.unmapped;
  return [
    { label: 'Total budget', value: rp(t.budget) },
    { label: 'Total used', value: rp(t.usage), note: 'Departments with a profile' },
    { label: 'Remaining', value: rp(t.remaining), warn: t.budget > 0 && t.remaining < 0 },
    { label: 'Unassigned calls', value: rp(un.total_cost), note: `${un.total_calls} calls without a department · all calls ${rp(t.all_cost)}` }
  ];
});

const filtered = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  return report.value.data.filter(d => !q || d.name.toLowerCase().includes(q));
});

// Grid 3 kolom: 9 kartu; list: 10 baris
const currentPage = ref(1);
const perPage = 10;
const totalPages = computed(() => Math.ceil(filtered.value.length / perPage) || 1);
const paged = computed(() => filtered.value.slice((currentPage.value - 1) * perPage, currentPage.value * perPage));
const visiblePages = computed(() => {
  const start = Math.max(1, Math.min(currentPage.value - 2, totalPages.value - 4));
  return Array.from({ length: Math.min(5, totalPages.value) }, (_, i) => start + i);
});
// Hapus data juga bisa mengosongkan halaman terakhir
watch([searchQuery, view], () => { currentPage.value = 1; });
watch(totalPages, (n) => { if (currentPage.value > n) currentPage.value = n; });

const fetchProfiles = async () => {
  try {
    const res = await axios.get(apiBase, { params: { month: pickMonth.value + 1, year: pickYear.value } });
    report.value = res.data;
  } catch (error) {
    console.error('Error fetching department profiles:', error);
    showNotification(error.response?.data?.message || 'Failed to load department profiles.', 'error');
  }
};

const fetchCallTypes = async () => {
  try {
    callTypes.value = (await axios.get('/master/call-types')).data;
  } catch (error) {
    console.error('Error fetching call types:', error);
  }
};

const showModal = ref(false);
const pins = ref([]);
const pinsList = ref([]);
const allUsers = ref([]);
const pinResult = ref('');
const openPin = ref(null); // PIN yang rincian per tipe panggilannya sedang dibuka
const pinQuery = ref('');
const tab = ref('settings');
const tabs = computed(() => [
  { value: 'settings', label: 'Settings' },
  { value: 'pins', label: `PINs (${pins.value.length})` },
  { value: 'usage', label: 'Usage' },
  { value: 'events', label: 'Event Logs' }
]);
const eventLabels = { topup: 'Temp. balance', limit: 'Limit', restore: 'Restore', pin: 'PIN', profile: 'Profile', sync: 'CUCM Sync' };
const eventScopes = { department: 'Department', user: 'User', cucm: 'CUCM Sync' };
// User = event tentang PIN (kolom pin terisi, atau tipe PIN seperti tambah beberapa PIN sekaligus)
const scopeOf = (e) => e.type === 'sync' ? 'cucm' : e.pin || e.type === 'pin' ? 'user' : 'department';
// Filter ringkas; Limit memuat Restore (pasangannya). CUCM Sync hanya tampil di All.
const eventFilters = [
  { value: '', label: 'All', match: () => true },
  { value: 'department', label: 'Department', match: e => scopeOf(e) === 'department' },
  { value: 'user', label: 'User', match: e => scopeOf(e) === 'user' },
  { value: 'limit', label: 'Limit', match: e => e.type === 'limit' || e.type === 'restore' },
  { value: 'topup', label: 'Temp. balance', match: e => e.type === 'topup' }
];
const eventFilter = ref('');
const eventQuery = ref('');
const shownEvents = computed(() => {
  const q = eventQuery.value.trim().toLowerCase();
  return (events.value || []).filter(eventFilters.find(f => f.value === eventFilter.value).match)
    .filter(e => !q || [e.message, e.pin, e.created_by || 'system', eventLabels[e.type] || e.type].some(v => String(v ?? '').toLowerCase().includes(q)));
});
const eventPage = ref(1);
const eventPerPage = 15;
const eventPages = computed(() => Math.ceil(shownEvents.value.length / eventPerPage) || 1);
const pagedEvents = computed(() => shownEvents.value.slice((eventPage.value - 1) * eventPerPage, eventPage.value * eventPerPage));
const eventPageList = computed(() => {
  const start = Math.max(1, Math.min(eventPage.value - 2, eventPages.value - 4));
  return Array.from({ length: Math.min(5, eventPages.value) }, (_, i) => start + i);
});
// Gaya tabel bersama (Usage, Event Logs, rincian PIN)
const tblWrap = 'overflow-x-auto rounded-2xl border border-slate-200 dark:border-white/10';
const tblHead = 'bg-slate-50 dark:bg-white/[0.03] text-left text-[10px] font-black uppercase tracking-widest text-slate-500';
const tblBody = 'divide-y divide-slate-100 dark:divide-white/5';
const tblRow = 'hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors';
const tblFoot = 'border-t border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.03] font-black text-slate-700 dark:text-slate-300';
const barTrack = 'h-1.5 rounded-full bg-slate-100 dark:bg-white/5';
const usage = ref(null);
const events = ref(null);
watch([eventFilter, eventQuery, events], () => { eventPage.value = 1; });
// Sumbu Y dibulatkan 1/2/2.5/5 x 10^n
const compactRp = (n) => `Rp ${new Intl.NumberFormat('en', { notation: 'compact' }).format(n)}`;
const niceStep = (v) => {
  if (v <= 0) return 1000;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 2.5, 5, 10].map(m => m * p).find(x => x >= v);
};
const axis = (top) => { const step = niceStep(top / 4); return { max: step * 4, ticks: [0, step, step * 2, step * 3, step * 4] }; };
// Usage: semua panggilan bulan itu dari API, difilter di browser. Tiap grafik mengabaikan filter dimensinya sendiri
// (grafik PIN tidak tersaring PIN, dst.) supaya pilihan lain tetap terlihat dan bisa diklik.
const fType = ref(null);
const fPin = ref(null);
const fDay = ref(null);
const callQuery = ref('');
const callPage = ref(1);
const CALLS_PER_PAGE = 15;
const showAllPins = ref(false);
const resetUsageFilters = () => { fType.value = null; fPin.value = null; fDay.value = null; callQuery.value = ''; };
const chartTitle = 'text-[10px] font-black text-slate-500 uppercase tracking-widest';
const typeOf = (c) => c.call_type || 'Unclassified';
const rankType = (n) => (TYPE_ORDER.includes(n) ? TYPE_ORDER.indexOf(n) : TYPE_ORDER.length);
const byTypeOrder = (a, b) => rankType(a) - rankType(b) || a.localeCompare(b);
const callerKey = (c) => (c.pin ? `pin:${c.pin}` : `ext:${c.caller_extension || '-'}`);
const pinByNumber = computed(() => new Map(pins.value.map(p => [p.pin, p])));
const callerLabel = (c) => {
  if (!c.pin) return `Ext ${c.caller_extension || '-'}`;
  const p = pinByNumber.value.get(c.pin);
  const name = p && (p.owner_name || p.description);
  return name ? `${c.pin} · ${name}` : c.pin;
};
const sumBy = (rows, f) => rows.reduce((s, c) => s + f(c), 0);
const pct = (n, total) => `${total > 0 ? (n / total) * 100 : 0}%`;
const usageCalls = computed(() => usage.value?.calls || []);
const usageTypes = computed(() => [...new Set(usageCalls.value.map(typeOf))].sort(byTypeOrder));
const callerOptions = computed(() => {
  const m = new Map(usageCalls.value.map(c => [callerKey(c), callerLabel(c)]));
  return [{ value: null, label: 'All PINs' }, ...[...m].sort((a, b) => a[1].localeCompare(b[1])).map(([value, label]) => ({ value, label }))];
});
const usageMatch = (skip) => usageCalls.value.filter(c =>
  (skip === 'type' || !fType.value || typeOf(c) === fType.value) &&
  (skip === 'pin' || !fPin.value || callerKey(c) === fPin.value) &&
  (skip === 'day' || !fDay.value || c.day === fDay.value));
const shownCalls = computed(() => usageMatch());
// Biaya per tipe, urutan tipe tetap (warna ikut tipe)
const typeSegs = (rows) => {
  const m = new Map();
  for (const c of rows) m.set(typeOf(c), (m.get(typeOf(c)) || 0) + c.cost);
  return [...m].sort((a, b) => byTypeOrder(a[0], b[0])).map(([type, cost]) => ({ type, cost }));
};
const daysInMonth = computed(() => new Date(pickYear.value, pickMonth.value + 1, 0).getDate());
const dayTicks = computed(() => Array.from({ length: daysInMonth.value }, (_, i) => i + 1).filter(d => d === 1 || d % 5 === 0));
const dayLabel = (d) => new Date(pickYear.value, pickMonth.value, d).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const callTime = (iso) => `${new Date(iso).toLocaleDateString('en-GB', { timeZone: 'Asia/Jakarta', day: '2-digit', month: 'short' })}, ${new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', second: '2-digit' })}`;
const hoverDay = ref(null);
const dayChart = computed(() => {
  const buckets = Array.from({ length: daysInMonth.value }, () => []);
  for (const c of usageMatch('day')) buckets[c.day - 1]?.push(c);
  const days = buckets.map((rows, i) => ({ day: i + 1, cost: sumBy(rows, c => c.cost), calls: rows.length, duration: sumBy(rows, c => c.duration), segs: typeSegs(rows) }));
  return { days, ...axis(Math.max(0, ...days.map(d => d.cost))) };
});
// Bullet chart budget: terpakai (tanpa Excl. dept), proyeksi akhir bulan dengan laju sekarang, dan biaya Excl. dept yang tidak dihitung
const burn = computed(() => {
  const budget = detail.value && detail.value.budget > 0 ? detail.value.budget : 0;
  const rows = usageMatch('day');
  const used = sumBy(rows.filter(c => !c.is_excluded), c => c.cost);
  const excl = sumBy(rows.filter(c => c.is_excluded), c => c.cost);
  const today = new Date();
  const isNow = pickYear.value === today.getFullYear() && pickMonth.value === today.getMonth();
  const pace = isNow ? Math.round((used / today.getDate()) * daysInMonth.value) : null;
  const ofBudget = (v) => (budget ? ` · ${Math.round((v / budget) * 100)}% of budget` : '');
  const list = [{ key: 'used', label: 'Used to date', value: used, text: rp(used) + ofBudget(used), bar: 'bg-[#D72821]' }];
  if (pace !== null) {
    const verdict = !budget ? '' : pace > budget ? ` · over budget by ${rp(pace - budget)}` : ' · within budget';
    list.push({ key: 'pace', label: `At this pace by ${dayLabel(daysInMonth.value)}`, value: pace, text: rp(pace) + verdict, bar: 'bg-[#D72821]/35' });
  }
  if (excl) list.push({ key: 'excl', label: 'Not counted · Excl. dept PINs', value: excl, text: rp(excl), bar: 'bg-slate-400' });
  // Skala berhenti sedikit di atas nilai terbesar (bukan dibulatkan ke tick berikutnya) supaya bar tidak terlalu pendek
  const max = Math.max(budget, ...list.map(r => r.value)) * 1.05 || 1000;
  const step = niceStep(max / 4);
  const ticks = Array.from({ length: Math.floor(max / step) + 1 }, (_, i) => i * step);
  let note = budget ? `Budget ${rp(budget)}` : 'No budget set';
  if (fType.value || fPin.value) note += ' · filtered';
  return { budget, max, ticks, rows: list, note };
});
const pinChart = computed(() => {
  const groups = new Map();
  for (const c of usageMatch('pin')) {
    const k = callerKey(c);
    if (!groups.has(k)) groups.set(k, { key: k, label: callerLabel(c), pin: c.pin, calls: [] });
    groups.get(k).calls.push(c);
  }
  // Kuota user berlaku untuk total sebulan, jadi garisnya hanya saat tidak difilter tipe/hari
  const quotaShown = !fType.value && !fDay.value;
  const rows = [...groups.values()].map(g => {
    const p = g.pin ? pinByNumber.value.get(g.pin) : null;
    const quota = quotaShown && p && !p.is_user_excluded && quotaOf(p) !== null ? Number(quotaOf(p)) : null;
    const status = p && (p.is_limited || (userLeft(p) !== null && userLeft(p) <= 0)) ? userStatus(p) : '';
    return { key: g.key, label: g.label, cost: sumBy(g.calls, c => c.cost), count: g.calls.length, segs: typeSegs(g.calls), quota, status };
  }).sort((a, b) => b.cost - a.cost);
  return { rows, max: Math.max(1, ...rows.map(r => Math.max(r.cost, r.quota || 0))) };
});
const typeChart = computed(() => {
  const m = new Map();
  for (const c of usageMatch('type')) {
    const t = m.get(typeOf(c)) || { type: typeOf(c), cost: 0, calls: 0, duration: 0 };
    t.cost += c.cost; t.calls += 1; t.duration += c.duration;
    m.set(t.type, t);
  }
  const rows = [...m.values()].sort((a, b) => b.cost - a.cost);
  return { rows, total: sumBy(rows, t => t.cost), max: Math.max(1, ...rows.map(t => t.cost)) };
});
const tableCalls = computed(() => {
  const q = callQuery.value.trim().toLowerCase();
  if (!q) return shownCalls.value;
  return shownCalls.value.filter(c => [c.destination_number, c.caller_extension, callerLabel(c), typeOf(c)].some(v => (v || '').toLowerCase().includes(q)));
});
const callPages = computed(() => Math.ceil(tableCalls.value.length / CALLS_PER_PAGE) || 1);
const pagedCalls = computed(() => tableCalls.value.slice((callPage.value - 1) * CALLS_PER_PAGE, callPage.value * CALLS_PER_PAGE));
const callPageList = computed(() => {
  const start = Math.max(1, Math.min(callPage.value - 2, callPages.value - 4));
  return Array.from({ length: Math.min(5, callPages.value) }, (_, i) => start + i);
});
watch([fType, fPin, fDay, callQuery, usage], () => { callPage.value = 1; });
// Daftar panggilan satu PIN (modal) untuk bulan terpilih
const callsOf = ref(null);
const openCalls = (p) => { callsOf.value = { key: `pin:${p.pin}`, pin: p.pin, name: p.owner_name || p.description, department: form.value.name }; };
// Kuota user efektif: kuota PIN sendiri, kalau kosong bawaan departemen. Sisa null = tanpa kuota atau PIN Exclude user.
const quotaOf = (p) => p.user_quota;
const userLeft = (p) => (p.is_user_excluded || quotaOf(p) === null ? null : quotaOf(p) - p.cost);
const userStatus = (p) => {
  if (p.is_limited) return p.limit_reason === 'user' ? 'Limited · user quota' : 'Limited · department';
  if (p.is_excluded && p.is_user_excluded) return 'Unlimited (Exclude)';
  if (userLeft(p) !== null && userLeft(p) <= 0) return 'Quota used up';
  return p.is_excluded ? 'Excl. dept' : p.is_user_excluded ? 'Excl. user' : 'OK';
};
const share = (n, total) => `${total > 0 ? Math.round((n / total) * 100) : 0}%`;
// Dimuat saat tab dibuka, jadi selalu terbaru (mis. setelah Temp. balance atau Limit)
watch(tab, async (t) => {
  const id = form.value.id;
  if (!id || (t !== 'usage' && t !== 'events')) return;
  try {
    if (t === 'usage') usage.value = (await axios.get(`${apiBase}/${id}/usage`, { params: { month: pickMonth.value + 1, year: pickYear.value } })).data;
    else events.value = (await axios.get(`${apiBase}/${id}/events`)).data;
  } catch { showNotification('Failed to load data.', 'error'); }
});
const periodLabel = (period) => new Date(`${period}-01T00:00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
const emptyForm = () => ({ id: null, name: '', pic_name: '', pic_email: '', monthly_budget: 0, alert_threshold: 0, enforce_level: null });
const form = ref(emptyForm());

const topups = ref([]);
// Rate per call type: mode default = ikut menu Call Types, custom = value milik departemen ini
const rates = ref([]);
const rateText = (n) => `Rp ${Number(n).toLocaleString('en-US', { maximumFractionDigits: 4 })}/s`;
const fetchRates = async (id) => {
  rates.value = (await axios.get(`${apiBase}/${id}/rates`)).data
    .map(r => ({ ...r, mode: r.custom_rate === null ? 'default' : 'custom', value: r.custom_rate }));
};
const changedRates = () => rates.value
  .map(r => ({ call_type_id: r.call_type_id, custom_rate: r.mode === 'custom' ? r.value : null, before: r.custom_rate }))
  .filter(r => r.custom_rate !== r.before);

// Tim: yang tersimpan di departemen ini + tambahan sebelum Save (tanpa id = tim baru, dengan id = dipindah dari departemen lain)
const allTeams = ref([]);
const teamAdds = ref([]);
const fetchTeams = async () => { allTeams.value = (await axios.get('/master/teams')).data; };
const deptTeams = computed(() => form.value.id ? allTeams.value.filter(t => t.department_id === form.value.id) : []);
const teamOptions = computed(() => allTeams.value
  .filter(t => t.department_id !== form.value.id && !teamAdds.value.some(a => a.id === t.id))
  .map(t => ({ value: t.id, label: `${t.name} · now in ${t.department?.name || '-'}` })));
const addTeam = (id) => {
  const t = allTeams.value.find(x => x.id === id);
  if (t) teamAdds.value.push({ id, name: t.name, from: t.department?.name || '-' });
};
const newTeam = (name) => {
  const same = (t) => t.name.toLowerCase() === name.toLowerCase();
  if (!deptTeams.value.some(same) && !teamAdds.value.some(same)) teamAdds.value.push({ id: null, name: name.slice(0, 255) });
};
// Team per PIN: team departemen ini; team lama dari departemen lain tetap tampil supaya nilainya tidak hilang diam-diam
const pinTeamOptions = (p) => {
  const opts = [{ value: null, label: 'No team' }, ...deptTeams.value.map(t => ({ value: t.id, label: t.name }))];
  const other = p.team_id && !deptTeams.value.some(t => t.id === p.team_id) && allTeams.value.find(t => t.id === p.team_id);
  if (other) opts.push({ value: other.id, label: `${other.name} · in ${other.department?.name || '-'}` });
  return opts;
};
const saveTeams = async (id) => {
  for (const t of teamAdds.value) {
    if (t.id) await axios.put(`/master/teams/${t.id}`, { department_id: id });
    else await axios.post('/master/teams', { name: t.name, department_id: id });
  }
};

const fetchTopups = async (id) => {
  topups.value = (await axios.get(`${apiBase}/${id}/topups`, { params: { month: pickMonth.value + 1, year: pickYear.value } })).data;
};

const fetchPins = async (id) => {
  pins.value = (await axios.get(`${apiBase}/${id}/pins`, { params: { month: pickMonth.value + 1, year: pickYear.value } })).data;
};

const openModal = async (dept = null) => {
  form.value = dept
    ? { id: dept.id, name: dept.name, pic_name: dept.pic_name || '', pic_email: dept.pic_email || '', monthly_budget: dept.current_budget, alert_threshold: dept.alert_threshold, enforce_level: dept.enforce_level ?? null }
    : emptyForm();
  pins.value = [];
  topups.value = [];
  rates.value = [];
  teamAdds.value = [];
  usage.value = null;
  resetUsageFilters();
  showAllPins.value = false;
  events.value = null;
  eventFilter.value = '';
  eventQuery.value = '';
  pinsList.value = [];
  pinResult.value = '';
  pinQuery.value = '';
  tab.value = 'settings';
  showModal.value = true;
  fetchUsers();
  fetchTeams().catch(() => showNotification('Failed to load teams.', 'error'));
  if (dept) {
    try { await Promise.all([fetchPins(dept.id), fetchTopups(dept.id)]); } catch { showNotification('Failed to load PINs.', 'error'); }
    fetchRates(dept.id).catch(() => showNotification('Failed to load call rates.', 'error'));
  }
};

const fetchUsers = async () => {
  try { allUsers.value = (await axios.get('/master/users')).data; } catch { allUsers.value = []; } // tanpa daftar user, PIN tetap bisa diketik
};

const addPins = async (id) => {
  const res = await axios.post(`${apiBase}/${id}/pins`, { text: pinsList.value.join('\n') });
  const { added, already_in_department: dup, conflicts } = res.data;
  const parts = [`${added} PIN added`];
  if (dup) parts.push(`${dup} already in this department`);
  if (conflicts.length) parts.push(`${conflicts.length} belong to another department (${conflicts.slice(0, 3).map(c => `${c.pin}: ${c.department}`).join(', ')}${conflicts.length > 3 ? ', ...' : ''}) and were not added`);
  pinResult.value = conflicts.length || dup ? parts.join(', ') + '.' : '';
  pinsList.value = [];
  fetchUsers();
  return parts.join(', ');
};

const saveProfile = async () => {
  const f = form.value;
  const payload = {
    name: f.name, pic_name: f.pic_name, pic_email: f.pic_email,
    monthly_budget: f.monthly_budget, alert_threshold: f.alert_threshold, enforce_level: f.enforce_level
  };
  try {
    if (f.id) {
      await axios.put(`${apiBase}/${f.id}`, payload);
    } else {
      f.id = (await axios.post(apiBase, payload)).data.id;
    }
  } catch (error) {
    console.error('Error saving profile:', error);
    showNotification(error.response?.data?.message || 'Failed to save profile.', 'error');
    return;
  }
  try {
    let message = 'Profile saved.';
    let failed = false;
    const rateChanges = changedRates();
    if (rateChanges.length) {
      try { await axios.put(`${apiBase}/${f.id}/rates`, { rates: rateChanges }); }
      catch (error) { failed = true; message = `Profile saved, but call rates failed: ${error.response?.data?.message || 'unknown error'}.`; }
    }
    if (teamAdds.value.length) {
      try { await saveTeams(f.id); }
      catch (error) { failed = true; message = `Profile saved, but teams failed: ${error.response?.data?.error || 'unknown error'}.`; }
      teamAdds.value = [];
    }
    if (pinsList.value.length) message += ` ${await addPins(f.id)}.`;
    showNotification(message, failed ? 'error' : 'success');
    // Modal tetap terbuka supaya bisa lanjut edit tanpa membuka ulang
    await Promise.all([fetchProfiles(), fetchPins(f.id), fetchTopups(f.id), fetchRates(f.id), fetchTeams()]);
  } catch (error) {
    // Profil sudah tersimpan; form tetap terbuka (f.id terisi) supaya PIN bisa dicoba lagi tanpa membuat profil kedua
    showNotification(`Profile saved, but PINs failed: ${error.response?.data?.message || 'unknown error'}`, 'error');
    fetchProfiles();
  }
};

// Info per departemen untuk periode terpilih (dari data yang sudah dimuat)
const detail = computed(() => report.value.data.find(d => d.id === form.value.id) || null);
const shownPins = computed(() => {
  const q = pinQuery.value.trim().toLowerCase();
  return pins.value.filter(p => !q || p.pin.includes(q) || (p.description || '').toLowerCase().includes(q) || (p.owner_name || '').toLowerCase().includes(q));
});
const detailStats = computed(() => {
  const d = detail.value;
  if (!d) return [];
  const budget = d.budget > 0;
  return [
    { label: 'Budget', value: budget ? rp(d.budget) : 'No budget', note: d.topup_count ? `incl. ${d.topup_count} temp. balance` : null },
    { label: 'Used', value: rp(d.usage), note: [`${d.total_calls} calls`, d.excluded_usage > 0 && `${rp(d.excluded_usage)} from Excl. dept PINs not counted`].filter(Boolean).join(' · ') },
    { label: 'Remaining', value: budget ? rp(d.remaining) : '-', warn: isLow(d) },
    { label: 'Temp. balance', value: rp(d.topup_total), note: d.topup_total ? `used ${rp(d.topup_used)} (billed) · unused ${rp(d.topup_total - d.topup_used)}` : 'none this month' },
    { label: 'PINs', value: String(d.pin_count), note: d.limited_pins ? `${d.limited_pins} limited` : null, warn: Boolean(d.limited_pins) }
  ];
});

// Level PIN baca-saja dari CUCM. Level tanpa aturan di Call Types ditagih Rp 0, jadi ditandai.
const levelInfo = (level) => {
  if (level === null || level === undefined) return null;
  const type = callTypes.value.find(t => t.rules.some(r => Number(r.value) === Number(level)));
  return type ? { text: `${level} · ${type.name}` } : { text: `${level} · No rate`, missing: true };
};

// Pilihan level dari aturan Call Types, ditambah level saat ini bila tidak ada aturannya (sama dengan menu Users)
const levelOptions = (cur) => {
  const opts = new Map();
  for (const t of callTypes.value) for (const r of t.rules) opts.set(Number(r.value), `${Number(r.value)} · ${t.name}`);
  if (cur !== null && cur !== undefined && !opts.has(cur)) opts.set(cur, `${cur} · No rate`);
  return [...opts].sort((a, b) => a[0] - b[0]).map(([value, label]) => ({ value, label }));
};

// Pintasan ke Invoice / Call Logs memakai periode yang sedang dilihat di sini
const usePeriod = () => {
  store.setStartMonth(pickMonth.value + 1); store.setEndMonth(pickMonth.value + 1);
  store.setStartYear(String(pickYear.value)); store.setEndYear(String(pickYear.value));
};

const minutes = (sec) => `${Math.floor(sec / 60)}m ${sec % 60}s`;

// Simpan satu field PIN (description / user_quota / is_excluded); gagal = muat ulang supaya tampilan sama dengan server
const savePin = async (pin, changes) => {
  try {
    const { data } = await axios.put(`/master/department-pins/${pin.id}`, changes);
    Object.assign(pin, data); // server mengembalikan nilai yang sudah dirapikan (trim, null)
    // Kuota bisa langsung membatasi atau memulihkan PIN di CUCM
    if ('user_quota' in changes) await Promise.all([fetchPins(form.value.id), fetchProfiles()]);
  } catch (error) {
    showNotification(error.response?.data?.message || 'Failed to update PIN.', 'error');
    await fetchPins(form.value.id);
  }
};

// Nama dan level disimpan lewat endpoint Users: level ditulis ke CUCM (PIN limited: berlaku saat dipulihkan), tercatat di Audit Log dan Event Logs
const levelChange = ref(null);
const saveUser = async (pin, changes) => {
  isActing.value = true;
  try {
    await axios.put(`/master/users/${pin.user_id}`, { pin: pin.pin, name: pin.owner_name, ...changes });
    showNotification('authorization_level' in changes ? `PIN ${pin.pin}: level changed.` : `PIN ${pin.pin}: name saved.`);
  } catch (error) {
    showNotification(error.response?.data?.message || 'Failed to update user.', 'error');
  } finally {
    isActing.value = false;
    levelChange.value = null;
    await fetchPins(form.value.id);
  }
};

const togglePin = async (pin, field, value) => {
  try {
    await axios.put(`/master/department-pins/${pin.id}`, { [field]: value });
    pin[field] = value;
    // Exclude bisa langsung memulihkan/membatasi PIN (kuota user)
    if (field === 'is_excluded' || field === 'is_user_excluded') await Promise.all([fetchPins(form.value.id), fetchProfiles()]);
  } catch (error) {
    showNotification(error.response?.data?.message || 'Failed to update PIN.', 'error');
    await fetchPins(form.value.id);
  }
};

// Pindah PIN: departemen tujuan + team (opsional) milik departemen tujuan
const pinMove = ref(null);
const moveDeptOptions = computed(() => report.value.data.filter(d => d.id !== form.value.id).map(d => ({ value: d.id, label: d.name })));
const moveTeamOptions = computed(() => [{ value: null, label: 'No team' },
  ...allTeams.value.filter(t => t.department_id === pinMove.value?.department_id).map(t => ({ value: t.id, label: t.name }))]);
const movePin = async () => {
  const { pin, department_id, team_id } = pinMove.value;
  if (!department_id) { showNotification('Choose the department to move to.', 'error'); return; }
  isActing.value = true;
  try {
    const { data } = await axios.post(`/master/department-pins/${pin.id}/move`, { department_id, team_id });
    showNotification(`PIN ${pin.pin} moved to ${data.department}.`);
    pinMove.value = null;
    await fetchPins(form.value.id);
    fetchProfiles();
  } catch (error) {
    showNotification(error.response?.data?.message || 'Failed to move PIN.', 'error');
  } finally {
    isActing.value = false;
  }
};

const pinToRemove = ref(null);
const removePin = async () => {
  const pin = pinToRemove.value;
  isActing.value = true;
  try {
    await axios.delete(`/master/department-pins/${pin.id}`);
    showNotification(`PIN ${pin.pin} removed from ${form.value.name}.`);
    await fetchPins(form.value.id);
    fetchProfiles();
  } catch (error) {
    showNotification(error.response?.data?.message || 'Failed to remove PIN.', 'error');
  } finally {
    isActing.value = false;
    pinToRemove.value = null;
  }
};

const actionBtn = 'px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 transition-all';
const isActing = ref(false);
const topup = ref(null);
const openTopup = (dept) => { topup.value = { dept, amount: null, note: '', until: '' }; };
// Masa berlaku Temporary balance: until kosong = sampai akhir bulan; lewat akhir bulan dipotong server ke akhir bulan.
const dateTime = (d) => new Date(d).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
const monthEnd = () => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth() + 1, 0, 23, 59); };
const pad = (n) => String(n).padStart(2, '0');
// Format <input type="datetime-local">: waktu lokal browser, YYYY-MM-DDTHH:mm
const localInput = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const topupEnds = (until) => {
  if (!until) return { text: `Ends at the end of this month (${dateTime(monthEnd())}).` };
  const d = new Date(until);
  if (Number.isNaN(d.getTime()) || d <= new Date()) return { bad: true, text: 'Pick a time after now.' };
  if (d >= monthEnd()) return { text: `After this month: it ends at the end of this month (${dateTime(monthEnd())}).` };
  return { text: `Ends ${dateTime(d)}; the unused part is lost then.` };
};
const expiredLost = computed(() => topups.value.reduce((s, t) => s + (t.used_amount === null ? 0 : t.amount - t.used_amount), 0));
const topupState = (t) => {
  if (t.used_amount !== null) return { text: `Expired ${dateTime(t.expires_at)} · used ${rp(t.used_amount)} · unused ${rp(t.amount - t.used_amount)} lost` };
  if (!t.expires_at) return { active: true, text: 'Valid until end of month' };
  return new Date(t.expires_at) > new Date() ? { active: true, text: `Valid until ${dateTime(t.expires_at)}` } : { text: `Ended ${dateTime(t.expires_at)} · settling` };
};
const saveTopup = async () => {
  const { dept, amount, note, until } = topup.value;
  if (topupEnds(until).bad) return showNotification('Pick a valid until time after now.', 'error');
  isActing.value = true;
  try {
    const { restore } = (await axios.post(`${apiBase}/${dept.id}/topups`, { amount, note, expires_at: until ? new Date(until).toISOString() : null })).data;
    const restoreNote = restore?.error ? ` PINs were not restored: ${restore.error}.` : restore ? ` ${restore.restored} limited PIN restored.${restore.held ? ` ${restore.held} still limited (user quota used up).` : ''}` : '';
    showNotification(`Temporary balance of ${rp(amount)} saved for ${dept.name}.${restoreNote}`, restore?.error ? 'error' : 'success');
    topup.value = null;
    fetchProfiles();
    if (showModal.value && form.value.id === dept.id) fetchTopups(dept.id);
  } catch (error) {
    console.error('Error saving top up:', error);
    showNotification(error.response?.data?.message || 'Failed to save temporary balance.', 'error');
  } finally {
    isActing.value = false;
  }
};

const showConfirmModal = ref(false);
const itemToDelete = ref(null);
const isDeleting = ref(false);

const askDelete = (id) => {
  itemToDelete.value = id;
  showConfirmModal.value = true;
};

const executeDelete = async () => {
  if (!itemToDelete.value) return;
  isDeleting.value = true;
  try {
    await axios.delete(`/master/departments/${itemToDelete.value}`);
    showNotification('Department deleted.');
    fetchProfiles();
  } catch (error) {
    console.error('Error deleting department:', error);
    showNotification(error.response?.data?.error || 'Failed to Delete Department Profile.', 'error');
  } finally {
    isDeleting.value = false;
    showConfirmModal.value = false;
    itemToDelete.value = null;
  }
};

onMounted(() => {
  fetchCallTypes();
  fetchProfiles();
});
</script>

<style>
/* Global unscoped style specifically for overriding light mode inside this component */
html:not(.dark) .modal-bg {
  background-color: white !important;
  border-color: #e2e8f0 !important;
}
html:not(.dark) .modal-header {
  background-color: #f8fafc !important;
  border-bottom-color: #e2e8f0 !important;
}
html:not(.dark) .modal-input {
  background-color: #f8fafc !important;
  color: #0f172a !important;
  border-color: #e2e8f0 !important;
}
html:not(.dark) .modal-label {
  color: #1e293b !important;
}
</style>

<style scoped>
.glass {
  background: rgba(255, 255, 255, 0.03);
  backdrop-filter: blur(20px);
}
.animate-fade-in {
  animation: fadeIn 0.3s ease-out;
}
@keyframes fadeIn {
  from { opacity: 0; transform: translateY(10px) scale(0.98); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
</style>
