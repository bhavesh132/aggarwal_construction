<script>
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { authStore } from '$lib/stores/auth.js';
  import { toasts } from '$lib/stores/toast.js';
  import api from '$lib/api.js';
  import Sidebar from '$lib/components/layout/Sidebar.svelte';
  import Topbar from '$lib/components/layout/Topbar.svelte';
  import Toast from '$lib/components/ui/Toast.svelte';
  import Spinner from '$lib/components/ui/Spinner.svelte';

  let { children } = $props();
  let ready = $state(false);

  onMount(async () => {
    if (!authStore.isLoggedIn()) {
      goto('/login');
      return;
    }
    try {
      const res = await api.get('/auth/me');
      authStore.setUser(res.data);
    } catch {
      authStore.logout();
      goto('/login');
      return;
    }
    ready = true;
  });
</script>

{#if !ready}
  <div class="min-h-screen flex items-center justify-center bg-surface">
    <div class="flex flex-col items-center gap-3">
      <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-amber-700 flex items-center justify-center shadow-lg shadow-amber-200">
        <svg class="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5" />
        </svg>
      </div>
      <Spinner size="sm" />
    </div>
  </div>
{:else}
  <div class="flex h-screen bg-surface overflow-hidden">
    <Sidebar />
    <div class="flex-1 flex flex-col min-w-0 bg-[#f8f9fb]">
      <Topbar />
      <main class="flex-1 overflow-y-auto px-6 py-5">
        {@render children()}
      </main>
    </div>
  </div>
{/if}

<!-- Toast stack -->
<div class="fixed top-4 right-4 z-50 flex flex-col gap-2 pointer-events-none">
  {#each $toasts as t (t.id)}
    <Toast {t} />
  {/each}
</div>
