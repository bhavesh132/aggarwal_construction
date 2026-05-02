<script>
  import { page } from '$app/stores';
  import { goto } from '$app/navigation';
  import api from '$lib/api.js';
  import { toast } from '$lib/stores/toast.js';
  import { user as currentUser } from '$lib/stores/auth.js';
  import { formatDate } from '$lib/utils/format.js';
  import Badge from '$lib/components/ui/Badge.svelte';
  import Button from '$lib/components/ui/Button.svelte';
  import Input from '$lib/components/ui/Input.svelte';
  import Select from '$lib/components/ui/Select.svelte';
  import Card from '$lib/components/ui/Card.svelte';
  import Spinner from '$lib/components/ui/Spinner.svelte';

  const ROLE_OPTIONS = [
    { value: 'admin', label: 'Admin' },
    { value: 'manager', label: 'Manager' },
    { value: 'engineer', label: 'Engineer' },
    { value: 'accountant', label: 'Accountant' },
    { value: 'viewer', label: 'Viewer' },
  ];
  const ROLE_VARIANTS = { admin: 'error', manager: 'warning', engineer: 'info', accountant: 'success', viewer: 'neutral' };

  let id = $derived($page.params.id);
  let userData = $state(null);
  let loading = $state(true);
  let editMode = $state(false);
  let form = $state({});
  let saving = $state(false);
  let errors = $state({});

  const isAdmin = $derived($currentUser?.role === 'admin');
  const isSelf  = $derived($currentUser?.id === id);

  async function loadUser() {
    loading = true;
    try {
      const res = await api.get(`/users/${id}`);
      userData = res.data;
      form = { ...userData };
    } catch (err) {
      toast.error(err?.error?.message || 'Failed to load user');
      goto('/users');
    } finally {
      loading = false;
    }
  }

  $effect(() => { if (id) loadUser(); });

  async function handleSave(e) {
    e.preventDefault();
    saving = true;
    errors = {};
    try {
      const payload = { ...form };
      if (!payload.password) delete payload.password;
      if (!isAdmin) delete payload.role;
      const res = await api.patch(`/users/${id}`, payload);
      userData = res.data;
      form = { ...res.data };
      editMode = false;
      toast.success('User updated');
    } catch (err) {
      if (err?.error?.details) {
        err.error.details.forEach((d) => { errors[d.field] = d.message; });
      }
      toast.error(err?.error?.message || 'Failed to update user');
    } finally {
      saving = false;
    }
  }
</script>

