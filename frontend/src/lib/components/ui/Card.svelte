<script>
  let { title = '', description = '', class: cls = '', padded = true, children, actions } = $props();
</script>

<div class="bg-white rounded-xl border border-gray-200 shadow-sm {cls}">
  {#if title}
    <div class="flex items-center justify-between px-5 py-3.5 border-b border-gray-100">
      <div>
        <h3 class="text-[13px] font-semibold text-gray-800 leading-snug">{title}</h3>
        {#if description}
          <p class="text-xs text-gray-400 mt-0.5">{description}</p>
        {/if}
      </div>
      {#if actions}
        <div class="flex items-center gap-2 shrink-0">
          {@render actions?.()}
        </div>
      {/if}
    </div>
  {/if}
  <div class={padded ? 'p-5' : ''}>
    {@render children?.()}
  </div>
</div>
