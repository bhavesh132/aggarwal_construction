<script>
  let {
    id = '',
    label = '',
    type = 'text',
    value = $bindable(''),
    placeholder = '',
    required = false,
    disabled = false,
    readonly = false,
    error = '',
    hint = '',
    class: cls = '',
  } = $props();
</script>

<div class={cls}>
  {#if label}
    <label for={id} class="block text-xs font-semibold text-gray-600 mb-1.5 tracking-wide">
      {label}{#if required}<span class="text-red-400 ml-0.5">*</span>{/if}
    </label>
  {/if}
  <input
    {id}
    {type}
    {placeholder}
    {required}
    {disabled}
    {readonly}
    bind:value
    class="w-full px-3 py-2 text-sm rounded-lg border transition-colors bg-white
           placeholder:text-gray-400
           focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500
           disabled:bg-gray-50 disabled:text-gray-400 disabled:cursor-not-allowed
           read-only:bg-gray-50 read-only:cursor-default
           {error ? 'border-red-400 ring-1 ring-red-400/30' : 'border-gray-200 hover:border-gray-300'}"
  />
  {#if error}
    <p class="mt-1.5 text-xs text-red-600 flex items-center gap-1">
      <svg class="w-3 h-3 shrink-0" fill="currentColor" viewBox="0 0 20 20">
        <path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clip-rule="evenodd" />
      </svg>
      {error}
    </p>
  {:else if hint}
    <p class="mt-1.5 text-xs text-gray-400">{hint}</p>
  {/if}
</div>
