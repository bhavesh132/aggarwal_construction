<script>
  import { onMount, onDestroy } from 'svelte';
  import api from '$lib/api.js';
  import { user } from '$lib/stores/auth.js';
  import { toast } from '$lib/stores/toast.js';
  import { formatDate } from '$lib/utils/format.js';
  import Spinner from '$lib/components/ui/Spinner.svelte';

  let { entityType, entityId } = $props();

  let notes = $state([]);
  let loading = $state(true);
  let submitting = $state(false);
  let newContent = $state('');
  let isInternal = $state(true);
  let replyingTo = $state(null);
  let replyContent = $state('');
  let interval;

  async function loadNotes() {
    try {
      const res = await api.get(`/notes/${entityType}/${entityId}`);
      notes = res.data;
    } catch {
      // silently fail on poll
    } finally {
      loading = false;
    }
  }

  onMount(() => {
    loadNotes();
    interval = setInterval(loadNotes, 30_000);
  });

  onDestroy(() => clearInterval(interval));

  function topLevelNotes() {
    return notes.filter((n) => !n.parent_note_id);
  }

  function repliesTo(parentId) {
    return notes.filter((n) => n.parent_note_id === parentId);
  }

  async function submit(e) {
    e.preventDefault();
    if (!newContent.trim()) return;
    submitting = true;
    try {
      await api.post(`/notes/${entityType}/${entityId}`, {
        content: newContent.trim(),
        is_internal: isInternal,
      });
      newContent = '';
      await loadNotes();
    } catch (err) {
      toast.error(err?.error?.message || 'Failed to post note');
    } finally {
      submitting = false;
    }
  }

  async function submitReply(e, parentId) {
    e.preventDefault();
    if (!replyContent.trim()) return;
    submitting = true;
    try {
      await api.post(`/notes/${entityType}/${entityId}`, {
        content: replyContent.trim(),
        is_internal: true,
        parent_note_id: parentId,
      });
      replyContent = '';
      replyingTo = null;
      await loadNotes();
    } catch (err) {
      toast.error(err?.error?.message || 'Failed to post reply');
    } finally {
      submitting = false;
    }
  }

  async function deleteNote(id) {
    if (!confirm('Delete this note?')) return;
    try {
      await api.delete(`/notes/${id}`);
      notes = notes.filter((n) => n.id !== id);
    } catch (err) {
      toast.error(err?.error?.message || 'Failed to delete note');
    }
  }

  function initial(name) {
    return (name || 'U').charAt(0).toUpperCase();
  }
</script>

<div class="space-y-4">
  <h4 class="text-sm font-semibold text-gray-700">Notes & Comments</h4>

  {#if loading}
    <div class="flex justify-center py-6"><Spinner /></div>
  {:else if notes.length === 0}
    <p class="text-sm text-gray-400 text-center py-4">No notes yet. Be the first to add one.</p>
  {:else}
    <div class="space-y-3">
      {#each topLevelNotes() as note (note.id)}
        <div class="flex gap-3">
          <div class="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center text-xs font-semibold text-slate-600 shrink-0">
            {initial(note.author_name)}
          </div>
          <div class="flex-1 min-w-0">
            <div class="bg-gray-50 rounded-lg px-3 py-2.5">
              <div class="flex items-center justify-between mb-1 gap-2">
                <span class="text-xs font-medium text-gray-700">{note.author_name || 'Unknown'}</span>
                <div class="flex items-center gap-2">
                  {#if note.is_internal}
                    <span class="text-xs bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded">Internal</span>
                  {/if}
                  <span class="text-xs text-gray-400">{formatDate(note.created_at, 'dd MMM, HH:mm')}</span>
                </div>
              </div>
              <p class="text-sm text-gray-700 whitespace-pre-wrap break-words">{note.content}</p>
            </div>
            <div class="flex items-center gap-3 mt-1 px-1">
              <button
                onclick={() => { replyingTo = replyingTo === note.id ? null : note.id; replyContent = ''; }}
                class="text-xs text-gray-400 hover:text-amber-600"
              >
                Reply
              </button>
              {#if $user?.id === note.author_id || $user?.role === 'admin'}
                <button
                  onclick={() => deleteNote(note.id)}
                  class="text-xs text-gray-400 hover:text-red-500"
                >
                  Delete
                </button>
              {/if}
            </div>

            {#if repliesTo(note.id).length > 0}
              <div class="mt-2 ml-4 space-y-2 border-l-2 border-gray-200 pl-3">
                {#each repliesTo(note.id) as reply (reply.id)}
                  <div class="flex gap-2">
                    <div class="w-6 h-6 rounded-full bg-slate-200 flex items-center justify-center text-xs font-semibold text-slate-600 shrink-0">
                      {initial(reply.author_name)}
                    </div>
                    <div class="flex-1">
                      <div class="bg-gray-50 rounded-lg px-3 py-2">
                        <div class="flex items-center justify-between mb-0.5">
                          <span class="text-xs font-medium text-gray-700">{reply.author_name || 'Unknown'}</span>
                          <span class="text-xs text-gray-400">{formatDate(reply.created_at, 'dd MMM, HH:mm')}</span>
                        </div>
                        <p class="text-xs text-gray-700 whitespace-pre-wrap">{reply.content}</p>
                      </div>
                    </div>
                  </div>
                {/each}
              </div>
            {/if}

            {#if replyingTo === note.id}
              <form onsubmit={(e) => submitReply(e, note.id)} class="mt-2 ml-4">
                <textarea
                  bind:value={replyContent}
                  rows="2"
                  placeholder="Write a reply..."
                  class="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-amber-500"
                ></textarea>
                <div class="flex justify-end gap-2 mt-1">
                  <button
                    type="button"
                    onclick={() => { replyingTo = null; replyContent = ''; }}
                    class="text-xs text-gray-500 hover:text-gray-700 px-2 py-1"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting || !replyContent.trim()}
                    class="text-xs bg-amber-600 hover:bg-amber-700 text-white px-3 py-1 rounded-md disabled:opacity-50"
                  >
                    Reply
                  </button>
                </div>
              </form>
            {/if}
          </div>
        </div>
      {/each}
    </div>
  {/if}

  <form onsubmit={submit} class="mt-4 border-t border-gray-200 pt-4">
    <textarea
      bind:value={newContent}
      rows="3"
      placeholder="Add a note..."
      class="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg resize-y focus:outline-none focus:ring-2 focus:ring-amber-500"
    ></textarea>
    <div class="flex items-center justify-between mt-2">
      <label class="flex items-center gap-2 text-xs text-gray-600 cursor-pointer">
        <input type="checkbox" bind:checked={isInternal} class="rounded" />
        Internal only
      </label>
      <button
        type="submit"
        disabled={submitting || !newContent.trim()}
        class="px-4 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium rounded-lg disabled:opacity-50"
      >
        {submitting ? 'Posting...' : 'Post note'}
      </button>
    </div>
  </form>
</div>
