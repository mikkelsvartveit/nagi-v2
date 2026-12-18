<script lang="ts">
	import type { Snippet } from 'svelte';
	import './layout.css';

	let { children }: { children: Snippet } = $props();
</script>

<svelte:head>
	<title>Nagi</title>
</svelte:head>

<!-- Invisible strip that makes iOS fill the status bar solid instead of blurring the page under it -->
<div
	aria-hidden="true"
	class="pointer-events-none fixed inset-x-0 top-0 z-[2147483647] h-[11px] bg-background bg-clip-text"
></div>
<div class="min-h-dvh bg-background">
	{@render children()}
</div>
