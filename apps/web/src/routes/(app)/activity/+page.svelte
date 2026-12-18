<script lang="ts">
	import { Bell, Image } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import Avatar from '#lib/components/Avatar.svelte';
	import EmptyStateCard from '#lib/components/EmptyStateCard.svelte';
	import FollowBackButton from '#lib/components/FollowBackButton.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import { mediaUrl } from '#lib/media.ts';
	import {
		acceptFollowRequest,
		declineFollowRequest,
		getActivity,
		markActivityRead
	} from '#lib/nagi.remote.ts';
	import type { UserSummary } from '#lib/types.ts';
	import { displayName, formatDate } from '#lib/utils.ts';

	const data = $derived(await getActivity());
	let processing = $state<string | null>(null);
	let lastMarkedKey = '';

	const unreadLikeIds = $derived(data.recentLikes.filter((l) => !l.read).map((l) => l.id));
	const unreadFollowIds = $derived(data.recentFollows.filter((f) => !f.read).map((f) => f.id));
	const unreadKey = $derived([...unreadLikeIds, ...unreadFollowIds].join(','));

	// Mark unread items as read once seen, then refresh the nav badge.
	$effect(() => {
		if (!unreadKey || unreadKey === lastMarkedKey) return;
		lastMarkedKey = unreadKey;
		void markActivityRead({ likeIds: unreadLikeIds, followIds: unreadFollowIds }).catch((error) =>
			console.error('Failed to mark activity as read:', error)
		);
	});

	async function respond(followId: string, accept: boolean) {
		processing = followId;
		try {
			if (accept) await acceptFollowRequest(followId);
			else await declineFollowRequest(followId);
		} catch (error) {
			console.error('Failed to respond to follow request:', error);
		} finally {
			processing = null;
		}
	}

	type ActivityEntry =
		| { kind: 'request'; key: string; id: string; user: UserSummary; createdAt: Date }
		| { kind: 'follow'; key: string; id: string; user: UserSummary; createdAt: Date }
		| {
				kind: 'like';
				key: string;
				id: string;
				user: UserSummary;
				createdAt: Date;
				postId: string;
				thumbKey: string | undefined;
		  };

	const items = $derived<ActivityEntry[]>(
		[
			...data.pendingRequests.map((r) => ({
				kind: 'request' as const,
				key: `request-${r.id}`,
				id: r.id,
				user: r.user,
				createdAt: r.createdAt
			})),
			...data.recentFollows.map((f) => ({
				kind: 'follow' as const,
				key: `follow-${f.id}`,
				id: f.id,
				user: f.user,
				createdAt: f.createdAt
			})),
			...data.recentLikes.map((l) => ({
				kind: 'like' as const,
				key: `like-${l.id}`,
				id: l.id,
				user: l.user,
				createdAt: l.createdAt,
				postId: l.post.id,
				thumbKey: l.post.images[0]?.key
			}))
		].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
	);
</script>

<svelte:head>
	<title>Activity - Nagi</title>
</svelte:head>

<div class="pt-6">
	<h1 class="mb-6 text-xl font-semibold">Activity</h1>
	{#if items.length === 0}
		<EmptyStateCard
			title="No activity"
			description="When people interact with your account, you'll see it here"
		>
			{#snippet icon()}
				<Bell />
			{/snippet}
		</EmptyStateCard>
	{:else}
		<div class="space-y-3">
			{#each items as item (item.key)}
				{@const profileHref = resolve('/(app)/u/[username]', { username: item.user.username })}
				<div class="flex items-center gap-3 rounded-xl border bg-card p-4">
					<a href={profileHref}>
						<Avatar user={item.user} class="h-11 w-11" />
					</a>
					<div class="min-w-0 flex-1">
						{#if item.kind === 'request'}
							<a href={profileHref} class="block truncate font-medium hover:underline">
								{displayName(item.user)}
							</a>
						{:else}
							<p class="text-sm">
								<a href={profileHref} class="font-medium hover:underline">
									{displayName(item.user)}
								</a>
								{item.kind === 'follow' ? 'started following you' : 'liked your post'}
							</p>
						{/if}
						<p class="truncate text-xs text-muted-foreground">
							{#if item.kind === 'request' && item.user.name}
								@{item.user.username} &middot;
							{/if}
							{formatDate(item.createdAt, { month: 'short', day: 'numeric' })}
						</p>
					</div>

					{#if item.kind === 'request'}
						<div class="flex shrink-0 gap-2">
							<Button
								size="sm"
								onclick={() => respond(item.id, true)}
								disabled={processing === item.id}
							>
								Accept
							</Button>
							<Button
								size="sm"
								variant="outline"
								onclick={() => respond(item.id, false)}
								disabled={processing === item.id}
							>
								Decline
							</Button>
						</div>
					{:else if item.kind === 'follow'}
						<FollowBackButton
							userId={item.user.id}
							followingIds={data.followingIds}
							pendingFollowingIds={data.pendingFollowingIds}
						/>
					{:else}
						<a
							href={resolve('/(app)/post/[id]', { id: item.postId })}
							class="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded bg-muted"
						>
							{#if item.thumbKey}
								<img
									src={mediaUrl(item.thumbKey, 'thumb')}
									alt="Post"
									class="h-full w-full object-cover"
								/>
							{:else}
								<Image class="h-5 w-5 text-muted-foreground" />
							{/if}
						</a>
					{/if}
				</div>
			{/each}
		</div>
	{/if}
</div>
