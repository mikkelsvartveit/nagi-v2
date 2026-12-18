<script lang="ts">
	import { User } from '@lucide/svelte';
	import { mediaUrl } from '#lib/media.ts';
	import { cn } from '#lib/utils.ts';

	let {
		user,
		class: className = 'h-10 w-10',
		iconClass = 'h-5 w-5'
	}: {
		user: { username: string; image: string | null };
		class?: string;
		iconClass?: string;
	} = $props();
</script>

<div
	class={cn(
		'flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted',
		className
	)}
>
	{#if user.image}
		<img src={mediaUrl(user.image)} alt={user.username} class="h-full w-full object-cover" />
	{:else}
		<User class={cn('text-muted-foreground', iconClass)} />
	{/if}
</div>
