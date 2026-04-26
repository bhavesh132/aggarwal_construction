<script>
  import { goto } from '$app/navigation';
  import { authStore } from '$lib/stores/auth.js';
  import api from '$lib/api.js';
  import { page } from '$app/stores';

  const PAGE_META = {
    '/dashboard':    { title: 'Dashboard',      crumb: null },
    '/tenders':      { title: 'Tenders',         crumb: 'Projects' },
    '/work-orders':  { title: 'Work Orders',     crumb: 'Projects' },
    '/vendors':      { title: 'Vendors',         crumb: 'People' },
    '/bills':        { title: 'Bills',           crumb: 'Finance' },
    '/invoices':     { title: 'Invoices',        crumb: 'Finance' },
    '/employees':    { title: 'Employees',       crumb: 'People' },
    '/labourers':    { title: 'Labourers',       crumb: 'People' },
    '/attendance':   { title: 'Attendance',      crumb: 'People' },
    '/stock':        { title: 'Stock',            crumb: 'Inventory' },
    '/hardware':     { title: 'Hardware',         crumb: 'Inventory' },
    '/insights':     { title: 'Insights',         crumb: 'Analytics' },
    '/audit':        { title: 'Audit Log',        crumb: 'Analytics' },
    '/company':      { title: 'Company Profile', crumb: 'Settings' },
    '/users':        { title: 'Users',           crumb: 'Settings' },
  };

  const meta = $derived.by(() => {
    const pathname = $page.url.pathname;
    for (const [path, m] of Object.entries(PAGE_META)) {
      if (pathname === path || pathname.startsWith(path + '/')) return m;
    }
    return { title: 'Aggarwal Construction', crumb: null };
  });

  async function logout() {
    try { await api.post('/auth/logout'); } catch {}
    authStore.logout();
    goto('/login');
  }
</script>

<header class="h-13 bg-white border-b border-gray-200/80 flex items-center justify-between px-6 shrink-0">
  <!-- Left: breadcrumb + title -->
  <div class="flex items-center gap-2 min-w-0">
    {#if meta.crumb}
      <span class="text-xs text-gray-400 font-medium">{meta.crumb}</span>
      <svg class="w-3 h-3 text-gray-300 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M9 5l7 7-7 7" />
      </svg>
    {/if}
    <h1 class="text-[14px] font-semibold text-gray-800 truncate">{meta.title}</h1>
  </div>

  <!-- Right: logout -->
  <button
    onclick={logout}
    class="flex items-center gap-1.5 text-xs font-medium text-gray-400 hover:text-gray-700 hover:bg-gray-100 px-3 py-1.5 rounded-md transition-colors"
  >
    <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
    </svg>
    Sign out
  </button>
</header>
