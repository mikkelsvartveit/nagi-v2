<script lang="ts">
	import type { Snippet } from 'svelte';
	import { resolve } from '$app/paths';
	import Avatar from './Avatar.svelte';
	import type { UserSummary } from '#lib/types.ts';
	import { cn, displayName } from '#lib/utils.ts';

	let {
		user,
		class: className,
		avatarClass = 'h-10 w-10',
		trailing
	}: {
		user: UserSummary;
		class?: string;
		avatarClass?: string;
		trailing?: Snippet;
	} = $props();
</script>

<a
	href={resolve('/(app)/u/[username]', { username: user.username })}
	class={cn('flex min-w-0 items-center gap-3', className)}
>
	<Avatar {user} class={avatarClass} />
	<div class="min-w-0 flex-1">
		<p class="truncate font-medium">{displayName(user)}</p>
		{#if user.name}
			<p class="truncate text-sm text-muted-foreground">@{user.username}</p>
		{/if}
	</div>
	{@render trailing?.()}
</a>
