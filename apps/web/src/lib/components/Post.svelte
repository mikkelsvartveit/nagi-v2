<script lang="ts">
	import { AlertDialog, DropdownMenu } from 'bits-ui';
	import {
		ChevronLeft,
		ChevronRight,
		EllipsisVertical,
		Heart,
		Share,
		Trash2
	} from '@lucide/svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import Avatar from './Avatar.svelte';
	import SharePostDialog from './SharePostDialog.svelte';
	import Button from './ui/Button.svelte';
	import { mediaUrl } from '#lib/media.ts';
	import { deletePost, enableSharing, getProfile, setLike } from '#lib/nagi.remote.ts';
	import type { PostView } from '#lib/types.ts';
	import { cn, formatDate } from '#lib/utils.ts';

	/** Without a viewer, the post renders read-only for a public share link. */
	let { post, viewerId }: { post: PostView; viewerId?: string } = $props();

	const isOwner = $derived(post.user.id === viewerId);

	let shareOpen = $state(false);
	let shareToken = $derived(post.shareToken);
	let shareError = $state('');
	let creatingShare = $state(false);

	let liked = $derived(post.liked);
	let likeLoading = $state(false);
	let showHeart = $state(false);

	let currentIndex = $state(0);
	let settledIndex = $state(0);
	let statusMessage = $state('');
	let carouselEl: HTMLDivElement | undefined = $state();
	let prevBtnEl: HTMLButtonElement | undefined = $state();
	let nextBtnEl: HTMLButtonElement | undefined = $state();
	let scrollRaf = 0;
	let settleTimer: ReturnType<typeof setTimeout> | undefined;

	let deleteOpen = $state(false);
	let deleting = $state(false);

	// Size the carousel to the tallest image up front so nothing shifts as images load.
	const tallestRatio = $derived(
		Math.max(...post.images.map((i) => (i.width ? i.height / i.width : 1)))
	);

	async function toggleLike() {
		if (likeLoading) return;
		const next = !liked;
		likeLoading = true;
		liked = next;
		try {
			await setLike({ postId: post.id, liked: next });
		} catch (error) {
			console.error('Failed to toggle like:', error);
			liked = !next;
		} finally {
			likeLoading = false;
		}
	}

	function handleDoubleClick() {
		if (!viewerId) return;
		if (!liked) void toggleLike();
		showHeart = true;
		setTimeout(() => {
			showHeart = false;
		}, 800);
	}

	async function handleDelete() {
		deleting = true;
		try {
			await deletePost(post.id).updates(getProfile(post.user.username));
			deleteOpen = false;
			if (page.url.pathname.startsWith('/post/')) {
				await goto(resolve('/(app)/profile'));
			}
		} catch (error) {
			console.error('Failed to delete post:', error);
		} finally {
			deleting = false;
		}
	}

	async function openShare() {
		shareOpen = true;
		if (shareToken || creatingShare) return;
		shareError = '';
		creatingShare = true;
		try {
			shareToken = await enableSharing(post.id);
		} catch {
			shareError = "The link couldn't be created. Close this and try again.";
		} finally {
			creatingShare = false;
		}
	}

	function computeNearestIndex() {
		if (!carouselEl || !carouselEl.clientWidth) return 0;
		return Math.min(
			post.images.length - 1,
			Math.max(0, Math.round(carouselEl.scrollLeft / carouselEl.clientWidth))
		);
	}

	function handleScroll() {
		if (!scrollRaf) {
			scrollRaf = requestAnimationFrame(() => {
				scrollRaf = 0;
				const idx = computeNearestIndex();
				if (idx !== currentIndex) currentIndex = idx;
			});
		}
		if (!('onscrollend' in window)) {
			clearTimeout(settleTimer);
			settleTimer = setTimeout(handleScrollEnd, 140);
		}
	}

	function handleScrollEnd() {
		const idx = computeNearestIndex();
		currentIndex = idx;
		if (idx !== settledIndex) {
			settledIndex = idx;
			statusMessage = `Photo ${idx + 1} of ${post.images.length}`;
		}
	}

	function scrollToIndex(index: number) {
		if (!carouselEl) return;
		const clamped = Math.min(post.images.length - 1, Math.max(0, index));
		const activeEl = document.activeElement;
		const prefersReduced =
			typeof window !== 'undefined' &&
			window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		currentIndex = clamped;
		carouselEl.scrollTo({
			left: clamped * carouselEl.clientWidth,
			behavior: prefersReduced ? 'auto' : 'smooth'
		});
		// Redirect focus to the opposite arrow if the clicked arrow will disappear at an end.
		if (clamped === 0 && activeEl === prevBtnEl) {
			queueMicrotask(() => nextBtnEl?.focus());
		} else if (clamped === post.images.length - 1 && activeEl === nextBtnEl) {
			queueMicrotask(() => prevBtnEl?.focus());
		}
	}

	const arrowClass =
		'pointer-events-auto absolute top-1/2 hidden -translate-y-1/2 touch-manipulation rounded-full bg-black/55 p-2 text-white opacity-0 transition-opacity group-hover/carousel:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-white hover:bg-black/75 outline-none [@media(hover:hover)]:block';
