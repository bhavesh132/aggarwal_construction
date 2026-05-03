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

  const EMPLOYMENT_OPTIONS = [
    { value: 'full_time', label: 'Full Time' },
    { value: 'part_time', label: 'Part Time' },
    { value: 'contract', label: 'Contract' },
  ];
  const GENDER_OPTIONS = [
    { value: 'male', label: 'Male' }, { value: 'female', label: 'Female' },
    { value: 'other', label: 'Other' }, { value: 'prefer_not_to_say', label: 'Prefer not to say' },
  ];
  const EMP_VARIANTS = { full_time: 'success', part_time: 'info', contract: 'warning' };
  const EMP_LABELS = { full_time: 'Full Time', part_time: 'Part Time', contract: 'Contract' };
  const STATUS_COLORS = { present: 'bg-green-100 text-green-700', absent: 'bg-red-100 text-red-700', half_day: 'bg-yellow-100 text-yellow-700', leave: 'bg-blue-100 text-blue-700' };

  let id = $derived($page.params.id);
  let employee = $state(null);
  let loading = $state(true);
  let activeTab = $state('details');
  let editMode = $state(false);
  let form = $state({});
  let saving = $state(false);
  let errors = $state({});
  let confirmDelete = $state(false);

  // Attendance tab state
  let attYear = $state(new Date().getFullYear());
  let attMonth = $state(new Date().getMonth() + 1);
  let attLoading = $state(false);
  let attRecords = $state([]);
  let attSummary = $state({ present: 0, absent: 0, half_day: 0, leave: 0 });

  const canEdit = $derived(['admin', 'manager'].includes($user?.role));

  async function load() {
    loading = true;
    try {
      const res = await api.get(`/employees/${id}`);
      employee = res.data;
      form = { ...employee };
    } catch (err) {
      toast.error(err?.error?.message || 'Failed to load employee');
      goto('/employees');
    } finally {
      loading = false;
    }
  }

  async function loadAttendance() {
    if (!id) return;
    attLoading = true;
    try {
      const res = await api.get('/attendance/summary', { params: { person_id: id, person_type: 'employee', year: attYear, month: attMonth } });
      attRecords = res.data.records;
      attSummary = res.data.summary;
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
      if (payload.monthly_salary) payload.monthly_salary = Number(payload.monthly_salary);
      if (payload.daily_rate) payload.daily_rate = Number(payload.daily_rate);
      const res = await api.patch(`/employees/${id}`, payload);
      employee = res.data;
      form = { ...employee };
      editMode = false;
      toast.success('Employee updated');
    } catch (err) {
      if (err?.error?.fields) errors = err.error.fields;
      toast.error(err?.error?.message || 'Failed to update employee');
    } finally {
      saving = false;
    }
  }

  async function handleDelete() {
    await api.delete(`/employees/${id}`);
    toast.success('Employee deleted');
    goto('/employees');
  }

  function prevMonth() {
    if (attMonth === 1) { attMonth = 12; attYear--; } else attMonth--;
  }
  function nextMonth() {
    if (attMonth === 12) { attMonth = 1; attYear++; } else attMonth++;
  }

  const MONTH_NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

  const EMP_DOC_FIELDS = {
    photo: 'photo_drive_file_id',
    aadhar: 'aadhar_drive_file_id',
    pan: 'pan_drive_file_id',
    appointment_letter: 'appointment_letter_drive_file_id',
  };

  function onEmpDocUploaded(docType, data) {
    const field = EMP_DOC_FIELDS[docType];
    if (field && data) employee = { ...employee, [field]: data[field] };
  }

  function onEmpDocDeleted(docType) {
    const field = EMP_DOC_FIELDS[docType];
    if (field) employee = { ...employee, [field]: null };
  }
</script>

