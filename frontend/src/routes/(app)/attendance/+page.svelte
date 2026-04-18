<script>
  import api from "$lib/api.js";
  import { toast } from "$lib/stores/toast.js";
  import { user as currentUser } from "$lib/stores/auth.js";
  import Button from "$lib/components/ui/Button.svelte";
  import Spinner from "$lib/components/ui/Spinner.svelte";
  import EmptyState from "$lib/components/ui/EmptyState.svelte";

  const STATUS_OPTIONS = [
    { value: "", label: "—" },
    { value: "present", label: "Present" },
    { value: "absent", label: "Absent" },
    { value: "half_day", label: "Half Day" },
    { value: "leave", label: "Leave" },
  ];

  const STATUS_COLORS = {
    present: "bg-green-100 text-green-700",
    absent: "bg-red-100 text-red-700",
    half_day: "bg-yellow-100 text-yellow-700",
    leave: "bg-blue-100 text-blue-700",
  };

  function todayISO() {
    return new Date().toISOString().slice(0, 10);
  }

  let selectedDate = $state(todayISO());
  let personType = $state("labourer");
  let sheet = $state([]);
  let loading = $state(false);
  let saving = $state(false);

  const canEdit = $derived(
    ["admin", "manager", "engineer"].includes($currentUser?.role),
  );

  async function loadSheet() {
    if (!selectedDate) return;
    loading = true;
    try {
      const res = await api.get("/attendance", {
        params: { date: selectedDate, person_type: personType },
      });
      sheet = res.data.map((row) => ({
        ...row,
        _status: row.status || "",
        _remarks: row.remarks || "",
        _check_in: row.check_in || "",
        _check_out: row.check_out || "",
        _overtime_hours: row.overtime_hours || "",
        // Keep as number|null so the number input binding never coerces unexpectedly
        _computed_cost: row.computed_cost != null ? Number(row.computed_cost) : null,
      }));
    } catch (err) {
      toast.error(err?.error?.message || "Failed to load attendance");
    } finally {
      loading = false;
    }
  }

  $effect(() => {
    const _date = selectedDate;
    const _type = personType;
    if (_date && _type) loadSheet();
  });

  function markAll(status) {
    sheet = sheet.map((row) => ({ ...row, _status: status }));
  }

  async function saveAttendance() {
    const records = sheet
      .filter((r) => r._status)
      .map((r) => ({
        person_id: r.person_id,
        status: r._status,
        check_in: r._check_in || null,
        check_out: r._check_out || null,
        overtime_hours: r._overtime_hours ? Number(r._overtime_hours) : null,
        computed_cost: r._computed_cost !== null ? Number(r._computed_cost) : null,
        remarks: r._remarks || null,
      }));

    if (records.length === 0) {
      toast.error("Mark at least one person before saving");
      return;
    }

    saving = true;
    try {
      await api.post("/attendance/bulk", {
        date: selectedDate,
        person_type: personType,
        records,
      });
      toast.success(`Saved attendance for ${records.length} person(s)`);
      await loadSheet();
    } catch (err) {
      toast.error(err?.error?.message || "Failed to save attendance");
    } finally {
      saving = false;
    }
  }

  function countByStatus(status) {
    return sheet.filter((r) => r._status === status).length;
  }

  // Live total — sums the editable _computed_cost values (reflects unsaved edits too)
  const totalSavedCost = $derived(
    sheet.reduce(
      (s, r) => s + (r._computed_cost !== null ? (parseFloat(r._computed_cost) || 0) : 0),
      0,
    ),
  );

  function fmtCost(v) {
    if (!v && v !== 0) return "—";
    return (
      "₹" +
      Number(v).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    );
  }
</script>

