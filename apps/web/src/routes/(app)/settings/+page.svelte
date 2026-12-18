<script lang="ts">
	import { LogOut } from '@lucide/svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Button from '#lib/components/ui/Button.svelte';
	import Switch from '#lib/components/ui/Switch.svelte';
	import { authClient } from '#lib/auth-client.ts';
	import { getMyProfile, updateProfile } from '#lib/nagi.remote.ts';

	const profile = $derived(await getMyProfile());

	let updatingPrivacy = $state(false);
	let updatingEmail = $state(false);
	let signingOut = $state(false);

	async function handlePrivacyToggle(checked: boolean) {
		updatingPrivacy = true;
		try {
			await updateProfile({ isPublic: checked });
		} catch (err) {
			console.error('Failed to update privacy setting:', err);
		} finally {
			updatingPrivacy = false;
		}
	}

	async function handleEmailToggle(checked: boolean) {
		updatingEmail = true;
		try {
			await updateProfile({ emailNewPosts: checked });
		} catch (err) {
			console.error('Failed to update email setting:', err);
		} finally {
			updatingEmail = false;
		}
	}

	async function handleLogout() {
		signingOut = true;
		try {
			await authClient.signOut();
			await goto(resolve('/login'), { invalidateAll: true });
		} finally {
			signingOut = false;
		}
	}
</script>

<svelte:head>
	<title>Settings - Nagi</title>
</svelte:head>

<div class="space-y-6 pt-6">
	<h1 class="text-xl font-semibold">Settings</h1>

	<section class="space-y-3">
		<div class="flex items-center justify-between gap-4 rounded-xl border bg-card p-4">
			<div>
				<p class="font-medium">Public profile</p>
				<p class="text-sm text-muted-foreground">Anyone can follow you without approval</p>
			</div>
			<Switch
				checked={profile.user.isPublic}
				onCheckedChange={handlePrivacyToggle}
				disabled={updatingPrivacy}
				aria-label="Public profile"
			/>
		</div>

		{#if profile.emailEnabled}
			<div class="flex items-center justify-between gap-4 rounded-xl border bg-card p-4">
				<div>
					<p class="font-medium">New post emails</p>
					<p class="text-sm text-muted-foreground">Get an email when someone you follow posts</p>
				</div>
				<Switch
					checked={profile.emailNewPosts}
					onCheckedChange={handleEmailToggle}
					disabled={updatingEmail}
					aria-label="New post emails"
				/>
			</div>
		{/if}
	</section>

	<section class="flex items-center justify-between gap-4 rounded-xl border bg-card p-4">
		<div>
			<p class="font-medium">Signed in as @{profile.user.username}</p>
			<p class="text-sm text-muted-foreground">Sign out of Nagi on this browser</p>
		</div>
		<Button variant="outline" size="sm" onclick={handleLogout} disabled={signingOut}>
			<LogOut class="h-4 w-4" />
			{signingOut ? 'Signing out...' : 'Sign out'}
		</Button>
	</section>
</div>
