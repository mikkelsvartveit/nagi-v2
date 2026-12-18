<script lang="ts">
	import { cn } from '#lib/utils.ts';

	let { size = 'md' }: { size?: 'md' | 'lg' } = $props();
	const px = $derived(size === 'lg' ? 80 : 64);
</script>

<img
	src="/favicon.svg"
	alt="Nagi logo"
	width={px}
	height={px}
	class={cn('mx-auto', size === 'lg' ? 'mb-6 h-20 w-20' : 'mb-4 h-16 w-16')}
/>
