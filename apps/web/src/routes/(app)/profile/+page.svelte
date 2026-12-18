<script lang="ts">
	import { Loader2, Pencil, Upload, User } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import EmptyStateCard from '#lib/components/EmptyStateCard.svelte';
	import Post from '#lib/components/Post.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Input from '#lib/components/ui/Input.svelte';
	import Textarea from '#lib/components/ui/Textarea.svelte';
	import { mediaUrl } from '#lib/media.ts';
	import { getMyProfile, requireViewer, updateProfile } from '#lib/nagi.remote.ts';
	import { displayName } from '#lib/utils.ts';

	const profile = $derived(await getMyProfile());

	let fileInput: HTMLInputElement | undefined = $state();
	let uploading = $state(false);
	let editing = $state(false);
	let saving = $state(false);
	let editName = $state('');
	let editBio = $state('');
	let error = $state<string>();

	async function handleAvatarChange(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = '';
		if (!file) return;
		uploading = true;
		error = undefined;
		try {
			const form = new FormData();
			form.append('avatar', file);
			const res = await fetch('/api/avatar', { method: 'POST', body: form });
			if (!res.ok) {
				const body = (await res.json().catch(() => null)) as { error?: string } | null;
				throw new Error(body?.error ?? 'Upload failed');
			}
			await Promise.all([getMyProfile().refresh(), requireViewer().refresh()]);
		} catch (err) {
			error = err instanceof Error ? err.message : 'Upload failed';
		} finally {
			uploading = false;
		}
	}

	async function saveProfile(e: SubmitEvent) {
		e.preventDefault();
		saving = true;
		error = undefined;
		try {
			await updateProfile({ name: editName, bio: editBio });
			editing = false;
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to update profile';
		} finally {
			saving = false;
		}
	}
</script>

<svelte:head>
	<title>Profile - Nagi</title>
</svelte:head>

{#snippet stat(value: number, label: string)}
	<div class="w-20 text-center">
		<p class="text-lg font-semibold">{value}</p>
		<p class="text-sm text-muted-foreground">{label}</p>
	</div>
{/snippet}

<div class="pt-8 text-center">
	<button
		type="button"
		onclick={() => fileInput?.click()}
		class="group relative mx-auto mb-4 block cursor-pointer rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
		disabled={uploading}
		aria-label="Change profile picture"
	>
		<div class="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-muted">
			{#if profile.user.image}
				<img src={mediaUrl(profile.user.image)} alt="Profile" class="h-full w-full object-cover" />
			{:else}
				<User class="h-10 w-10 text-muted-foreground" />
			{/if}
		</div>
		<div
			class="absolute -top-0.5 -right-0.5 z-20 flex h-7 w-7 items-center justify-center rounded-full border bg-background shadow"
		>
			<Pencil class="h-3.5 w-3.5 text-muted-foreground" />
		</div>
		<div
			class={[
				'absolute inset-0 flex items-center justify-center rounded-full bg-black/50 transition-opacity group-hover:opacity-100',
				uploading ? 'opacity-100' : 'opacity-0'
			]}
		>
			{#if uploading}
				<Loader2 class="h-6 w-6 animate-spin text-white" />
			{:else}
				<Upload class="h-6 w-6 text-white" />
			{/if}
		</div>
	</button>
	<input
		bind:this={fileInput}
		type="file"
		accept="image/*"
		class="sr-only"
		onchange={handleAvatarChange}
	/>
	<h1 class="text-xl font-semibold">{displayName(profile.user)}</h1>
	{#if profile.user.name}
		<p class="mt-1 text-sm text-muted-foreground">@{profile.user.username}</p>
	{/if}
</div>

{#if !editing && profile.user.bio}
	<p class="mx-auto mt-2 max-w-xs text-center text-foreground">{profile.user.bio}</p>
{/if}

<div class="mt-5 flex justify-center gap-2">
	{@render stat(profile.postCount, 'Posts')}
	<a href={resolve('/(app)/profile/followers')} class="transition-opacity hover:opacity-70">
		{@render stat(profile.followersCount, 'Followers')}
	</a>
	<a href={resolve('/(app)/profile/following')} class="transition-opacity hover:opacity-70">
		{@render stat(profile.followingCount, 'Following')}
	</a>
</div>

{#if !editing}
	<div class="mt-4 text-center">
		<Button
			variant="outline"
			size="sm"
			onclick={() => {
				editName = profile.user.name;
				editBio = profile.user.bio;
				editing = true;
			}}
		>
			Edit profile
		</Button>
	</div>
{:else}
	<form onsubmit={saveProfile} class="mx-auto mt-4 max-w-xs space-y-3">
		<div>
			<label for="edit-name" class="block text-sm font-medium">Display name</label>
			<Input
				id="edit-name"
				name="name"
				bind:value={editName}
				placeholder="Display name"
				maxlength={50}
				class="mt-1"
			/>
		</div>
		<div>
			<label for="edit-bio" class="block text-sm font-medium">Bio</label>
			<Textarea
				id="edit-bio"
				name="bio"
				bind:value={editBio}
				placeholder="Write a short bio..."
				maxlength={300}
				rows={3}
				class="mt-1"
			/>
		</div>
		<div class="flex gap-2">
			<Button
				variant="outline"
				size="sm"
				class="flex-1"
				onclick={() => {
					editing = false;
				}}
			>
				Cancel
			</Button>
			<Button type="submit" size="sm" class="flex-1" disabled={saving}>
				{saving ? 'Saving...' : 'Save'}
			</Button>
		</div>
	</form>
{/if}

{#if error}
	<p role="alert" class="mt-3 text-center text-sm text-destructive">{error}</p>
{/if}

{#if profile.posts.length === 0}
	<EmptyStateCard class="mt-8" title="No posts yet" description="Your posts will appear here" />
{:else}
	<div class="mt-10 space-y-10">
		{#each profile.posts as post (post.id)}
			<Post {post} viewerId={profile.user.id} />
		{/each}
	</div>
{/if}
