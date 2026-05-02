<script>
  import api from '$lib/api.js';
  import { toast } from '$lib/stores/toast.js';
  import { user as currentUser } from '$lib/stores/auth.js';
  import { formatDate } from '$lib/utils/format.js';
  import Badge from '$lib/components/ui/Badge.svelte';
  import Button from '$lib/components/ui/Button.svelte';
  import Input from '$lib/components/ui/Input.svelte';
  import Select from '$lib/components/ui/Select.svelte';
  import Modal from '$lib/components/ui/Modal.svelte';
  import ConfirmDialog from '$lib/components/ui/ConfirmDialog.svelte';
  import Spinner from '$lib/components/ui/Spinner.svelte';
  import EmptyState from '$lib/components/ui/EmptyState.svelte';
  import Pagination from '$lib/components/ui/Pagination.svelte';

  const ROLE_OPTIONS = [
    { value: 'admin', label: 'Admin' },
    { value: 'manager', label: 'Manager' },
    { value: 'engineer', label: 'Engineer' },
    { value: 'accountant', label: 'Accountant' },
    { value: 'viewer', label: 'Viewer' },
  ];

  const ROLE_VARIANTS = { admin: 'error', manager: 'warning', engineer: 'info', accountant: 'success', viewer: 'neutral' };

  let users = $state([]);
  let loading = $state(true);
  let page = $state(1);
  let totalPages = $state(1);
  let total = $state(0);
  let search = $state('');
  let searchTimeout;
  let showModal = $state(false);
  let editUser = $state(null);
  let modalForm = $state({});
  let modalSaving = $state(false);
  let modalErrors = $state({});
  let confirmDelete = $state(null);

  const isAdmin = $derived($currentUser?.role === 'admin');

  async function load() {
    loading = true;
    try {
      const params = { page, limit: 20 };
      if (search) params.search = search;
      const res = await api.get('/users', { params });
      users = res.data;
      totalPages = res.pagination.pages;
      total = res.pagination.total;
    } catch (err) {
      toast.error(err?.error?.message || 'Failed to load users');
    } finally {
      loading = false;
    }
  }

  $effect(() => { load(); });

  function onSearchInput(e) {
    search = e.target.value;
    page = 1;
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(load, 350);
  }

  function openModal(u = null) {
    editUser = u;
    modalForm = u
      ? { role: u.role, full_name: u.full_name, phone: u.phone, is_active: u.is_active }
      : { username: '', email: '', password: '', role: 'viewer', full_name: '', phone: '' };
    modalErrors = {};
    showModal = true;
  }

  async function handleSave(e) {
    e.preventDefault();
    modalSaving = true;
    modalErrors = {};
    try {
      const payload = { ...modalForm };
      if (!payload.password) delete payload.password;
      if (editUser) {
        const res = await api.patch(`/users/${editUser.id}`, payload);
        users = users.map(u => u.id === editUser.id ? res.data : u);
        toast.success('User updated');
      } else {
        const res = await api.post('/users', payload);
        users = [res.data, ...users];
        total++;
        toast.success('User created');
      }
      showModal = false;
    } catch (err) {
      if (err?.error?.details) {
        err.error.details.forEach((d) => { modalErrors[d.field] = d.message; });
      }
      toast.error(err?.error?.message || 'Failed to save user');
    } finally {
      modalSaving = false;
    }
  }

  async function handleDelete() {
    try {
      await api.delete(`/users/${confirmDelete.id}`);
      users = users.filter(u => u.id !== confirmDelete.id);
      total--;
      toast.success('User deleted');
      confirmDelete = null;
    } catch (err) {
      toast.error(err?.error?.message || 'Failed to delete user');
    }
  }

  async function toggleActive(u) {
    try {
      const res = await api.patch(`/users/${u.id}`, { is_active: !u.is_active });
      users = users.map(x => x.id === u.id ? res.data : x);
      toast.success(`User ${res.data.is_active ? 'activated' : 'deactivated'}`);
    } catch (err) {
      toast.error(err?.error?.message || 'Failed to update user');
    }
  }
</script>