</script>

<article class="space-y-3 pt-4">
	<div class="flex items-center gap-3">
		<Avatar user={post.user} class="h-9 w-9" iconClass="h-4 w-4" />
		<div class="min-w-0 flex-1">
			{#if viewerId}
				<a
					href={resolve('/(app)/u/[username]', { username: post.user.username })}
					class="block truncate text-sm font-semibold hover:underline"
				>
					{post.user.username}
				</a>
			{:else}
				<p class="truncate text-sm font-semibold">{post.user.username}</p>
			{/if}
			{#if post.location}
				<p class="truncate text-xs text-muted-foreground">{post.location}</p>
			{/if}
		</div>

		{#if isOwner}
			<DropdownMenu.Root>
				<DropdownMenu.Trigger
					class="rounded-md p-1.5 text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
					aria-label="Post options"
				>
					<EllipsisVertical class="h-5 w-5" />
				</DropdownMenu.Trigger>
				<DropdownMenu.Portal>
					<DropdownMenu.Content
						align="end"
						sideOffset={4}
						class="z-50 min-w-40 rounded-md border bg-popover p-1 text-popover-foreground shadow-md outline-none"
					>
						<DropdownMenu.Item
							onSelect={() => {
								deleteOpen = true;
							}}
							class="flex cursor-pointer items-center gap-2 rounded-sm px-2.5 py-2 text-sm text-destructive outline-none select-none data-[highlighted]:bg-destructive/10"
						>
							<Trash2 class="h-4 w-4" />
							Delete post
						</DropdownMenu.Item>
					</DropdownMenu.Content>
				</DropdownMenu.Portal>
			</DropdownMenu.Root>
		{/if}
	</div>

	<div
		class="group/carousel relative -mx-4 overflow-hidden"
		role="region"
		aria-roledescription="carousel"
		aria-label="Post photos"
	>
		{#if post.images.length > 1}
			<div class="pointer-events-none absolute inset-0 z-10">
				{#if currentIndex > 0}
					<button
						bind:this={prevBtnEl}
						type="button"
						onclick={() => scrollToIndex(currentIndex - 1)}
						aria-label="Previous photo"
						class={cn(arrowClass, 'left-2')}
					>
						<ChevronLeft class="h-5 w-5" />
					</button>
				{/if}
				{#if currentIndex < post.images.length - 1}
					<button
						bind:this={nextBtnEl}
						type="button"
						onclick={() => scrollToIndex(currentIndex + 1)}
						aria-label="Next photo"
						class={cn(arrowClass, 'right-2')}
					>
						<ChevronRight class="h-5 w-5" />
					</button>
				{/if}
			</div>
		{/if}

		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<div
			bind:this={carouselEl}
			onscroll={handleScroll}
			onscrollend={handleScrollEnd}
			ondblclick={handleDoubleClick}
			role="group"
			aria-label="Photos"
			tabindex={post.images.length > 1 ? 0 : undefined}
			class="scrollbar-none flex touch-manipulation snap-x snap-mandatory overflow-x-auto overscroll-x-contain outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
			style:aspect-ratio="1 / {tallestRatio}"
		>
			{#each post.images as image, index (image.key)}
				<div
					role="group"
					aria-roledescription="slide"
					aria-label="{index + 1} of {post.images.length}"
					class="flex w-full shrink-0 snap-center items-center justify-center bg-muted"
				>
					<img
						src={mediaUrl(image.key)}
						width={image.width || undefined}
						height={image.height || undefined}
						alt={post.caption || `Post photo ${index + 1}`}
						class="max-h-full max-w-full object-contain select-none"
						draggable="false"
					/>
				</div>
			{/each}
		</div>

		{#if showHeart}
			<div
				class="pointer-events-none absolute inset-0 z-20 flex animate-heart-pop items-center justify-center"
				aria-hidden="true"
			>
				<Heart class="h-24 w-24 fill-white text-white drop-shadow-lg" />
			</div>
		{/if}

		{#if post.images.length > 1}
			<p class="sr-only" role="status" aria-live="polite">{statusMessage}</p>
			<nav
				aria-label="Choose a photo"
				class="absolute bottom-2 left-1/2 z-10 flex -translate-x-1/2 items-center gap-0.5 rounded-full bg-black/25 px-1.5 py-0.5 backdrop-blur-[2px]"
			>
				{#each post.images as image, index (image.key)}
					<button
						type="button"
						onclick={() => scrollToIndex(index)}
						aria-label="Go to photo {index + 1}"
						aria-current={index === currentIndex ? 'true' : undefined}
						class="flex h-6 min-w-6 cursor-pointer items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-white"
					>
						<span
							class={cn(
								'block h-1.5 rounded-full transition-all',
								index === currentIndex ? 'w-3.5 bg-white' : 'w-1.5 bg-white/55 hover:bg-white/80'
							)}
						></span>
					</button>
				{/each}
			</nav>
		{/if}
	</div>

	{#if viewerId}
		<div class="mb-2 flex items-center gap-3">
			<button
				type="button"
				onclick={toggleLike}
				class="group -ml-1 flex cursor-pointer items-center rounded-md px-1 py-0.5 transition-transform outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-90"
				aria-label={liked ? 'Unlike' : 'Like'}
				aria-pressed={liked}
				disabled={likeLoading}
			>
				<Heart
					class={cn(
						'h-6 w-6 transition-colors',
						liked
							? 'fill-red-500 text-red-500'
							: 'text-muted-foreground group-hover:text-foreground'
					)}
				/>
			</button>
			{#if isOwner}
				<button
					type="button"
					onclick={openShare}
					class="cursor-pointer rounded-md px-1 py-0.5 text-muted-foreground transition-transform outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring active:scale-90"
					aria-label="Share post"
				>
					<Share class="h-6 w-6" />
				</button>
			{/if}
		</div>
	{/if}

	<div class="space-y-1">
		{#if post.caption}
			<p class="whitespace-pre-line">{post.caption}</p>
		{/if}
		<p class="text-xs text-muted-foreground">
			{formatDate(post.createdAt, { year: 'numeric', month: 'long', day: 'numeric' })}
		</p>
	</div>

	{#if isOwner}
		<SharePostDialog {post} bind:open={shareOpen} bind:token={shareToken} bind:error={shareError} />

		<AlertDialog.Root bind:open={deleteOpen}>
			<AlertDialog.Portal>
				<AlertDialog.Overlay class="fixed inset-0 z-50 bg-black/50" />
				<AlertDialog.Content
					class="fixed top-1/2 left-1/2 z-50 grid w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 gap-4 rounded-xl border bg-background p-6 shadow-lg outline-none"
				>
					<div class="flex flex-col gap-2 text-left">
						<AlertDialog.Title class="text-lg font-semibold">Delete post</AlertDialog.Title>
						<AlertDialog.Description class="text-sm text-muted-foreground">
							This will permanently delete this post and its images. This action cannot be undone.
						</AlertDialog.Description>
					</div>
					<div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
						<AlertDialog.Cancel disabled={deleting}>
							{#snippet child({ props })}
								<Button {...props} variant="outline" disabled={deleting}>Cancel</Button>
							{/snippet}
						</AlertDialog.Cancel>
						<Button variant="destructive" onclick={handleDelete} disabled={deleting}>
							{deleting ? 'Deleting...' : 'Delete'}
						</Button>
					</div>
				</AlertDialog.Content>
			</AlertDialog.Portal>
		</AlertDialog.Root>
	{/if}
</article>
