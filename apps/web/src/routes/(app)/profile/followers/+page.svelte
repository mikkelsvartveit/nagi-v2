<script lang="ts">
	import { Users } from '@lucide/svelte';
	import EmptyStateCard from '#lib/components/EmptyStateCard.svelte';
	import FollowBackButton from '#lib/components/FollowBackButton.svelte';
	import UserListItem from '#lib/components/UserListItem.svelte';
	import { getFollowers } from '#lib/nagi.remote.ts';

	const data = $derived(await getFollowers());
</script>

<svelte:head>
	<title>Followers - Nagi</title>
</svelte:head>

<div class="py-6">
	<h1 class="mb-6 text-xl font-semibold">Followers</h1>
	{#if data.followers.length === 0}
		<EmptyStateCard
			title="No followers yet"
			description="When people follow you, they'll appear here"
		>
			{#snippet icon()}
				<Users />
			{/snippet}
		</EmptyStateCard>
	{:else}
		<div class="space-y-2">
			{#each data.followers as user (user.id)}
				<div class="flex items-center justify-between gap-3 rounded-xl border bg-card p-4">
					<UserListItem {user} class="flex-1" />
					<FollowBackButton
						userId={user.id}
						followingIds={data.followingIds}
						pendingFollowingIds={data.pendingFollowingIds}
					/>
				</div>
			{/each}
		</div>
	{/if}
</div>