<div class="space-y-4">
  <div class="flex items-center justify-between gap-4 flex-wrap">
    <div>
      <h2 class="text-xl font-bold text-gray-900">Attendance</h2>
      <p class="text-sm text-gray-500">
        {sheet.length}
        {personType}{sheet.length !== 1 ? "s" : ""} · {selectedDate}
      </p>
    </div>
    {#if canEdit && sheet.length > 0}
      <Button onclick={saveAttendance} loading={saving}>Save Attendance</Button>
    {/if}
  </div>

  <!-- Controls -->
  <div class="flex items-center gap-4 flex-wrap">
    <div class="flex items-center gap-1">
      <button
        onclick={() => { const d = new Date(selectedDate); d.setDate(d.getDate() - 1); selectedDate = d.toISOString().slice(0, 10); }}
        class="px-2.5 py-2 border border-gray-300 rounded-l-lg text-sm text-gray-600 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-amber-500"
        title="Previous day"
      >←</button>
      <input
        type="date"
        bind:value={selectedDate}
        class="px-3 py-2 border-y border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
      />
      <button
        onclick={() => selectedDate = todayISO()}
        class="px-2.5 py-2 border border-gray-300 text-sm text-gray-600 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-amber-500 {selectedDate === todayISO() ? 'bg-amber-50 text-amber-700 border-amber-300' : ''}"
        title="Today"
      >Today</button>
      <button
        onclick={() => { const d = new Date(selectedDate); d.setDate(d.getDate() + 1); selectedDate = d.toISOString().slice(0, 10); }}
        class="px-2.5 py-2 border border-gray-300 rounded-r-lg text-sm text-gray-600 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-amber-500"
        title="Next day"
      >→</button>
    </div>
    <div class="flex rounded-lg border border-gray-300 overflow-hidden text-sm">
      <button
        onclick={() => (personType = "employee")}
        class="px-4 py-2 transition-colors {personType === 'employee'
          ? 'bg-amber-600 text-white font-medium'
          : 'bg-white text-gray-600 hover:bg-gray-50'}">Employees</button
      >
      <button
        onclick={() => (personType = "labourer")}
        class="px-4 py-2 border-l border-gray-300 transition-colors {personType ===
        'labourer'
          ? 'bg-amber-600 text-white font-medium'
          : 'bg-white text-gray-600 hover:bg-gray-50'}">Labourers</button
      >
    </div>
    {#if canEdit && sheet.length > 0}
      <div class="flex gap-2 text-xs">
        <button
          onclick={() => markAll("present")}
          class="px-3 py-1.5 bg-green-50 text-green-700 border border-green-200 rounded-md hover:bg-green-100"
          >All Present</button
        >
        <button
          onclick={() => markAll("absent")}
          class="px-3 py-1.5 bg-red-50 text-red-700 border border-red-200 rounded-md hover:bg-red-100"
          >All Absent</button
        >
      </div>
    {/if}
  </div>

  <!-- Summary chips -->
  {#if sheet.length > 0}
    <div class="flex gap-3 text-xs flex-wrap">
      <span
        class="px-3 py-1 bg-green-100 text-green-700 rounded-full font-medium"
        >Present: {countByStatus("present")}</span
      >
      <span class="px-3 py-1 bg-red-100 text-red-700 rounded-full font-medium"
        >Absent: {countByStatus("absent")}</span
      >
      <span
        class="px-3 py-1 bg-yellow-100 text-yellow-700 rounded-full font-medium"
        >Half Day: {countByStatus("half_day")}</span
      >
      <span class="px-3 py-1 bg-blue-100 text-blue-700 rounded-full font-medium"
        >Leave: {countByStatus("leave")}</span
      >
      <span class="px-3 py-1 bg-gray-100 text-gray-500 rounded-full"
        >Unmarked: {countByStatus("")}</span
      >
      {#if totalSavedCost > 0}
        <span
          class="px-3 py-1 bg-amber-100 text-amber-800 rounded-full font-medium"
          >Cost: {fmtCost(totalSavedCost)}</span
        >
      {/if}
    </div>
  {/if}

  {#if loading}
    <div class="flex justify-center py-16"><Spinner /></div>
  {:else if sheet.length === 0}
    <EmptyState
      title="No {personType}s found"
      description="Add active {personType}s first to mark attendance."
    />
  {:else}
    <div
      class="bg-white rounded-xl border border-gray-200 overflow-hidden overflow-x-auto"
    >
      <table class="w-full text-sm min-w-[700px]">
        <thead class="bg-gray-50 border-b border-gray-200">
          <tr>
            <th class="text-left px-4 py-3 font-medium text-gray-600">Name</th>
            <th class="text-left px-4 py-3 font-medium text-gray-600">Code</th>
            <th class="text-left px-4 py-3 font-medium text-gray-600">Status</th
            >
            <th class="text-left px-4 py-3 font-medium text-gray-600"
              >Check In</th
            >
            <th class="text-left px-4 py-3 font-medium text-gray-600"
              >Check Out</th
            >
            {#if personType === "labourer"}
              <th class="text-left px-4 py-3 font-medium text-gray-600"
                >OT Hrs</th
              >
            {/if}
            {#if canEdit}
              <th class="text-left px-4 py-3 font-medium text-gray-600"
                >Remarks</th
              >
            {/if}
            <th class="text-right px-4 py-3 font-medium text-gray-600"
              >Cost (₹)</th
            >
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-100">
          {#each sheet as row, i (row.person_id)}
            <tr class="hover:bg-gray-50">
              <td class="px-4 py-2.5">
                <div class="flex items-center gap-2">
                  <div
                    class="w-7 h-7 bg-amber-100 rounded-full flex items-center justify-center shrink-0"
                  >
                    <span class="text-amber-700 text-xs font-semibold"
                      >{row.person_name.charAt(0).toUpperCase()}</span
                    >
                  </div>
                  <span class="font-medium text-gray-900"
                    >{row.person_name}</span
                  >
                </div>
              </td>
              <td class="px-4 py-2.5 text-xs text-gray-400 font-mono"
                >{row.person_code}</td
              >
              <td class="px-4 py-2.5">
                {#if canEdit}
                  <select
                    bind:value={sheet[i]._status}
                    class="px-2 py-1 border border-gray-200 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-amber-500 {sheet[
                      i
                    ]._status
                      ? STATUS_COLORS[sheet[i]._status]
                      : 'text-gray-400'}"
                  >
                    {#each STATUS_OPTIONS as opt}
                      <option value={opt.value}>{opt.label}</option>
                    {/each}
                  </select>
                {:else if row.status}
                  <span
                    class="px-2 py-0.5 text-xs rounded-full {STATUS_COLORS[
                      row.status
                    ] || ''}">{row.status}</span
                  >
                {:else}
                  <span class="text-gray-400 text-xs">—</span>
                {/if}
              </td>
              <td class="px-4 py-2.5">
                {#if canEdit}
                  <input
                    type="time"
                    bind:value={sheet[i]._check_in}
                    class="px-2 py-1 border border-gray-200 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-amber-500 w-28"
                  />
                {:else}
                  <span class="text-gray-700 text-xs font-mono"
                    >{row.check_in || "—"}</span
                  >
                {/if}
              </td>
              <td class="px-4 py-2.5">
                {#if canEdit}
                  <input
                    type="time"
                    bind:value={sheet[i]._check_out}
                    class="px-2 py-1 border border-gray-200 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-amber-500 w-28"
                  />
                {:else}
                  <span class="text-gray-700 text-xs font-mono"
                    >{row.check_out || "—"}</span
                  >
                {/if}
              </td>
              {#if personType === "labourer"}
                <td class="px-4 py-2.5">
                  {#if canEdit}
                    <input
                      type="number"
                      bind:value={sheet[i]._overtime_hours}
                      min="0"
                      step="0.5"
                      placeholder="0"
                      class="w-20 px-2 py-1 border border-gray-200 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-amber-500"
                    />
                  {:else}
                    <span class="text-gray-700 text-xs"
                      >{row.overtime_hours ?? "—"}</span
                    >
                  {/if}
                </td>
              {/if}
              {#if canEdit}
                <td class="px-4 py-2.5">
                  <input
                    type="text"
                    bind:value={sheet[i]._remarks}
                    placeholder="Optional note"
                    class="w-full px-2 py-1 border border-gray-200 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-amber-500"
                  />
                </td>
              {/if}
              <td class="px-4 py-2.5 text-right">
                {#if canEdit}
                  <input
                    type="number"
                    bind:value={sheet[i]._computed_cost}
                    min="0"
                    step="0.01"
                    placeholder="auto"
                    class="w-24 px-2 py-1 border border-gray-200 rounded-md text-xs text-right focus:outline-none focus:ring-1 focus:ring-amber-500"
                  />
                {:else if row.computed_cost != null}
                  <span class="text-xs font-medium text-gray-700"
                    >{fmtCost(row.computed_cost)}</span
                  >
                {:else}
                  <span class="text-xs text-gray-300">—</span>
                {/if}
              </td>
            </tr>
          {/each}
          {#if totalSavedCost > 0}
            <tr class="bg-amber-50 border-t-2 border-amber-200">
              <td
                colspan={personType === "labourer"
                  ? canEdit
                    ? 7
                    : 6
                  : canEdit
                    ? 6
                    : 5}
                class="px-4 py-2.5 text-xs font-semibold text-amber-800 text-right"
                >Day Total</td
              >
              <td
                class="px-4 py-2.5 text-right text-sm font-bold text-amber-900"
                >{fmtCost(totalSavedCost)}</td
              >
            </tr>
          {/if}
        </tbody>
      </table>
    </div>
    {#if canEdit}
      <div class="flex justify-end">
        <Button onclick={saveAttendance} loading={saving}
          >Save Attendance</Button
        >
      </div>
    {/if}
  {/if}
</div>
