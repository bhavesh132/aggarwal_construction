<script>
  import { page } from '$app/stores';
  import { goto } from '$app/navigation';
  import api from '$lib/api.js';
  import { toast } from '$lib/stores/toast.js';
  import { user } from '$lib/stores/auth.js';
  import { formatDate, formatCurrency } from '$lib/utils/format.js';
  import Badge from '$lib/components/ui/Badge.svelte';
  import Button from '$lib/components/ui/Button.svelte';
  import Input from '$lib/components/ui/Input.svelte';
  import Select from '$lib/components/ui/Select.svelte';
  import Card from '$lib/components/ui/Card.svelte';
  import Spinner from '$lib/components/ui/Spinner.svelte';
  import ConfirmDialog from '$lib/components/ui/ConfirmDialog.svelte';
  import FileUpload from '$lib/components/ui/FileUpload.svelte';

  const SKILL_OPTIONS = [
    { value: 'mason', label: 'Mason' }, { value: 'carpenter', label: 'Carpenter' },
    { value: 'electrician', label: 'Electrician' }, { value: 'plumber', label: 'Plumber' },
    { value: 'painter', label: 'Painter' }, { value: 'helper', label: 'Helper' },
    { value: 'other', label: 'Other' },
  ];
  const GENDER_OPTIONS = [
    { value: 'male', label: 'Male' }, { value: 'female', label: 'Female' },
    { value: 'other', label: 'Other' }, { value: 'prefer_not_to_say', label: 'Prefer not to say' },
  ];
  const SKILL_VARIANTS = { mason: 'warning', carpenter: 'info', electrician: 'error', plumber: 'success', painter: 'neutral', helper: 'neutral', other: 'neutral' };
  const STATUS_COLORS = { present: 'bg-green-100 text-green-700', absent: 'bg-red-100 text-red-700', half_day: 'bg-yellow-100 text-yellow-700', leave: 'bg-blue-100 text-blue-700' };

  let id = $derived($page.params.id);
  let labourer = $state(null);
  let loading = $state(true);
  let activeTab = $state('details');
  let editMode = $state(false);
  let form = $state({});
  let saving = $state(false);
  let errors = $state({});
  let confirmDelete = $state(false);

  let attYear = $state(new Date().getFullYear());
  let attMonth = $state(new Date().getMonth() + 1);
  let attLoading = $state(false);
  let attRecords = $state([]);
  let attSummary = $state({ present: 0, absent: 0, half_day: 0, leave: 0 });
  let attWageCost = $state(null);

  const canEdit = $derived(['admin', 'manager'].includes($user?.role));

  async function load() {
    loading = true;
    try {
      const res = await api.get(`/labourers/${id}`);
      labourer = res.data;
      form = { ...labourer };
    } catch (err) {
      toast.error(err?.error?.message || 'Failed to load labourer');
      goto('/labourers');
    } finally {
      loading = false;
    }
  }

  async function loadAttendance() {
    if (!id) return;
    attLoading = true;
    try {
      const res = await api.get('/attendance/summary', { params: { person_id: id, person_type: 'labourer', year: attYear, month: attMonth } });
      attRecords = res.data.records;
      attSummary = res.data.summary;
      attWageCost = res.data.wage_cost || null;
    } catch (err) {
      toast.error(err?.error?.message || 'Failed to load attendance');
    } finally {
      attLoading = false;
    }
  }

  $effect(() => {
    if (id) load();
  });

  $effect(() => {
    const _tab = activeTab;
    const _y = attYear;
    const _m = attMonth;
    const _id = id;
    if (_tab === 'attendance' && _id) loadAttendance();
  });

  async function handleSave(e) {
    e.preventDefault();
    saving = true;
    errors = {};
    try {
      const payload = { ...form };
      Object.keys(payload).forEach((k) => {
        if (typeof payload[k] === 'string' && !payload[k]) payload[k] = null;
      });
      if (payload.daily_rate) payload.daily_rate = Number(payload.daily_rate);
      const res = await api.patch(`/labourers/${id}`, payload);
      labourer = res.data;
      form = { ...labourer };
      editMode = false;
      toast.success('Labourer updated');
    } catch (err) {
      if (err?.error?.fields) errors = err.error.fields;
      toast.error(err?.error?.message || 'Failed to update labourer');
    } finally {
      saving = false;
    }
  }

  async function handleDelete() {
    await api.delete(`/labourers/${id}`);
    toast.success('Labourer deleted');
    goto('/labourers');
  }

  function prevMonth() {
    if (attMonth === 1) { attMonth = 12; attYear--; } else attMonth--;
  }
  function nextMonth() {
    if (attMonth === 12) { attMonth = 1; attYear++; } else attMonth++;
  }

  const MONTH_NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

  const LAB_DOC_FIELDS = {
    photo: 'photo_drive_file_id',
    aadhar: 'aadhar_drive_file_id',
  };

  function onLabourerDocUploaded(docType, data) {
    const field = LAB_DOC_FIELDS[docType];
    if (field && data) labourer = { ...labourer, [field]: data[field] };
  }

  function onLabourerDocDeleted(docType) {
    const field = LAB_DOC_FIELDS[docType];
    if (field) labourer = { ...labourer, [field]: null };
  }
