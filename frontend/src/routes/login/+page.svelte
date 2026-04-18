<script>
  import { goto } from "$app/navigation";
  import { authStore } from "$lib/stores/auth.js";
  import api from "$lib/api.js";
  import { onMount } from "svelte";

  let email = $state("");
  let password = $state("");
  let loading = $state(false);
  let error = $state("");
  let showPassword = $state(false);

  onMount(() => {
    if (authStore.isLoggedIn()) goto("/dashboard");
  });

  async function handleSubmit(e) {
    e.preventDefault();
    loading = true;
    error = "";
    try {
      const res = await api.post("/auth/login", { email, password });
      authStore.init(res.data.access_token, res.data.user);
      goto("/dashboard");
    } catch (err) {
      error = err?.error?.message || "Invalid credentials. Please try again.";
    } finally {
      loading = false;
    }
  }
</script>

<div class="min-h-screen bg-[#f8f9fb] flex items-center justify-center px-4">
  <!-- Background grid pattern -->
  <div class="absolute inset-0 bg-[linear-gradient(rgba(0,0,0,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(0,0,0,0.03)_1px,transparent_1px)] bg-[size:32px_32px] pointer-events-none"></div>

  <div class="relative w-full max-w-[380px]">
    <!-- Logo / brand -->
    <div class="text-center mb-8">
      <div class="inline-flex items-center justify-center w-14 h-14 bg-gradient-to-br from-amber-500 to-amber-700 rounded-2xl mb-4 shadow-xl shadow-amber-200">
        <svg class="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5"
            d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
        </svg>
      </div>
      <h1 class="text-[22px] font-bold text-gray-900 tracking-tight">Aggarwal Construction</h1>
      <p class="text-sm text-gray-500 mt-1">Internal management platform</p>
    </div>

    <!-- Card -->
    <div class="bg-white rounded-2xl shadow-sm border border-gray-200 p-7">
      <div class="mb-5">
        <h2 class="text-[15px] font-semibold text-gray-800">Sign in to continue</h2>
        <p class="text-xs text-gray-400 mt-0.5">Enter your credentials below</p>
      </div>

      <!-- Error -->
      {#if error}
        <div class="mb-4 flex items-start gap-2.5 p-3 bg-red-50 border border-red-200 rounded-lg">
          <svg class="w-4 h-4 text-red-500 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <p class="text-xs text-red-700 font-medium">{error}</p>
        </div>
      {/if}

      <form onsubmit={handleSubmit} class="space-y-4">
        <!-- Email -->
        <div>
          <label for="email" class="block text-xs font-semibold text-gray-600 mb-1.5 tracking-wide">Email</label>
          <input
            id="email"
            type="email"
            bind:value={email}
            required
            autocomplete="email"
            placeholder="you@company.com"
            class="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white placeholder:text-gray-400
                   focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 hover:border-gray-300 transition-colors"
          />
        </div>

        <!-- Password -->
        <div>
          <label for="password" class="block text-xs font-semibold text-gray-600 mb-1.5 tracking-wide">Password</label>
          <div class="relative">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              bind:value={password}
              required
              autocomplete="current-password"
              placeholder="••••••••"
              class="w-full px-3 py-2 pr-10 text-sm border border-gray-200 rounded-lg bg-white placeholder:text-gray-400
                     focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 hover:border-gray-300 transition-colors"
            />
            <button
              type="button"
              onclick={() => showPassword = !showPassword}
              class="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
              tabindex="-1"
            >
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                {#if showPassword}
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                {:else}
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                {/if}
              </svg>
            </button>
          </div>
        </div>

        <!-- Submit -->
        <button
          type="submit"
          disabled={loading}
          class="w-full flex items-center justify-center gap-2 py-2.5 mt-1
                 bg-amber-600 hover:bg-amber-700 active:bg-amber-800
                 disabled:opacity-60 disabled:cursor-not-allowed
                 text-white text-sm font-semibold rounded-lg shadow-sm shadow-amber-200 transition-colors"
        >
          {#if loading}
            <svg class="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
              <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
              <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            Signing in…
          {:else}
            Sign in
          {/if}
        </button>
      </form>
    </div>

    <p class="text-center text-[11px] text-gray-400 mt-5">
      Aggarwal Construction &copy; {new Date().getFullYear()} · Internal use only
    </p>
  </div>
</div>
