<script lang="ts">
	import type { HTMLInputAttributes } from 'svelte/elements';
	import { cn } from '#lib/utils.ts';

	type Props = Omit<HTMLInputAttributes, 'value' | 'class'> & {
		value?: string;
		class?: string;
	};

	let { value = $bindable(''), class: className, ...rest }: Props = $props();
</script>

<input
	bind:value
	class={cn(
		'flex h-10 w-full min-w-0 rounded-md border border-input bg-background px-3 py-2 text-base shadow-xs transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive md:text-sm',
		className
	)}
	{...rest}
/>
