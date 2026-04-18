<script>
  import { goto } from '$app/navigation';
  import api from '$lib/api.js';
  import { toast } from '$lib/stores/toast.js';
  import Button from '$lib/components/ui/Button.svelte';
  import Input from '$lib/components/ui/Input.svelte';
  import Select from '$lib/components/ui/Select.svelte';
  import Textarea from '$lib/components/ui/Textarea.svelte';
  import Card from '$lib/components/ui/Card.svelte';

  const TYPE_OPTIONS = [
    { value: 'open', label: 'Open' },
    { value: 'limited', label: 'Limited' },
    { value: 'single_source', label: 'Single Source' },
    { value: 'rate_contract', label: 'Rate Contract' },
    { value: 'turnkey', label: 'Turnkey' },
    { value: 'epc', label: 'EPC' },
    { value: 'ppp', label: 'PPP' },
  ];

  const CATEGORY_OPTIONS = [
    { value: 'civil', label: 'Civil' }, { value: 'electrical', label: 'Electrical' },
    { value: 'mechanical', label: 'Mechanical' }, { value: 'plumbing', label: 'Plumbing' },
    { value: 'hvac', label: 'HVAC' }, { value: 'interior', label: 'Interior' },
    { value: 'roads', label: 'Roads' }, { value: 'bridges', label: 'Bridges' },
    { value: 'flyover', label: 'Flyover' }, { value: 'water_supply', label: 'Water Supply' },
    { value: 'sewerage', label: 'Sewerage' }, { value: 'drainage', label: 'Drainage' },
    { value: 'railway', label: 'Railway' }, { value: 'irrigation', label: 'Irrigation' },
    { value: 'building', label: 'Building' }, { value: 'others', label: 'Others' },
  ];

  const AUTHORITY_TYPE_OPTIONS = [
    { value: 'central_govt', label: 'Central Govt' },
    { value: 'state_govt', label: 'State Govt' },
    { value: 'municipal_corporation', label: 'Municipal Corporation' },
    { value: 'psu', label: 'PSU' },
    { value: 'semi_govt', label: 'Semi-Govt' },
    { value: 'private', label: 'Private' },
  ];

  const STATUS_OPTIONS = [
    { value: 'draft', label: 'Draft' },
    { value: 'enquiry', label: 'Enquiry' },
    { value: 'pre_bid', label: 'Pre-Bid' },
    { value: 'bidding', label: 'Bidding' },
  ];

  const EMD_FORM_OPTIONS = [
    { value: 'dd', label: 'Demand Draft' },
    { value: 'bank_guarantee', label: 'Bank Guarantee' },
    { value: 'online', label: 'Online' },
    { value: 'exempted', label: 'Exempted' },
  ];

  let form = $state({
    tender_id: '', tender_number: '', nit_number: '', title: '',
    type: '', category: '', sub_category: '', status: 'draft',
    authority_name: '', authority_type: '', department: '', circle_division: '',
    authority_contact_person: '', authority_contact_phone: '', authority_contact_email: '',
    location_name: '', location_address: '', location_city: '', location_district: '',
    location_state: '', location_pincode: '',
    tender_value: '', bid_value: '', emd_amount: '', emd_exemption: false,
    emd_form: '', emd_reference_number: '',
    performance_guarantee_pct: '', mobilization_advance_pct: '', retention_pct: '',
    bid_start_date: '', bid_end_date: '', pre_bid_meeting_date: '',
    technical_bid_opening_date: '', financial_bid_opening_date: '',
    period_of_work_days: '', dl_period_months: '',
    description_of_work: '', scope_notes: '',
  });

  let saving = $state(false);
  let errors = $state({});

  async function handleSubmit(e) {
    e.preventDefault();
    saving = true;
    errors = {};
    try {
      const payload = { ...form };
      // coerce empty strings to null for optional fields
      const numFields = ['bid_value','emd_amount','performance_guarantee_pct','mobilization_advance_pct','retention_pct','period_of_work_days','dl_period_months'];
      numFields.forEach(k => { if (payload[k] === '') payload[k] = null; });
      const dateFields = ['bid_start_date','pre_bid_meeting_date','technical_bid_opening_date','financial_bid_opening_date'];
      dateFields.forEach(k => { if (payload[k] === '') payload[k] = null; });
      const strFields = ['nit_number','sub_category','department','circle_division','authority_contact_person','authority_contact_phone','authority_contact_email','location_name','location_address','location_city','location_district','location_pincode','emd_form','emd_reference_number','description_of_work','scope_notes','authority_type'];
      strFields.forEach(k => { if (payload[k] === '') payload[k] = null; });
      payload.tender_value = Number(payload.tender_value);
      if (payload.bid_value) payload.bid_value = Number(payload.bid_value);

      const res = await api.post('/tenders', payload);
      toast.success('Tender created');
      goto(`/tenders/${res.data.id}`);
    } catch (err) {
      if (err?.error?.fields) errors = err.error.fields;
      toast.error(err?.error?.message || 'Failed to create tender');
    } finally {
      saving = false;
    }
  }
</script>

