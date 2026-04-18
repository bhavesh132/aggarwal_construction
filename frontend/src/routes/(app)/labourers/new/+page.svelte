<script>
  import { goto } from '$app/navigation';
  import api from '$lib/api.js';
  import { toast } from '$lib/stores/toast.js';
  import Button from '$lib/components/ui/Button.svelte';
  import Input from '$lib/components/ui/Input.svelte';
  import Select from '$lib/components/ui/Select.svelte';
  import Card from '$lib/components/ui/Card.svelte';

  const SKILL_OPTIONS = [
    { value: 'mason', label: 'Mason' },
    { value: 'carpenter', label: 'Carpenter' },
    { value: 'electrician', label: 'Electrician' },
    { value: 'plumber', label: 'Plumber' },
    { value: 'painter', label: 'Painter' },
    { value: 'helper', label: 'Helper' },
    { value: 'other', label: 'Other' },
  ];

  const GENDER_OPTIONS = [
    { value: 'male', label: 'Male' },
    { value: 'female', label: 'Female' },
    { value: 'other', label: 'Other' },
    { value: 'prefer_not_to_say', label: 'Prefer not to say' },
  ];

  let form = $state({
    full_name: '', phone: '', alternate_phone: '', skill_type: 'helper', daily_rate: '',
    hourly_rate: '', ot_multiplier: '1.5',
    aadhar_number: '', date_of_birth: '', gender: '', blood_group: '',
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
      payload.daily_rate = Number(payload.daily_rate);
      if (payload.hourly_rate) payload.hourly_rate = Number(payload.hourly_rate);
      if (payload.ot_multiplier) payload.ot_multiplier = Number(payload.ot_multiplier);
      const res = await api.post('/labourers', payload);
      toast.success('Labourer created');
      goto(`/labourers/${res.data.id}`);
    } catch (err) {
      if (err?.error?.fields) errors = err.error.fields;
      toast.error(err?.error?.message || 'Failed to create labourer');
    } finally {
      loading = false;
    }
  }
</script>

<div class="max-w-3xl space-y-6">
  <div class="flex items-center gap-3">
    <a href="/labourers" class="text-gray-400 hover:text-gray-600">
      <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
      </svg>
    </a>
    <h2 class="text-xl font-bold text-gray-900">Add Labourer</h2>
  </div>

  <form onsubmit={handleSubmit} class="space-y-5">
    <Card title="Work Details">
      <div class="grid grid-cols-2 gap-4">
        <Input id="full_name" label="Full Name *" bind:value={form.full_name} required error={errors.full_name} class="col-span-2" />
        <Select id="skill_type" label="Skill Type" bind:value={form.skill_type} options={SKILL_OPTIONS} />
        <Input id="daily_rate" label="Daily Rate (₹) *" bind:value={form.daily_rate} type="number" required error={errors.daily_rate} />
        <Input id="hourly_rate" label="Hourly Rate (₹)" bind:value={form.hourly_rate} type="number" error={errors.hourly_rate} />
        <Input id="ot_multiplier" label="OT Multiplier (e.g. 1.5)" bind:value={form.ot_multiplier} type="number" error={errors.ot_multiplier} />
      </div>
    </Card>

    <Card title="Contact Details">
      <div class="grid grid-cols-2 gap-4">
        <Input id="phone" label="Phone *" bind:value={form.phone} type="tel" required error={errors.phone} />
        <Input id="alternate_phone" label="Alternate Phone" bind:value={form.alternate_phone} type="tel" />
      </div>
    </Card>

    <Card title="Personal Details">
      <div class="grid grid-cols-2 gap-4">
        <Input id="aadhar_number" label="Aadhar Number" bind:value={form.aadhar_number} placeholder="12 digits" error={errors.aadhar_number} />
        <Input id="date_of_birth" label="Date of Birth" bind:value={form.date_of_birth} type="date" />
        <Select id="gender" label="Gender" bind:value={form.gender} options={GENDER_OPTIONS} placeholder="Select..." />
        <Input id="blood_group" label="Blood Group" bind:value={form.blood_group} placeholder="e.g. B+" />
      </div>
    </Card>

    <Card title="Address">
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
        <Input id="ec_rel" label="Relation" bind:value={form.emergency_contact_relation} placeholder="e.g. Spouse" />
      </div>
    </Card>

    <div class="flex justify-end gap-3">
      <Button variant="secondary" onclick={() => goto('/labourers')}>Cancel</Button>
      <Button type="submit" {loading}>Create Labourer</Button>
    </div>
  </form>
</div>
