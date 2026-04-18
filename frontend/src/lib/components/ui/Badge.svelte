<script>
  let { variant = 'neutral', value = '', dot = false } = $props();

  const classes = {
    success: 'bg-emerald-50 text-emerald-700 ring-emerald-200/60',
    warning: 'bg-amber-50 text-amber-700 ring-amber-200/60',
    error:   'bg-red-50 text-red-700 ring-red-200/60',
    info:    'bg-sky-50 text-sky-700 ring-sky-200/60',
    neutral: 'bg-gray-100 text-gray-600 ring-gray-200/60',
    purple:  'bg-violet-50 text-violet-700 ring-violet-200/60',
  };

  const dotColors = {
    success: 'bg-emerald-500',
    warning: 'bg-amber-500',
    error:   'bg-red-500',
    info:    'bg-sky-500',
    neutral: 'bg-gray-400',
    purple:  'bg-violet-500',
  };
</script>

<span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium ring-1 {classes[variant] || classes.neutral}">
  {#if dot}
    <span class="w-1.5 h-1.5 rounded-full shrink-0 {dotColors[variant] || dotColors.neutral}"></span>
  {/if}
  {value}
</span>
