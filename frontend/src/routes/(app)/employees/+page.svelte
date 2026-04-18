<script>
  import api from '$lib/api.js';
  import { toast } from '$lib/stores/toast.js';
  import { user as currentUser } from '$lib/stores/auth.js';
  import { formatDate } from '$lib/utils/format.js';
  import { goto } from '$app/navigation';
  import Badge from '$lib/components/ui/Badge.svelte';
  import Button from '$lib/components/ui/Button.svelte';
  import Input from '$lib/components/ui/Input.svelte';
  import Select from '$lib/components/ui/Select.svelte';
  import Modal from '$lib/components/ui/Modal.svelte';
  import ConfirmDialog from '$lib/components/ui/ConfirmDialog.svelte';
  import Spinner from '$lib/components/ui/Spinner.svelte';
  import EmptyState from '$lib/components/ui/EmptyState.svelte';
  import Pagination from '$lib/components/ui/Pagination.svelte';

  const EMPLOYMENT_OPTIONS = [
    { value: 'full_time', label: 'Full Time' },
    { value: 'part_time', label: 'Part Time' },
    { value: 'contract', label: 'Contract' },
  ];
  const EMP_VARIANTS = { full_time: 'success', part_time: 'info', contract: 'warning' };
  const EMP_LABELS = { full_time: 'Full Time', part_time: 'Part Time', contract: 'Contract' };

  let employees = $state([]);
  let loading = $state(true);
  let page = $state(1);
  let total = $state(0);
  let search = $state('');
  let searchTimeout;
  let showModal = $state(false);
  let editItem = $state(null);
  let modalForm = $state({});
  let modalSaving = $state(false);
  let modalErrors = $state({});
  let confirmDelete = $state(null);

  const canEdit = $derived(['admin', 'manager'].includes($currentUser?.role));
  const isAdmin = $derived($currentUser?.role === 'admin');

  function emptyForm() {
    return { full_name: '', designation: '', phone: '', employment_type: 'full_time', department: '', email: '', monthly_salary: '' };
  }

  async function load() {
    loading = true;
    try {
      const params = { page, limit: 20 };
      if (search) params.search = search;
      const res = await api.get('/employees', { params });
      employees = res.data;
      total = res.pagination.total;
    } catch (err) {
      toast.error(err?.error?.message || 'Failed to load employees');
    } finally {
      loading = false;
    }
  }

  $effect(() => {
    load();
  });

  function onSearchInput(e) {
    search = e.target.value;
    page = 1;
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(load, 350);
  }

  function openModal(emp = null) {
    editItem = emp;
    modalForm = emp
      ? { full_name: emp.full_name, designation: emp.designation, department: emp.department || '', phone: emp.phone, employment_type: emp.employment_type, email: emp.email || '', monthly_salary: emp.monthly_salary || '', daily_rate: emp.daily_rate || '', is_active: emp.is_active }
      : emptyForm();
    modalErrors = {};
    showModal = true;
  }

  async function handleSave(e) {
    e.preventDefault();
    modalSaving = true;
    modalErrors = {};
    try {
      const payload = { ...modalForm };
      if (!payload.monthly_salary) delete payload.monthly_salary;
      if (!payload.daily_rate) delete payload.daily_rate;
      if (!payload.department) delete payload.department;
      if (!payload.email) delete payload.email;

      if (editItem) {
        const res = await api.patch(`/employees/${editItem.id}`, payload);
        employees = employees.map(e => e.id === editItem.id ? res.data : e);
        toast.success('Employee updated');
      } else {
        const res = await api.post('/employees', payload);
        employees = [res.data, ...employees];
        total++;
        toast.success('Employee created');
      }
      showModal = false;
    } catch (err) {
      if (err?.error?.fields) modalErrors = err.error.fields;
      toast.error(err?.error?.message || 'Failed to save employee');
    } finally {
      modalSaving = false;
    }
  }

  async function handleDelete() {
    try {
      await api.delete(`/employees/${confirmDelete.id}`);
      employees = employees.filter(e => e.id !== confirmDelete.id);
      total--;
      toast.success('Employee deleted');
    } catch (err) {
      toast.error(err?.error?.message || 'Failed to delete');
    } finally {
      confirmDelete = null;
    }
  }

  async function toggleActive(emp) {
    try {
      const res = await api.patch(`/employees/${emp.id}`, { is_active: !emp.is_active });
      employees = employees.map(e => e.id === emp.id ? res.data : e);
      toast.success(`Employee ${res.data.is_active ? 'activated' : 'deactivated'}`);
    } catch (err) {
      toast.error(err?.error?.message || 'Failed to update employee');
    }
  }
</script>

