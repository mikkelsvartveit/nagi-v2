<script lang="ts">
	import EmptyStateCard from '#lib/components/EmptyStateCard.svelte';
	import Post from '#lib/components/Post.svelte';
	import { getFeed, requireViewer } from '#lib/nagi.remote.ts';

	const viewer = $derived(await requireViewer());
	const posts = $derived(await getFeed());
</script>

<svelte:head>
	<title>Nagi</title>
</svelte:head>

{#if posts.length === 0}
	<EmptyStateCard
		class="mt-6"
		title="Your feed is empty"
		description="Start following people to see their posts here"
	/>
{:else}
	<div class="space-y-8">
		{#each posts as post (post.id)}
			<Post {post} viewerId={viewer.id} />
		{/each}
	</div>
{/if}
