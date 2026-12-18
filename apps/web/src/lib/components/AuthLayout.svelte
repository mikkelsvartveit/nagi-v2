<script lang="ts">
	import type { Snippet } from 'svelte';
	import Logo from './Logo.svelte';

	let {
		title,
		subtitle,
		footer,
		children
	}: {
		title: string;
		subtitle: string;
		footer?: Snippet;
		children: Snippet;
	} = $props();
</script>

<div class="flex min-h-dvh flex-col items-center justify-center px-4 py-8">
	<div class="w-full max-w-sm">
		<div class="mb-8 text-center">
			<Logo />
			<h1 class="text-2xl font-bold tracking-tight">{title}</h1>
			<p class="mt-1 text-sm text-muted-foreground">{subtitle}</p>
		</div>
		<div class="rounded-xl border bg-card p-6 text-card-foreground shadow-xs">
			{@render children()}
		</div>
		{#if footer}
			<p class="mt-6 text-center text-sm text-muted-foreground">
				{@render footer()}
			</p>
		{/if}
	</div>
</div>
