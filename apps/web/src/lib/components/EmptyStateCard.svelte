<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Image } from '@lucide/svelte';
	import { cn } from '#lib/utils.ts';

	let {
		title,
		description,
		class: className,
		icon
	}: {
		title: string;
		description: string;
		class?: string;
		icon?: Snippet;
	} = $props();
</script>

<div class={cn('rounded-xl border bg-card p-8 text-center', className)}>
	<div
		class="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-muted [&>svg]:h-6 [&>svg]:w-6 [&>svg]:text-muted-foreground"
	>
		{#if icon}
			{@render icon()}
		{:else}
			<Image />
		{/if}
	</div>
	<h2 class="font-medium">{title}</h2>
	<p class="mt-1 text-sm text-muted-foreground">{description}</p>
</div>
