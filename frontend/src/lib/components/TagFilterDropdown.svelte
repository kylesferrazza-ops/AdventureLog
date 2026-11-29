<script lang="ts">
	import { onMount } from 'svelte';
	import { t } from 'svelte-i18n';
	import { parseTagList } from '#lib/tags.js';

	interface Props {
		/** Selected tags, comma-separated. */
		tags: string;
		onchange?: (tags: string) => void;
	}

	let { tags = $bindable(), onchange }: Props = $props();
	let available: string[] = $state([]);

	let selected = $derived(parseTagList(tags));
	// A tag in the URL that no place uses any more stays listed, so it can be cleared.
	let options = $derived(
		[...new Set([...available, ...selected])].sort((a, b) =>
			a.localeCompare(b, undefined, { sensitivity: 'base' })
		)
	);

	onMount(async () => {
		try {
			const res = await fetch('/api/tags/');
			const data = await res.json();
			available = Array.isArray(data) ? data.filter((tag) => typeof tag === 'string') : [];
		} catch (err) {
			console.error('Failed to load tags:', err);
			available = [];
		}
	});

	function update(next: string[]) {
		tags = next.join(',');
		onchange?.(tags);
	}

	function toggle(tag: string) {
		update(selected.includes(tag) ? selected.filter((item) => item !== tag) : [...selected, tag]);
	}
</script>

{#if options.length === 0}
	<p class="text-sm text-base-content/60 text-center py-2">
		{$t('adventures.no_tags_found')}
	</p>
{:else}
	<div>
		{#if selected.length > 0}
			<div class="flex justify-end mb-2">
				<button
					type="button"
					class="btn btn-ghost btn-xs h-auto min-h-0 px-2"
					onclick={() => update([])}
				>
					{$t('adventures.clear')}
				</button>
			</div>
		{/if}
		<div class="max-h-40 overflow-y-auto flex flex-col -mx-1 px-1">
			{#each options as tag (tag)}
				<label class="filter-option">
					<input
						type="checkbox"
						class="checkbox checkbox-primary"
						value={tag}
						checked={selected.includes(tag)}
						onchange={() => toggle(tag)}
					/>
					<span class="text-sm leading-snug min-w-0 break-words">{tag}</span>
				</label>
			{/each}
		</div>
	</div>
{/if}
