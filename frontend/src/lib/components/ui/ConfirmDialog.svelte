<script>
  import Modal from './Modal.svelte';
  import Button from './Button.svelte';

  let {
    open = $bindable(false),
    title = 'Confirm',
    message = 'Are you sure?',
    confirmLabel = 'Confirm',
    variant = 'danger',
    onconfirm,
    oncancel,
  } = $props();

  let loading = $state(false);

  async function handleConfirm() {
    loading = true;
    try {
      await onconfirm?.();
      open = false;
    } finally {
      loading = false;
    }
  }

  function handleCancel() {
    oncancel?.();
    open = false;
  }
</script>

<Modal bind:open {title} size="sm">
  <p class="text-sm text-gray-600">{message}</p>
  {#snippet footer()}
    <Button variant="secondary" onclick={handleCancel}>Cancel</Button>
    <Button {variant} {loading} onclick={handleConfirm}>{confirmLabel}</Button>
  {/snippet}
</Modal>
