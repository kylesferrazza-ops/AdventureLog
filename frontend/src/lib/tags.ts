/** Tags from a comma-separated filter value, trimmed, without blanks or repeats. */
export function parseTagList(value: string | null | undefined): string[] {
	return [
		...new Set(
			(value || '')
				.split(',')
				.map((tag) => tag.trim())
				.filter(Boolean)
		)
	];
}

/** Whether a place has any of the selected tags; no selection matches every place. */
export function matchesAnyTag(tags: string[] | null | undefined, selected: string[]): boolean {
	if (selected.length === 0) return true;
	return (tags || []).some((tag) => selected.includes(tag));
}