<div class="space-y-5 max-w-4xl">
  <div class="flex items-center gap-3">
    <a href="/tenders" class="text-gray-400 hover:text-gray-600">
      <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
      </svg>
    </a>
    <h2 class="text-xl font-bold text-gray-900">New Tender</h2>
  </div>

  <form onsubmit={handleSubmit} class="space-y-5">
    <Card title="Basic Information">
      <div class="grid grid-cols-2 gap-4">
        <Input id="tender_id" label="Tender ID *" bind:value={form.tender_id} required error={errors.tender_id} placeholder="e.g. AGCON-T-2026-001" />
        <Input id="tender_number" label="Tender / NIT Number *" bind:value={form.tender_number} required error={errors.tender_number} />
        <Input id="nit_number" label="NIT Number" bind:value={form.nit_number} error={errors.nit_number} />
        <Select id="status" label="Status" bind:value={form.status} options={STATUS_OPTIONS} />
        <Input id="title" label="Title *" bind:value={form.title} required error={errors.title} class="col-span-2" />
        <Select id="type" label="Type *" bind:value={form.type} options={TYPE_OPTIONS} required error={errors.type} />
        <Select id="category" label="Category *" bind:value={form.category} options={CATEGORY_OPTIONS} required error={errors.category} />
        <Input id="sub_category" label="Sub-Category" bind:value={form.sub_category} class="col-span-2" />
      </div>
    </Card>

    <Card title="Issuing Authority">
      <div class="grid grid-cols-2 gap-4">
        <Input id="authority_name" label="Authority Name *" bind:value={form.authority_name} required error={errors.authority_name} class="col-span-2" />
        <Select id="authority_type" label="Authority Type" bind:value={form.authority_type} options={AUTHORITY_TYPE_OPTIONS} placeholder="Select..." error={errors.authority_type} />
        <Input id="department" label="Department" bind:value={form.department} />
        <Input id="circle_division" label="Circle / Division" bind:value={form.circle_division} class="col-span-2" />
        <Input id="authority_contact_person" label="Contact Person" bind:value={form.authority_contact_person} />
        <Input id="authority_contact_phone" label="Contact Phone" bind:value={form.authority_contact_phone} type="tel" />
        <Input id="authority_contact_email" label="Contact Email" bind:value={form.authority_contact_email} type="email" class="col-span-2" />
      </div>
    </Card>

    <Card title="Location">
      <div class="grid grid-cols-2 gap-4">
        <Input id="location_state" label="State *" bind:value={form.location_state} required error={errors.location_state} />
        <Input id="location_name" label="Location Name" bind:value={form.location_name} />
        <Input id="location_city" label="City" bind:value={form.location_city} />
        <Input id="location_district" label="District" bind:value={form.location_district} />
        <Input id="location_pincode" label="Pincode" bind:value={form.location_pincode} />
        <Textarea id="location_address" label="Full Address" bind:value={form.location_address} rows={2} class="col-span-2" />
      </div>
    </Card>

    <Card title="Financial">
      <div class="grid grid-cols-2 gap-4">
        <Input id="tender_value" label="Tender Value (₹) *" bind:value={form.tender_value} type="number" required error={errors.tender_value} />
        <Input id="bid_value" label="Our Bid Value (₹)" bind:value={form.bid_value} type="number" />
        <Input id="emd_amount" label="EMD Amount (₹)" bind:value={form.emd_amount} type="number" />
        <Select id="emd_form" label="EMD Form" bind:value={form.emd_form} options={EMD_FORM_OPTIONS} placeholder="Select..." />
        <Input id="emd_reference_number" label="EMD Reference No." bind:value={form.emd_reference_number} />
        <div class="flex items-center gap-2 pt-6">
          <input type="checkbox" id="emd_exemption" bind:checked={form.emd_exemption} class="rounded" />
          <label for="emd_exemption" class="text-sm text-gray-700">EMD Exemption</label>
        </div>
        <Input id="performance_guarantee_pct" label="Performance Guarantee (%)" bind:value={form.performance_guarantee_pct} type="number" />
        <Input id="mobilization_advance_pct" label="Mobilization Advance (%)" bind:value={form.mobilization_advance_pct} type="number" />
        <Input id="retention_pct" label="Retention (%)" bind:value={form.retention_pct} type="number" />
      </div>
    </Card>

    <Card title="Key Dates">
      <div class="grid grid-cols-2 gap-4">
        <Input id="bid_start_date" label="Bid Start Date" bind:value={form.bid_start_date} type="date" />
        <Input id="bid_end_date" label="Bid End Date *" bind:value={form.bid_end_date} type="date" required error={errors.bid_end_date} />
        <Input id="pre_bid_meeting_date" label="Pre-Bid Meeting" bind:value={form.pre_bid_meeting_date} type="date" />
        <Input id="technical_bid_opening_date" label="Technical Bid Opening" bind:value={form.technical_bid_opening_date} type="date" />
        <Input id="financial_bid_opening_date" label="Financial Bid Opening" bind:value={form.financial_bid_opening_date} type="date" />
        <Input id="period_of_work_days" label="Period of Work (Days)" bind:value={form.period_of_work_days} type="number" />
        <Input id="dl_period_months" label="DLP (Months)" bind:value={form.dl_period_months} type="number" />
      </div>
    </Card>

    <Card title="Description">
      <div class="space-y-4">
        <Textarea id="description_of_work" label="Description of Work" bind:value={form.description_of_work} rows={4} />
        <Textarea id="scope_notes" label="Scope Notes" bind:value={form.scope_notes} rows={3} />
      </div>
    </Card>

    <div class="flex gap-3">
      <Button type="submit" loading={saving}>Create Tender</Button>
      <Button type="button" variant="secondary" onclick={() => goto('/tenders')}>Cancel</Button>
    </div>
  </form>
</div>
