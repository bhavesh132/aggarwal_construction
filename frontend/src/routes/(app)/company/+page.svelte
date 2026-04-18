<script>
  import { onMount } from 'svelte';
  import api from '$lib/api.js';
  import { toast } from '$lib/stores/toast.js';
  import { user } from '$lib/stores/auth.js';
  import { formatDate } from '$lib/utils/format.js';
  import Button from '$lib/components/ui/Button.svelte';
  import Input from '$lib/components/ui/Input.svelte';
  import Select from '$lib/components/ui/Select.svelte';
  import Textarea from '$lib/components/ui/Textarea.svelte';
  import Card from '$lib/components/ui/Card.svelte';
  import Spinner from '$lib/components/ui/Spinner.svelte';
  import Modal from '$lib/components/ui/Modal.svelte';
  import ConfirmDialog from '$lib/components/ui/ConfirmDialog.svelte';

  const ENTITY_TYPE_OPTIONS = [
    { value: 'proprietorship', label: 'Proprietorship' },
    { value: 'partnership', label: 'Partnership' },
    { value: 'llp', label: 'LLP' },
    { value: 'pvt_ltd', label: 'Private Limited' },
    { value: 'public_ltd', label: 'Public Limited' },
  ];

  const AUTHORITY_TYPE_OPTIONS = [
    { value: 'central_govt', label: 'Central Govt' },
    { value: 'state_govt', label: 'State Govt' },
    { value: 'municipal_corporation', label: 'Municipal Corporation' },
    { value: 'psu', label: 'PSU' },
    { value: 'semi_govt', label: 'Semi-Govt' },
    { value: 'private', label: 'Private' },
  ];

  let profile = $state(null);
  let registrations = $state([]);
  let loading = $state(true);
  let activeTab = $state('profile');
  let editMode = $state(false);
  let form = $state({});
  let saving = $state(false);
  let errors = $state({});
  let showRegModal = $state(false);
  let regForm = $state({});
  let regSaving = $state(false);
  let regErrors = $state({});
  let editReg = $state(null);
  let confirmDeleteReg = $state(null);

  const isAdmin = $derived($user?.role === 'admin');

  async function loadProfile() {
    loading = true;
    try {
      const [pr, rr] = await Promise.all([
        api.get('/company/profile'),
        api.get('/company/registrations'),
      ]);
      profile = pr.data;
      registrations = rr.data || [];
      form = { ...profile };
    } catch (err) {
      toast.error(err?.error?.message || 'Failed to load company data');
    } finally {
      loading = false;
    }
  }

  onMount(loadProfile);

  async function handleSaveProfile(e) {
    e.preventDefault();
    saving = true;
    errors = {};
    try {
      const payload = { ...form };
      Object.keys(payload).forEach(k => {
        if (typeof payload[k] === 'string' && !payload[k]) payload[k] = null;
      });
      const res = await api.patch('/company/profile', payload);
      profile = res.data;
      form = { ...profile };
      editMode = false;
      toast.success('Company profile updated');
    } catch (err) {
      if (err?.error?.fields) errors = err.error.fields;
      toast.error(err?.error?.message || 'Failed to update profile');
    } finally {
      saving = false;
    }
  }

  function openRegModal(reg = null) {
    editReg = reg;
    regForm = reg
      ? { ...reg }
      : { department_name: '', authority_type: '', registration_number: '', contractor_class: '', categories: '', valid_from: '', valid_to: '', renewal_alert_days: 30, notes: '' };
    regErrors = {};
    showRegModal = true;
  }

  async function handleSaveReg(e) {
    e.preventDefault();
    regSaving = true;
    regErrors = {};
    try {
      const payload = { ...regForm };
      ['contractor_class','categories','notes'].forEach(k => { if (payload[k] === '') payload[k] = null; });
      ['valid_from','valid_to'].forEach(k => { if (!payload[k]) payload[k] = null; });
      payload.renewal_alert_days = Number(payload.renewal_alert_days) || 30;

      if (editReg) {
        const res = await api.patch(`/company/registrations/${editReg.id}`, payload);
        registrations = registrations.map(r => r.id === editReg.id ? res.data : r);
        toast.success('Registration updated');
      } else {
        const res = await api.post('/company/registrations', payload);
        registrations = [...registrations, res.data];
        toast.success('Registration added');
      }
      showRegModal = false;
    } catch (err) {
      if (err?.error?.fields) regErrors = err.error.fields;
      toast.error(err?.error?.message || 'Failed to save registration');
    } finally {
      regSaving = false;
    }
  }

  async function handleDeleteReg() {
    await api.delete(`/company/registrations/${confirmDeleteReg.id}`);
    registrations = registrations.filter(r => r.id !== confirmDeleteReg.id);
    toast.success('Registration deleted');
    confirmDeleteReg = null;
  }

  function daysUntilExpiry(date) {
    if (!date) return null;
    return Math.ceil((new Date(date) - new Date()) / (1000 * 60 * 60 * 24));
  }