{#if loading}
  <div class="flex justify-center py-16"><Spinner /></div>
{:else if employee}
  <div class="space-y-4">
    <!-- Header -->
    <div class="flex items-start justify-between gap-4 flex-wrap">
      <div class="flex items-center gap-3">
        <a href="/employees" class="text-gray-400 hover:text-gray-600">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
          </svg>
        </a>
        <div>
          <div class="flex items-center gap-2 flex-wrap">
            <h2 class="text-xl font-bold text-gray-900">{employee.full_name}</h2>
            <Badge variant={EMP_VARIANTS[employee.employment_type] || 'neutral'} value={EMP_LABELS[employee.employment_type] || employee.employment_type} />
            {#if !employee.is_active}<Badge variant="neutral" value="Inactive" />{/if}
          </div>
          <p class="text-sm text-gray-500 font-mono mt-0.5">{employee.employee_code} · {employee.designation}</p>
        </div>
      </div>
      <div class="flex items-center gap-2 shrink-0">
        {#if !editMode}
          {#if canEdit}
            <Button variant="secondary" onclick={() => { editMode = true; form = { ...employee }; errors = {}; }}>Edit</Button>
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

    <!-- Details tab -->
    {#if activeTab === 'details'}
      {#if editMode}
        <form onsubmit={handleSave} class="space-y-5 max-w-3xl">
          <Card title="Employment">
            <div class="grid grid-cols-2 gap-4">
              <Input id="e_full_name" label="Full Name *" bind:value={form.full_name} required error={errors.full_name} class="col-span-2" />
              <Input id="e_designation" label="Designation *" bind:value={form.designation} required error={errors.designation} />
              <Input id="e_department" label="Department" bind:value={form.department} />
              <Select id="e_emp_type" label="Employment Type" bind:value={form.employment_type} options={EMPLOYMENT_OPTIONS} />
              <Input id="e_joining" label="Date of Joining" bind:value={form.date_of_joining} type="date" />
              <Input id="e_monthly" label="Monthly Salary (₹)" bind:value={form.monthly_salary} type="number" />
              <Input id="e_daily" label="Daily Rate (₹)" bind:value={form.daily_rate} type="number" />
            </div>
          </Card>
          <Card title="Contact & Personal">
            <div class="grid grid-cols-2 gap-4">
              <Input id="e_phone" label="Phone *" bind:value={form.phone} type="tel" required error={errors.phone} />
              <Input id="e_alt_phone" label="Alternate Phone" bind:value={form.alternate_phone} type="tel" />
              <Input id="e_email" label="Email" bind:value={form.email} type="email" />
              <Input id="e_dob" label="Date of Birth" bind:value={form.date_of_birth} type="date" />
              <Select id="e_gender" label="Gender" bind:value={form.gender} options={GENDER_OPTIONS} placeholder="Select..." />
              <Input id="e_blood" label="Blood Group" bind:value={form.blood_group} />
              <Input id="e_aadhar" label="Aadhar Number" bind:value={form.aadhar_number} error={errors.aadhar_number} />
              <Input id="e_pan" label="PAN Number" bind:value={form.pan_number} error={errors.pan_number} />
            </div>
          </Card>
          <Card title="Banking">
            <div class="grid grid-cols-2 gap-4">
              <Input id="e_bank" label="Bank Name" bind:value={form.bank_name} />
              <Input id="e_acct" label="Account Number" bind:value={form.bank_account_number} />
              <Input id="e_ifsc" label="IFSC Code" bind:value={form.bank_ifsc} />
            </div>
          </Card>
          <Card title="Address">
            <div class="grid grid-cols-2 gap-4">
              <Input id="e_a1" label="Address Line 1" bind:value={form.curr_address_line1} class="col-span-2" />
              <Input id="e_a2" label="Address Line 2" bind:value={form.curr_address_line2} class="col-span-2" />
              <Input id="e_city" label="City" bind:value={form.curr_address_city} />
              <Input id="e_state" label="State" bind:value={form.curr_address_state} />
              <Input id="e_pin" label="Pincode" bind:value={form.curr_address_pincode} />
            </div>
          </Card>
          <Card title="Emergency Contact">
            <div class="grid grid-cols-2 gap-4">
              <Input id="e_ec_name" label="Name" bind:value={form.emergency_contact_name} />
              <Input id="e_ec_phone" label="Phone" bind:value={form.emergency_contact_phone} type="tel" />
              <Input id="e_ec_rel" label="Relation" bind:value={form.emergency_contact_relation} />
            </div>
          </Card>
          <Card title="Status">
            <label class="flex items-center gap-2 text-sm font-medium text-gray-700 cursor-pointer">
              <input type="checkbox" bind:checked={form.is_active} class="rounded" />
              Active
            </label>
          </Card>
          <Card title="User Link">
            <div class="space-y-2">
              <Input id="e_user_id" label="Linked User ID (UUID)" bind:value={form.user_id} placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" error={errors.user_id} />
              <p class="text-xs text-gray-400">Link this employee to a user account</p>
            </div>
          </Card>
        </form>
      {:else}
        <div class="grid grid-cols-3 gap-5 max-w-5xl">
          <Card title="Employment" class="col-span-2">
            <dl class="grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Designation</dt><dd class="font-medium mt-0.5">{employee.designation}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Department</dt><dd class="mt-0.5">{employee.department || '—'}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Type</dt><dd class="mt-0.5">{EMP_LABELS[employee.employment_type] || employee.employment_type}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Date of Joining</dt><dd class="mt-0.5">{formatDate(employee.date_of_joining)}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Monthly Salary</dt><dd class="mt-0.5">{employee.monthly_salary ? formatCurrency(employee.monthly_salary) : '—'}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Daily Rate</dt><dd class="mt-0.5">{employee.daily_rate ? formatCurrency(employee.daily_rate) : '—'}</dd></div>
            </dl>
          </Card>
          <Card title="Contact">
            <dl class="space-y-3 text-sm">
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Phone</dt><dd class="font-medium mt-0.5">{employee.phone}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Alternate</dt><dd class="mt-0.5">{employee.alternate_phone || '—'}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Email</dt><dd class="mt-0.5 break-all">{employee.email || '—'}</dd></div>
            </dl>
          </Card>
          <Card title="Personal">
            <dl class="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">DOB</dt><dd class="mt-0.5">{formatDate(employee.date_of_birth)}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Gender</dt><dd class="mt-0.5 capitalize">{employee.gender?.replace(/_/g, ' ') || '—'}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Blood Group</dt><dd class="mt-0.5">{employee.blood_group || '—'}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Aadhar</dt><dd class="font-mono mt-0.5">{employee.aadhar_number || '—'}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">PAN</dt><dd class="font-mono mt-0.5">{employee.pan_number || '—'}</dd></div>
            </dl>
          </Card>
          <Card title="Banking">
            <dl class="space-y-3 text-sm">
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Bank</dt><dd class="mt-0.5">{employee.bank_name || '—'}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Account</dt><dd class="font-mono mt-0.5">{employee.bank_account_number || '—'}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">IFSC</dt><dd class="font-mono mt-0.5">{employee.bank_ifsc || '—'}</dd></div>
            </dl>
          </Card>
          <Card title="Address">
            <dl class="text-sm">
              <dt class="text-gray-400 text-xs uppercase tracking-wide">Current</dt>
              <dd class="mt-1">
                {#if employee.curr_address_line1}
                  <p>{employee.curr_address_line1}</p>
                  {#if employee.curr_address_line2}<p>{employee.curr_address_line2}</p>{/if}
                  <p class="text-gray-500">{[employee.curr_address_city, employee.curr_address_state, employee.curr_address_pincode].filter(Boolean).join(', ')}</p>
                {:else}
                  <span class="text-gray-400">—</span>
                {/if}
              </dd>
            </dl>
          </Card>
          <Card title="Emergency Contact">
            <dl class="space-y-3 text-sm">
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Name</dt><dd class="font-medium mt-0.5">{employee.emergency_contact_name || '—'}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Phone</dt><dd class="mt-0.5">{employee.emergency_contact_phone || '—'}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Relation</dt><dd class="mt-0.5">{employee.emergency_contact_relation || '—'}</dd></div>
            </dl>
          </Card>
          {#if employee.user_id}
            <Card title="User Account">
              <dl class="space-y-3 text-sm">
                <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Name</dt><dd class="font-medium mt-0.5">{employee.user_full_name || '—'}</dd></div>
                <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Username</dt><dd class="font-mono mt-0.5">{employee.user_username || '—'}</dd></div>
                <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Email</dt><dd class="mt-0.5 break-all">{employee.user_email || '—'}</dd></div>
              </dl>
            </Card>
          {/if}

          <!-- Documents -->
          <Card title="Documents" class="col-span-3">
            <div class="grid grid-cols-2 md:grid-cols-4 gap-6">
              <FileUpload
                label="Photo"
                fileKey={employee?.photo_drive_file_id}
                uploadUrl={`/api/v1/employees/${id}/upload?doc_type=photo`}
                accept=".jpg,.jpeg,.png,.webp"
                deleteUrl={employee?.photo_drive_file_id ? `/api/v1/employees/${id}/file?doc_type=photo` : null}
                onuploaded={(data) => onEmpDocUploaded('photo', data)}
                ondeleted={() => onEmpDocDeleted('photo')}
              />
              <FileUpload
                label="Aadhar Card"
                fileKey={employee?.aadhar_drive_file_id}
                uploadUrl={`/api/v1/employees/${id}/upload?doc_type=aadhar`}
                deleteUrl={employee?.aadhar_drive_file_id ? `/api/v1/employees/${id}/file?doc_type=aadhar` : null}
                onuploaded={(data) => onEmpDocUploaded('aadhar', data)}
                ondeleted={() => onEmpDocDeleted('aadhar')}
              />
              <FileUpload
                label="PAN Card"
                fileKey={employee?.pan_drive_file_id}
                uploadUrl={`/api/v1/employees/${id}/upload?doc_type=pan`}
                deleteUrl={employee?.pan_drive_file_id ? `/api/v1/employees/${id}/file?doc_type=pan` : null}
                onuploaded={(data) => onEmpDocUploaded('pan', data)}
                ondeleted={() => onEmpDocDeleted('pan')}
              />
              <FileUpload
                label="Appointment Letter"
                fileKey={employee?.appointment_letter_drive_file_id}
                uploadUrl={`/api/v1/employees/${id}/upload?doc_type=appointment_letter`}
                deleteUrl={employee?.appointment_letter_drive_file_id ? `/api/v1/employees/${id}/file?doc_type=appointment_letter` : null}
                onuploaded={(data) => onEmpDocUploaded('appointment_letter', data)}
                ondeleted={() => onEmpDocDeleted('appointment_letter')}
              />
            </div>
          </Card>

          <p class="col-span-3 text-xs text-gray-400">Added {formatDate(employee.created_at)} · Updated {formatDate(employee.updated_at)}</p>
        </div>
      {/if}

    <!-- Attendance tab -->
    {:else if activeTab === 'attendance'}
      <div class="space-y-4 max-w-3xl">
        <!-- Month navigation -->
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

        <!-- Summary -->
        <div class="flex gap-3 text-xs flex-wrap">
          <span class="px-3 py-1 bg-green-100 text-green-700 rounded-full font-medium">Present: {attSummary.present}</span>
          <span class="px-3 py-1 bg-red-100 text-red-700 rounded-full font-medium">Absent: {attSummary.absent}</span>
          <span class="px-3 py-1 bg-yellow-100 text-yellow-700 rounded-full font-medium">Half Day: {attSummary.half_day}</span>
          <span class="px-3 py-1 bg-blue-100 text-blue-700 rounded-full font-medium">Leave: {attSummary.leave}</span>
        </div>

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
                  <th class="text-left px-4 py-3 font-medium text-gray-600">Remarks</th>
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
                    <td class="px-4 py-2.5 text-gray-500 text-xs">{r.remarks || '—'}</td>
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
    title="Delete Employee"
    message="Delete {employee.full_name}? All related notes will also be permanently removed. This cannot be undone."
    confirmLabel="Delete Employee"
    variant="danger"
    onconfirm={handleDelete}
  />
{/if}
