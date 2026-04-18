<script>
  import { onDestroy } from 'svelte';
  import api from '$lib/api.js';
  import { user } from '$lib/stores/auth.js';
  import Spinner from '$lib/components/ui/Spinner.svelte';
  import { Chart, registerables } from 'chart.js';
  Chart.register(...registerables);

  // ── Shared palette ───────────────────────────────────────────
  const C = {
    green:  'rgba(34,197,94,0.85)',   greenL: 'rgba(34,197,94,0.15)',
    red:    'rgba(239,68,68,0.85)',   redL:   'rgba(239,68,68,0.15)',
    yellow: 'rgba(234,179,8,0.85)',   yellowL:'rgba(234,179,8,0.15)',
    blue:   'rgba(59,130,246,0.85)',  blueL:  'rgba(59,130,246,0.15)',
    amber:  'rgba(217,119,6,0.85)',   amberL: 'rgba(217,119,6,0.15)',
    indigo: 'rgba(99,102,241,0.85)',  indigoL:'rgba(99,102,241,0.15)',
    teal:   'rgba(20,184,166,0.85)',  tealL:  'rgba(20,184,166,0.15)',
    gray:   'rgba(107,114,128,0.7)',
    rose:   'rgba(244,63,94,0.85)',
    violet: 'rgba(139,92,246,0.85)',
    orange: 'rgba(249,115,22,0.85)',
    sky:    'rgba(14,165,233,0.85)',
  };
  const CATEGORY_COLORS = ['#f59e0b','#3b82f6','#10b981','#8b5cf6','#f43f5e','#14b8a6','#f97316','#6366f1','#84cc16','#ec4899'];

  // ── Date range helpers ───────────────────────────────────────
  function isoToday() { return new Date().toISOString().slice(0, 10); }
  function isoMonthStart(o = 0) { const d = new Date(); d.setMonth(d.getMonth()+o,1); return d.toISOString().slice(0,10); }
  function isoMonthEnd(o = 0)   { const d = new Date(); d.setMonth(d.getMonth()+o+1,0); return d.toISOString().slice(0,10); }
  function isoWeekStart()       { const d = new Date(); d.setDate(d.getDate()-d.getDay()); return d.toISOString().slice(0,10); }

  const PRESETS = [
    { label: 'This Month', from: isoMonthStart(0), to: isoMonthEnd(0) },
    { label: 'Last Month', from: isoMonthStart(-1), to: isoMonthEnd(-1) },
    { label: 'This Week',  from: isoWeekStart(), to: isoToday() },
    { label: 'Today',      from: isoToday(), to: isoToday() },
  ];

  // ── Formatting ────────────────────────────────────────────────
  function fmt(n) { return Number(n).toLocaleString('en-IN', { maximumFractionDigits: 0 }); }
  function fmtCur(n) { return '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 0 }); }
  function fmtCur2(n) { return '₹' + Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function fmtDate(d) {
    if (!d) return '—';
    return new Date(d).toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' });
  }
  function fmtMonth(m) {
    if (!m) return '';
    const [y, mo] = m.split('-');
    return new Date(Number(y), Number(mo)-1, 1).toLocaleDateString('en-IN', { month:'short', year:'2-digit' });
  }
  const rupeeAxis = v => '₹' + Number(v).toLocaleString('en-IN', { maximumFractionDigits: 0, notation: 'compact' });

  // chart default plugin options reused across all charts
  const legendOpts = { position: 'bottom', labels: { boxWidth: 12, padding: 10, font: { size: 11 } } };
  const tooltipRupee = {
    callbacks: {
      label: ctx => ` ${ctx.dataset.label}: ${fmtCur(ctx.raw)}`,
    },
  };

  // ── Tab state ────────────────────────────────────────────────
  let activeTab = $state('finance');

  // ══════════════════════════════════════════════════════════════
  //  FINANCE TAB
  // ══════════════════════════════════════════════════════════════
  let finFrom = $state(isoMonthStart(0));
  let finTo   = $state(isoMonthEnd(0));
  let finData = $state(null);
  let finLoading = $state(false);
  let finError   = $state('');

  async function loadFinance() {
    finLoading = true; finError = '';
    try {
      const res = await api.get('/insights/finance', { params: { from: finFrom, to: finTo } });
      finData = res.data;
    } catch (e) { finError = e?.error?.message || 'Failed to load'; }
    finally { finLoading = false; }
  }

  // Finance helpers
  function billsStat(status) {
    const r = finData?.billsByStatus?.find(r => r.status === status);
    return { count: r?.count || 0, total: r?.total || 0 };
  }
  function invoiceStat(status) {
    const r = finData?.invoicesByStatus?.find(r => r.status === status);
    return { count: r?.count || 0, net: r?.net || 0, received: r?.received || 0 };
  }
  function totalBills()    { return (finData?.billsByStatus||[]).reduce((s,r)=>s+Number(r.total),0); }
  function totalBillsCnt() { return (finData?.billsByStatus||[]).reduce((s,r)=>s+Number(r.count),0); }
  function totalInvNet()   { return (finData?.invoicesByStatus||[]).reduce((s,r)=>s+Number(r.net),0); }
  function totalReceived() { return (finData?.invoicesByStatus||[]).reduce((s,r)=>s+Number(r.received),0); }
  function collectionPct() { const n = totalInvNet(); return n > 0 ? Math.round(totalReceived()/n*100) : 0; }
  function outstanding()   { return Math.max(0, totalInvNet() - totalReceived()); }
  function topVendorPct(v) {
    const max = Math.max(...(finData?.topVendors||[]).map(r=>Number(r.total)), 1);
    return Math.round(Number(v)/max*100);
  }

  // Finance chart canvases
  let finBillsStatusCanvas   = $state(null);
  let finBillsCatCanvas      = $state(null);
  let finInvStatusCanvas     = $state(null);
  let finMonthlyCanvas       = $state(null);
  let finCashFlowCanvas      = $state(null);

  $effect(() => {
    const data = finData;
    const c1 = finBillsStatusCanvas;
    const c2 = finBillsCatCanvas;
    const c3 = finInvStatusCanvas;
    const c4 = finMonthlyCanvas;
    const c5 = finCashFlowCanvas;
    if (!data || !c1 || !c2 || !c3 || !c4 || !c5) return;

    // Bills status donut
    const bsLabels = (data.billsByStatus||[]).map(r => r.status.replace(/_/g,' '));
    const bsColors = { pending: C.amber, approved: C.blue, paid: C.green, disputed: C.red, cancelled: C.gray };
    const chartBillsStatus = new Chart(c1, {
      type: 'doughnut',
      data: {
        labels: bsLabels,
        datasets: [{ data: (data.billsByStatus||[]).map(r=>Number(r.total)), backgroundColor: (data.billsByStatus||[]).map(r=>bsColors[r.status]||C.gray), borderWidth: 1 }],
      },
      options: { responsive:true, maintainAspectRatio:false, plugins: { legend: legendOpts, tooltip: tooltipRupee }, cutout:'62%' },
    });

    // Bills category horizontal bar
    const cats = (data.billsByCategory||[]).slice(0,8);
    const chartBillsCat = new Chart(c2, {
      type: 'bar',
      data: {
        labels: cats.map(r => r.category.replace(/_/g,' ')),
        datasets: [{ label: 'Amount (₹)', data: cats.map(r=>Number(r.total)), backgroundColor: cats.map((_,i)=>CATEGORY_COLORS[i%CATEGORY_COLORS.length]+'cc'), borderRadius: 4 }],
      },
      options: {
        indexAxis: 'y', responsive:true, maintainAspectRatio:false,
        plugins: { legend: { display:false }, tooltip: tooltipRupee },
        scales: { x: { beginAtZero:true, ticks: { font:{size:10}, callback: rupeeAxis } }, y: { ticks: { font:{size:10} } } },
      },
    });

    // Invoice status donut
    const isLabels = (data.invoicesByStatus||[]).map(r => r.status.replace(/_/g,' '));
    const isColors = { draft:C.gray, submitted:C.sky, approved:C.blue, partially_paid:C.yellow, paid:C.green, overdue:C.red, disputed:C.rose, cancelled:C.gray };
    const chartInvStatus = new Chart(c3, {
      type: 'doughnut',
      data: {
        labels: isLabels,
        datasets: [{ data: (data.invoicesByStatus||[]).map(r=>Number(r.net)), backgroundColor: (data.invoicesByStatus||[]).map(r=>isColors[r.status]||C.gray), borderWidth:1 }],
      },
      options: { responsive:true, maintainAspectRatio:false, plugins: { legend: legendOpts, tooltip: tooltipRupee }, cutout:'62%' },
    });

    // Monthly bills vs invoices grouped bar
    const months = [...new Set([...(data.billsTrend||[]).map(r=>r.month), ...(data.invoicesTrend||[]).map(r=>r.month)])].sort();
    const billsMap = Object.fromEntries((data.billsTrend||[]).map(r=>[r.month, Number(r.total)]));
    const invNetMap = Object.fromEntries((data.invoicesTrend||[]).map(r=>[r.month, Number(r.net)]));
    const invRecMap = Object.fromEntries((data.invoicesTrend||[]).map(r=>[r.month, Number(r.received)]));
    const chartMonthly = new Chart(c4, {
      type: 'bar',
      data: {
        labels: months.map(fmtMonth),
        datasets: [
          { label:'Bills Spend', data: months.map(m=>billsMap[m]||0), backgroundColor: C.red, borderRadius:3 },
          { label:'Invoice Billed', data: months.map(m=>invNetMap[m]||0), backgroundColor: C.blue, borderRadius:3 },
          { label:'Invoice Collected', data: months.map(m=>invRecMap[m]||0), backgroundColor: C.green, borderRadius:3 },
        ],
      },
      options: {
        responsive:true, maintainAspectRatio:false,
        plugins: { legend: legendOpts, tooltip: tooltipRupee },
        scales: {
          x: { ticks: { font:{size:10} } },
          y: { beginAtZero:true, ticks: { font:{size:10}, callback: rupeeAxis } },
        },
      },
    });

    // Cash flow: invoices billed vs received (line)
    const chartCashFlow = new Chart(c5, {
      type: 'line',
      data: {
        labels: months.map(fmtMonth),
        datasets: [
          { label:'Billed', data: months.map(m=>invNetMap[m]||0), borderColor:C.blue, backgroundColor:C.blueL, fill:true, tension:0.35, pointRadius:4 },
          { label:'Collected', data: months.map(m=>invRecMap[m]||0), borderColor:C.green, backgroundColor:C.greenL, fill:true, tension:0.35, pointRadius:4 },
          { label:'Outstanding', data: months.map(m=>Math.max(0,(invNetMap[m]||0)-(invRecMap[m]||0))), borderColor:C.red, backgroundColor:'transparent', fill:false, tension:0.35, pointRadius:3, borderDash:[5,4] },
        ],
      },
      options: {
        responsive:true, maintainAspectRatio:false,
        plugins: { legend: legendOpts, tooltip: tooltipRupee },
        scales: {
          x: { ticks: { font:{size:10} } },
          y: { beginAtZero:true, ticks: { font:{size:10}, callback: rupeeAxis } },
        },
      },
    });

    return () => {
      chartBillsStatus.destroy();
      chartBillsCat.destroy();
      chartInvStatus.destroy();
      chartMonthly.destroy();
      chartCashFlow.destroy();
    };
  });

  // ══════════════════════════════════════════════════════════════
  //  ATTENDANCE TAB
  // ══════════════════════════════════════════════════════════════
  let attFrom       = $state(isoMonthStart(0));
  let attTo         = $state(isoMonthEnd(0));
  let attPersonType = $state('');
  let attData       = $state(null);
  let attLoading    = $state(false);
  let attError      = $state('');

  async function loadAttendance() {
    attLoading = true; attError = '';
    try {
      const params = { from: attFrom, to: attTo };
      if (attPersonType) params.person_type = attPersonType;
      const res = await api.get('/insights/attendance', { params });
      attData = res.data;
    } catch (e) { attError = e?.error?.message || 'Failed to load'; }
    finally { attLoading = false; }
  }

  function attStat(type, status) {
    return (attData?.statsByType||[]).filter(r=>(!type||r.person_type===type)&&r.status===status).reduce((s,r)=>s+Number(r.count),0);
  }
  function attTotal(type) {
    return (attData?.statsByType||[]).filter(r=>!type||r.person_type===type).reduce((s,r)=>s+Number(r.count),0);
  }
  function attTotalCost() { return (attData?.costByType||[]).reduce((s,r)=>s+Number(r.total_cost),0); }
  function attTotalOT()   { return (attData?.costByType||[]).reduce((s,r)=>s+Number(r.total_ot_hours),0); }
  function costForType(type) { const r=(attData?.costByType||[]).find(r=>r.person_type===type); return r?Number(r.total_cost):0; }

  let attTrendCanvas = $state(null);
  let attCostCanvas  = $state(null);
  let attDonutCanvas = $state(null);

  $effect(() => {
    const data = attData;
    const c1 = attTrendCanvas, c2 = attCostCanvas, c3 = attDonutCanvas;
    if (!data || !c1 || !c2 || !c3) return;

    const STATUSES = ['present','half_day','absent','leave'];
    const S_COLORS  = { present:C.green, half_day:C.yellow, absent:C.red, leave:C.blue };
    const S_LABELS  = { present:'Present', half_day:'Half Day', absent:'Absent', leave:'Leave' };

    const allDates = [...new Set((data.dailyTrend||[]).map(r=>r.attendance_date))].sort();
    const trendMap = {};
    (data.dailyTrend||[]).forEach(r => { trendMap[`${r.attendance_date}|${r.status}`] = (trendMap[`${r.attendance_date}|${r.status}`]||0)+Number(r.count); });

    const chartTrend = new Chart(c1, {
      type: 'bar',
      data: {
        labels: allDates.map(d => d.slice(5)),
        datasets: STATUSES.map(s => ({
          label: S_LABELS[s], data: allDates.map(d=>trendMap[`${d}|${s}`]||0),
          backgroundColor: S_COLORS[s], borderRadius: 2,
        })),
      },
      options: { responsive:true, maintainAspectRatio:false, plugins:{ legend:legendOpts }, scales:{ x:{stacked:true, ticks:{font:{size:10},maxRotation:45}}, y:{stacked:true,beginAtZero:true,ticks:{font:{size:10}}} } },
    });

    const costDates = [...new Set((data.dailyCostTrend||[]).map(r=>r.attendance_date))].sort();
    const costMap={}, empCostMap={}, labCostMap={};
    (data.dailyCostTrend||[]).forEach(r=>{
      costMap[r.attendance_date]=(costMap[r.attendance_date]||0)+Number(r.total_cost);
      if(r.person_type==='employee') empCostMap[r.attendance_date]=Number(r.total_cost);
      if(r.person_type==='labourer') labCostMap[r.attendance_date]=Number(r.total_cost);
    });

    const chartCost = new Chart(c2, {
      type: 'line',
      data: {
        labels: costDates.map(d=>d.slice(5)),
        datasets: [
          { label:'Total', data:costDates.map(d=>costMap[d]||0), borderColor:C.amber, backgroundColor:C.amberL, fill:true, tension:0.3, pointRadius:3 },
          { label:'Employee', data:costDates.map(d=>empCostMap[d]||0), borderColor:C.indigo, backgroundColor:'transparent', fill:false, tension:0.3, pointRadius:2, borderDash:[4,3] },
          { label:'Labourer', data:costDates.map(d=>labCostMap[d]||0), borderColor:C.teal, backgroundColor:'transparent', fill:false, tension:0.3, pointRadius:2, borderDash:[4,3] },
        ],
      },
      options: { responsive:true, maintainAspectRatio:false, plugins:{ legend:legendOpts, tooltip:tooltipRupee }, scales:{ x:{ticks:{font:{size:10},maxRotation:45}}, y:{beginAtZero:true,ticks:{font:{size:10},callback:rupeeAxis}} } },
    });

    const chartDonut = new Chart(c3, {
      type: 'doughnut',
      data: {
        labels: STATUSES.map(s=>S_LABELS[s]),
        datasets: [{ data: STATUSES.map(s=>attStat('',s)), backgroundColor: STATUSES.map(s=>S_COLORS[s]), borderWidth:1 }],
      },
      options: { responsive:true, maintainAspectRatio:false, plugins:{ legend:legendOpts }, cutout:'62%' },
    });

    return () => { chartTrend.destroy(); chartCost.destroy(); chartDonut.destroy(); };
  });

  // ══════════════════════════════════════════════════════════════
  //  USERS TAB
  // ══════════════════════════════════════════════════════════════
  let usersData    = $state(null);
  let usersLoading = $state(false);
  let usersError   = $state('');

  async function loadUsers() {
    usersLoading = true; usersError = '';
    try {
      const res = await api.get('/insights/users');
      usersData = res.data;
    } catch (e) { usersError = e?.error?.message || 'Failed to load'; }
    finally { usersLoading = false; }
  }

  const ROLE_LABELS = { admin:'Admin', manager:'Manager', engineer:'Engineer', accountant:'Accountant', viewer:'Viewer' };
  const ROLE_COLORS = { admin:C.rose, manager:C.amber, engineer:C.blue, accountant:C.teal, viewer:C.gray };

  function allRoles() { return [...new Set((usersData?.roleStats||[]).map(r=>r.role))].sort(); }
  function roleCount(role, active) {
    const r=(usersData?.roleStats||[]).find(r=>r.role===role&&r.is_active===active);
    return r?.count||0;
  }

  let usersRoleCanvas  = $state(null);
  let usersRoleBarCanvas = $state(null);
  let usersRegCanvas   = $state(null);

  $effect(() => {
    const data = usersData;
    const c1 = usersRoleCanvas, c2 = usersRoleBarCanvas, c3 = usersRegCanvas;
    if (!data || !c1 || !c2 || !c3) return;

    const roles = allRoles();

    // Role donut
    const chartRoleDonut = new Chart(c1, {
      type: 'doughnut',
      data: {
        labels: roles.map(r=>ROLE_LABELS[r]||r),
        datasets: [{ data: roles.map(r=>roleCount(r,true)+roleCount(r,false)), backgroundColor: roles.map(r=>ROLE_COLORS[r]||C.gray), borderWidth:1 }],
      },
      options: { responsive:true, maintainAspectRatio:false, plugins:{ legend:legendOpts }, cutout:'60%' },
    });

    // Active vs inactive stacked bar per role
    const chartRoleBar = new Chart(c2, {
      type: 'bar',
      data: {
        labels: roles.map(r=>ROLE_LABELS[r]||r),
        datasets: [
          { label:'Active',   data: roles.map(r=>roleCount(r,true)),  backgroundColor: C.green, borderRadius:3 },
          { label:'Inactive', data: roles.map(r=>roleCount(r,false)), backgroundColor: C.gray,  borderRadius:3 },
        ],
      },
      options: {
        responsive:true, maintainAspectRatio:false,
        plugins:{ legend:legendOpts },
        scales: { x:{ stacked:true, ticks:{font:{size:11}} }, y:{ stacked:true, beginAtZero:true, ticks:{font:{size:10},stepSize:1} } },
      },
    });

    // Registration trend line
    const regTrend = data.registrationTrend||[];
    const chartReg = new Chart(c3, {
      type: 'bar',
      data: {
        labels: regTrend.map(r=>fmtMonth(r.month)),
        datasets: [{
          label: 'New Users',
          data: regTrend.map(r=>Number(r.count)),
          backgroundColor: C.indigo, borderRadius:4,
        }],
      },
      options: {
        responsive:true, maintainAspectRatio:false,
        plugins:{ legend:{ display:false } },
        scales: { x:{ ticks:{font:{size:10}} }, y:{ beginAtZero:true, ticks:{font:{size:10},stepSize:1} } },
      },
    });

    return () => { chartRoleDonut.destroy(); chartRoleBar.destroy(); chartReg.destroy(); };
  });

  // ── Tab load trigger ─────────────────────────────────────────
  $effect(() => {
    if (activeTab === 'finance'    && !finData)   loadFinance();
    if (activeTab === 'attendance' && !attData)   loadAttendance();
    if (activeTab === 'users'      && !usersData) loadUsers();
  });
</script>

<div class="space-y-5">
  <!-- Header -->
  <div>
    <h2 class="text-xl font-bold text-gray-900">Dashboard</h2>
    <p class="text-sm text-gray-500 mt-0.5">Welcome back{$user?.full_name ? `, ${$user.full_name}` : ''}! Here's a snapshot of your business.</p>
  </div>

  <!-- Tabs -->
  <div class="flex border-b border-gray-200 gap-1">
    {#each [['finance','Finance'], ['attendance','Attendance'], ['users','Users']] as [id, label]}
      <button
        onclick={() => activeTab = id}
        class="px-5 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors {activeTab === id
          ? 'border-amber-600 text-amber-700'
          : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}"
      >{label}</button>
    {/each}
  </div>

  <!-- ══════════════════════════════════════════════════════════
       FINANCE TAB
  ═══════════════════════════════════════════════════════════ -->
  {#if activeTab === 'finance'}
    <!-- Filter bar -->
    <div class="flex items-center gap-3 flex-wrap">
      <div class="flex gap-1 flex-wrap">
        {#each PRESETS as p}
          <button
            onclick={() => { finFrom = p.from; finTo = p.to; loadFinance(); }}
            class="px-3 py-1.5 text-xs rounded-md border transition-colors {finFrom===p.from&&finTo===p.to?'bg-amber-600 text-white border-amber-600':'bg-white text-gray-600 border-gray-200 hover:border-amber-400'}"
          >{p.label}</button>
        {/each}
      </div>
      <div class="flex items-center gap-2 text-xs text-gray-500">
        <input type="date" bind:value={finFrom} class="px-2 py-1.5 border border-gray-200 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-amber-500" />
        <span>to</span>
        <input type="date" bind:value={finTo}   class="px-2 py-1.5 border border-gray-200 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-amber-500" />
        <button onclick={loadFinance} class="px-3 py-1.5 bg-amber-600 text-white rounded-md hover:bg-amber-700 text-xs">Apply</button>
      </div>
    </div>

    {#if finLoading}
      <div class="flex justify-center py-16"><Spinner /></div>
    {:else if finError}
      <p class="text-red-600 text-sm">{finError}</p>
    {:else if finData}

      <!-- KPI row -->
      <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div class="bg-red-50 border border-red-200 rounded-xl p-4">
          <p class="text-xs text-red-700 font-medium">Total Spend</p>
          <p class="text-2xl font-bold text-red-900 mt-1">{fmtCur(totalBills())}</p>
          <p class="text-xs text-red-600 mt-0.5">{totalBillsCnt()} bills</p>
        </div>
        <div class="bg-white border border-gray-200 rounded-xl p-4">
          <p class="text-xs text-gray-500">Pending Bills</p>
          <p class="text-2xl font-bold text-amber-700 mt-1">{fmtCur(billsStat('pending').total)}</p>
          <p class="text-xs text-gray-400 mt-0.5">{billsStat('pending').count} awaiting approval</p>
        </div>
        <div class="bg-blue-50 border border-blue-200 rounded-xl p-4">
          <p class="text-xs text-blue-700 font-medium">Total Invoiced</p>
          <p class="text-2xl font-bold text-blue-900 mt-1">{fmtCur(totalInvNet())}</p>
          <p class="text-xs text-blue-600 mt-0.5">{(finData.invoicesByStatus||[]).reduce((s,r)=>s+Number(r.count),0)} invoices</p>
        </div>
        <div class="bg-green-50 border border-green-200 rounded-xl p-4">
          <p class="text-xs text-green-700 font-medium">Collected</p>
          <p class="text-2xl font-bold text-green-900 mt-1">{fmtCur(totalReceived())}</p>
          <p class="text-xs text-green-600 mt-0.5">{collectionPct()}% of invoiced</p>
        </div>
        <div class="bg-white border border-gray-200 rounded-xl p-4">
          <p class="text-xs text-gray-500">Outstanding</p>
          <p class="text-2xl font-bold text-red-600 mt-1">{fmtCur(outstanding())}</p>
          <p class="text-xs text-gray-400 mt-0.5">pending collection</p>
        </div>
        <div class="bg-white border border-gray-200 rounded-xl p-4">
          <p class="text-xs text-gray-500">Net P&amp;L</p>
          <p class="text-2xl font-bold mt-1 {(totalInvNet()-totalBills())>=0?'text-green-700':'text-red-600'}">{fmtCur(Math.abs(totalInvNet()-totalBills()))}</p>
          <p class="text-xs text-gray-400 mt-0.5">{(totalInvNet()-totalBills())>=0?'surplus':'deficit'}</p>
        </div>
      </div>

      <!-- Collection progress bar -->
      <div class="bg-white border border-gray-200 rounded-xl p-4">
        <div class="flex items-center justify-between mb-2">
          <span class="text-sm font-semibold text-gray-700">Invoice Collection Progress</span>
          <span class="text-sm font-bold text-green-700">{collectionPct()}%</span>
        </div>
        <div class="h-3 bg-gray-100 rounded-full overflow-hidden">
          <div class="h-full bg-green-500 rounded-full transition-all" style="width:{collectionPct()}%"></div>
        </div>
        <div class="flex justify-between text-xs text-gray-400 mt-1.5">
          <span>Collected: {fmtCur(totalReceived())}</span>
          <span>Target: {fmtCur(totalInvNet())}</span>
        </div>
      </div>

      <!-- Row: Bills donut | Invoice donut | Category bar -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div class="bg-white rounded-xl border border-gray-200 p-4">
          <h4 class="text-sm font-semibold text-gray-700 mb-3">Bills by Status</h4>
          <div style="height:200px;position:relative"><canvas bind:this={finBillsStatusCanvas}></canvas></div>
        </div>
        <div class="bg-white rounded-xl border border-gray-200 p-4">
          <h4 class="text-sm font-semibold text-gray-700 mb-3">Invoices by Status</h4>
          <div style="height:200px;position:relative"><canvas bind:this={finInvStatusCanvas}></canvas></div>
        </div>
        <div class="bg-white rounded-xl border border-gray-200 p-4">
          <h4 class="text-sm font-semibold text-gray-700 mb-3">Bills by Category</h4>
          <div style="height:200px;position:relative"><canvas bind:this={finBillsCatCanvas}></canvas></div>
        </div>
      </div>

      <!-- Monthly trend bar -->
      {#if (finData.billsTrend?.length > 0 || finData.invoicesTrend?.length > 0)}
        <div class="bg-white rounded-xl border border-gray-200 p-4">
          <h4 class="text-sm font-semibold text-gray-700 mb-3">Monthly — Bills Spend vs Invoice Billed vs Collected</h4>
          <div style="height:240px;position:relative"><canvas bind:this={finMonthlyCanvas}></canvas></div>
        </div>

        <!-- Cash flow line chart -->
        <div class="bg-white rounded-xl border border-gray-200 p-4">
          <h4 class="text-sm font-semibold text-gray-700 mb-3">Cash Flow — Billed vs Collected vs Outstanding</h4>
          <div style="height:220px;position:relative"><canvas bind:this={finCashFlowCanvas}></canvas></div>
        </div>
      {/if}

      <!-- Bottom row: top vendors + bills/invoices summary tables -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <!-- Top vendors -->
        {#if finData.topVendors?.length > 0}
          <div class="bg-white rounded-xl border border-gray-200 p-4">
            <h4 class="text-sm font-semibold text-gray-700 mb-3">Top Vendors by Spend</h4>
            <div class="space-y-2">
              {#each finData.topVendors as r, i}
                <div>
                  <div class="flex justify-between text-xs mb-0.5">
                    <span class="text-gray-700 truncate max-w-[55%]">{r.vendor_name}</span>
                    <span class="font-medium text-gray-900 ml-2">{fmtCur(r.total)} <span class="text-gray-400 font-normal">({r.bill_count})</span></span>
                  </div>
                  <div class="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                    <div class="h-full rounded-full" style="width:{topVendorPct(r.total)}%;background:{CATEGORY_COLORS[i%CATEGORY_COLORS.length]}"></div>
                  </div>
                </div>
              {/each}
            </div>
          </div>
        {/if}

        <!-- Bills by status detail -->
        <div class="bg-white rounded-xl border border-gray-200 p-4">
          <h4 class="text-sm font-semibold text-gray-700 mb-3">Bills Detail by Status</h4>
          <table class="w-full text-xs">
            <thead><tr class="text-gray-500 border-b border-gray-100">
              <th class="text-left py-1.5">Status</th>
              <th class="text-right py-1.5">Count</th>
              <th class="text-right py-1.5">Amount</th>
            </tr></thead>
            <tbody class="divide-y divide-gray-50">
              {#each finData.billsByStatus as r}
                <tr>
                  <td class="py-1.5 font-medium capitalize">{r.status.replace(/_/g,' ')}</td>
                  <td class="py-1.5 text-right text-gray-600">{r.count}</td>
                  <td class="py-1.5 text-right font-mono">{fmtCur(r.total)}</td>
                </tr>
              {/each}
            </tbody>
          </table>

          <h4 class="text-sm font-semibold text-gray-700 mb-3 mt-5">Invoices Detail by Status</h4>
          <table class="w-full text-xs">
            <thead><tr class="text-gray-500 border-b border-gray-100">
              <th class="text-left py-1.5">Status</th>
              <th class="text-right py-1.5">Count</th>
              <th class="text-right py-1.5">Net</th>
              <th class="text-right py-1.5">Collected</th>
            </tr></thead>
            <tbody class="divide-y divide-gray-50">
              {#each finData.invoicesByStatus as r}
                <tr>
                  <td class="py-1.5 font-medium capitalize">{r.status.replace(/_/g,' ')}</td>
                  <td class="py-1.5 text-right text-gray-600">{r.count}</td>
                  <td class="py-1.5 text-right font-mono">{fmtCur(r.net)}</td>
                  <td class="py-1.5 text-right font-mono text-green-700">{fmtCur(r.received)}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </div>
    {/if}
  {/if}

  <!-- ══════════════════════════════════════════════════════════
       ATTENDANCE TAB
  ═══════════════════════════════════════════════════════════ -->
  {#if activeTab === 'attendance'}
    <!-- Filter bar -->
    <div class="flex items-center gap-3 flex-wrap">
      <div class="flex gap-1 flex-wrap">
        {#each PRESETS as p}
          <button
            onclick={() => { attFrom = p.from; attTo = p.to; loadAttendance(); }}
            class="px-3 py-1.5 text-xs rounded-md border transition-colors {attFrom===p.from&&attTo===p.to?'bg-amber-600 text-white border-amber-600':'bg-white text-gray-600 border-gray-200 hover:border-amber-400'}"
          >{p.label}</button>
        {/each}
      </div>
      <div class="flex items-center gap-2 text-xs text-gray-500">
        <input type="date" bind:value={attFrom} class="px-2 py-1.5 border border-gray-200 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-amber-500" />
        <span>to</span>
        <input type="date" bind:value={attTo}   class="px-2 py-1.5 border border-gray-200 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-amber-500" />
        <select bind:value={attPersonType} class="px-2 py-1.5 border border-gray-200 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-amber-500">
          <option value="">All</option>
          <option value="employee">Employees</option>
          <option value="labourer">Labourers</option>
        </select>
        <button onclick={loadAttendance} class="px-3 py-1.5 bg-amber-600 text-white rounded-md hover:bg-amber-700 text-xs">Apply</button>
      </div>
    </div>

    {#if attLoading}
      <div class="flex justify-center py-16"><Spinner /></div>
    {:else if attError}
      <p class="text-red-600 text-sm">{attError}</p>
    {:else if attData}
      <!-- KPI row -->
      <div class="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        <div class="col-span-2 sm:col-span-2 lg:col-span-2 bg-amber-50 border border-amber-200 rounded-xl p-4">
          <p class="text-xs text-amber-700 font-medium">Total Labour Cost</p>
          <p class="text-2xl font-bold text-amber-900 mt-1">{fmtCur(attTotalCost())}</p>
          <p class="text-xs text-amber-600 mt-0.5">{attTotalCost()>0&&attTotal('')>0?fmtCur(attTotalCost()/attTotal(''))+' avg/record':'No cost data'}</p>
        </div>
        <div class="bg-white border border-gray-200 rounded-xl p-4">
          <p class="text-xs text-gray-500">OT Hours</p>
          <p class="text-2xl font-bold text-gray-900 mt-1">{Number(attTotalOT()).toFixed(1)}</p>
          <p class="text-xs text-gray-400 mt-0.5">overtime total</p>
        </div>
        <div class="bg-white border border-gray-200 rounded-xl p-4">
          <p class="text-xs text-gray-500">Records</p>
          <p class="text-2xl font-bold text-gray-900 mt-1">{fmt(attTotal(''))}</p>
          <p class="text-xs text-gray-400 mt-0.5">total marked</p>
        </div>
        {#each [['present','Present','text-green-700'],['absent','Absent','text-red-700'],['half_day','Half Day','text-yellow-700'],['leave','Leave','text-blue-700']] as [s,label,tc]}
          {@const cnt=attStat('',s)}
          {@const total=attTotal('')}
          <div class="bg-white border border-gray-200 rounded-xl p-4">
            <p class="text-xs text-gray-500">{label}</p>
            <p class="text-2xl font-bold {tc} mt-1">{fmt(cnt)}</p>
            <p class="text-xs text-gray-400 mt-0.5">{total>0?Math.round(cnt/total*100):0}%</p>
          </div>
        {/each}
      </div>

      <!-- Charts: trend (2/3) + donut (1/3) -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div class="lg:col-span-2 bg-white rounded-xl border border-gray-200 p-4">
          <h4 class="text-sm font-semibold text-gray-700 mb-3">Daily Attendance Trend</h4>
          <div style="height:230px;position:relative"><canvas bind:this={attTrendCanvas}></canvas></div>
        </div>
        <div class="bg-white rounded-xl border border-gray-200 p-4">
          <h4 class="text-sm font-semibold text-gray-700 mb-3">Status Breakdown</h4>
          <div style="height:230px;position:relative"><canvas bind:this={attDonutCanvas}></canvas></div>
        </div>
      </div>

      <!-- Daily cost line chart -->
      <div class="bg-white rounded-xl border border-gray-200 p-4">
        <h4 class="text-sm font-semibold text-gray-700 mb-3">Daily Labour Cost — Total · Employee · Labourer</h4>
        <div style="height:210px;position:relative"><canvas bind:this={attCostCanvas}></canvas></div>
      </div>

      <!-- Per type breakdown with cost badge -->
      {#if !attPersonType}
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          {#each [['employee','Employees'],['labourer','Labourers']] as [type,typeLabel]}
            <div class="bg-white rounded-xl border border-gray-200 p-4">
              <div class="flex items-center justify-between mb-3">
                <h4 class="text-sm font-semibold text-gray-700">{typeLabel}</h4>
                <span class="text-sm font-bold text-amber-700">{fmtCur(costForType(type))}</span>
              </div>
              <div class="space-y-2">
                {#each [['present','Present','bg-green-500'],['absent','Absent','bg-red-500'],['half_day','Half Day','bg-yellow-500'],['leave','Leave','bg-blue-500']] as [s,label,bar]}
                  {@const cnt=attStat(type,s)}
                  {@const total=attTotal(type)}
                  {@const pct=total>0?Math.round(cnt/total*100):0}
                  <div>
                    <div class="flex justify-between text-xs mb-1">
                      <span class="text-gray-600">{label}</span>
                      <span class="font-medium text-gray-900">{cnt} <span class="text-gray-400 font-normal">({pct}%)</span></span>
                    </div>
                    <div class="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                      <div class="h-full {bar} rounded-full transition-all" style="width:{pct}%"></div>
                    </div>
                  </div>
                {/each}
              </div>
            </div>
          {/each}
        </div>
      {/if}

      <!-- Top tables -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        {#if attData.topCost?.length > 0}
          <div class="bg-white rounded-xl border border-gray-200 p-4">
            <h4 class="text-sm font-semibold text-gray-700 mb-3">Top Cost Contributors</h4>
            <table class="w-full text-xs">
              <thead><tr class="text-gray-500 border-b border-gray-100">
                <th class="text-left py-1.5 pr-2">Name</th>
                <th class="text-left py-1.5 pr-2">Type</th>
                <th class="text-right py-1.5 pr-2">Days</th>
                <th class="text-right py-1.5 pr-2">OT hrs</th>
                <th class="text-right py-1.5">Cost</th>
              </tr></thead>
              <tbody class="divide-y divide-gray-50">
                {#each attData.topCost as r}
                  <tr>
                    <td class="py-1.5 pr-2 font-medium text-gray-900">{r.name}</td>
                    <td class="py-1.5 pr-2 text-gray-500 capitalize">{r.person_type}</td>
                    <td class="py-1.5 pr-2 text-right text-gray-600">{r.days_present}</td>
                    <td class="py-1.5 pr-2 text-right text-gray-600">{Number(r.total_ot_hours).toFixed(1)}</td>
                    <td class="py-1.5 text-right font-medium text-amber-700">{fmtCur(r.total_cost)}</td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        {/if}
        {#if attData.topAbsent?.length > 0}
          <div class="bg-white rounded-xl border border-gray-200 p-4">
            <h4 class="text-sm font-semibold text-gray-700 mb-3">Top Absentees</h4>
            <table class="w-full text-xs">
              <thead><tr class="text-gray-500 border-b border-gray-100">
                <th class="text-left py-1.5 pr-2">Name</th>
                <th class="text-left py-1.5 pr-2">Type</th>
                <th class="text-right py-1.5">Absent Days</th>
              </tr></thead>
              <tbody class="divide-y divide-gray-50">
                {#each attData.topAbsent as r}
                  <tr>
                    <td class="py-1.5 pr-2 font-medium text-gray-900">{r.name}</td>
                    <td class="py-1.5 pr-2 text-gray-500 capitalize">{r.person_type}</td>
                    <td class="py-1.5 text-right">
                      <span class="px-2 py-0.5 bg-red-50 text-red-700 rounded-full font-medium">{r.absent_days}</span>
                    </td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        {/if}
      </div>
    {/if}
  {/if}

  <!-- ══════════════════════════════════════════════════════════
       USERS TAB
  ═══════════════════════════════════════════════════════════ -->
  {#if activeTab === 'users'}
    {#if usersLoading}
      <div class="flex justify-center py-16"><Spinner /></div>
    {:else if usersError}
      <p class="text-red-600 text-sm">{usersError}</p>
    {:else if usersData}
      <!-- KPI row -->
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div class="bg-white border border-gray-200 rounded-xl p-4">
          <p class="text-xs text-gray-500">Total Users</p>
          <p class="text-2xl font-bold text-gray-900 mt-1">{usersData.totals?.total||0}</p>
          <p class="text-xs text-gray-400 mt-0.5">registered accounts</p>
        </div>
        <div class="bg-green-50 border border-green-200 rounded-xl p-4">
          <p class="text-xs text-green-700 font-medium">Active</p>
          <p class="text-2xl font-bold text-green-900 mt-1">{usersData.totals?.active||0}</p>
          <p class="text-xs text-green-600 mt-0.5">{usersData.totals?.total>0?Math.round((usersData.totals.active/usersData.totals.total)*100):0}% of total</p>
        </div>
        <div class="bg-white border border-gray-200 rounded-xl p-4">
          <p class="text-xs text-gray-500">Inactive</p>
          <p class="text-2xl font-bold text-gray-500 mt-1">{(usersData.totals?.total||0)-(usersData.totals?.active||0)}</p>
          <p class="text-xs text-gray-400 mt-0.5">deactivated accounts</p>
        </div>
        <div class="bg-white border border-gray-200 rounded-xl p-4">
          <p class="text-xs text-gray-500">Roles in Use</p>
          <p class="text-2xl font-bold text-gray-900 mt-1">{allRoles().length}</p>
          <p class="text-xs text-gray-400 mt-0.5">distinct roles</p>
        </div>
      </div>

      <!-- Charts: role donut | role bar -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div class="bg-white rounded-xl border border-gray-200 p-4">
          <h4 class="text-sm font-semibold text-gray-700 mb-3">Users by Role</h4>
          <div style="height:220px;position:relative"><canvas bind:this={usersRoleCanvas}></canvas></div>
        </div>
        <div class="md:col-span-2 bg-white rounded-xl border border-gray-200 p-4">
          <h4 class="text-sm font-semibold text-gray-700 mb-3">Active vs Inactive per Role</h4>
          <div style="height:220px;position:relative"><canvas bind:this={usersRoleBarCanvas}></canvas></div>
        </div>
      </div>

      <!-- Registration trend -->
      {#if usersData.registrationTrend?.length > 0}
        <div class="bg-white rounded-xl border border-gray-200 p-4">
          <h4 class="text-sm font-semibold text-gray-700 mb-3">New User Registrations — Last 12 Months</h4>
          <div style="height:200px;position:relative"><canvas bind:this={usersRegCanvas}></canvas></div>
        </div>
      {/if}

      <!-- Role detail table + recent logins -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="bg-white rounded-xl border border-gray-200 p-4">
          <h4 class="text-sm font-semibold text-gray-700 mb-3">Role Breakdown</h4>
          <table class="w-full text-sm">
            <thead><tr class="text-xs text-gray-500 border-b border-gray-100">
              <th class="text-left py-1.5">Role</th>
              <th class="text-right py-1.5">Active</th>
              <th class="text-right py-1.5">Inactive</th>
              <th class="text-right py-1.5">Total</th>
            </tr></thead>
            <tbody class="divide-y divide-gray-50">
              {#each allRoles() as role}
                {@const active=roleCount(role,true)}
                {@const inactive=roleCount(role,false)}
                <tr>
                  <td class="py-2 font-medium text-gray-900 capitalize">{ROLE_LABELS[role]||role}</td>
                  <td class="py-2 text-right text-green-700">{active}</td>
                  <td class="py-2 text-right text-gray-400">{inactive}</td>
                  <td class="py-2 text-right font-semibold text-gray-800">{active+inactive}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>

        {#if usersData.recentLogins?.length > 0}
          <div class="bg-white rounded-xl border border-gray-200 p-4">
            <h4 class="text-sm font-semibold text-gray-700 mb-3">Recent Logins</h4>
            <div class="space-y-2.5">
              {#each usersData.recentLogins as u}
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-2 min-w-0">
                    <div class="w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-xs font-semibold"
                      style="background:{ROLE_COLORS[u.role]?.replace('0.85','0.15')||'#f3f4f6'};color:{ROLE_COLORS[u.role]?.replace('rgba','rgb').replace(',0.85',')')||'#374151'}">
                      {u.full_name?.charAt(0)?.toUpperCase()||'?'}
                    </div>
                    <div class="min-w-0">
                      <p class="font-medium text-gray-900 text-xs truncate">{u.full_name}</p>
                      <p class="text-gray-400 text-xs capitalize">{ROLE_LABELS[u.role]||u.role} · {u.is_active?'Active':'Inactive'}</p>
                    </div>
                  </div>
                  <span class="text-xs text-gray-400 shrink-0">{fmtDate(u.last_login_at)}</span>
                </div>
              {/each}
            </div>
          </div>
        {/if}
      </div>
    {/if}
  {/if}
</div>
