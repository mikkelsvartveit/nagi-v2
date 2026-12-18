<script lang="ts">
	import { Progress as ProgressPrimitive } from 'bits-ui';
	import { cn } from '#lib/utils.ts';

	let {
		value = 0,
		max = 100,
		class: className
	}: {
		value?: number;
		max?: number;
		class?: string;
	} = $props();

	const percent = $derived(Math.min(100, Math.max(0, (value / max) * 100)));
</script>

<ProgressPrimitive.Root
	{value}
	{max}
	class={cn('relative h-2 w-full overflow-hidden rounded-full bg-secondary', className)}
>
	<div
		class="h-full bg-primary transition-[width] duration-150 ease-out"
		style:width="{percent}%"
	></div>
</ProgressPrimitive.Root>
