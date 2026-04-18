<script>
  import { goto } from '$app/navigation';
  import api from '$lib/api.js';
  import { toast } from '$lib/stores/toast.js';
  import Button from '$lib/components/ui/Button.svelte';
  import Input from '$lib/components/ui/Input.svelte';
  import Select from '$lib/components/ui/Select.svelte';
  import Card from '$lib/components/ui/Card.svelte';

  const EMPLOYMENT_OPTIONS = [
    { value: 'full_time', label: 'Full Time' },
    { value: 'part_time', label: 'Part Time' },
    { value: 'contract', label: 'Contract' },
  ];

  const GENDER_OPTIONS = [
    { value: 'male', label: 'Male' },
    { value: 'female', label: 'Female' },
    { value: 'other', label: 'Other' },
    { value: 'prefer_not_to_say', label: 'Prefer not to say' },
  ];

  let form = $state({
    full_name: '', designation: '', department: '', employment_type: 'full_time',
    date_of_joining: '', phone: '', alternate_phone: '', email: '',
    date_of_birth: '', gender: '', blood_group: '', aadhar_number: '', pan_number: '',
    monthly_salary: '', daily_rate: '',
    bank_name: '', bank_account_number: '', bank_ifsc: '',
    curr_address_line1: '', curr_address_line2: '', curr_address_city: '', curr_address_state: '', curr_address_pincode: '',
    emergency_contact_name: '', emergency_contact_phone: '', emergency_contact_relation: '',
  });

  let loading = $state(false);
  let errors = $state({});

  async function handleSubmit(e) {
    e.preventDefault();
    loading = true;
    errors = {};
    try {
      const payload = { ...form };
      Object.keys(payload).forEach((k) => {
        if (typeof payload[k] === 'string' && !payload[k]) payload[k] = null;
      });
      if (payload.monthly_salary) payload.monthly_salary = Number(payload.monthly_salary);
      if (payload.daily_rate) payload.daily_rate = Number(payload.daily_rate);
      const res = await api.post('/employees', payload);
      toast.success('Employee created');
      goto(`/employees/${res.data.id}`);
    } catch (err) {
      if (err?.error?.fields) errors = err.error.fields;
      toast.error(err?.error?.message || 'Failed to create employee');
    } finally {
      loading = false;
    }
  }
</script>

<div class="max-w-3xl space-y-6">
  <div class="flex items-center gap-3">
    <a href="/employees" class="text-gray-400 hover:text-gray-600">
      <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
      </svg>
    </a>
    <h2 class="text-xl font-bold text-gray-900">Add Employee</h2>
  </div>

  <form onsubmit={handleSubmit} class="space-y-5">
    <Card title="Employment Details">
      <div class="grid grid-cols-2 gap-4">
        <Input id="full_name" label="Full Name *" bind:value={form.full_name} required error={errors.full_name} class="col-span-2" />
        <Input id="designation" label="Designation *" bind:value={form.designation} required error={errors.designation} />
        <Input id="department" label="Department" bind:value={form.department} />
        <Select id="employment_type" label="Employment Type" bind:value={form.employment_type} options={EMPLOYMENT_OPTIONS} />
        <Input id="date_of_joining" label="Date of Joining" bind:value={form.date_of_joining} type="date" />
      </div>
    </Card>

    <Card title="Contact Details">
      <div class="grid grid-cols-2 gap-4">
        <Input id="phone" label="Phone *" bind:value={form.phone} type="tel" required error={errors.phone} />
        <Input id="alternate_phone" label="Alternate Phone" bind:value={form.alternate_phone} type="tel" />
        <Input id="email" label="Email" bind:value={form.email} type="email" error={errors.email} class="col-span-2" />
      </div>
    </Card>

    <Card title="Personal Details">
      <div class="grid grid-cols-2 gap-4">
        <Input id="date_of_birth" label="Date of Birth" bind:value={form.date_of_birth} type="date" />
        <Select id="gender" label="Gender" bind:value={form.gender} options={GENDER_OPTIONS} placeholder="Select..." />
        <Input id="blood_group" label="Blood Group" bind:value={form.blood_group} placeholder="e.g. A+" />
        <Input id="aadhar_number" label="Aadhar Number" bind:value={form.aadhar_number} placeholder="12 digits" error={errors.aadhar_number} />
        <Input id="pan_number" label="PAN Number" bind:value={form.pan_number} placeholder="AAAAA0000A" error={errors.pan_number} class="col-span-1" />
      </div>
    </Card>

    <Card title="Salary & Banking">
      <div class="grid grid-cols-2 gap-4">
        <Input id="monthly_salary" label="Monthly Salary (₹)" bind:value={form.monthly_salary} type="number" />
        <Input id="daily_rate" label="Daily Rate (₹)" bind:value={form.daily_rate} type="number" />
        <Input id="bank_name" label="Bank Name" bind:value={form.bank_name} />
        <Input id="bank_account_number" label="Account Number" bind:value={form.bank_account_number} />
        <Input id="bank_ifsc" label="IFSC Code" bind:value={form.bank_ifsc} placeholder="SBIN0001234" />
      </div>
    </Card>

    <Card title="Current Address">
      <div class="grid grid-cols-2 gap-4">
        <Input id="addr1" label="Address Line 1" bind:value={form.curr_address_line1} class="col-span-2" />
        <Input id="addr2" label="Address Line 2" bind:value={form.curr_address_line2} class="col-span-2" />
        <Input id="city" label="City" bind:value={form.curr_address_city} />
        <Input id="state" label="State" bind:value={form.curr_address_state} />
        <Input id="pincode" label="Pincode" bind:value={form.curr_address_pincode} placeholder="6 digits" />
      </div>
    </Card>

    <Card title="Emergency Contact">
      <div class="grid grid-cols-2 gap-4">
        <Input id="ec_name" label="Name" bind:value={form.emergency_contact_name} />
        <Input id="ec_phone" label="Phone" bind:value={form.emergency_contact_phone} type="tel" />
        <Input id="ec_relation" label="Relation" bind:value={form.emergency_contact_relation} placeholder="e.g. Father, Spouse" />
      </div>
    </Card>

    <div class="flex justify-end gap-3">
      <Button variant="secondary" onclick={() => goto('/employees')}>Cancel</Button>
      <Button type="submit" {loading}>Create Employee</Button>
    </div>
  </form>
</div>