<div class="space-y-4">
  <div class="flex items-center justify-between gap-4 flex-wrap">
    <div>
      <h2 class="text-xl font-bold text-gray-900">Employees</h2>
      <p class="text-sm text-gray-500">{total} employee{total !== 1 ? 's' : ''}</p>
    </div>
    {#if canEdit}
      <Button onclick={() => goto('/employees/new')}>+ New Employee</Button>
    {/if}
  </div>

  <input
    type="search"
    value={search}
    oninput={onSearchInput}
    placeholder="Search by name, code, designation…"
    class="w-full max-w-sm px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
  />

  {#if loading}
    <div class="flex justify-center py-16"><Spinner /></div>
  {:else if employees.length === 0}
    <EmptyState title="No employees found" description="Add your first employee to get started." />
  {:else}
    <div class="bg-white rounded-xl border border-gray-200 overflow-hidden">
      <table class="w-full text-sm">
        <thead class="bg-gray-50 border-b border-gray-200">
          <tr>
            <th class="text-left px-4 py-3 font-medium text-gray-600">Employee</th>
            <th class="text-left px-4 py-3 font-medium text-gray-600">Designation</th>
            <th class="text-left px-4 py-3 font-medium text-gray-600">Department</th>
            <th class="text-left px-4 py-3 font-medium text-gray-600">Phone</th>
            <th class="text-left px-4 py-3 font-medium text-gray-600">Type</th>
            <th class="text-left px-4 py-3 font-medium text-gray-600">Status</th>
            <th class="text-left px-4 py-3 font-medium text-gray-600">User</th>
            {#if canEdit}<th class="px-4 py-3"></th>{/if}
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-100">
          {#each employees as emp (emp.id)}
            <tr class="hover:bg-gray-50">
              <td class="px-4 py-3">
                <div class="flex items-center gap-3">
                  <div class="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center shrink-0">
                    <span class="text-blue-700 text-xs font-semibold">{emp.full_name.charAt(0).toUpperCase()}</span>
                  </div>
                  <div>
                    <a href="/employees/{emp.id}" class="font-medium text-gray-900 hover:text-amber-700">{emp.full_name}</a>
                    <p class="text-xs text-gray-400 font-mono">{emp.employee_code}</p>
                  </div>
                </div>
              </td>
              <td class="px-4 py-3 text-gray-700">{emp.designation}</td>
              <td class="px-4 py-3 text-gray-500">{emp.department || '—'}</td>
              <td class="px-4 py-3 text-gray-600">{emp.phone}</td>
              <td class="px-4 py-3"><Badge variant={EMP_VARIANTS[emp.employment_type] || 'neutral'} value={EMP_LABELS[emp.employment_type] || emp.employment_type} /></td>
              <td class="px-4 py-3">
                {#if emp.is_active}
                  <span class="px-2 py-0.5 text-xs bg-green-100 text-green-700 rounded-full">Active</span>
                {:else}
                  <span class="px-2 py-0.5 text-xs bg-gray-100 text-gray-500 rounded-full">Inactive</span>
                {/if}
              </td>
              <td class="px-4 py-3">
                {#if emp.user_id}
                  <a href="/users" class="text-xs text-blue-500">Linked</a>
                {:else}
                  <span class="text-gray-400 text-xs">—</span>
                {/if}
              </td>
              {#if canEdit}
                <td class="px-4 py-3">
                  <div class="flex items-center gap-3">
                    <a href="/employees/{emp.id}" class="text-xs text-amber-600 hover:text-amber-800 font-medium">View</a>
                    <button onclick={() => toggleActive(emp)} class="text-xs text-gray-500 hover:text-gray-700">
                      {emp.is_active ? 'Deactivate' : 'Activate'}
                    </button>
                    {#if isAdmin}
                      <button onclick={() => confirmDelete = emp} class="text-xs text-red-500 hover:text-red-700">Delete</button>
                    {/if}
                  </div>
                </td>
              {/if}
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
    <Pagination {total} {page} limit={20} onchange={(p) => { page = p; load(); }} />
  {/if}
</div>

<Modal bind:open={showModal} title="{editItem ? 'Edit Employee' : 'New Employee'}" size="md">
  <form onsubmit={handleSave} class="space-y-4">
    <div class="grid grid-cols-2 gap-4">
      <Input id="emp_full_name" label="Full Name *" bind:value={modalForm.full_name} required error={modalErrors.full_name} />
      <Input id="emp_designation" label="Designation *" bind:value={modalForm.designation} required error={modalErrors.designation} />
    </div>
    <div class="grid grid-cols-2 gap-4">
      <Input id="emp_phone" label="Phone *" bind:value={modalForm.phone} type="tel" required error={modalErrors.phone} />
      <Input id="emp_email" label="Email" bind:value={modalForm.email} type="email" error={modalErrors.email} />
    </div>
    <div class="grid grid-cols-2 gap-4">
      <Input id="emp_department" label="Department" bind:value={modalForm.department} error={modalErrors.department} />
      <Select id="emp_employment_type" label="Employment Type" bind:value={modalForm.employment_type} options={EMPLOYMENT_OPTIONS} error={modalErrors.employment_type} />
    </div>
    <div class="grid grid-cols-2 gap-4">
      <Input id="emp_monthly_salary" label="Monthly Salary (₹)" bind:value={modalForm.monthly_salary} type="number" error={modalErrors.monthly_salary} />
      <Input id="emp_daily_rate" label="Daily Rate (₹)" bind:value={modalForm.daily_rate} type="number" error={modalErrors.daily_rate} />
    </div>
    {#if editItem}
      <label class="flex items-center gap-2 text-sm font-medium text-gray-700 cursor-pointer">
        <input type="checkbox" bind:checked={modalForm.is_active} class="rounded" />
        Active
      </label>
    {/if}
    <div class="flex gap-3 pt-2">
      <Button type="submit" loading={modalSaving}>{editItem ? 'Save Changes' : 'Create Employee'}</Button>
      <Button type="button" variant="secondary" onclick={() => showModal = false}>Cancel</Button>
    </div>
  </form>
</Modal>

<ConfirmDialog
  bind:open={confirmDelete}
  title="Delete Employee"
  message="Delete {confirmDelete?.full_name}? This cannot be undone."
  confirmLabel="Delete Employee"
  variant="danger"
  onconfirm={handleDelete}
/>
