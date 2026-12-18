<script lang="ts">
	import Button from './ui/Button.svelte';
	import { followUser } from '#lib/nagi.remote.ts';

	let {
		userId,
		followingIds,
		pendingFollowingIds
	}: {
		userId: string;
		followingIds: string[];
		pendingFollowingIds: string[];
	} = $props();

	let loading = $state(false);
	const isFollowing = $derived(followingIds.includes(userId));
	const isPending = $derived(pendingFollowingIds.includes(userId));

	async function handleClick(e: MouseEvent) {
		e.preventDefault();
		loading = true;
		try {
			await followUser(userId);
		} catch (error) {
			console.error('Failed to follow back:', error);
		} finally {
			loading = false;
		}
	}
</script>

{#if isFollowing}
	<span class="text-sm text-muted-foreground">Following</span>
{:else if isPending}
	<span class="text-sm text-muted-foreground">Requested</span>
{:else}
	<Button size="sm" onclick={handleClick} disabled={loading}>
		{loading ? 'Following...' : 'Follow back'}
	</Button>
{/if}
