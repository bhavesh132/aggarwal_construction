<script>
  import { onMount } from "svelte";
  import { goto } from "$app/navigation";
  import api from "$lib/api.js";
  import { toast } from "$lib/stores/toast.js";
  import {
    formatDate,
    formatCurrency,
    formatTenderStatus,
    formatTenderCategory,
    tenderStatusVariant,
  } from "$lib/utils/format.js";
  import Badge from "$lib/components/ui/Badge.svelte";
  import Button from "$lib/components/ui/Button.svelte";
  import Spinner from "$lib/components/ui/Spinner.svelte";
  import EmptyState from "$lib/components/ui/EmptyState.svelte";
  import Pagination from "$lib/components/ui/Pagination.svelte";

  const STATUS_OPTIONS = [
    { value: "", label: "All Statuses" },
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

  let tenders = $state([]);
  let loading = $state(true);
  let search = $state("");
  let statusFilter = $state("");
  let page = $state(1);
  let totalPages = $state(1);
  let total = $state(0);
  let searchTimeout;

  async function load() {
    loading = true;
    try {
      const params = { page, limit: 20 };
      if (search) params.search = search;
      if (statusFilter) params.status = statusFilter;
      const res = await api.get("/tenders", { params });
      tenders = res.data;
      totalPages = res.pagination.pages;
      total = res.pagination.total;
    } catch (err) {
      toast.error(err?.error?.message || "Failed to load tenders");
    } finally {
      loading = false;
    }
  }

  onMount(load);

  function onSearchInput(e) {
    search = e.target.value;
    page = 1;
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(load, 350);
  }

  function onStatusChange(e) {
    statusFilter = e.target.value;
    page = 1;
    load();
  }

  function onPageChange(p) {
    page = p;
    load();
  }

  function isOverdue(t) {
    return (
      t.bid_end_date &&
      new Date(t.bid_end_date) < new Date() &&
      !["won", "lost", "withdrawn", "cancelled"].includes(t.status)
    );
  }
</script>

<div class="space-y-4">
  <div class="flex items-center justify-between gap-4 flex-wrap">
    <div>
      <h2 class="text-xl font-bold text-gray-900">Tenders</h2>
      <p class="text-sm text-gray-500">
        {total} tender{total !== 1 ? "s" : ""}
      </p>
    </div>
    <Button onclick={() => goto("/tenders/new")}>+ New Tender</Button>
  </div>

  <!-- Filters -->
  <div class="flex gap-3 flex-wrap">
    <input
      type="search"
      value={search}
      oninput={onSearchInput}
      placeholder="Search tender ID, number, title, authority…"
      class="flex-1 min-w-60 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
    />
    <select
      value={statusFilter}
      onchange={onStatusChange}
      class="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white"
    >
      {#each STATUS_OPTIONS as opt}
        <option value={opt.value}>{opt.label}</option>
      {/each}
    </select>
  </div>

  {#if loading}
    <div class="flex justify-center py-16"><Spinner /></div>
  {:else if tenders.length === 0}
    <EmptyState
      title="No tenders found"
      description="Add your first tender to get started."
    />
  {:else}
    <div class="bg-white rounded-xl border border-gray-200 overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead class="bg-gray-50 border-b border-gray-200">
            <tr>
              <th class="text-left px-4 py-3 font-medium text-gray-600"
                >Ref / ID</th
              >
              <th class="text-left px-4 py-3 font-medium text-gray-600"
                >Tender Number</th
              >
              <th class="text-left px-4 py-3 font-medium text-gray-600"
                >Title</th
              >
              <th class="text-left px-4 py-3 font-medium text-gray-600"
                >Authority</th
              >
              <th class="text-left px-4 py-3 font-medium text-gray-600"
                >Category</th
              >
              <th class="text-right px-4 py-3 font-medium text-gray-600"
                >Tender Value</th
              >
              <th class="text-left px-4 py-3 font-medium text-gray-600"
                >Bid End</th
              >
              <th class="text-left px-4 py-3 font-medium text-gray-600"
                >Status</th
              >
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100">
            {#each tenders as t (t.id)}
              <tr
                onclick={() => goto(`/tenders/${t.id}`)}
                class="hover:bg-amber-50 cursor-pointer transition-colors"
              >
                <td class="px-4 py-3">
                  <p class="font-mono text-xs text-amber-700 font-medium">
                    {t.tender_ref}
                  </p>
                  <p class="text-gray-500 text-xs mt-0.5">{t.tender_id}</p>
                </td>
                <td class="px-4 py-3 max-w-xs">
                  <p class="font-medium text-amber-700">
                    {t.tender_number}
                  </p>
                </td>
                <td class="px-4 py-3 max-w-xs">
                  <p class="font-medium text-gray-900 line-clamp-2">
                    {t.title}
                  </p>
                  {#if t.manager_name}
                    <p class="text-xs text-gray-400 mt-0.5">{t.manager_name}</p>
                  {/if}
                </td>
                <td class="px-4 py-3">
                  <p class="text-gray-700">{t.authority_name}</p>
                  {#if t.location_state}
                    <p class="text-xs text-gray-400 mt-0.5">
                      {t.location_state}
                    </p>
                  {/if}
                </td>
                <td class="px-4 py-3 text-gray-600"
                  >{formatTenderCategory(t.category)}</td
                >
                <td class="px-4 py-3 text-right font-medium text-gray-900"
                  >{formatCurrency(t.tender_value)}</td
                >
                <td class="px-4 py-3">
                  <span
                    class={isOverdue(t)
                      ? "text-red-600 font-medium"
                      : "text-gray-600"}
                  >
                    {formatDate(t.bid_end_date)}
                  </span>
                </td>
                <td class="px-4 py-3">
                  <Badge
                    variant={tenderStatusVariant(t.status)}
                    value={formatTenderStatus(t.status)}
                  />
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </div>
    <Pagination {total} {page} limit={20} onchange={onPageChange} />
  {/if}
</div>
