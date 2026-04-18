<script>
  import { goto } from '$app/navigation';
  import { onMount } from 'svelte';
  import { authStore } from '$lib/stores/auth.js';

  onMount(() => {
    if (authStore.isLoggedIn()) {
      goto('/dashboard');
    } else {
      goto('/login');
    }
  });
</script>