</script>

{#if loading}
  <div class="flex justify-center py-16"><Spinner /></div>
{:else}
  <div class="space-y-4">
    <div class="flex items-center justify-between gap-4">
      <h2 class="text-xl font-bold text-gray-900">Company</h2>
      {#if activeTab === 'profile' && isAdmin}
        {#if !editMode}
          <Button variant="secondary" onclick={() => { editMode = true; form = { ...profile }; errors = {}; }}>Edit Profile</Button>
        {:else}
          <div class="flex gap-2">
            <Button variant="secondary" onclick={() => { editMode = false; errors = {}; }}>Cancel</Button>
            <Button loading={saving} onclick={handleSaveProfile}>Save Changes</Button>
          </div>
        {/if}
      {/if}
      {#if activeTab === 'registrations' && isAdmin}
        <Button onclick={() => openRegModal()}>+ Add Registration</Button>
      {/if}
    </div>

    <!-- Tabs -->
    <div class="border-b border-gray-200">
      <nav class="-mb-px flex gap-1">
        {#each [{ id: 'profile', label: 'Profile' }, { id: 'registrations', label: 'Registrations' }] as tab}
          <button onclick={() => { activeTab = tab.id; editMode = false; }}
            class="px-4 py-2.5 text-sm font-medium border-b-2 transition-colors {activeTab === tab.id
              ? 'border-amber-600 text-amber-600' : 'border-transparent text-gray-500 hover:text-gray-700'}">
            {tab.label}
          </button>
        {/each}
      </nav>
    </div>

    {#if activeTab === 'profile'}
      {#if editMode}
        <form onsubmit={handleSaveProfile} class="space-y-5 max-w-4xl">
          <Card title="Company Identity">
            <div class="grid grid-cols-2 gap-4">
              <Input id="company_name" label="Company Name" bind:value={form.company_name} class="col-span-2" />
              <Input id="legal_name" label="Legal Name" bind:value={form.legal_name} class="col-span-2" />
              <Select id="entity_type" label="Entity Type" bind:value={form.entity_type} options={ENTITY_TYPE_OPTIONS} placeholder="Select…" />
              <Input id="registration_number" label="Registration Number" bind:value={form.registration_number} />
              <Input id="cin_number" label="CIN Number" bind:value={form.cin_number} />
              <Input id="pan_number" label="PAN Number" bind:value={form.pan_number} />
              <Input id="gstin" label="GSTIN" bind:value={form.gstin} />
              <Input id="tan_number" label="TAN Number" bind:value={form.tan_number} />
              <Input id="contractor_grade" label="Contractor Grade" bind:value={form.contractor_grade} placeholder="Class A/B/C/D" />
              <Input id="established_date" label="Established Date" bind:value={form.established_date} type="date" />
            </div>
          </Card>
          <Card title="MSME & Compliance">
            <div class="grid grid-cols-2 gap-4">
              <Input id="msme_registration_number" label="MSME Registration No." bind:value={form.msme_registration_number} />
              <Select id="msme_category" label="MSME Category" bind:value={form.msme_category} options={[{value:'micro',label:'Micro'},{value:'small',label:'Small'},{value:'medium',label:'Medium'}]} placeholder="Select…" />
              <Input id="epf_registration_number" label="EPF Registration No." bind:value={form.epf_registration_number} />
              <Input id="esic_registration_number" label="ESIC Registration No." bind:value={form.esic_registration_number} />
              <Input id="labour_license_number" label="Labour License No." bind:value={form.labour_license_number} class="col-span-2" />
            </div>
          </Card>
          <Card title="Contact">
            <div class="grid grid-cols-2 gap-4">
              <Input id="primary_phone" label="Primary Phone" bind:value={form.primary_phone} type="tel" />
              <Input id="secondary_phone" label="Secondary Phone" bind:value={form.secondary_phone} type="tel" />
              <Input id="primary_email" label="Primary Email" bind:value={form.primary_email} type="email" class="col-span-2" />
              <Input id="website" label="Website" bind:value={form.website} class="col-span-2" />
            </div>
          </Card>
          <Card title="Registered Address">
            <div class="grid grid-cols-2 gap-4">
              <Input id="reg_address_line1" label="Line 1" bind:value={form.reg_address_line1} class="col-span-2" />
              <Input id="reg_address_line2" label="Line 2" bind:value={form.reg_address_line2} class="col-span-2" />
              <Input id="reg_address_city" label="City" bind:value={form.reg_address_city} />
              <Input id="reg_address_state" label="State" bind:value={form.reg_address_state} />
              <Input id="reg_address_pincode" label="Pincode" bind:value={form.reg_address_pincode} />
            </div>
          </Card>
          <Card title="Banking">
            <div class="grid grid-cols-2 gap-4">
              <Input id="bank_name" label="Bank Name" bind:value={form.bank_name} />
              <Input id="bank_account_type" label="Account Type" bind:value={form.bank_account_type} />
              <Input id="bank_account_number" label="Account Number" bind:value={form.bank_account_number} />
              <Input id="bank_ifsc" label="IFSC Code" bind:value={form.bank_ifsc} />
              <Input id="bank_branch" label="Branch" bind:value={form.bank_branch} />
            </div>
          </Card>
          <Card title="Authorized Signatory">
            <div class="grid grid-cols-2 gap-4">
              <Input id="authorized_signatory_name" label="Name" bind:value={form.authorized_signatory_name} />
              <Input id="authorized_signatory_designation" label="Designation" bind:value={form.authorized_signatory_designation} />
            </div>
          </Card>
        </form>
      {:else if profile}
        <div class="grid grid-cols-3 gap-5 max-w-5xl">
          <Card title="Company Identity" class="col-span-2">
            <dl class="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
              <div class="col-span-2"><dt class="text-gray-400 text-xs uppercase">Company Name</dt><dd class="font-bold text-lg mt-0.5">{profile.company_name || '—'}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase">Legal Name</dt><dd class="mt-0.5">{profile.legal_name || '—'}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase">Entity Type</dt><dd class="mt-0.5 capitalize">{profile.entity_type?.replace(/_/g,' ') || '—'}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase">PAN</dt><dd class="font-mono mt-0.5">{profile.pan_number || '—'}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase">GSTIN</dt><dd class="font-mono mt-0.5">{profile.gstin || '—'}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase">TAN</dt><dd class="font-mono mt-0.5">{profile.tan_number || '—'}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase">CIN</dt><dd class="font-mono mt-0.5">{profile.cin_number || '—'}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase">Contractor Grade</dt><dd class="mt-0.5">{profile.contractor_grade || '—'}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase">Established</dt><dd class="mt-0.5">{formatDate(profile.established_date)}</dd></div>
            </dl>
          </Card>
          <Card title="Contact">
            <dl class="space-y-3 text-sm">
              <div><dt class="text-gray-400 text-xs uppercase">Phone</dt><dd class="mt-0.5">{profile.primary_phone || '—'}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase">Email</dt><dd class="mt-0.5 break-all">{profile.primary_email || '—'}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase">Website</dt><dd class="mt-0.5">{profile.website || '—'}</dd></div>
            </dl>
          </Card>
          <Card title="Banking" class="col-span-2">
            <dl class="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
              <div><dt class="text-gray-400 text-xs uppercase">Bank</dt><dd class="mt-0.5">{profile.bank_name || '—'}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase">Account No.</dt><dd class="font-mono mt-0.5">{profile.bank_account_number || '—'}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase">IFSC</dt><dd class="font-mono mt-0.5">{profile.bank_ifsc || '—'}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase">Branch</dt><dd class="mt-0.5">{profile.bank_branch || '—'}</dd></div>
            </dl>
          </Card>
          <Card title="Address">
            <dl class="text-sm">
              <dt class="text-gray-400 text-xs uppercase">Registered Address</dt>
              <dd class="mt-1">
                {#if profile.reg_address_line1}
                  <p>{profile.reg_address_line1}</p>
                  {#if profile.reg_address_line2}<p>{profile.reg_address_line2}</p>{/if}
                  <p class="text-gray-500">{[profile.reg_address_city, profile.reg_address_state, profile.reg_address_pincode].filter(Boolean).join(', ')}</p>
                {:else}
                  <span class="text-gray-400">—</span>
                {/if}
              </dd>
            </dl>
          </Card>
        </div>
      {/if}

    {:else if activeTab === 'registrations'}
      {#if registrations.length === 0}
        <p class="text-sm text-gray-400 py-6 text-center">No contractor registrations added yet.</p>
      {:else}
        <div class="bg-white rounded-xl border border-gray-200 overflow-hidden max-w-4xl">
          <table class="w-full text-sm">
            <thead class="bg-gray-50 border-b border-gray-200">
              <tr>
                <th class="text-left px-4 py-3 font-medium text-gray-600">Department</th>
                <th class="text-left px-4 py-3 font-medium text-gray-600">Reg. No.</th>
                <th class="text-left px-4 py-3 font-medium text-gray-600">Class</th>
                <th class="text-left px-4 py-3 font-medium text-gray-600">Valid To</th>
                <th class="text-left px-4 py-3 font-medium text-gray-600">Status</th>
                {#if isAdmin}<th class="px-4 py-3"></th>{/if}
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-100">
              {#each registrations as reg (reg.id)}
                {@const days = daysUntilExpiry(reg.valid_to)}
                <tr class="hover:bg-gray-50">
                  <td class="px-4 py-3">
                    <p class="font-medium text-gray-900">{reg.department_name}</p>
                    <p class="text-xs text-gray-400 mt-0.5">{reg.authority_type?.replace(/_/g,' ')}</p>
                  </td>
                  <td class="px-4 py-3 font-mono text-sm">{reg.registration_number}</td>
                  <td class="px-4 py-3 text-gray-600">{reg.contractor_class || '—'}</td>
                  <td class="px-4 py-3">
                    <span class="{days !== null && days <= 30 ? 'text-red-600 font-medium' : days !== null && days <= 90 ? 'text-amber-600' : 'text-gray-600'}">
                      {formatDate(reg.valid_to)}
                    </span>
                    {#if days !== null && days <= 30}
                      <p class="text-xs text-red-500">{days <= 0 ? 'Expired' : `Expires in ${days}d`}</p>
                    {/if}
                  </td>
                  <td class="px-4 py-3">
                    {#if days === null}
                      <span class="text-gray-400 text-xs">—</span>
                    {:else if days <= 0}
                      <span class="px-2 py-0.5 text-xs bg-red-100 text-red-700 rounded-full">Expired</span>
                    {:else if days <= 30}
                      <span class="px-2 py-0.5 text-xs bg-amber-100 text-amber-700 rounded-full">Expiring Soon</span>
                    {:else}
                      <span class="px-2 py-0.5 text-xs bg-green-100 text-green-700 rounded-full">Active</span>
                    {/if}
                  </td>
                  {#if isAdmin}
                    <td class="px-4 py-3">
                      <div class="flex items-center gap-2">
                        <button onclick={() => openRegModal(reg)} class="text-xs text-amber-600 hover:text-amber-800">Edit</button>
                        <button onclick={() => confirmDeleteReg = reg} class="text-xs text-red-500 hover:text-red-700">Delete</button>
                      </div>
                    </td>
                  {/if}
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {/if}
    {/if}
  </div>
{/if}

<!-- Registration Modal -->
<Modal bind:open={showRegModal} title="{editReg ? 'Edit' : 'Add'} Registration" size="md">
  <form onsubmit={handleSaveReg} class="space-y-4">
    <Input id="reg_department_name" label="Department Name *" bind:value={regForm.department_name} required error={regErrors.department_name} />
    <Select id="reg_authority_type" label="Authority Type *" bind:value={regForm.authority_type} options={AUTHORITY_TYPE_OPTIONS} required error={regErrors.authority_type} />
    <Input id="reg_registration_number" label="Registration Number *" bind:value={regForm.registration_number} required error={regErrors.registration_number} />
    <div class="grid grid-cols-2 gap-4">
      <Input id="reg_contractor_class" label="Contractor Class" bind:value={regForm.contractor_class} placeholder="Class A/B/C/D" />
      <Input id="reg_categories" label="Categories" bind:value={regForm.categories} placeholder="Civil, Electrical…" />
      <Input id="reg_valid_from" label="Valid From" bind:value={regForm.valid_from} type="date" />
      <Input id="reg_valid_to" label="Valid To" bind:value={regForm.valid_to} type="date" />
      <Input id="reg_renewal_alert_days" label="Renewal Alert (Days)" bind:value={regForm.renewal_alert_days} type="number" />
    </div>
    <Textarea id="reg_notes" label="Notes" bind:value={regForm.notes} rows={2} />
    <div class="flex gap-3 pt-2">
      <Button type="submit" loading={regSaving}>{editReg ? 'Save Changes' : 'Add Registration'}</Button>
      <Button type="button" variant="secondary" onclick={() => showRegModal = false}>Cancel</Button>
    </div>
  </form>
</Modal>

<ConfirmDialog
  bind:open={confirmDeleteReg}
  title="Delete Registration"
  message="Delete the registration for {confirmDeleteReg?.department_name}?"
  confirmLabel="Delete"
  variant="danger"
  onconfirm={handleDeleteReg}
/>
