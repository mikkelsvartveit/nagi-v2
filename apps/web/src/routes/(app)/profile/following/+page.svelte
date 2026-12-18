<script lang="ts">
	import { Users } from '@lucide/svelte';
	import EmptyStateCard from '#lib/components/EmptyStateCard.svelte';
	import UserListItem from '#lib/components/UserListItem.svelte';
	import { getFollowing } from '#lib/nagi.remote.ts';

	const following = $derived(await getFollowing());
</script>

<svelte:head>
	<title>Following - Nagi</title>
</svelte:head>

<div class="py-6">
	<h1 class="mb-6 text-xl font-semibold">Following</h1>
	{#if following.length === 0}
		<EmptyStateCard
			title="Not following anyone yet"
			description="When you follow people, they'll appear here"
		>
			{#snippet icon()}
				<Users />
			{/snippet}
		</EmptyStateCard>
	{:else}
		<div class="space-y-2">
			{#each following as user (user.id)}
				<UserListItem {user} class="rounded-xl border bg-card p-4" />
			{/each}
		</div>
	{/if}
</div>
