<script lang="ts">
	import { Dialog } from 'bits-ui';
	import { Check, Copy, Share, X } from '@lucide/svelte';
	import { page } from '$app/state';
	import Button from './ui/Button.svelte';
	import { disableSharing, getPost, getProfile } from '#lib/nagi.remote.ts';
	import type { PostView } from '#lib/types.ts';

	let {
		post,
		open = $bindable(false),
		token = $bindable<string | null>(null),
		error = $bindable('')
	}: {
		post: PostView;
		open?: boolean;
		token?: string | null;
		error?: string;
	} = $props();

	let copied = $state(false);
	let disabling = $state(false);

	const url = $derived(token ? `${page.url.origin}/s/${token}` : '');
	const canShare = $derived(typeof navigator !== 'undefined' && !!navigator.share);

	async function copy() {
		if (!url) return;
		await navigator.clipboard.writeText(url);
		copied = true;
		setTimeout(() => {
			copied = false;
		}, 2000);
	}

	async function share() {
		if (!url) return;
		try {
			await navigator.share({ url });
		} catch {
			// Dismissed share sheet.
		}
	}

	async function turnOff() {
		disabling = true;
		error = '';
		try {
			await disableSharing(post.id).updates(getPost(post.id), getProfile(post.user.username));
			token = null;
			open = false;
		} catch {
			error = "The link couldn't be turned off. Try again.";
		} finally {
			disabling = false;
		}
	}
</script>

<Dialog.Root bind:open>
	<Dialog.Portal>
		<Dialog.Overlay class="fixed inset-0 z-50 bg-black/50" />
		<Dialog.Content
			class="fixed top-1/2 left-1/2 z-50 grid w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 grid-cols-[minmax(0,1fr)] gap-4 rounded-xl border bg-background p-6 shadow-lg outline-none"
		>
			<div class="flex flex-col gap-2 pr-6 text-left">
				<Dialog.Title class="text-lg leading-none font-semibold">Share post</Dialog.Title>
				<Dialog.Description class="text-sm text-muted-foreground">
					Anyone with the link can see this post, even without a Nagi account. It doesn't give
					access to your profile or other posts.
				</Dialog.Description>
			</div>

			<Dialog.Close
				aria-label="Close"
				class="absolute top-4 right-4 rounded-md p-1 text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
			>
				<X class="h-4 w-4" />
			</Dialog.Close>

			{#if error}
				<p role="alert" class="text-sm text-destructive">{error}</p>
			{:else}
				<div class="flex items-center gap-2 rounded-md bg-muted py-1 pr-1 pl-3">
					<span class="min-w-0 flex-1 truncate text-sm select-all" aria-live="polite">
						{url || 'Creating link…'}
					</span>
					<Button size="sm" variant="ghost" onclick={copy} disabled={!url}>
						{#if copied}
							<Check />
							Copied
						{:else}
							<Copy />
							Copy
						{/if}
					</Button>
				</div>
			{/if}

			<div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
				<Button
					variant="ghost"
					class="text-muted-foreground"
					onclick={turnOff}
					disabled={!token || disabling}
				>
					{disabling ? 'Turning off…' : 'Turn off link'}
				</Button>
				{#if canShare}
					<Button onclick={share} disabled={!url}>
						<Share />
						Share
					</Button>
				{/if}
			</div>
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