<div class="space-y-4">
  <div class="flex items-center justify-between gap-4 flex-wrap">
    <div>
      <h2 class="text-xl font-bold text-gray-900">Users</h2>
      <p class="text-sm text-gray-500">{total} user{total !== 1 ? 's' : ''}</p>
    </div>
    {#if isAdmin}
      <Button onclick={() => openModal()}>+ New User</Button>
    {/if}
  </div>

  <input
    type="search"
    value={search}
    oninput={onSearchInput}
    placeholder="Search by name, email, username…"
    class="w-full max-w-sm px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
  />

  {#if loading}
    <div class="flex justify-center py-16"><Spinner /></div>
  {:else if users.length === 0}
    <EmptyState title="No users found" description="No matching users." />
  {:else}
    <div class="bg-white rounded-xl border border-gray-200 overflow-hidden">
      <table class="w-full text-sm">
        <thead class="bg-gray-50 border-b border-gray-200">
          <tr>
            <th class="text-left px-4 py-3 font-medium text-gray-600">Name</th>
            <th class="text-left px-4 py-3 font-medium text-gray-600">Email</th>
            <th class="text-left px-4 py-3 font-medium text-gray-600">Role</th>
            <th class="text-left px-4 py-3 font-medium text-gray-600">Phone</th>
            <th class="text-left px-4 py-3 font-medium text-gray-600">Status</th>
            <th class="text-left px-4 py-3 font-medium text-gray-600">Last Login</th>
            <th class="text-left px-4 py-3 font-medium text-gray-600">Employee</th>
            {#if isAdmin}<th class="px-4 py-3"></th>{/if}
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-100">
          {#each users as u (u.id)}
            <tr class="hover:bg-gray-50">
              <td class="px-4 py-3">
                <div class="flex items-center gap-3">
                  <div class="w-8 h-8 bg-amber-100 rounded-full flex items-center justify-center shrink-0">
                    <span class="text-amber-700 text-xs font-semibold">{u.full_name.charAt(0).toUpperCase()}</span>
                  </div>
                  <div>
                    <p class="font-medium text-gray-900">{u.full_name}</p>
                    <p class="text-xs text-gray-400 font-mono">{u.username}</p>
                  </div>
                </div>
              </td>
              <td class="px-4 py-3 text-gray-600">{u.email}</td>
              <td class="px-4 py-3"><Badge variant={ROLE_VARIANTS[u.role] || 'neutral'} value={u.role} /></td>
              <td class="px-4 py-3 text-gray-600">{u.phone || '—'}</td>
              <td class="px-4 py-3">
                {#if u.is_active}
                  <span class="px-2 py-0.5 text-xs bg-green-100 text-green-700 rounded-full">Active</span>
                {:else}
                  <span class="px-2 py-0.5 text-xs bg-gray-100 text-gray-500 rounded-full">Inactive</span>
                {/if}
              </td>
              <td class="px-4 py-3 text-gray-500 text-xs">{formatDate(u.last_login_at)}</td>
              <td class="px-4 py-3">
                {#if u.employee_id}
                  <a href="/employees/{u.employee_id}" class="text-xs font-mono text-amber-600 hover:text-amber-800">{u.employee_code}</a>
                {:else}
                  <span class="text-gray-400 text-xs">—</span>
                {/if}
              </td>
              {#if isAdmin}
                <td class="px-4 py-3">
                  <div class="flex items-center gap-3">
                    <a href="/users/{u.id}" class="text-xs text-blue-600 hover:text-blue-800 font-medium">View</a>
                  <button onclick={() => openModal(u)} class="text-xs text-amber-600 hover:text-amber-800 font-medium">Edit</button>
                    <button onclick={() => toggleActive(u)} class="text-xs text-gray-500 hover:text-gray-700">
                      {u.is_active ? 'Deactivate' : 'Activate'}
                    </button>
                    {#if u.id !== $currentUser?.id}
                      <button onclick={() => confirmDelete = u} class="text-xs text-red-500 hover:text-red-700">Delete</button>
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

<Modal bind:open={showModal} title="{editUser ? 'Edit User' : 'New User'}" size="md">
  <form onsubmit={handleSave} class="space-y-4">
    <Input id="modal_full_name" label="Full Name *" bind:value={modalForm.full_name} required error={modalErrors.full_name} />
    {#if !editUser}
      <div class="grid grid-cols-2 gap-4">
        <Input id="modal_username" label="Username *" bind:value={modalForm.username} required error={modalErrors.username} />
        <Input id="modal_email" label="Email *" bind:value={modalForm.email} type="email" required error={modalErrors.email} />
      </div>
      <Input id="modal_password" label="Password *" bind:value={modalForm.password} type="password" required error={modalErrors.password} placeholder="Min 8 characters" />
    {/if}
    <div class="grid grid-cols-2 gap-4">
      <Select id="modal_role" label="Role *" bind:value={modalForm.role} options={ROLE_OPTIONS} required error={modalErrors.role} />
      <Input id="modal_phone" label="Phone *" bind:value={modalForm.phone} type="tel" required={!editUser} error={modalErrors.phone} />
    </div>
    {#if editUser}
      <Input id="modal_new_password" label="New Password (leave blank to keep)" bind:value={modalForm.password} type="password" placeholder="Min 8 characters" error={modalErrors.password} />
      <label class="flex items-center gap-2 text-sm font-medium text-gray-700 cursor-pointer">
        <input type="checkbox" bind:checked={modalForm.is_active} class="rounded" />
        Active
      </label>
    {/if}
    <div class="flex gap-3 pt-2">
      <Button type="submit" loading={modalSaving}>{editUser ? 'Save Changes' : 'Create User'}</Button>
      <Button type="button" variant="secondary" onclick={() => showModal = false}>Cancel</Button>
    </div>
  </form>
</Modal>

<ConfirmDialog
  bind:open={confirmDelete}
  title="Delete User"
  message="Delete {confirmDelete?.full_name}? This cannot be undone."
  confirmLabel="Delete User"
  variant="danger"
  onconfirm={handleDelete}
/>
