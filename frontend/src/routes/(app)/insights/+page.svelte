<script>
  import { onMount } from 'svelte';
  import api from '$lib/api.js';
  import { toast } from '$lib/stores/toast.js';
  import { formatDate } from '$lib/utils/format.js';
  import Spinner from '$lib/components/ui/Spinner.svelte';
  import Badge from '$lib/components/ui/Badge.svelte';
  import { Chart, registerables } from 'chart.js';
  Chart.register(...registerables);

  const C = {
    amber: 'rgba(217,119,6,0.85)',  amberL: 'rgba(217,119,6,0.15)',
    blue:  'rgba(59,130,246,0.85)', blueL:  'rgba(59,130,246,0.15)',
    green: 'rgba(34,197,94,0.85)',  greenL: 'rgba(34,197,94,0.15)',
    red:   'rgba(239,68,68,0.85)',  redL:   'rgba(239,68,68,0.15)',
    gray:  'rgba(107,114,128,0.6)',
    teal:  'rgba(20,184,166,0.85)',
    indigo:'rgba(99,102,241,0.85)',
    sky:   'rgba(14,165,233,0.85)',
    rose:  'rgba(244,63,94,0.85)',
  };
  const PALETTE = ['#f59e0b','#3b82f6','#10b981','#8b5cf6','#f43f5e','#14b8a6','#f97316','#6366f1','#84cc16','#ec4899'];

  function fmtCur(n) { return '₹' + Number(n||0).toLocaleString('en-IN', { maximumFractionDigits: 0 }); }
  function fmtCur2(n) { return '₹' + Number(n||0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function fmtDate(d) { if (!d) return '—'; return new Date(d).toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric' }); }
  const rupeeAxis = v => '₹' + Number(v).toLocaleString('en-IN', { maximumFractionDigits: 0, notation: 'compact' });
  const legendOpts = { position: 'bottom', labels: { boxWidth: 12, padding: 10, font: { size: 11 } } };

  let activeTab = $state('overview');

  // ── Overview (KPIs + pipeline) ────────────────────────────────────────────
  let kpis = $state(null);
  let kpiLoading = $state(false);
  let pipeline = $state(null);
  let pipelineLoading = $state(false);

  let pipelineCanvas = $state(null);
  let pipelineValueCanvas = $state(null);

  async function loadKpis() {
    kpiLoading = true;
    try {
      const res = await api.get('/insights/dashboard');
      kpis = res.data;
    } catch (e) { toast.error('Failed to load KPIs'); }
    finally { kpiLoading = false; }
  }

  async function loadPipeline() {
    pipelineLoading = true;
    try {
      const res = await api.get('/insights/tender-pipeline');
      pipeline = res.data;
    } catch (e) { toast.error('Failed to load pipeline'); }
    finally { pipelineLoading = false; }
  }

  const STATUS_COLORS = {
    draft: C.gray, enquiry: C.sky, pre_bid: C.indigo, bidding: C.amber,
    under_evaluation: C.teal, won: C.green, lost: C.red, withdrawn: C.gray, cancelled: C.gray,
  };

  $effect(() => {
    const p = pipeline?.pipeline;
    const c1 = pipelineCanvas;
    const c2 = pipelineValueCanvas;
    if (!p || !c1 || !c2) return;

    const labels = p.map(r => r.status.replace(/_/g, ' '));
    const counts  = p.map(r => Number(r.count));
    const values  = p.map(r => Number(r.total_tender_value));
    const colors  = p.map(r => STATUS_COLORS[r.status] || C.gray);

    const chartCount = new Chart(c1, {
      type: 'bar',
      data: { labels, datasets: [{ label: 'Tenders', data: counts, backgroundColor: colors, borderRadius: 4 }] },
      options: {
        indexAxis: 'y', responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { x: { beginAtZero: true, ticks: { font: { size: 10 }, stepSize: 1 } }, y: { ticks: { font: { size: 11 } } } },
      },
    });

    const chartValue = new Chart(c2, {
      type: 'bar',
      data: { labels, datasets: [{ label: 'Tender Value', data: values, backgroundColor: colors, borderRadius: 4 }] },
      options: {
        indexAxis: 'y', responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: ctx => ` ${fmtCur(ctx.raw)}` } } },
        scales: { x: { beginAtZero: true, ticks: { font: { size: 10 }, callback: rupeeAxis } }, y: { ticks: { font: { size: 11 } } } },
      },
    });

    return () => { chartCount.destroy(); chartValue.destroy(); };
  });

  // ── Stock Valuation ───────────────────────────────────────────────────────
  let stockData = $state(null);
  let stockLoading = $state(false);
  let stockCatCanvas = $state(null);

  async function loadStock() {
    stockLoading = true;
    try {
      const res = await api.get('/insights/stock-valuation');
      stockData = res.data;
    } catch (e) { toast.error('Failed to load stock valuation'); }
    finally { stockLoading = false; }
  }

  $effect(() => {
    const data = stockData;
    const c = stockCatCanvas;
    if (!data?.byCategory || !c) return;

    const cats = data.byCategory.slice(0, 10);
    const chart = new Chart(c, {
      type: 'bar',
      data: {
        labels: cats.map(r => r.category.replace(/_/g, ' ')),
        datasets: [{ label: 'Value', data: cats.map(r => Number(r.category_value)), backgroundColor: cats.map((_, i) => PALETTE[i % PALETTE.length] + 'cc'), borderRadius: 4 }],
      },
      options: {
        indexAxis: 'y', responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: ctx => ` ${fmtCur(ctx.raw)}` } } },
        scales: { x: { beginAtZero: true, ticks: { font: { size: 10 }, callback: rupeeAxis } }, y: { ticks: { font: { size: 10 } } } },
      },
    });

    return () => chart.destroy();
  });

  // ── Vendor Spend ──────────────────────────────────────────────────────────
  let vendorData = $state(null);
  let vendorLoading = $state(false);
  let vendorFrom = $state(new Date(new Date().getFullYear(), 0, 1).toISOString().slice(0, 10));
  let vendorTo   = $state(new Date().toISOString().slice(0, 10));
  let vendorCanvas = $state(null);

  async function loadVendors() {
    vendorLoading = true;
    try {
      const res = await api.get('/insights/vendor-spend', { params: { from: vendorFrom, to: vendorTo } });
      vendorData = res.data;
    } catch (e) { toast.error('Failed to load vendor spend'); }
    finally { vendorLoading = false; }
  }

  function maxVendorSpend() {
    return Math.max(...(vendorData?.topVendors || []).map(r => Number(r.total_spend)), 1);
  }

  $effect(() => {
    const data = vendorData;
    const c = vendorCanvas;
    if (!data?.monthly || !c) return;

    const chart = new Chart(c, {
      type: 'bar',
      data: {
        labels: data.monthly.map(r => r.month),
        datasets: [{
          label: 'Monthly Spend', data: data.monthly.map(r => Number(r.total)),
          backgroundColor: C.amberL, borderColor: C.amber, borderWidth: 1.5, borderRadius: 3,
        }],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: ctx => ` ${fmtCur(ctx.raw)}` } } },
        scales: { x: { ticks: { font: { size: 10 } } }, y: { beginAtZero: true, ticks: { font: { size: 10 }, callback: rupeeAxis } } },
      },
    });

    return () => chart.destroy();
  });

  // ── Tab load ──────────────────────────────────────────────────────────────
  $effect(() => {
    if (activeTab === 'overview' && !kpis)       { loadKpis(); loadPipeline(); }
    if (activeTab === 'stock'    && !stockData)  loadStock();
    if (activeTab === 'vendors'  && !vendorData) loadVendors();
  });