</script>

{#if loading}
  <div class="flex justify-center py-16"><Spinner /></div>
{:else if labourer}
  <div class="space-y-4">
    <!-- Header -->
    <div class="flex items-start justify-between gap-4 flex-wrap">
      <div class="flex items-center gap-3">
        <a href="/labourers" class="text-gray-400 hover:text-gray-600">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
          </svg>
        </a>
        <div>
          <div class="flex items-center gap-2 flex-wrap">
            <h2 class="text-xl font-bold text-gray-900">{labourer.full_name}</h2>
            <Badge variant={SKILL_VARIANTS[labourer.skill_type] || 'neutral'} value={labourer.skill_type} />
            {#if !labourer.is_active}<Badge variant="neutral" value="Inactive" />{/if}
          </div>
          <p class="text-sm text-gray-500 font-mono mt-0.5">{labourer.labourer_code} · {formatCurrency(labourer.daily_rate)}/day</p>
        </div>
      </div>
      <div class="flex items-center gap-2 shrink-0">
        {#if !editMode}
          {#if canEdit}
            <Button variant="secondary" onclick={() => { editMode = true; form = { ...labourer }; errors = {}; }}>Edit</Button>
          {/if}
          {#if $user?.role === 'admin'}
            <Button variant="danger" onclick={() => confirmDelete = true}>Delete</Button>
          {/if}
        {:else}
          <Button variant="secondary" onclick={() => { editMode = false; errors = {}; }}>Cancel</Button>
          <Button loading={saving} onclick={handleSave}>Save Changes</Button>
        {/if}
      </div>
    </div>

    <!-- Tabs -->
    <div class="border-b border-gray-200">
      <nav class="-mb-px flex gap-1">
        {#each [{ id: 'details', label: 'Details' }, { id: 'attendance', label: 'Attendance' }] as tab}
          <button
            onclick={() => activeTab = tab.id}
            class="px-4 py-2.5 text-sm font-medium border-b-2 transition-colors {activeTab === tab.id ? 'border-amber-600 text-amber-600' : 'border-transparent text-gray-500 hover:text-gray-700'}"
          >{tab.label}</button>
        {/each}
      </nav>
    </div>

    {#if activeTab === 'details'}
      {#if editMode}
        <form onsubmit={handleSave} class="space-y-5 max-w-3xl">
          <Card title="Work Details">
            <div class="grid grid-cols-2 gap-4">
              <Input id="l_name" label="Full Name *" bind:value={form.full_name} required error={errors.full_name} class="col-span-2" />
              <Select id="l_skill" label="Skill Type" bind:value={form.skill_type} options={SKILL_OPTIONS} />
              <Input id="l_rate" label="Daily Rate (₹) *" bind:value={form.daily_rate} type="number" required error={errors.daily_rate} />
              <Input id="l_hourly_rate" label="Hourly Rate (₹)" bind:value={form.hourly_rate} type="number" error={errors.hourly_rate} />
              <Input id="l_ot_multiplier" label="OT Multiplier (e.g. 1.5)" bind:value={form.ot_multiplier} type="number" error={errors.ot_multiplier} />
            </div>
          </Card>
          <Card title="Contact & Personal">
            <div class="grid grid-cols-2 gap-4">
              <Input id="l_phone" label="Phone *" bind:value={form.phone} type="tel" required error={errors.phone} />
              <Input id="l_alt" label="Alternate Phone" bind:value={form.alternate_phone} type="tel" />
              <Input id="l_aadhar" label="Aadhar Number" bind:value={form.aadhar_number} error={errors.aadhar_number} />
              <Input id="l_dob" label="Date of Birth" bind:value={form.date_of_birth} type="date" />
              <Select id="l_gender" label="Gender" bind:value={form.gender} options={GENDER_OPTIONS} placeholder="Select..." />
              <Input id="l_blood" label="Blood Group" bind:value={form.blood_group} />
            </div>
          </Card>
          <Card title="Address">
            <div class="grid grid-cols-2 gap-4">
              <Input id="l_a1" label="Address Line 1" bind:value={form.curr_address_line1} class="col-span-2" />
              <Input id="l_a2" label="Address Line 2" bind:value={form.curr_address_line2} class="col-span-2" />
              <Input id="l_city" label="City" bind:value={form.curr_address_city} />
              <Input id="l_state" label="State" bind:value={form.curr_address_state} />
              <Input id="l_pin" label="Pincode" bind:value={form.curr_address_pincode} />
            </div>
          </Card>
          <Card title="Emergency Contact">
            <div class="grid grid-cols-2 gap-4">
              <Input id="l_ec_name" label="Name" bind:value={form.emergency_contact_name} />
              <Input id="l_ec_phone" label="Phone" bind:value={form.emergency_contact_phone} type="tel" />
              <Input id="l_ec_rel" label="Relation" bind:value={form.emergency_contact_relation} />
            </div>
          </Card>
          <Card title="Status">
            <label class="flex items-center gap-2 text-sm font-medium text-gray-700 cursor-pointer">
              <input type="checkbox" bind:checked={form.is_active} class="rounded" />
              Active
            </label>
          </Card>
        </form>
      {:else}
        <div class="grid grid-cols-3 gap-5 max-w-5xl">
          <Card title="Work Details" class="col-span-2">
            <dl class="grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Skill Type</dt><dd class="font-medium mt-0.5 capitalize">{labourer.skill_type}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Daily Rate</dt><dd class="font-medium mt-0.5">{formatCurrency(labourer.daily_rate)}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Hourly Rate</dt><dd class="mt-0.5">{labourer.hourly_rate ? formatCurrency(labourer.hourly_rate) : '—'}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">OT Multiplier</dt><dd class="mt-0.5">{labourer.ot_multiplier ?? '1.5'}x</dd></div>
            </dl>
          </Card>
          <Card title="Contact">
            <dl class="space-y-3 text-sm">
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Phone</dt><dd class="font-medium mt-0.5">{labourer.phone}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Alternate</dt><dd class="mt-0.5">{labourer.alternate_phone || '—'}</dd></div>
            </dl>
          </Card>
          <Card title="Personal">
            <dl class="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Aadhar</dt><dd class="font-mono mt-0.5">{labourer.aadhar_number || '—'}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">DOB</dt><dd class="mt-0.5">{formatDate(labourer.date_of_birth)}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Gender</dt><dd class="mt-0.5 capitalize">{labourer.gender?.replace(/_/g, ' ') || '—'}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Blood</dt><dd class="mt-0.5">{labourer.blood_group || '—'}</dd></div>
            </dl>
          </Card>
          <Card title="Address">
            <dl class="text-sm">
              <dt class="text-gray-400 text-xs uppercase tracking-wide">Address</dt>
              <dd class="mt-1">
                {#if labourer.curr_address_line1}
                  <p>{labourer.curr_address_line1}</p>
                  {#if labourer.curr_address_line2}<p>{labourer.curr_address_line2}</p>{/if}
                  <p class="text-gray-500">{[labourer.curr_address_city, labourer.curr_address_state, labourer.curr_address_pincode].filter(Boolean).join(', ')}</p>
                {:else}
                  <span class="text-gray-400">—</span>
                {/if}
              </dd>
            </dl>
          </Card>
          <Card title="Emergency Contact">
            <dl class="space-y-3 text-sm">
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Name</dt><dd class="font-medium mt-0.5">{labourer.emergency_contact_name || '—'}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Phone</dt><dd class="mt-0.5">{labourer.emergency_contact_phone || '—'}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Relation</dt><dd class="mt-0.5">{labourer.emergency_contact_relation || '—'}</dd></div>
            </dl>
          </Card>
          <!-- Documents -->
          <Card title="Documents" class="col-span-3">
            <div class="grid grid-cols-2 gap-6 max-w-md">
              <FileUpload
                label="Photo"
                fileKey={labourer?.photo_drive_file_id}
                uploadUrl={`/api/v1/labourers/${id}/upload?doc_type=photo`}
                accept=".jpg,.jpeg,.png,.webp"
                deleteUrl={labourer?.photo_drive_file_id ? `/api/v1/labourers/${id}/file?doc_type=photo` : null}
                onuploaded={(data) => onLabourerDocUploaded('photo', data)}
                ondeleted={() => onLabourerDocDeleted('photo')}
              />
              <FileUpload
                label="Aadhar Card"
                fileKey={labourer?.aadhar_drive_file_id}
                uploadUrl={`/api/v1/labourers/${id}/upload?doc_type=aadhar`}
                deleteUrl={labourer?.aadhar_drive_file_id ? `/api/v1/labourers/${id}/file?doc_type=aadhar` : null}
                onuploaded={(data) => onLabourerDocUploaded('aadhar', data)}
                ondeleted={() => onLabourerDocDeleted('aadhar')}
              />
            </div>
          </Card>

          <p class="col-span-3 text-xs text-gray-400">Added {formatDate(labourer.created_at)} · Updated {formatDate(labourer.updated_at)}</p>
        </div>
      {/if}

    {:else if activeTab === 'attendance'}
      <div class="space-y-4 max-w-3xl">
        <div class="flex items-center gap-3">
          <button onclick={prevMonth} class="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50">
            <svg class="w-4 h-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <span class="text-sm font-medium text-gray-800 w-24 text-center">{MONTH_NAMES[attMonth - 1]} {attYear}</span>
          <button onclick={nextMonth} class="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50">
            <svg class="w-4 h-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
        <div class="flex gap-3 text-xs flex-wrap">
          <span class="px-3 py-1 bg-green-100 text-green-700 rounded-full font-medium">Present: {attSummary.present}</span>
          <span class="px-3 py-1 bg-red-100 text-red-700 rounded-full font-medium">Absent: {attSummary.absent}</span>
          <span class="px-3 py-1 bg-yellow-100 text-yellow-700 rounded-full font-medium">Half Day: {attSummary.half_day}</span>
          <span class="px-3 py-1 bg-blue-100 text-blue-700 rounded-full font-medium">Leave: {attSummary.leave}</span>
        </div>
        {#if attWageCost}
          <div class="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm space-y-1">
            <p class="font-medium text-amber-900">Monthly Wage Cost</p>
            <p class="text-[11px] text-amber-700">Based on rates locked at time of each entry — unaffected by future rate changes.</p>
            <div class="flex gap-6 text-xs text-amber-800 pt-1">
              {#if attWageCost.total_ot_hours > 0}
                <span>OT Hours: {attWageCost.total_ot_hours}</span>
              {/if}
              <span class="font-semibold text-sm">Total: {formatCurrency(attWageCost.total_cost)}</span>
            </div>
          </div>
        {/if}
        {#if attLoading}
          <div class="flex justify-center py-8"><Spinner /></div>
        {:else if attRecords.length === 0}
          <p class="text-sm text-gray-400 py-4">No attendance records for {MONTH_NAMES[attMonth - 1]} {attYear}.</p>
        {:else}
          <div class="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <table class="w-full text-sm">
              <thead class="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th class="text-left px-4 py-3 font-medium text-gray-600">Date</th>
                  <th class="text-left px-4 py-3 font-medium text-gray-600">Status</th>
                  <th class="text-left px-4 py-3 font-medium text-gray-600">Check In</th>
                  <th class="text-left px-4 py-3 font-medium text-gray-600">Check Out</th>
                  <th class="text-left px-4 py-3 font-medium text-gray-600">OT Hrs</th>
                  <th class="text-left px-4 py-3 font-medium text-gray-600">Rate (₹/day)</th>
                  <th class="text-right px-4 py-3 font-medium text-gray-600">Cost (₹)</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-gray-100">
                {#each attRecords as r (r.attendance_date)}
                  <tr class="hover:bg-gray-50">
                    <td class="px-4 py-2.5 text-gray-700">{formatDate(r.attendance_date, 'dd MMM, EEE')}</td>
                    <td class="px-4 py-2.5">
                      <span class="px-2 py-0.5 text-xs rounded-full {STATUS_COLORS[r.status] || 'bg-gray-100 text-gray-500'}">{r.status.replace(/_/g, ' ')}</span>
                    </td>
                    <td class="px-4 py-2.5 text-gray-500 font-mono text-xs">{r.check_in || '—'}</td>
                    <td class="px-4 py-2.5 text-gray-500 font-mono text-xs">{r.check_out || '—'}</td>
                    <td class="px-4 py-2.5 text-gray-500 text-xs">{r.overtime_hours ?? '—'}</td>
                    <td class="px-4 py-2.5 text-gray-500 text-xs font-mono">
                      {r.daily_rate_snapshot != null ? formatCurrency(r.daily_rate_snapshot) : '—'}
                    </td>
                    <td class="px-4 py-2.5 text-right">
                      {#if r.computed_cost != null}
                        <span class="text-xs font-medium text-gray-800">{formatCurrency(r.computed_cost)}</span>
                      {:else}
                        <span class="text-xs text-gray-300">—</span>
                      {/if}
                    </td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        {/if}
      </div>
    {/if}
  </div>

  <ConfirmDialog
    bind:open={confirmDelete}
    title="Delete Labourer"
    message="Delete {labourer.full_name}? All related notes will also be permanently removed. This cannot be undone."
    confirmLabel="Delete Labourer"
    variant="danger"
    onconfirm={handleDelete}
  />
{/if}
