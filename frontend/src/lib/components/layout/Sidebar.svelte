<script>
  import { page } from '$app/stores';
  import { user } from '$lib/stores/auth.js';

  const navGroups = [
    {
      label: null,
      items: [
        { href: '/dashboard', label: 'Dashboard', icon: 'grid' },
      ],
    },
    {
      label: 'Projects',
      items: [
        { href: '/tenders',     label: 'Tenders',    icon: 'folder'    },
        { href: '/work-orders', label: 'Work Orders', icon: 'clipboard' },
      ],
    },
    {
      label: 'Finance',
      items: [
        { href: '/bills',    label: 'Bills',    icon: 'receipt'  },
        { href: '/invoices', label: 'Invoices', icon: 'document' },
      ],
    },
    {
      label: 'People',
      items: [
        { href: '/vendors',    label: 'Vendors',    icon: 'users'    },
        { href: '/employees',  label: 'Employees',  icon: 'employee' },
        { href: '/labourers',  label: 'Labourers',  icon: 'hardhat'  },
        { href: '/attendance', label: 'Attendance', icon: 'calendar' },
      ],
    },
    {
      label: 'Inventory',
      items: [
        { href: '/stock',    label: 'Stock',    icon: 'box'     },
        { href: '/hardware', label: 'Hardware', icon: 'wrench'  },
      ],
    },
    {
      label: 'Analytics',
      items: [
        { href: '/insights', label: 'Insights',  icon: 'chart'       },
        { href: '/audit',    label: 'Audit Log', icon: 'audit', adminOnly: true },
      ],
    },
    {
      label: 'Settings',
      items: [
        { href: '/company', label: 'Company', icon: 'building' },
        { href: '/users',   label: 'Users',   icon: 'shield', adminOnly: true },
      ],
    },
  ];

  const isAdmin = $derived($user?.role === 'admin');

  function isActive(href) {
    const p = $page.url.pathname;
    return p === href || (href !== '/dashboard' && p.startsWith(href + '/'));
  }

  const ROLE_COLORS = {
    admin:      'bg-amber-500/15 text-amber-400',
    manager:    'bg-sky-500/15 text-sky-400',
    engineer:   'bg-violet-500/15 text-violet-400',
    accountant: 'bg-emerald-500/15 text-emerald-400',
    viewer:     'bg-slate-500/15 text-slate-400',
  };
</script>

<nav class="w-[218px] bg-slate-950 flex flex-col shrink-0 border-r border-slate-800">

  <!-- Logo area -->
  <div class="px-4 py-4 border-b border-slate-800">
    <div class="flex items-center gap-2.5">
      <div class="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-500 to-amber-700 flex items-center justify-center shrink-0 shadow-lg shadow-amber-900/50">
        <svg class="w-[18px] h-[18px] text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5" />
        </svg>
      </div>
      <div class="min-w-0">
        <p class="text-white text-[13px] font-bold leading-tight tracking-tight">Aggarwal</p>
        <p class="text-slate-500 text-[11px] font-medium mt-px">Construction ERP</p>
      </div>
    </div>
  </div>

  <!-- Navigation -->
  <ul class="flex-1 px-2 py-2 overflow-y-auto space-y-px">
    {#each navGroups as group}
      {#if group.label}
        <li class="px-2 pt-4 pb-1">
          <span class="text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-600 select-none">{group.label}</span>
        </li>
      {/if}

      {#each group.items as item}
        {#if !item.adminOnly || isAdmin}
          <li>
            <a
              href={item.href}
              class="group relative flex items-center gap-2.5 px-3 py-[7px] rounded-md text-[13px] font-medium transition-all duration-100 {isActive(item.href)
                ? 'bg-white/[0.07] text-white'
                : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04]'}"
            >
              <!-- Active indicator -->
              {#if isActive(item.href)}
                <span class="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-[22px] bg-amber-500 rounded-r-full"></span>
              {/if}

              <!-- Icon -->
              <svg
                class="w-[15px] h-[15px] shrink-0 transition-colors {isActive(item.href) ? 'text-amber-400' : 'text-slate-500 group-hover:text-slate-300'}"
                fill="none" stroke="currentColor" viewBox="0 0 24 24"
              >
                {#if item.icon === 'grid'}
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zm10 0a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zm10 0a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                {:else if item.icon === 'folder'}
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z" />
                {:else if item.icon === 'clipboard'}
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                {:else if item.icon === 'users'}
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0" />
                {:else if item.icon === 'receipt'}
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z" />
                {:else if item.icon === 'document'}
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                {:else if item.icon === 'building'}
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                {:else if item.icon === 'employee'}
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                {:else if item.icon === 'hardhat'}
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 19h18M5 19V10a7 7 0 0114 0v9M9 19v-6h6v6" />
                {:else if item.icon === 'calendar'}
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                {:else if item.icon === 'box'}
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10" />
                {:else if item.icon === 'wrench'}
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="2" fill="none" />
                {:else if item.icon === 'shield'}
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                {:else if item.icon === 'chart'}
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                {:else if item.icon === 'audit'}
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
                {/if}
              </svg>

              {item.label}
            </a>
          </li>
        {/if}
      {/each}
    {/each}
  </ul>

  <!-- User card -->
  <div class="p-2.5 border-t border-slate-800">
    <div class="flex items-center gap-2.5 px-2.5 py-2 rounded-md bg-slate-900">
      <div class="w-7 h-7 rounded-full bg-gradient-to-br from-slate-600 to-slate-700 flex items-center justify-center shrink-0 ring-1 ring-white/10">
        <span class="text-white text-[11px] font-semibold">
          {($user?.full_name || 'U').charAt(0).toUpperCase()}
        </span>
      </div>
      <div class="min-w-0 flex-1">
        <p class="text-slate-200 text-xs font-medium truncate leading-snug">{$user?.full_name || 'User'}</p>
        <span class="inline-block text-[10px] font-medium px-1.5 py-0 rounded {ROLE_COLORS[$user?.role] || ROLE_COLORS.viewer} capitalize leading-4 mt-px">
          {$user?.role || 'viewer'}
        </span>
      </div>
    </div>
  </div>

</nav>
