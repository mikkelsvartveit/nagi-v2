<script lang="ts">
	import { Loader2 } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import AuthLayout from '#lib/components/AuthLayout.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Input from '#lib/components/ui/Input.svelte';
	import { authClient } from '#lib/auth-client.ts';
	import { ensureEmailEnabled } from '#lib/nagi.remote.ts';

	await ensureEmailEnabled();

	let email = $state(page.url.searchParams.get('email') ?? '');
	let loading = $state(false);
	let error = $state('');
	let sentTo = $state('');

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		error = '';
		if (!email) {
			error = 'Please enter your email';
			return;
		}

		loading = true;
		const { error: resetError } = await authClient.requestPasswordReset({
			email,
			redirectTo: '/reset-password'
		});
		loading = false;
		if (resetError) {
			error = resetError.message ?? 'Something went wrong. Please try again.';
			return;
		}
		sentTo = email;
	}
</script>

<svelte:head>
	<title>Reset password - Nagi</title>
	<meta name="description" content="Reset the password for your Nagi account" />
</svelte:head>

<AuthLayout title="Reset your password" subtitle="We'll email you a link to choose a new one">
	{#if sentTo}
		<div role="status" class="rounded-md bg-muted px-3 py-2 text-sm">
			If there's a Nagi account for <b>{sentTo}</b>, we've sent it a link to reset the password. The
			link expires in 1 hour.
		</div>
	{:else}
		<form onsubmit={handleSubmit} class="space-y-4">
			<div class="space-y-2">
				<label for="email" class="block text-sm font-medium">Email</label>
				<Input
					id="email"
					name="email"
					type="email"
					placeholder="you@example.com"
					autocomplete="email"
					autocorrect="off"
					autocapitalize="none"
					spellcheck={false}
					enterkeyhint="done"
					required
					bind:value={email}
				/>
			</div>
			{#if error}
				<div role="alert" class="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
					{error}
				</div>
			{/if}
			<Button type="submit" class="w-full" disabled={loading}>
				{#if loading}
					<Loader2 class="h-4 w-4 animate-spin" />
					Sending link...
				{:else}
					Send reset link
				{/if}
			</Button>
		</form>
	{/if}

	{#snippet footer()}
		Remembered it?
		<a href={resolve('/login')} class="font-medium text-primary hover:underline">Sign in</a>
	{/snippet}
</AuthLayout>
