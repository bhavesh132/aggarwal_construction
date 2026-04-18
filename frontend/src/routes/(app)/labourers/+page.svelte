<script>
  import api from '$lib/api.js';
  import { toast } from '$lib/stores/toast.js';
  import { user as currentUser } from '$lib/stores/auth.js';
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

  const SKILL_OPTIONS = [
    { value: 'mason', label: 'Mason' },
    { value: 'carpenter', label: 'Carpenter' },
    { value: 'electrician', label: 'Electrician' },
    { value: 'plumber', label: 'Plumber' },
    { value: 'painter', label: 'Painter' },
    { value: 'helper', label: 'Helper' },
    { value: 'other', label: 'Other' },
  ];
  const SKILL_VARIANTS = {
    mason: 'warning', carpenter: 'info', electrician: 'error',
    plumber: 'success', painter: 'neutral', helper: 'neutral', other: 'neutral',
  };

  let labourers = $state([]);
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
    return { full_name: '', phone: '', skill_type: 'helper', daily_rate: '' };
  }

  async function load() {
    loading = true;
    try {
      const params = { page, limit: 20 };
      if (search) params.search = search;
      const res = await api.get('/labourers', { params });
      labourers = res.data;
      total = res.pagination.total;
    } catch (err) {
      toast.error(err?.error?.message || 'Failed to load labourers');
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

  function openModal(lab = null) {
    editItem = lab;
    modalForm = lab
      ? { full_name: lab.full_name, phone: lab.phone, skill_type: lab.skill_type, daily_rate: lab.daily_rate, aadhar_number: lab.aadhar_number || '', is_active: lab.is_active }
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
      if (!payload.aadhar_number) delete payload.aadhar_number;

      if (editItem) {
        const res = await api.patch(`/labourers/${editItem.id}`, payload);
        labourers = labourers.map(l => l.id === editItem.id ? res.data : l);
        toast.success('Labourer updated');
      } else {
        const res = await api.post('/labourers', payload);
        labourers = [res.data, ...labourers];
        total++;
        toast.success('Labourer created');
      }
      showModal = false;
    } catch (err) {
      if (err?.error?.fields) modalErrors = err.error.fields;
      toast.error(err?.error?.message || 'Failed to save labourer');
    } finally {
      modalSaving = false;
    }
  }

  async function handleDelete() {
    try {
      await api.delete(`/labourers/${confirmDelete.id}`);
      labourers = labourers.filter(l => l.id !== confirmDelete.id);
      total--;
      toast.success('Labourer deleted');
    } catch (err) {
      toast.error(err?.error?.message || 'Failed to delete');
    } finally {
      confirmDelete = null;
    }
  }

  async function toggleActive(lab) {
    try {
      const res = await api.patch(`/labourers/${lab.id}`, { is_active: !lab.is_active });
      labourers = labourers.map(l => l.id === lab.id ? res.data : l);
      toast.success(`Labourer ${res.data.is_active ? 'activated' : 'deactivated'}`);
    } catch (err) {
      toast.error(err?.error?.message || 'Failed to update labourer');
    }
  }
</script>

<div class="space-y-4">
  <div class="flex items-center justify-between gap-4 flex-wrap">
    <div>
      <h2 class="text-xl font-bold text-gray-900">Labourers</h2>
      <p class="text-sm text-gray-500">{total} labourer{total !== 1 ? 's' : ''}</p>
    </div>
    {#if canEdit}
      <Button onclick={() => goto('/labourers/new')}>+ New Labourer</Button>
    {/if}
  </div>

  <input
    type="search"
    value={search}
    oninput={onSearchInput}
    placeholder="Search by name, code, phone…"
    class="w-full max-w-sm px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
  />

  {#if loading}
    <div class="flex justify-center py-16"><Spinner /></div>
  {:else if labourers.length === 0}
    <EmptyState title="No labourers found" description="Add your first labourer to get started." />
  {:else}
    <div class="bg-white rounded-xl border border-gray-200 overflow-hidden">
      <table class="w-full text-sm">
        <thead class="bg-gray-50 border-b border-gray-200">
          <tr>
            <th class="text-left px-4 py-3 font-medium text-gray-600">Labourer</th>
            <th class="text-left px-4 py-3 font-medium text-gray-600">Skill</th>
            <th class="text-left px-4 py-3 font-medium text-gray-600">Daily Rate</th>
            <th class="text-left px-4 py-3 font-medium text-gray-600">Phone</th>
            <th class="text-left px-4 py-3 font-medium text-gray-600">Status</th>
            {#if canEdit}<th class="px-4 py-3"></th>{/if}
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-100">
          {#each labourers as lab (lab.id)}
            <tr class="hover:bg-gray-50">
              <td class="px-4 py-3">
                <div class="flex items-center gap-3">
                  <div class="w-8 h-8 bg-orange-100 rounded-full flex items-center justify-center shrink-0">
                    <span class="text-orange-700 text-xs font-semibold">{lab.full_name.charAt(0).toUpperCase()}</span>
                  </div>
                  <div>
                    <a href="/labourers/{lab.id}" class="font-medium text-gray-900 hover:text-amber-700">{lab.full_name}</a>
                    <p class="text-xs text-gray-400 font-mono">{lab.labourer_code}</p>
                  </div>
                </div>
              </td>
              <td class="px-4 py-3"><Badge variant={SKILL_VARIANTS[lab.skill_type] || 'neutral'} value={lab.skill_type} /></td>
              <td class="px-4 py-3 text-gray-700 font-medium">₹{lab.daily_rate}/day</td>
              <td class="px-4 py-3 text-gray-600">{lab.phone}</td>
              <td class="px-4 py-3">
                {#if lab.is_active}
                  <span class="px-2 py-0.5 text-xs bg-green-100 text-green-700 rounded-full">Active</span>
                {:else}
                  <span class="px-2 py-0.5 text-xs bg-gray-100 text-gray-500 rounded-full">Inactive</span>
                {/if}
              </td>
              {#if canEdit}
                <td class="px-4 py-3">
                  <div class="flex items-center gap-3">
                    <a href="/labourers/{lab.id}" class="text-xs text-amber-600 hover:text-amber-800 font-medium">View</a>
                    <button onclick={() => toggleActive(lab)} class="text-xs text-gray-500 hover:text-gray-700">
                      {lab.is_active ? 'Deactivate' : 'Activate'}
                    </button>
                    {#if isAdmin}
                      <button onclick={() => confirmDelete = lab} class="text-xs text-red-500 hover:text-red-700">Delete</button>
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

<Modal bind:open={showModal} title="{editItem ? 'Edit Labourer' : 'New Labourer'}" size="sm">
  <form onsubmit={handleSave} class="space-y-4">
    <Input id="lab_full_name" label="Full Name *" bind:value={modalForm.full_name} required error={modalErrors.full_name} />
    <div class="grid grid-cols-2 gap-4">
      <Input id="lab_phone" label="Phone *" bind:value={modalForm.phone} type="tel" required error={modalErrors.phone} />
      <Input id="lab_daily_rate" label="Daily Rate (₹) *" bind:value={modalForm.daily_rate} type="number" required error={modalErrors.daily_rate} />
    </div>
    <div class="grid grid-cols-2 gap-4">
      <Select id="lab_skill" label="Skill Type" bind:value={modalForm.skill_type} options={SKILL_OPTIONS} error={modalErrors.skill_type} />
      <Input id="lab_aadhar" label="Aadhar (12 digits)" bind:value={modalForm.aadhar_number} error={modalErrors.aadhar_number} />
    </div>
    {#if editItem}
      <label class="flex items-center gap-2 text-sm font-medium text-gray-700 cursor-pointer">
        <input type="checkbox" bind:checked={modalForm.is_active} class="rounded" />
        Active
      </label>
    {/if}
    <div class="flex gap-3 pt-2">
      <Button type="submit" loading={modalSaving}>{editItem ? 'Save Changes' : 'Create Labourer'}</Button>
      <Button type="button" variant="secondary" onclick={() => showModal = false}>Cancel</Button>
    </div>
  </form>
</Modal>

<ConfirmDialog
  bind:open={confirmDelete}
  title="Delete Labourer"
  message="Delete {confirmDelete?.full_name}? This cannot be undone."
  confirmLabel="Delete Labourer"
  variant="danger"
  onconfirm={handleDelete}
/>
