<script lang="ts">
	import type { HTMLTextareaAttributes } from 'svelte/elements';
	import { cn } from '#lib/utils.ts';

	type Props = Omit<HTMLTextareaAttributes, 'value' | 'class'> & {
		value?: string;
		class?: string;
	};

	let { value = $bindable(''), class: className, ...rest }: Props = $props();
</script>

<textarea
	bind:value
	class={cn(
		'flex min-h-20 w-full rounded-md border border-input bg-background px-3 py-2 text-base shadow-xs transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive md:text-sm',
		className
	)}
	{...rest}></textarea>
