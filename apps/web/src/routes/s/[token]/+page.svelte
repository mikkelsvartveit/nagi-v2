<script lang="ts">
	import { Link2Off } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import EmptyStateCard from '#lib/components/EmptyStateCard.svelte';
	import Post from '#lib/components/Post.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import { SHARE_IMAGE } from '#lib/media.ts';
	import { formatDate } from '#lib/utils.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const truncate = (text: string, max: number) =>
		text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;

	const meta = $derived.by(() => {
		if (!data.post) return null;
		const { post, origin, token } = data;
		const { name, username } = post.user;
		const photos = post.images.length > 1 ? `${post.images.length} photos` : 'a photo';
		const title = `${name || `@${username}`} shared ${photos} with you`;
		const caption = post.caption.replace(/\s+/g, ' ');
		const date = formatDate(post.createdAt, { year: 'numeric', month: 'long', day: 'numeric' });
		const when = `${post.location ? `${post.location}, ` : ''}${date}`;
		const description = caption ? `“${truncate(caption, 120)}” – ${when}` : when;
		const image = `${origin}/og/${token}`;
		return {
			title,
			description,
			url: `${origin}/s/${token}`,
			image,
			alt: caption || `Photos by @${username}`
		};
	});
</script>

<svelte:head>
	<meta name="robots" content="noindex" />
	{#if meta}
		<title>{meta.title}</title>
		<meta name="description" content={meta.description} />
		<meta property="og:site_name" content="Nagi" />
		<meta property="og:type" content="article" />
		<meta property="og:url" content={meta.url} />
		<meta property="og:title" content={meta.title} />
		<meta property="og:description" content={meta.description} />
		<meta property="og:image" content={meta.image} />
		<meta property="og:image:secure_url" content={meta.image} />
		<meta property="og:image:type" content="image/jpeg" />
		<meta property="og:image:width" content={String(SHARE_IMAGE.width)} />
		<meta property="og:image:height" content={String(SHARE_IMAGE.height)} />
		<meta property="og:image:alt" content={meta.alt} />
		<meta name="twitter:card" content="summary_large_image" />
		<meta name="twitter:title" content={meta.title} />
		<meta name="twitter:description" content={meta.description} />
		<meta name="twitter:image" content={meta.image} />
	{:else}
		<title>Nagi</title>
	{/if}
</svelte:head>

<div class="mx-auto max-w-lg px-4 pb-12">
	<header class="flex h-14 items-center justify-between">
		<a href={resolve('/')} class="flex items-center gap-2 font-semibold tracking-tight">
			<img src="/favicon.svg" alt="" width="28" height="28" class="h-7 w-7" />
			Nagi
		</a>
		<a href={resolve('/login')} class="text-sm font-medium text-primary hover:underline">Sign in</a>
	</header>

	{#if data.post}
		<Post post={data.post} />
		<section class="mt-12 border-t pt-8 text-center">
			<img src="/favicon.svg" alt="" width="40" height="40" class="mx-auto mb-3 h-10 w-10" />
			<p class="font-medium">{data.post.user.username} shared this with you on Nagi</p>
			<p class="mx-auto mt-1 max-w-xs text-sm text-muted-foreground">
				A simple place to share photos with close friends.
			</p>
			<Button href={resolve('/register')} class="mt-5">Create an account</Button>
		</section>
	{:else}
		<EmptyStateCard
			class="mt-6"
			title="This link doesn't work anymore"
			description="The post was deleted, or its owner turned off the link."
		>
			{#snippet icon()}
				<Link2Off />
			{/snippet}
		</EmptyStateCard>
	{/if}
</div>
