<script lang="ts">
	import { ArrowLeft, ArrowRight, ImagePlus, Loader2, X } from '@lucide/svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Button from '#lib/components/ui/Button.svelte';
	import Input from '#lib/components/ui/Input.svelte';
	import Progress from '#lib/components/ui/Progress.svelte';
	import Textarea from '#lib/components/ui/Textarea.svelte';
	import { getFeed, getMyProfile } from '#lib/nagi.remote.ts';

	const MAX_FILE_SIZE = 15 * 1024 * 1024;
	const MAX_IMAGES = 10;

	type Picked = { file: File; preview: string };

	let images = $state<Picked[]>([]);
	let caption = $state('');
	let location = $state('');
	let loading = $state(false);
	let progress = $state(0);
	let error = $state<string>();

	// Revoke any remaining preview URLs when leaving the page.
	$effect(() => {
		return () => {
			for (const img of images) URL.revokeObjectURL(img.preview);
		};
	});

	function uploadWithProgress(form: FormData, onProgress: (percent: number) => void) {
		return new Promise<void>((resolve, reject) => {
			const xhr = new XMLHttpRequest();
			xhr.upload.addEventListener('progress', (e) => {
				if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
			});
			xhr.addEventListener('load', () => {
				if (xhr.status >= 200 && xhr.status < 300) {
					resolve();
					return;
				}
				let message = 'Failed to create post. Please try again.';
				try {
					const parsed = JSON.parse(xhr.responseText) as { error?: string };
					if (parsed.error) message = parsed.error;
				} catch {
					// keep default
				}
				reject(new Error(message));
			});
			xhr.addEventListener('error', () =>
				reject(new Error('Upload failed. Check your connection.'))
			);
			xhr.open('POST', '/api/posts');
			xhr.send(form);
		});
	}

	function handleSelect(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const files = Array.from(input.files ?? []);
		input.value = '';
		if (files.length === 0) return;
		if (images.length + files.length > MAX_IMAGES) {
			error = `Maximum ${MAX_IMAGES} images allowed`;
			return;
		}
		const valid = files.filter((f) => f.type.startsWith('image/') && f.size <= MAX_FILE_SIZE);
		const invalid = files.length - valid.length;
		error = invalid > 0 ? `${invalid} file(s) invalid (must be images under 15MB)` : undefined;
		images = [...images, ...valid.map((file) => ({ file, preview: URL.createObjectURL(file) }))];
	}

	function remove(index: number) {
		URL.revokeObjectURL(images[index].preview);
		const next = images.filter((_, i) => i !== index);
		images = next;
		if (next.length === 0) error = undefined;
	}

	function move(index: number, direction: -1 | 1) {
		const target = index + direction;
		if (target < 0 || target >= images.length) return;
		const next = [...images];
		[next[index], next[target]] = [next[target], next[index]];
		images = next;
	}

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		if (images.length === 0) {
			error = 'At least one image is required';
			return;
		}

		const form = new FormData();
		form.append('caption', caption);
		form.append('location', location);
		for (const i of images) form.append('images', i.file);

		loading = true;
		progress = 0;
		error = undefined;
		try {
			await uploadWithProgress(form, (p) => {
				progress = p;
			});
			await Promise.all([getFeed().refresh(), getMyProfile().refresh()]);
			await goto(resolve('/(app)/home'));
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to create post. Please try again.';
		} finally {
			loading = false;
		}
	}

	const overlayButton =
		'flex cursor-pointer items-center justify-center rounded-full bg-black/55 text-white transition-colors hover:bg-black/75 disabled:cursor-not-allowed disabled:opacity-40';
</script>

<svelte:head>
	<title>Create post - Nagi</title>
</svelte:head>

<div class="pt-6">
	<h1 class="mb-6 text-xl font-semibold">Create post</h1>

	<form onsubmit={handleSubmit} class="space-y-6">
		<div class="space-y-2">
			<label for="images-input" class="block text-sm font-medium">Photos</label>

			{#if images.length > 0}
				<div class="scrollbar-none flex snap-x snap-mandatory gap-2 overflow-x-auto pb-2">
					{#each images as image, index (image.preview)}
						<div class="relative h-48 shrink-0 snap-start overflow-hidden rounded-lg">
							<img src={image.preview} alt="Preview {index + 1}" class="h-full w-auto" />
							{#if images.length > 1}
								<div class="absolute top-2 left-2 flex gap-2">
									<button
										type="button"
										onclick={() => move(index, -1)}
										class="{overlayButton} h-7 w-7"
										aria-label="Move image left"
										disabled={index === 0}
									>
										<ArrowLeft class="h-4 w-4" />
									</button>
									<button
										type="button"
										onclick={() => move(index, 1)}
										class="{overlayButton} h-7 w-7"
										aria-label="Move image right"
										disabled={index === images.length - 1}
									>
										<ArrowRight class="h-4 w-4" />
									</button>
								</div>
							{/if}
							<button
								type="button"
								onclick={() => remove(index)}
								class="{overlayButton} absolute top-2 right-2 h-6 w-6"
								aria-label="Remove image"
							>
								<X class="h-3.5 w-3.5" />
							</button>
							<div
								class="absolute bottom-2 left-2 rounded-full bg-black/55 px-2 py-0.5 text-xs text-white"
							>
								{index + 1}/{images.length}
							</div>
						</div>
					{/each}
				</div>
			{/if}

			{#if images.length < MAX_IMAGES}
				<label
					for="images-input"
					class="flex h-32 cursor-pointer flex-col items-center justify-center gap-2 rounded-md border border-dashed border-input bg-background transition-colors hover:bg-accent hover:text-accent-foreground"
				>
					<ImagePlus class="h-6 w-6 text-muted-foreground" />
					<span class="text-sm font-medium text-muted-foreground">Click to add photos</span>
					<span class="text-xs text-muted-foreground">
						{images.length}/{MAX_IMAGES} images
					</span>
				</label>
			{/if}
			<input
				id="images-input"
				type="file"
				accept="image/*"
				multiple
				class="sr-only"
				onchange={handleSelect}
			/>
			{#if error}
				<p role="alert" class="text-sm text-destructive">{error}</p>
			{/if}
		</div>

		<div class="space-y-2">
			<label for="caption" class="block text-sm font-medium">Caption</label>
			<Textarea
				id="caption"
				name="caption"
				bind:value={caption}
				placeholder="Write a caption..."
				rows={3}
			/>
		</div>

		<div class="space-y-2">
			<label for="location" class="block text-sm font-medium">Location</label>
			<Input id="location" name="location" bind:value={location} placeholder="Add location" />
		</div>

		{#if loading}
			<div class="space-y-2" role="status" aria-live="polite">
				<div class="flex items-center justify-between text-sm text-muted-foreground">
					<span>{progress < 100 ? 'Uploading photos...' : 'Processing photos...'}</span>
					<span class="font-medium">{progress}%</span>
				</div>
				<Progress value={progress} max={100} />
			</div>
		{/if}

		<Button type="submit" class="w-full" disabled={loading || images.length === 0}>
			{#if loading}
				<Loader2 class="h-4 w-4 animate-spin" />
				Creating post...
			{:else}
				Share
			{/if}
		</Button>
	</form>
</div>