{#if loading}
  <div class="flex justify-center py-24"><Spinner /></div>
{:else if userData}
  <div class="max-w-3xl space-y-5">
    <div class="flex items-center gap-3">
      <button onclick={() => goto('/users')} class="text-gray-400 hover:text-gray-600 transition-colors">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
        </svg>
      </button>
      <div class="flex-1 min-w-0">
        <h2 class="text-xl font-bold text-gray-900">{userData.full_name}</h2>
        <p class="text-sm text-gray-500 font-mono">@{userData.username}</p>
      </div>
      <div class="flex items-center gap-2">
        <Badge variant={ROLE_VARIANTS[userData.role] || 'neutral'} value={userData.role} />
        <Badge variant={userData.is_active ? 'success' : 'neutral'} value={userData.is_active ? 'Active' : 'Inactive'} />
        {#if (isAdmin || isSelf) && !editMode}
          <Button variant="secondary" onclick={() => { form = { ...userData, password: '' }; editMode = true; }}>Edit</Button>
        {/if}
      </div>
    </div>

    {#if editMode}
      <form onsubmit={handleSave} class="space-y-5">
        <Card title="Basic Details">
          <div class="grid grid-cols-2 gap-4">
            <Input id="full_name" label="Full Name *" bind:value={form.full_name} required error={errors.full_name} class="col-span-2" />
            <Input id="phone" label="Phone" bind:value={form.phone} type="tel" error={errors.phone} />
            <Input id="alternate_phone" label="Alternate Phone" bind:value={form.alternate_phone} type="tel" />
            {#if isAdmin}
              <Select id="role" label="Role *" bind:value={form.role} options={ROLE_OPTIONS} required error={errors.role} />
              <label class="flex items-center gap-2 text-sm font-medium text-gray-700 cursor-pointer self-end pb-1">
                <input type="checkbox" bind:checked={form.is_active} class="rounded" /> Active
              </label>
            {/if}
          </div>
        </Card>

        <Card title="Change Password">
          <Input id="password" label="New Password (leave blank to keep)" bind:value={form.password}
            type="password" placeholder="Min 8 characters" error={errors.password} />
        </Card>

        <div class="flex gap-3">
          <Button type="submit" {loading}>{saving ? 'Saving…' : 'Save Changes'}</Button>
          <Button variant="secondary" onclick={() => { editMode = false; errors = {}; }}>Cancel</Button>
        </div>
      </form>
    {:else}
      <Card title="Profile">
        <div class="grid grid-cols-2 md:grid-cols-3 gap-5">
          <div>
            <p class="text-xs font-medium text-gray-500 uppercase tracking-wide">Email</p>
            <p class="mt-1 text-sm text-gray-900">{userData.email}</p>
          </div>
          <div>
            <p class="text-xs font-medium text-gray-500 uppercase tracking-wide">Phone</p>
            <p class="mt-1 text-sm text-gray-900">{userData.phone || '—'}</p>
          </div>
          {#if userData.alternate_phone}
            <div>
              <p class="text-xs font-medium text-gray-500 uppercase tracking-wide">Alt Phone</p>
              <p class="mt-1 text-sm text-gray-900">{userData.alternate_phone}</p>
            </div>
          {/if}
          {#if userData.date_of_birth}
            <div>
              <p class="text-xs font-medium text-gray-500 uppercase tracking-wide">Date of Birth</p>
              <p class="mt-1 text-sm text-gray-900">{formatDate(userData.date_of_birth)}</p>
            </div>
          {/if}
          {#if userData.gender}
            <div>
              <p class="text-xs font-medium text-gray-500 uppercase tracking-wide">Gender</p>
              <p class="mt-1 text-sm text-gray-900 capitalize">{userData.gender.replace(/_/g, ' ')}</p>
            </div>
          {/if}
          {#if userData.blood_group}
            <div>
              <p class="text-xs font-medium text-gray-500 uppercase tracking-wide">Blood Group</p>
              <p class="mt-1 text-sm text-gray-900">{userData.blood_group}</p>
            </div>
          {/if}
          <div>
            <p class="text-xs font-medium text-gray-500 uppercase tracking-wide">Last Login</p>
            <p class="mt-1 text-sm text-gray-900">{formatDate(userData.last_login_at)}</p>
          </div>
          <div>
            <p class="text-xs font-medium text-gray-500 uppercase tracking-wide">Member Since</p>
            <p class="mt-1 text-sm text-gray-900">{formatDate(userData.created_at)}</p>
          </div>
        </div>
      </Card>

      {#if userData.curr_address_line1}
        <Card title="Address">
          <p class="text-sm text-gray-700">
            {[userData.curr_address_line1, userData.curr_address_line2, userData.curr_address_city,
              userData.curr_address_state, userData.curr_address_pincode].filter(Boolean).join(', ')}
          </p>
        </Card>
      {/if}

      {#if userData.emergency_contact_name}
        <Card title="Emergency Contact">
          <div class="grid grid-cols-2 gap-4">
            <div>
              <p class="text-xs font-medium text-gray-500 uppercase tracking-wide">Name</p>
              <p class="mt-1 text-sm text-gray-900">{userData.emergency_contact_name}</p>
            </div>
            <div>
              <p class="text-xs font-medium text-gray-500 uppercase tracking-wide">Phone</p>
              <p class="mt-1 text-sm text-gray-900">{userData.emergency_contact_phone || '—'}</p>
            </div>
            {#if userData.emergency_contact_relation}
              <div>
                <p class="text-xs font-medium text-gray-500 uppercase tracking-wide">Relation</p>
                <p class="mt-1 text-sm text-gray-900">{userData.emergency_contact_relation}</p>
              </div>
            {/if}
          </div>
        </Card>
      {/if}
    {/if}
  </div>
{/if}
