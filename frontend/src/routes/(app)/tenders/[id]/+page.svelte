<script>
  import { page } from "$app/stores";
  import { goto } from "$app/navigation";
  import api from "$lib/api.js";
  import { toast } from "$lib/stores/toast.js";
  import { user } from "$lib/stores/auth.js";
  import {
    formatDate,
    formatCurrency,
    formatTenderStatus,
    formatTenderType,
    formatTenderCategory,
    formatAuthorityType,
    tenderStatusVariant,
  } from "$lib/utils/format.js";
  import Badge from "$lib/components/ui/Badge.svelte";
  import Button from "$lib/components/ui/Button.svelte";
  import Input from "$lib/components/ui/Input.svelte";
  import Select from "$lib/components/ui/Select.svelte";
  import Textarea from "$lib/components/ui/Textarea.svelte";
  import Card from "$lib/components/ui/Card.svelte";
  import Spinner from "$lib/components/ui/Spinner.svelte";
  import ConfirmDialog from "$lib/components/ui/ConfirmDialog.svelte";
  import NoteThread from "$lib/components/NoteThread.svelte";
  import Modal from "$lib/components/ui/Modal.svelte";
  import FileUpload from "$lib/components/ui/FileUpload.svelte";

  const STATUS_OPTIONS = [
    { value: "draft", label: "Draft" },
    { value: "enquiry", label: "Enquiry" },
    { value: "pre_bid", label: "Pre-Bid" },
    { value: "bidding", label: "Bidding" },
    { value: "under_evaluation", label: "Under Evaluation" },
    { value: "won", label: "Won" },
    { value: "lost", label: "Lost" },
    { value: "withdrawn", label: "Withdrawn" },
    { value: "cancelled", label: "Cancelled" },
  ];

  const TYPE_OPTIONS = [
    { value: "open", label: "Open" },
    { value: "limited", label: "Limited" },
    { value: "single_source", label: "Single Source" },
    { value: "rate_contract", label: "Rate Contract" },
    { value: "turnkey", label: "Turnkey" },
    { value: "epc", label: "EPC" },
    { value: "ppp", label: "PPP" },
  ];

  const CATEGORY_OPTIONS = [
    { value: "civil", label: "Civil" },
    { value: "electrical", label: "Electrical" },
    { value: "mechanical", label: "Mechanical" },
    { value: "roads", label: "Roads" },
    { value: "bridges", label: "Bridges" },
    { value: "building", label: "Building" },
    { value: "water_supply", label: "Water Supply" },
    { value: "others", label: "Others" },
  ];

  let id = $derived($page.params.id);
  let tender = $state(null);
  let loading = $state(true);
  let activeTab = $state("overview");
  let editMode = $state(false);
  let form = $state({});
  let saving = $state(false);
  let errors = $state({});
  let confirmDelete = $state(false);
  let summary = $state(null);
  let subItems = $state([]);
  let subLoading = $state(false);

  const TABS = [
    { id: "overview", label: "Overview" },
    { id: "work-orders", label: "Work Orders" },
    { id: "bills", label: "Bills" },
    { id: "invoices", label: "Invoices" },
    { id: "documents", label: "Documents" },
    { id: "notes", label: "Notes" },
  ];

  const DOC_TYPE_OPTIONS = [
    { value: "nit", label: "NIT" },
    { value: "tender_document", label: "Tender Document" },
    { value: "corrigendum", label: "Corrigendum" },
    { value: "pre_bid_query", label: "Pre-Bid Query" },
    { value: "addendum", label: "Addendum" },
    { value: "technical_bid", label: "Technical Bid" },
    { value: "financial_bid", label: "Financial Bid" },
    { value: "emd_receipt", label: "EMD Receipt" },
    { value: "work_order", label: "Work Order" },
    { value: "agreement", label: "Agreement" },
    { value: "drawing", label: "Drawing" },
    { value: "completion_certificate", label: "Completion Certificate" },
    { value: "other", label: "Other" },
  ];

  let tenderDocs = $state([]);
  let docsLoading = $state(false);
  let uploadDocOpen = $state(false);
  let uploadDocForm = $state({ document_type: '', document_name: '', notes: '' });
  let uploadDocFile = $state(null);
  let uploadDocFileInput = $state(null);
  let uploadingDoc = $state(false);

  async function loadTenderDocs() {
    docsLoading = true;
    try {
      const r = await api.get(`/tenders/${id}/documents`);
      tenderDocs = r.data || [];
    } catch {
      tenderDocs = [];
    } finally {
      docsLoading = false;
    }
  }

  async function handleDocUpload() {
    if (!uploadDocFile) {
      toast.error('Please select a file');
      return;
    }
    if (!uploadDocForm.document_type) {
      toast.error('Please select a document type');
      return;
    }
    if (!uploadDocForm.document_name.trim()) {
      toast.error('Please enter a document name');
      return;
    }
    uploadingDoc = true;
    try {
      const formData = new FormData();
      formData.append('file', uploadDocFile);
      formData.append('document_type', uploadDocForm.document_type);
      formData.append('document_name', uploadDocForm.document_name.trim());
      if (uploadDocForm.notes.trim()) formData.append('notes', uploadDocForm.notes.trim());
      await api.post(`/tenders/${id}/documents/upload`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success('Document uploaded');
      uploadDocOpen = false;
      uploadDocForm = { document_type: '', document_name: '', notes: '' };
      uploadDocFile = null;
      await loadTenderDocs();
    } catch (err) {
      toast.error(err?.error?.message || 'Failed to upload document');
    } finally {
      uploadingDoc = false;
    }
  }

  function onDocFileChange(e) {
    const file = e.target.files?.[0];
    if (file) uploadDocFile = file;
    e.target.value = '';
  }

  async function load() {
    loading = true;
    try {
      const [tr, sr] = await Promise.all([
        api.get(`/tenders/${id}`),
        api.get(`/tenders/${id}/summary`),
      ]);
      tender = tr.data;
      summary = sr.data;
      form = { ...tender };
    } catch (err) {
      toast.error(err?.error?.message || "Failed to load tender");
      goto("/tenders");
    } finally {
      loading = false;
    }
  }

  async function loadTab(tab) {
    subLoading = true;
    try {
      if (tab === "work-orders") {
        const r = await api.get("/work-orders", {
          params: { tender_id: id, limit: 50 },
        });
        subItems = r.data || [];
      } else if (tab === "bills") {
        const r = await api.get("/bills", {
          params: { tender_id: id, limit: 50 },
        });
        subItems = r.data || [];
      } else if (tab === "invoices") {
        const r = await api.get("/invoices", {
          params: { tender_id: id, limit: 50 },
        });
        subItems = r.data || [];
      }
    } catch {
      subItems = [];
    } finally {
      subLoading = false;
    }
  }

  function switchTab(tab) {
    activeTab = tab;
    if (["work-orders", "bills", "invoices"].includes(tab)) loadTab(tab);
    if (tab === "documents") loadTenderDocs();
  }

  $effect(() => {
    // We only want to load if 'id' actually exists
    if (id) {
      load();
    }
  });

  async function handleSave(e) {
    e.preventDefault();
    saving = true;
    errors = {};
    try {
      const payload = { ...form };
      [
        "nit_number",
        "sub_category",
        "department",
        "circle_division",
        "authority_contact_person",
        "authority_contact_phone",
        "authority_contact_email",
        "location_name",
        "location_address",
        "location_city",
        "location_district",
        "location_pincode",
        "emd_form",
        "emd_reference_number",
        "description_of_work",
        "scope_notes",
        "authority_type",
        "work_order_number",
        "agreement_number",
        "allotted_to_company",
      ].forEach((k) => {
        if (payload[k] === "") payload[k] = null;
      });
      [
        "bid_value",
        "emd_amount",
        "performance_guarantee_pct",
        "mobilization_advance_pct",
        "retention_pct",
        "period_of_work_days",
        "dl_period_months",
        "allotted_value",
        "l1_value",
        "l2_value",
        "our_rank",
      ].forEach((k) => {
        if (payload[k] === "" || payload[k] === undefined) payload[k] = null;
      });
      [
        "bid_start_date",
        "pre_bid_meeting_date",
        "technical_bid_opening_date",
        "financial_bid_opening_date",
        "result_date",
        "work_order_date",
        "work_start_date",
        "work_end_date",
        "agreement_date",
      ].forEach((k) => {
        if (payload[k] === "") payload[k] = null;
      });
      const res = await api.patch(`/tenders/${id}`, payload);
      tender = res.data;
      form = { ...tender };
      editMode = false;
      toast.success("Tender updated");
    } catch (err) {
      if (err?.error?.fields) errors = err.error.fields;
      toast.error(err?.error?.message || "Failed to update tender");
    } finally {
      saving = false;
    }
  }

  async function handleDelete() {
    try {
      await api.delete(`/tenders/${id}`);
      toast.success("Tender deleted");
      goto("/tenders");
    } catch (err) {
      toast.error(err?.error?.message || 'Failed to delete tender');
    }
  }
</script>

{#if loading}
  <div class="flex justify-center py-16"><Spinner /></div>
{:else if tender}
  <div class="space-y-4">
    <!-- Header -->
    <div class="flex items-start justify-between gap-4 flex-wrap">
      <div class="flex items-center gap-3 min-w-0">
        <a href="/tenders" class="text-gray-400 hover:text-gray-600 shrink-0">
          <svg
            class="w-5 h-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M15 19l-7-7 7-7"
            />
          </svg>
        </a>
        <div class="min-w-0">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="font-mono text-sm text-amber-700 font-medium"
              >{tender.tender_ref}</span
            >
            <Badge
              variant={tenderStatusVariant(tender.status)}
              value={formatTenderStatus(tender.status)}
            />
          </div>
          <h2 class="text-xl font-bold text-gray-900 mt-0.5">{tender.title}</h2>
          <p class="text-sm text-gray-500 mt-0.5">
            {tender.authority_name} · {tender.location_state}
          </p>
        </div>
      </div>
      <div class="flex items-center gap-2 shrink-0">
        {#if !editMode}
          <Button
            variant="secondary"
            onclick={() => {
              editMode = true;
              form = { ...tender };
              errors = {};
            }}>Edit</Button
          >
          {#if $user?.role === "admin"}
            <Button variant="danger" onclick={() => (confirmDelete = true)}
              >Delete</Button
            >
          {/if}
        {:else}
          <Button
            variant="secondary"
            onclick={() => {
              editMode = false;
              errors = {};
            }}>Cancel</Button
          >
          <Button loading={saving} onclick={handleSave}>Save</Button>
        {/if}
      </div>
    </div>

    <!-- Summary cards -->
    {#if summary && !editMode}
      <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
        {#each [{ label: "Tender Value", val: summary.tender_value }, { label: "Bid Value", val: summary.bid_value }, { label: "Total Billed", val: summary.total_billed }, { label: "Total Invoiced", val: summary.total_invoiced }] as card}
          <div class="bg-white rounded-xl border border-gray-200 p-4">
            <p class="text-xs text-gray-400 uppercase tracking-wide">
              {card.label}
            </p>
            <p class="text-lg font-bold text-gray-900 mt-1">
              {formatCurrency(card.val)}
            </p>
          </div>
        {/each}
      </div>
    {/if}

    <!-- Tabs -->
    <div class="border-b border-gray-200">
      <nav class="-mb-px flex gap-1 overflow-x-auto">
        {#each TABS as tab}
          <button
            onclick={() => switchTab(tab.id)}
            class="px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap {activeTab ===
            tab.id
              ? 'border-amber-600 text-amber-600'
              : 'border-transparent text-gray-500 hover:text-gray-700'}"
          >
            {tab.label}
          </button>
        {/each}
      </nav>
    </div>

    <!-- Overview tab -->
    {#if activeTab === "overview"}
      {#if editMode}
        <form onsubmit={handleSave} class="space-y-5 max-w-4xl">
          <Card title="Basic">
            <div class="grid grid-cols-2 gap-4">
              <Input
                id="tender_id"
                label="Tender ID"
                bind:value={form.tender_id}
                required
                error={errors.tender_id}
              />
              <Input
                id="tender_number"
                label="Tender Number"
                bind:value={form.tender_number}
                required
                error={errors.tender_number}
              />
              <Input
                id="title"
                label="Title"
                bind:value={form.title}
                required
                error={errors.title}
                class="col-span-2"
              />
              <Select
                id="type"
                label="Type"
                bind:value={form.type}
                options={TYPE_OPTIONS}
                required
              />
              <Select
                id="category"
                label="Category"
                bind:value={form.category}
                options={CATEGORY_OPTIONS}
                required
              />
              <Select
                id="status"
                label="Status"
                bind:value={form.status}
                options={STATUS_OPTIONS}
              />
              <Input
                id="location_state"
                label="State"
                bind:value={form.location_state}
                required
              />
            </div>
          </Card>
          <Card title="Financial">
            <div class="grid grid-cols-2 gap-4">
              <Input
                id="tender_value"
                label="Tender Value (₹)"
                bind:value={form.tender_value}
                type="number"
                required
              />
              <Input
                id="bid_value"
                label="Bid Value (₹)"
                bind:value={form.bid_value}
                type="number"
              />
              <Input
                id="performance_guarantee_pct"
                label="PG %"
                bind:value={form.performance_guarantee_pct}
                type="number"
              />
              <Input
                id="mobilization_advance_pct"
                label="Mob. Advance %"
                bind:value={form.mobilization_advance_pct}
                type="number"
              />
              <Input
                id="retention_pct"
                label="Retention %"
                bind:value={form.retention_pct}
                type="number"
              />
            </div>
          </Card>
          <Card title="Result (after bid)">
            <div class="grid grid-cols-2 gap-4">
              <Input
                id="result_date"
                label="Result Date"
                bind:value={form.result_date}
                type="date"
              />
              <div>
                <label class="block text-sm font-medium text-gray-700 mb-1"
                  >Outcome</label
                >
                <div class="flex gap-4 pt-1">
                  <label class="flex items-center gap-2 text-sm"
                    ><input
                      type="radio"
                      bind:group={form.is_won}
                      value={true}
                    /> Won</label
                  >
                  <label class="flex items-center gap-2 text-sm"
                    ><input
                      type="radio"
                      bind:group={form.is_won}
                      value={false}
                    /> Lost</label
                  >
                  <label class="flex items-center gap-2 text-sm"
                    ><input
                      type="radio"
                      bind:group={form.is_won}
                      value={null}
                    /> Pending</label
                  >
                </div>
              </div>
              <Input
                id="l1_value"
                label="L1 Value (₹)"
                bind:value={form.l1_value}
                type="number"
              />
              <Input
                id="our_rank"
                label="Our Rank"
                bind:value={form.our_rank}
                type="number"
              />
              <Input
                id="allotted_to_company"
                label="Allotted To (if lost)"
                bind:value={form.allotted_to_company}
                class="col-span-2"
              />
              <Input
                id="work_order_number"
                label="WO Number (if won)"
                bind:value={form.work_order_number}
              />
              <Input
                id="work_order_date"
                label="WO Date"
                bind:value={form.work_order_date}
                type="date"
              />
              <Input
                id="work_start_date"
                label="Work Start Date"
                bind:value={form.work_start_date}
                type="date"
              />
              <Input
                id="work_end_date"
                label="Work End Date"
                bind:value={form.work_end_date}
                type="date"
              />
              <Input
                id="agreement_number"
                label="Agreement Number"
                bind:value={form.agreement_number}
              />
              <Input
                id="agreement_date"
                label="Agreement Date"
                bind:value={form.agreement_date}
                type="date"
              />
            </div>
          </Card>
          <Card title="Description">
            <div class="space-y-4">
              <Textarea
                id="description_of_work"
                label="Description of Work"
                bind:value={form.description_of_work}
                rows={4}
              />
              <Textarea
                id="scope_notes"
                label="Scope Notes"
                bind:value={form.scope_notes}
                rows={3}
              />
            </div>
          </Card>
        </form>
      {:else}
        <div class="grid grid-cols-3 gap-5 max-w-5xl">
          <Card title="Tender Details" class="col-span-2">
            <dl class="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
              <div>
                <dt class="text-gray-400 text-xs uppercase">Tender ID</dt>
                <dd class="font-mono font-medium mt-0.5">{tender.tender_id}</dd>
              </div>
              <div>
                <dt class="text-gray-400 text-xs uppercase">Tender Number</dt>
                <dd class="mt-0.5">{tender.tender_number}</dd>
              </div>
              <div>
                <dt class="text-gray-400 text-xs uppercase">NIT Number</dt>
                <dd class="mt-0.5">{tender.nit_number || "—"}</dd>
              </div>
              <div>
                <dt class="text-gray-400 text-xs uppercase">Type</dt>
                <dd class="mt-0.5">{formatTenderType(tender.type)}</dd>
              </div>
              <div>
                <dt class="text-gray-400 text-xs uppercase">Category</dt>
                <dd class="mt-0.5">{formatTenderCategory(tender.category)}</dd>
              </div>
              <div>
                <dt class="text-gray-400 text-xs uppercase">Status</dt>
                <dd class="mt-0.5">
                  <Badge
                    variant={tenderStatusVariant(tender.status)}
                    value={formatTenderStatus(tender.status)}
                  />
                </dd>
              </div>
              <div>
                <dt class="text-gray-400 text-xs uppercase">Bid End Date</dt>
                <dd class="mt-0.5 font-medium">
                  {formatDate(tender.bid_end_date)}
                </dd>
              </div>
              <div>
                <dt class="text-gray-400 text-xs uppercase">Period</dt>
                <dd class="mt-0.5">
                  {tender.period_of_work_days
                    ? `${tender.period_of_work_days} days`
                    : "—"}
                </dd>
              </div>
              <div>
                <dt class="text-gray-400 text-xs uppercase">Tender Value</dt>
                <dd class="mt-0.5 font-medium">
                  {formatCurrency(tender.tender_value)}
                </dd>
              </div>
              <div>
                <dt class="text-gray-400 text-xs uppercase">Bid Value</dt>
                <dd class="mt-0.5">{formatCurrency(tender.bid_value)}</dd>
              </div>
            </dl>
          </Card>
          <Card title="Authority">
            <dl class="space-y-3 text-sm">
              <div>
                <dt class="text-gray-400 text-xs uppercase">Name</dt>
                <dd class="font-medium mt-0.5">{tender.authority_name}</dd>
              </div>
              <div>
                <dt class="text-gray-400 text-xs uppercase">Type</dt>
                <dd class="mt-0.5">
                  {formatAuthorityType(tender.authority_type)}
                </dd>
              </div>
              <div>
                <dt class="text-gray-400 text-xs uppercase">Department</dt>
                <dd class="mt-0.5">{tender.department || "—"}</dd>
              </div>
              <div>
                <dt class="text-gray-400 text-xs uppercase">Contact</dt>
                <dd class="mt-0.5">{tender.authority_contact_person || "—"}</dd>
              </div>
              <div>
                <dt class="text-gray-400 text-xs uppercase">Phone</dt>
                <dd class="mt-0.5">{tender.authority_contact_phone || "—"}</dd>
              </div>
            </dl>
          </Card>
          <Card title="Location" class="col-span-1">
            <dl class="space-y-2 text-sm">
              <div>
                <dt class="text-gray-400 text-xs uppercase">State</dt>
                <dd class="font-medium mt-0.5">{tender.location_state}</dd>
              </div>
              <div>
                <dt class="text-gray-400 text-xs uppercase">City / District</dt>
                <dd class="mt-0.5">
                  {[tender.location_city, tender.location_district]
                    .filter(Boolean)
                    .join(", ") || "—"}
                </dd>
              </div>
              {#if tender.location_name}<div>
                  <dt class="text-gray-400 text-xs uppercase">Site</dt>
                  <dd class="mt-0.5">{tender.location_name}</dd>
                </div>{/if}
            </dl>
          </Card>
          {#if tender.work_order_number || tender.is_won !== null}
            <Card title="Result / Award" class="col-span-2">
              <dl class="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
                <div>
                  <dt class="text-gray-400 text-xs uppercase">Outcome</dt>
                  <dd class="mt-0.5 font-medium">
                    {tender.is_won === true
                      ? "✅ Won"
                      : tender.is_won === false
                        ? "❌ Lost"
                        : "⏳ Pending"}
                  </dd>
                </div>
                {#if tender.result_date}<div>
                    <dt class="text-gray-400 text-xs uppercase">Result Date</dt>
                    <dd class="mt-0.5">{formatDate(tender.result_date)}</dd>
                  </div>{/if}
                {#if tender.work_order_number}<div>
                    <dt class="text-gray-400 text-xs uppercase">WO Number</dt>
                    <dd class="font-mono mt-0.5">{tender.work_order_number}</dd>
                  </div>{/if}
                {#if tender.l1_value}<div>
                    <dt class="text-gray-400 text-xs uppercase">L1 Value</dt>
                    <dd class="mt-0.5">{formatCurrency(tender.l1_value)}</dd>
                  </div>{/if}
                {#if tender.our_rank}<div>
                    <dt class="text-gray-400 text-xs uppercase">Our Rank</dt>
                    <dd class="mt-0.5">#{tender.our_rank}</dd>
                  </div>{/if}
                {#if tender.allotted_to_company}<div class="col-span-2">
                    <dt class="text-gray-400 text-xs uppercase">Allotted To</dt>
                    <dd class="mt-0.5">{tender.allotted_to_company}</dd>
                  </div>{/if}
              </dl>
            </Card>
          {/if}
          {#if tender.description_of_work || tender.scope_notes}
            <Card title="Description" class="col-span-3">
              {#if tender.description_of_work}<p
                  class="text-sm text-gray-700 whitespace-pre-wrap mb-3"
                >
                  {tender.description_of_work}
                </p>{/if}
              {#if tender.scope_notes}<p
                  class="text-sm text-gray-500 whitespace-pre-wrap"
                >
                  {tender.scope_notes}
                </p>{/if}
            </Card>
          {/if}
          <p class="col-span-3 text-xs text-gray-400">
            Created {formatDate(tender.created_at)} · Updated {formatDate(
              tender.updated_at,
            )}{tender.created_by_name ? ` by ${tender.created_by_name}` : ""}
          </p>
        </div>
      {/if}
    {:else if activeTab === "work-orders"}
      <div class="space-y-3">
        <div class="flex justify-between items-center">
          <p class="text-sm text-gray-500">
            {subItems.length} work order{subItems.length !== 1 ? "s" : ""}
          </p>
          <Button variant="secondary" onclick={() => goto(`/work-orders/new`)}
            >+ New Work Order</Button
          >
        </div>
        {#if subLoading}
          <div class="flex justify-center py-8"><Spinner /></div>
        {:else if subItems.length === 0}
          <p class="text-sm text-gray-400 py-6 text-center">
            No work orders linked to this tender yet.
          </p>
        {:else}
          <div
            class="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100"
          >
            {#each subItems as wo}
              <a
                href="/work-orders/{wo.id}"
                class="flex items-center justify-between px-4 py-3 hover:bg-gray-50 transition-colors"
              >
                <div>
                  <p class="font-mono text-xs text-amber-700">{wo.wo_number}</p>
                  <p class="font-medium text-gray-900 text-sm mt-0.5">
                    {wo.title}
                  </p>
                </div>
                <div class="text-right">
                  <p class="font-medium text-gray-900 text-sm">
                    {formatCurrency(wo.wo_value)}
                  </p>
                  <p class="text-xs text-gray-400 mt-0.5">
                    {wo.status?.replace(/_/g, " ")}
                  </p>
                </div>
              </a>
            {/each}
          </div>
        {/if}
      </div>
    {:else if activeTab === "bills"}
      <div class="space-y-3">
        <div class="flex justify-between items-center">
          <p class="text-sm text-gray-500">
            {subItems.length} bill{subItems.length !== 1 ? "s" : ""}
          </p>
          <Button variant="secondary" onclick={() => goto("/bills/new")}
            >+ New Bill</Button
          >
        </div>
        {#if subLoading}
          <div class="flex justify-center py-8"><Spinner /></div>
        {:else if subItems.length === 0}
          <p class="text-sm text-gray-400 py-6 text-center">
            No bills linked to this tender yet.
          </p>
        {:else}
          <div
            class="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100"
          >
            {#each subItems as b}
              <a
                href="/bills/{b.id}"
                class="flex items-center justify-between px-4 py-3 hover:bg-gray-50 transition-colors"
              >
                <div>
                  <p class="font-mono text-xs text-amber-700">
                    {b.bill_number}
                  </p>
                  <p class="text-sm text-gray-600 mt-0.5">
                    {b.vendor_name} · {formatDate(b.bill_date)}
                  </p>
                </div>
                <div class="text-right">
                  <p class="font-medium text-gray-900 text-sm">
                    {formatCurrency(b.total_amount)}
                  </p>
                  <p class="text-xs text-gray-400 mt-0.5">{b.status}</p>
                </div>
              </a>
            {/each}
          </div>
        {/if}
      </div>
    {:else if activeTab === "invoices"}
      <div class="space-y-3">
        <div class="flex justify-between items-center">
          <p class="text-sm text-gray-500">
            {subItems.length} invoice{subItems.length !== 1 ? "s" : ""}
          </p>
          <Button variant="secondary" onclick={() => goto("/invoices/new")}
            >+ New Invoice</Button
          >
        </div>
        {#if subLoading}
          <div class="flex justify-center py-8"><Spinner /></div>
        {:else if subItems.length === 0}
          <p class="text-sm text-gray-400 py-6 text-center">
            No invoices linked to this tender yet.
          </p>
        {:else}
          <div
            class="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100"
          >
            {#each subItems as inv}
              <a
                href="/invoices/{inv.id}"
                class="flex items-center justify-between px-4 py-3 hover:bg-gray-50 transition-colors"
              >
                <div>
                  <p class="font-mono text-xs text-amber-700">
                    {inv.invoice_number}
                  </p>
                  <p class="text-sm text-gray-600 mt-0.5">
                    {inv.client_name} · {formatDate(inv.invoice_date)}
                  </p>
                </div>
                <div class="text-right">
                  <p class="font-medium text-gray-900 text-sm">
                    {formatCurrency(inv.net_payable)}
                  </p>
                  <p class="text-xs text-gray-400 mt-0.5">{inv.status}</p>
                </div>
              </a>
            {/each}
          </div>
        {/if}
      </div>
    {:else if activeTab === "documents"}
      <div class="space-y-3">
        <div class="flex justify-between items-center">
          <p class="text-sm text-gray-500">{tenderDocs.length} document{tenderDocs.length !== 1 ? "s" : ""}</p>
          <Button onclick={() => { uploadDocOpen = true; }}>+ Upload Document</Button>
        </div>
        {#if docsLoading}
          <div class="flex justify-center py-8"><Spinner /></div>
        {:else if tenderDocs.length === 0}
          <p class="text-sm text-gray-400 py-6 text-center">No documents uploaded yet.</p>
        {:else}
          <div class="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100">
            {#each tenderDocs as doc}
              <div class="flex items-center justify-between px-4 py-3">
                <div class="min-w-0">
                  <p class="text-sm font-medium text-gray-900 truncate">{doc.document_name}</p>
                  <p class="text-xs text-gray-400 mt-0.5">{doc.document_type?.replace(/_/g, ' ')} · {formatDate(doc.created_at)}</p>
                  {#if doc.notes}
                    <p class="text-xs text-gray-500 mt-0.5">{doc.notes}</p>
                  {/if}
                </div>
                <div class="flex items-center gap-3 shrink-0 ml-4">
                  {#if doc.drive_view_link || doc.drive_file_id}
                    <a
                      href={doc.drive_view_link || `https://drive.google.com/file/d/${doc.drive_file_id}/view`}
                      target="_blank"
                      rel="noopener noreferrer"
                      class="inline-flex items-center gap-1 text-sm text-amber-700 hover:text-amber-800 underline"
                    >
                      <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                          d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                      </svg>
                      View
                    </a>
                  {/if}
                </div>
              </div>
            {/each}
          </div>
        {/if}
      </div>

    {:else if activeTab === "notes"}
      <div class="max-w-2xl">
        <NoteThread entityType="tender" entityId={id} />
      </div>
    {/if}
  </div>

  <!-- Upload Document Modal -->
  <Modal bind:open={uploadDocOpen} title="Upload Tender Document" size="sm">
    <div class="space-y-4">
      <div>
        <label class="block text-xs font-semibold text-gray-600 tracking-wide mb-1">Document Type *</label>
        <select
          bind:value={uploadDocForm.document_type}
          class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
        >
          <option value="" disabled>Select type...</option>
          {#each DOC_TYPE_OPTIONS as opt}
            <option value={opt.value}>{opt.label}</option>
          {/each}
        </select>
      </div>
      <div>
        <label class="block text-xs font-semibold text-gray-600 tracking-wide mb-1">Document Name *</label>
        <input
          type="text"
          bind:value={uploadDocForm.document_name}
          placeholder="e.g. NIT 2024-01"
          class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
        />
      </div>
      <div>
        <label class="block text-xs font-semibold text-gray-600 tracking-wide mb-1">Notes (optional)</label>
        <textarea
          bind:value={uploadDocForm.notes}
          rows="2"
          class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 resize-none"
        ></textarea>
      </div>
      <div>
        <label class="block text-xs font-semibold text-gray-600 tracking-wide mb-2">File *</label>
        <div
          class="border-2 border-dashed border-gray-200 rounded-lg p-4 text-center hover:border-amber-400 transition-colors cursor-pointer"
          onclick={() => uploadDocFileInput?.click()}
          ondragover={(e) => e.preventDefault()}
          ondrop={(e) => { e.preventDefault(); const f = e.dataTransfer?.files?.[0]; if (f) uploadDocFile = f; }}
          role="button"
          tabindex="0"
          onkeydown={(e) => e.key === 'Enter' && uploadDocFileInput?.click()}
        >
          {#if uploadDocFile}
            <p class="text-sm text-amber-700 font-medium">{uploadDocFile.name}</p>
            <p class="text-xs text-gray-400 mt-0.5">{(uploadDocFile.size / 1024 / 1024).toFixed(2)} MB</p>
          {:else}
            <svg class="w-6 h-6 text-gray-300 mx-auto mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"
                d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
            </svg>
            <p class="text-xs text-gray-500">Click or drag to choose file</p>
            <p class="text-[10px] text-gray-400 mt-0.5">PDF, images, Word, Excel · max 20 MB</p>
          {/if}
        </div>
        <input
          bind:this={uploadDocFileInput}
          type="file"
          accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx"
          class="hidden"
          onchange={onDocFileChange}
        />
      </div>
    </div>
    {#snippet footer()}
      <Button variant="secondary" onclick={() => { uploadDocOpen = false; uploadDocFile = null; uploadDocForm = { document_type: '', document_name: '', notes: '' }; }}>Cancel</Button>
      <Button loading={uploadingDoc} onclick={handleDocUpload}>Upload</Button>
    {/snippet}
  </Modal>

  <ConfirmDialog
    bind:open={confirmDelete}
    title="Delete Tender"
    message="Delete this tender? All related work orders, bills, invoices, documents, and notes will also be permanently removed. This cannot be undone."
    confirmLabel="Delete Tender"
    variant="danger"
    onconfirm={handleDelete}
  />
{/if}
