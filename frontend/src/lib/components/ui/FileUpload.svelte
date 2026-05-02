<script>
  import api from '$lib/api.js';
  import { toast } from '$lib/stores/toast.js';
  import Spinner from './Spinner.svelte';

  let {
    label = 'Document',
    viewLink = null,
    uploadUrl = '',
    accept = '.pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx',
    onuploaded = () => {},
    disabled = false,
  } = $props();

  let uploading = $state(false);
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

  {#if viewLink}
    <a
      href={viewLink}
      target="_blank"
      rel="noopener noreferrer"
      class="inline-flex items-center gap-1.5 text-sm text-amber-700 hover:text-amber-800 underline"
    >
      <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
          d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
      </svg>
      View current file
    </a>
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
      <p class="text-xs text-gray-500">{viewLink ? 'Replace file' : 'Click or drag to upload'}</p>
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