</script>

<div class="space-y-4">
  <div>
    <h2 class="text-xl font-bold text-gray-900">Insights</h2>
    <p class="text-sm text-gray-500 mt-0.5">Business analytics and reporting</p>
  </div>

  <div class="border-b border-gray-200">
    <nav class="flex gap-1">
      {#each [['overview','Overview'], ['stock','Stock Valuation'], ['vendors','Vendor Spend']] as [id, label]}
        <button
          onclick={() => activeTab = id}
          class="px-4 py-2.5 text-sm font-medium border-b-2 transition-colors {activeTab === id ? 'border-amber-600 text-amber-600' : 'border-transparent text-gray-500 hover:text-gray-700'}"
        >{label}</button>
      {/each}
    </nav>
  </div>

  <!-- ── OVERVIEW ── -->
  {#if activeTab === 'overview'}
    {#if kpiLoading}
      <div class="flex justify-center py-12"><Spinner /></div>
    {:else if kpis}
      <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div class="bg-amber-50 border border-amber-200 rounded-xl p-4">
          <p class="text-xs text-amber-700 font-medium">Active Tenders</p>
          <p class="text-3xl font-bold text-amber-900 mt-1">{kpis.activeTenders}</p>
          <p class="text-xs text-amber-600 mt-0.5">in pipeline</p>
        </div>
        <div class="bg-white border border-gray-200 rounded-xl p-4">
          <p class="text-xs text-gray-500">Pending Bills</p>
          <p class="text-2xl font-bold text-amber-700 mt-1">{fmtCur(kpis.pendingBills.total)}</p>
          <p class="text-xs text-gray-400 mt-0.5">{kpis.pendingBills.count} awaiting approval</p>
        </div>
        <div class="bg-red-50 border border-red-200 rounded-xl p-4">
          <p class="text-xs text-red-700 font-medium">Outstanding</p>
          <p class="text-2xl font-bold text-red-900 mt-1">{fmtCur(kpis.outstandingInvoices.total)}</p>
          <p class="text-xs text-red-600 mt-0.5">{kpis.outstandingInvoices.count} invoices</p>
        </div>
        <div class="bg-green-50 border border-green-200 rounded-xl p-4">
          <p class="text-xs text-green-700 font-medium">Today's Labour</p>
          <p class="text-2xl font-bold text-green-900 mt-1">{kpis.todayLabour.present}</p>
          <p class="text-xs text-green-600 mt-0.5">present of {kpis.todayLabour.total} marked</p>
        </div>
        <div class="bg-white border border-gray-200 rounded-xl p-4 {kpis.lowStockItems > 0 ? 'border-amber-300 bg-amber-50' : ''}">
          <p class="text-xs {kpis.lowStockItems > 0 ? 'text-amber-700' : 'text-gray-500'} font-medium">Low Stock</p>
          <p class="text-2xl font-bold {kpis.lowStockItems > 0 ? 'text-amber-900' : 'text-gray-900'} mt-1">{kpis.lowStockItems}</p>
          <p class="text-xs text-gray-400 mt-0.5">items below reorder</p>
        </div>
        <div class="bg-white border border-gray-200 rounded-xl p-4 {kpis.expiringInsurance > 0 ? 'border-red-300 bg-red-50' : ''}">
          <p class="text-xs {kpis.expiringInsurance > 0 ? 'text-red-700' : 'text-gray-500'} font-medium">Insurance Expiring</p>
          <p class="text-2xl font-bold {kpis.expiringInsurance > 0 ? 'text-red-900' : 'text-gray-900'} mt-1">{kpis.expiringInsurance}</p>
          <p class="text-xs text-gray-400 mt-0.5">within 30 days</p>
        </div>
      </div>
    {/if}

    <!-- Tender pipeline -->
    {#if pipelineLoading}
      <div class="flex justify-center py-8"><Spinner /></div>
    {:else if pipeline}
      <!-- Win/loss summary -->
      {#if pipeline.winRate}
        {@const wr = pipeline.winRate}
        {@const winPct = wr.total > 0 ? Math.round((wr.won / wr.total) * 100) : 0}
        <div class="bg-white rounded-xl border border-gray-200 p-4">
          <div class="flex items-center justify-between mb-3">
            <h3 class="text-sm font-semibold text-gray-700">Win Rate</h3>
            <span class="text-sm font-bold text-green-700">{winPct}%</span>
          </div>
          <div class="h-3 bg-gray-100 rounded-full overflow-hidden">
            <div class="h-full bg-green-500 rounded-full" style="width:{winPct}%"></div>
          </div>
          <div class="flex justify-between text-xs text-gray-400 mt-2">
            <span>Won: {wr.won}</span>
            <span>Lost: {wr.lost}</span>
            <span>Total decided: {wr.total}</span>
          </div>
        </div>
      {/if}

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="bg-white rounded-xl border border-gray-200 p-4">
          <h3 class="text-sm font-semibold text-gray-700 mb-3">Pipeline by Status (Count)</h3>
          <div style="height:240px;position:relative"><canvas bind:this={pipelineCanvas}></canvas></div>
        </div>
        <div class="bg-white rounded-xl border border-gray-200 p-4">
          <h3 class="text-sm font-semibold text-gray-700 mb-3">Pipeline by Status (Value)</h3>
          <div style="height:240px;position:relative"><canvas bind:this={pipelineValueCanvas}></canvas></div>
        </div>
      </div>

      <!-- Recently won/lost -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        {#if pipeline.recentWon?.length > 0}
          <div class="bg-white rounded-xl border border-gray-200 p-4">
            <h3 class="text-sm font-semibold text-gray-700 mb-3">Recently Won</h3>
            <div class="space-y-2">
              {#each pipeline.recentWon as t}
                <div class="flex items-start justify-between gap-2 py-1.5 border-b border-gray-50 last:border-0">
                  <div class="min-w-0">
                    <p class="text-sm font-medium text-gray-900 truncate">{t.title}</p>
                    <p class="text-xs text-gray-400">{t.authority_name} · {fmtDate(t.result_date)}</p>
                  </div>
                  <span class="text-sm font-semibold text-green-700 shrink-0">{fmtCur(t.bid_value)}</span>
                </div>
              {/each}
            </div>
          </div>
        {/if}
        {#if pipeline.recentLost?.length > 0}
          <div class="bg-white rounded-xl border border-gray-200 p-4">
            <h3 class="text-sm font-semibold text-gray-700 mb-3">Recently Lost</h3>
            <div class="space-y-2">
              {#each pipeline.recentLost as t}
                <div class="flex items-start justify-between gap-2 py-1.5 border-b border-gray-50 last:border-0">
                  <div class="min-w-0">
                    <p class="text-sm font-medium text-gray-900 truncate">{t.title}</p>
                    <p class="text-xs text-gray-400">{t.allotted_to_company || '—'} · {fmtDate(t.result_date)}</p>
                  </div>
                  <div class="text-right shrink-0">
                    <p class="text-xs text-gray-400">Our bid: {fmtCur(t.bid_value)}</p>
                    {#if t.allotted_value}
                      <p class="text-xs text-red-600">Awarded: {fmtCur(t.allotted_value)}</p>
                    {/if}
                  </div>
                </div>
              {/each}
            </div>
          </div>
        {/if}
      </div>
    {/if}
  {/if}

  <!-- ── STOCK VALUATION ── -->
  {#if activeTab === 'stock'}
    {#if stockLoading}
      <div class="flex justify-center py-12"><Spinner /></div>
    {:else if stockData}
      <div class="grid grid-cols-3 gap-3">
        <div class="bg-amber-50 border border-amber-200 rounded-xl p-4">
          <p class="text-xs text-amber-700 font-medium">Total Stock Value</p>
          <p class="text-2xl font-bold text-amber-900 mt-1">{fmtCur(stockData.summary?.total_value)}</p>
          <p class="text-xs text-amber-600 mt-0.5">{stockData.summary?.total_items} active items</p>
        </div>
        <div class="bg-white border {stockData.summary?.low_stock_count > 0 ? 'border-amber-300' : 'border-gray-200'} rounded-xl p-4">
          <p class="text-xs {stockData.summary?.low_stock_count > 0 ? 'text-amber-700' : 'text-gray-500'} font-medium">Low Stock Items</p>
          <p class="text-2xl font-bold mt-1 {stockData.summary?.low_stock_count > 0 ? 'text-amber-900' : 'text-gray-900'}">{stockData.summary?.low_stock_count || 0}</p>
          <p class="text-xs text-gray-400 mt-0.5">below reorder level</p>
        </div>
        <div class="bg-white border border-gray-200 rounded-xl p-4">
          <p class="text-xs text-gray-500">Categories</p>
          <p class="text-2xl font-bold text-gray-900 mt-1">{stockData.byCategory?.length || 0}</p>
          <p class="text-xs text-gray-400 mt-0.5">in inventory</p>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="bg-white rounded-xl border border-gray-200 p-4">
          <h3 class="text-sm font-semibold text-gray-700 mb-3">Value by Category</h3>
          <div style="height:260px;position:relative"><canvas bind:this={stockCatCanvas}></canvas></div>
        </div>
        <div class="bg-white rounded-xl border border-gray-200 p-4">
          <h3 class="text-sm font-semibold text-gray-700 mb-3">Top Items by Value</h3>
          <div class="space-y-2 overflow-y-auto" style="max-height:240px">
            {#each (stockData.items || []).slice(0, 15) as item}
              <div class="flex items-center justify-between gap-2 py-1 border-b border-gray-50 last:border-0">
                <div class="min-w-0">
                  <p class="text-xs font-medium text-gray-900 truncate">{item.name}</p>
                  <p class="text-xs text-gray-400">{item.item_code} · {item.current_stock} {item.unit}
                    {#if item.is_low_stock}<span class="text-amber-600 ml-1">⚠ Low</span>{/if}
                  </p>
                </div>
                <span class="text-xs font-semibold text-gray-900 shrink-0">{fmtCur(item.stock_value)}</span>
              </div>
            {/each}
          </div>
        </div>
      </div>
    {/if}
  {/if}

  <!-- ── VENDOR SPEND ── -->
  {#if activeTab === 'vendors'}
    <div class="flex items-center gap-3 flex-wrap">
      <input type="date" bind:value={vendorFrom} class="px-2 py-1.5 border border-gray-200 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-amber-500" />
      <span class="text-xs text-gray-500">to</span>
      <input type="date" bind:value={vendorTo}   class="px-2 py-1.5 border border-gray-200 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-amber-500" />
      <button onclick={loadVendors} class="px-3 py-1.5 bg-amber-600 text-white rounded-md hover:bg-amber-700 text-xs">Apply</button>
    </div>

    {#if vendorLoading}
      <div class="flex justify-center py-12"><Spinner /></div>
    {:else if vendorData}
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="bg-white rounded-xl border border-gray-200 p-4">
          <h3 class="text-sm font-semibold text-gray-700 mb-3">Top Vendors by Spend</h3>
          <div class="space-y-2.5">
            {#each (vendorData.topVendors || []).slice(0, 12) as v, i}
              <div>
                <div class="flex justify-between text-xs mb-0.5">
                  <span class="text-gray-700 truncate max-w-[55%]">{v.vendor_name}</span>
                  <span class="font-medium text-gray-900 ml-2">{fmtCur(v.total_spend)} <span class="text-gray-400 font-normal">({v.bill_count} bills)</span></span>
                </div>
                <div class="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                  <div class="h-full rounded-full" style="width:{Math.round(Number(v.total_spend)/maxVendorSpend()*100)}%;background:{PALETTE[i%PALETTE.length]}"></div>
                </div>
              </div>
            {/each}
          </div>
        </div>
        <div class="space-y-4">
          <div class="bg-white rounded-xl border border-gray-200 p-4">
            <h3 class="text-sm font-semibold text-gray-700 mb-3">Monthly Spend Trend</h3>
            <div style="height:180px;position:relative"><canvas bind:this={vendorCanvas}></canvas></div>
          </div>
          <div class="bg-white rounded-xl border border-gray-200 p-4">
            <h3 class="text-sm font-semibold text-gray-700 mb-3">Spend by Category</h3>
            <table class="w-full text-xs">
              <thead><tr class="text-gray-400 border-b border-gray-100">
                <th class="text-left py-1.5">Category</th>
                <th class="text-right py-1.5">Amount</th>
              </tr></thead>
              <tbody class="divide-y divide-gray-50">
                {#each (vendorData.byCategory || []) as c}
                  <tr>
                    <td class="py-1.5 font-medium text-gray-800 capitalize">{c.category.replace(/_/g, ' ')}</td>
                    <td class="py-1.5 text-right font-mono text-gray-700">{fmtCur(c.total)}</td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    {/if}
  {/if}
</div>
