<script lang="ts">
	import EmptyStateCard from '#lib/components/EmptyStateCard.svelte';
	import Post from '#lib/components/Post.svelte';
	import { getPost, requireViewer } from '#lib/nagi.remote.ts';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();

	const viewer = $derived(await requireViewer());
	const post = $derived(await getPost(params.id));
</script>

<svelte:head>
	<title>{post ? `@${post.user.username} - Nagi` : 'Post not found - Nagi'}</title>
</svelte:head>

{#if !post}
	<EmptyStateCard
		class="mt-6"
		title="Post not found"
		description="It may have been deleted, or the account is private"
	/>
{:else}
	<Post {post} viewerId={viewer.id} />
{/if}
