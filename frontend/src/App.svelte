<script>
  import { _pathname, _setParams } from '$lib/router.js';
  import AppLayout from './routes/(app)/+layout.svelte';
  import RootPage from './routes/+page.svelte';
  import LoginPage from './routes/login/+page.svelte';
  import DashboardPage from './routes/(app)/dashboard/+page.svelte';
  import TendersPage from './routes/(app)/tenders/+page.svelte';
  import TendersNewPage from './routes/(app)/tenders/new/+page.svelte';
  import TenderDetailPage from './routes/(app)/tenders/[id]/+page.svelte';
  import WorkOrdersPage from './routes/(app)/work-orders/+page.svelte';
  import WorkOrdersNewPage from './routes/(app)/work-orders/new/+page.svelte';
  import WorkOrderDetailPage from './routes/(app)/work-orders/[id]/+page.svelte';
  import VendorsPage from './routes/(app)/vendors/+page.svelte';
  import VendorsNewPage from './routes/(app)/vendors/new/+page.svelte';
  import VendorDetailPage from './routes/(app)/vendors/[id]/+page.svelte';
  import BillsPage from './routes/(app)/bills/+page.svelte';
  import BillsNewPage from './routes/(app)/bills/new/+page.svelte';
  import BillDetailPage from './routes/(app)/bills/[id]/+page.svelte';
  import InvoicesPage from './routes/(app)/invoices/+page.svelte';
  import InvoicesNewPage from './routes/(app)/invoices/new/+page.svelte';
  import InvoiceDetailPage from './routes/(app)/invoices/[id]/+page.svelte';
  import CompanyPage from './routes/(app)/company/+page.svelte';
  import UsersPage from './routes/(app)/users/+page.svelte';
  import UserDetailPage from './routes/(app)/users/[id]/+page.svelte';
  import EmployeesPage from './routes/(app)/employees/+page.svelte';
  import EmployeesNewPage from './routes/(app)/employees/new/+page.svelte';
  import EmployeeDetailPage from './routes/(app)/employees/[id]/+page.svelte';
  import LabourersPage from './routes/(app)/labourers/+page.svelte';
  import LabourersNewPage from './routes/(app)/labourers/new/+page.svelte';
  import LabouerDetailPage from './routes/(app)/labourers/[id]/+page.svelte';
  import AttendancePage from './routes/(app)/attendance/+page.svelte';
  import StockPage from './routes/(app)/stock/+page.svelte';
  import StockNewPage from './routes/(app)/stock/new/+page.svelte';
  import StockTransactionsPage from './routes/(app)/stock/transactions/+page.svelte';
  import StockDetailPage from './routes/(app)/stock/[id]/+page.svelte';
  import HardwarePage from './routes/(app)/hardware/+page.svelte';
  import HardwareNewPage from './routes/(app)/hardware/new/+page.svelte';
  import HardwareDetailPage from './routes/(app)/hardware/[id]/+page.svelte';
  import InsightsPage from './routes/(app)/insights/+page.svelte';
  import AuditPage from './routes/(app)/audit/+page.svelte';

  const routes = [
    { pattern: '/',                  component: RootPage,           isProtected: false },
    { pattern: '/login',             component: LoginPage,          isProtected: false },
    { pattern: '/dashboard',         component: DashboardPage,      isProtected: true  },
    { pattern: '/tenders',           component: TendersPage,        isProtected: true  },
    { pattern: '/tenders/new',       component: TendersNewPage,     isProtected: true  },
    { pattern: '/tenders/:id',       component: TenderDetailPage,   isProtected: true  },
    { pattern: '/work-orders',       component: WorkOrdersPage,     isProtected: true  },
    { pattern: '/work-orders/new',   component: WorkOrdersNewPage,  isProtected: true  },
    { pattern: '/work-orders/:id',   component: WorkOrderDetailPage,isProtected: true  },
    { pattern: '/vendors',           component: VendorsPage,        isProtected: true  },
    { pattern: '/vendors/new',       component: VendorsNewPage,     isProtected: true  },
    { pattern: '/vendors/:id',       component: VendorDetailPage,   isProtected: true  },
    { pattern: '/bills',             component: BillsPage,          isProtected: true  },
    { pattern: '/bills/new',         component: BillsNewPage,       isProtected: true  },
    { pattern: '/bills/:id',         component: BillDetailPage,     isProtected: true  },
    { pattern: '/invoices',          component: InvoicesPage,       isProtected: true  },
    { pattern: '/invoices/new',      component: InvoicesNewPage,    isProtected: true  },
    { pattern: '/invoices/:id',      component: InvoiceDetailPage,  isProtected: true  },
    { pattern: '/company',           component: CompanyPage,        isProtected: true  },
    { pattern: '/users',             component: UsersPage,          isProtected: true  },
    { pattern: '/users/:id',         component: UserDetailPage,     isProtected: true  },
    { pattern: '/employees',         component: EmployeesPage,      isProtected: true  },
    { pattern: '/employees/new',     component: EmployeesNewPage,   isProtected: true  },
    { pattern: '/employees/:id',     component: EmployeeDetailPage, isProtected: true  },
    { pattern: '/labourers',         component: LabourersPage,      isProtected: true  },
    { pattern: '/labourers/new',     component: LabourersNewPage,   isProtected: true  },
    { pattern: '/labourers/:id',     component: LabouerDetailPage,  isProtected: true  },
    { pattern: '/attendance',        component: AttendancePage,     isProtected: true  },
    { pattern: '/stock',             component: StockPage,             isProtected: true  },
    { pattern: '/stock/new',         component: StockNewPage,          isProtected: true  },
    { pattern: '/stock/transactions',component: StockTransactionsPage, isProtected: true  },
    { pattern: '/stock/:id',         component: StockDetailPage,       isProtected: true  },
    { pattern: '/hardware',          component: HardwarePage,          isProtected: true  },
    { pattern: '/hardware/new',      component: HardwareNewPage,       isProtected: true  },
    { pattern: '/hardware/:id',      component: HardwareDetailPage,    isProtected: true  },
    { pattern: '/insights',          component: InsightsPage,          isProtected: true  },
    { pattern: '/audit',             component: AuditPage,             isProtected: true  },
  ];

  function matchPath(pattern, pathname) {
    const pp = pattern.split('/');
    const qp = pathname.split('/');
    if (pp.length !== qp.length) return null;
    const params = {};
    for (let i = 0; i < pp.length; i++) {
      if (pp[i].startsWith(':')) {
        params[pp[i].slice(1)] = decodeURIComponent(qp[i]);
      } else if (pp[i] !== qp[i]) {
        return null;
      }
    }
    return params;
  }

  const routeMatch = $derived.by(() => {
    const pathname = $_pathname;
    for (const route of routes) {
      const params = matchPath(route.pattern, pathname);
      if (params !== null) {
        return { ...route, params };
      }
    }
    return { component: LoginPage, isProtected: false, params: {} };
  });

  $effect(() => {
    _setParams(routeMatch.params);
  });
</script>

{#if routeMatch.isProtected}
  <AppLayout>
    {#snippet children()}
      <svelte:component this={routeMatch.component} />
    {/snippet}
  </AppLayout>
{:else}
  <svelte:component this={routeMatch.component} />
{/if}
