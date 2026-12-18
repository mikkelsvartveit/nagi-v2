<script lang="ts">
	import { Lock } from '@lucide/svelte';
	import Avatar from '#lib/components/Avatar.svelte';
	import EmptyStateCard from '#lib/components/EmptyStateCard.svelte';
	import Post from '#lib/components/Post.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import { followUser, getProfile, requireViewer, unfollowUser } from '#lib/nagi.remote.ts';
	import { displayName } from '#lib/utils.ts';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();

	const viewer = $derived(await requireViewer());
	const profile = $derived(await getProfile(params.username));
	let loading = $state(false);

	async function toggleFollow() {
		if (!profile) return;
		loading = true;
		try {
			if (profile.follow) {
				await unfollowUser(profile.profileUser.id).updates(getProfile(params.username));
			} else {
				await followUser(profile.profileUser.id).updates(getProfile(params.username));
			}
		} catch (error) {
			console.error('Failed to update follow:', error);
		} finally {
			loading = false;
		}
	}
</script>

<svelte:head>
	<title>@{params.username} - Nagi</title>
</svelte:head>

{#if !profile}
	<div class="py-20 text-center">
		<h1 class="text-xl font-semibold">User not found</h1>
		<p class="mt-2 text-muted-foreground">The user you're looking for doesn't exist.</p>
	</div>
{:else}
	<div class="pt-10 text-center">
		<Avatar user={profile.profileUser} class="mx-auto mb-4 h-20 w-20" iconClass="h-10 w-10" />
		<h1 class="text-xl font-semibold">{displayName(profile.profileUser)}</h1>
		{#if profile.profileUser.name}
			<p class="mt-1 text-sm text-muted-foreground">@{profile.profileUser.username}</p>
		{/if}
		{#if profile.profileUser.bio}
			<p class="mx-auto mt-3 max-w-xs text-sm text-muted-foreground">{profile.profileUser.bio}</p>
		{/if}

		{#if profile.canViewPosts}
			<div class="mt-4">
				<p class="text-lg font-semibold">{profile.postCount}</p>
				<p class="text-sm text-muted-foreground">Posts</p>
			</div>
		{/if}

		{#if !profile.isOwnProfile}
			<div class="mt-4">
				<Button
					size="sm"
					variant={profile.follow ? 'secondary' : 'default'}
					onclick={toggleFollow}
					disabled={loading}
				>
					{!profile.follow ? 'Follow' : profile.follow.accepted ? 'Following' : 'Requested'}
				</Button>
			</div>
		{/if}
	</div>

	{#if !profile.canViewPosts}
		<EmptyStateCard
			class="mt-8"
			title="This account is private"
			description="Follow this account to see their posts"
		>
			{#snippet icon()}
				<Lock />
			{/snippet}
		</EmptyStateCard>
	{:else if profile.posts.length === 0}
		<EmptyStateCard
			class="mt-8"
			title="No posts yet"
			description="This user hasn't posted anything yet"
		/>
	{:else}
		<div class="mt-10 space-y-10">
			{#each profile.posts as post (post.id)}
				<Post {post} viewerId={viewer.id} />
			{/each}
		</div>
	{/if}
{/if}
