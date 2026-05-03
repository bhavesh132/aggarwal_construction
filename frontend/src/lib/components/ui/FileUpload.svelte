<script>
  import api from '$lib/api.js';
  import { toast } from '$lib/stores/toast.js';
  import Spinner from './Spinner.svelte';

  let {
    label = 'Document',
    fileKey = null,        // R2 object key (the drive_file_id stored in DB)
    uploadUrl = '',
    accept = '.pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx',
    onuploaded = () => {},
    deleteUrl = null,      // e.g. /api/v1/bills/:id/file
    ondeleted = () => {},
    disabled = false,
  } = $props();

  let uploading = $state(false);
  let deleting = $state(false);
  let confirmDelete = $state(false);
  let fileInput = $state(null);

  async function handleFile(file) {
    if (!file || !uploadUrl) return;
    uploading = true;
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await api.post(uploadUrl, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success(`${label} uploaded`);
      onuploaded(res.data);
    } catch (err) {
      toast.error(err?.error?.message || `Failed to upload ${label}`);
    } finally {
      uploading = false;
    }
  }

  async function handleView() {
    if (!fileKey) return;
    try {
      const res = await api.get('/api/v1/files/download', { params: { key: fileKey } });
      window.open(res.data.url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      toast.error('Failed to generate download link');
    }
  }

  async function handleDelete() {
    if (!deleteUrl) return;
    deleting = true;
    confirmDelete = false;
    try {
      await api.delete(deleteUrl);
      toast.success(`${label} deleted`);
      ondeleted();
    } catch (err) {
      toast.error(err?.error?.message || `Failed to delete ${label}`);
    } finally {
      deleting = false;
    }
  }

  function onFileChange(e) {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    e.target.value = '';
  }

  function onDrop(e) {
    e.preventDefault();
    const file = e.dataTransfer?.files?.[0];
    if (file) handleFile(file);
  }
</script>

<div class="space-y-2">
  {#if label}
    <p class="text-xs font-semibold text-gray-600 tracking-wide">{label}</p>
  {/if}

  {#if fileKey}
    <div class="flex items-center gap-3">
      <button
        type="button"
        onclick={handleView}
        class="inline-flex items-center gap-1.5 text-sm text-amber-700 hover:text-amber-800 underline"
      >
        <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
            d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
        </svg>
        Download
      </button>

      {#if deleteUrl}
        {#if confirmDelete}
          <span class="text-xs text-gray-500">Delete?</span>
          <button type="button" onclick={handleDelete} disabled={deleting}
            class="text-xs text-red-600 hover:text-red-800 font-semibold disabled:opacity-50">
            {#if deleting}<Spinner size="sm" />{:else}Yes{/if}
          </button>
          <button type="button" onclick={() => confirmDelete = false}
            class="text-xs text-gray-400 hover:text-gray-600">
            Cancel
          </button>
        {:else}
          <button type="button" onclick={() => confirmDelete = true}
            class="text-gray-300 hover:text-red-500 transition-colors"
            title="Delete file">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        {/if}
      {/if}
    </div>
  {/if}

  <div
    class="border-2 border-dashed border-gray-200 rounded-lg p-4 text-center hover:border-amber-400 transition-colors {disabled ? 'opacity-50 pointer-events-none' : 'cursor-pointer'}"
    ondragover={(e) => e.preventDefault()}
    ondrop={onDrop}
    onclick={() => !uploading && fileInput?.click()}
    role="button"
    tabindex="0"
    onkeydown={(e) => e.key === 'Enter' && fileInput?.click()}
  >
    {#if uploading}
      <div class="flex justify-center py-2"><Spinner size="sm" /></div>
      <p class="text-xs text-gray-400 mt-1">Uploading...</p>
    {:else}
      <svg class="w-6 h-6 text-gray-300 mx-auto mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"
          d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
      </svg>
      <p class="text-xs text-gray-500">{fileKey ? 'Replace file' : 'Click or drag to upload'}</p>
      <p class="text-[10px] text-gray-400 mt-0.5">PDF, images, Word, Excel · max 20 MB</p>
    {/if}
  </div>

  <input
    bind:this={fileInput}
    type="file"
    {accept}
    class="hidden"
    onchange={onFileChange}
  />
</div>
