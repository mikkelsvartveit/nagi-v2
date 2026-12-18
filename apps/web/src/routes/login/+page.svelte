<script lang="ts">
	import { Loader2 } from '@lucide/svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import AuthLayout from '#lib/components/AuthLayout.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Input from '#lib/components/ui/Input.svelte';
	import { authClient } from '#lib/auth-client.ts';
	import { getEmailEnabled } from '#lib/nagi.remote.ts';

	const emailEnabled = await getEmailEnabled();

	let email = $state('');
	let password = $state('');
	let loading = $state(false);
	let error = $state('');
	let unverified = $state('');

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		error = '';
		unverified = '';
		if (!email || !password) {
			error = 'Please fill in all fields';
			return;
		}

		loading = true;
		const { error: authError } = await authClient.signIn.email({
			email,
			password,
			callbackURL: '/verify-email'
		});
		if (authError) {
			if (authError.code === 'EMAIL_NOT_VERIFIED') unverified = email;
			else error = 'Invalid email or password';
			loading = false;
			return;
		}
		await goto(resolve('/(app)/home'), { invalidateAll: true });
	}
</script>

<svelte:head>
	<title>Sign in - Nagi</title>
	<meta name="description" content="Sign in to your Nagi account" />
	<meta property="og:title" content="Sign in - Nagi" />
	<meta property="og:description" content="Sign in to your Nagi account" />
</svelte:head>

<AuthLayout title="Welcome back" subtitle="Sign in to your Nagi account">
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
				enterkeyhint="next"
				required
				bind:value={email}
			/>
		</div>

		<div class="space-y-2">
			<div class="flex items-center justify-between">
				<label for="password" class="text-sm font-medium">Password</label>
				{#if emailEnabled}
					<a
						href={resolve(
							email ? `/forgot-password?email=${encodeURIComponent(email)}` : '/forgot-password'
						)}
						class="text-xs text-muted-foreground hover:underline"
					>
						Forgot password?
					</a>
				{/if}
			</div>
			<Input
				id="password"
				name="password"
				type="password"
				placeholder="Enter your password"
				autocomplete="current-password"
				enterkeyhint="done"
				required
				bind:value={password}
			/>
		</div>

		{#if error}
			<div role="alert" class="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
				{error}
			</div>
		{/if}

		{#if unverified}
			<div role="status" class="rounded-md bg-muted px-3 py-2 text-sm">
				Verify your email before signing in. We sent a new link to <b>{unverified}</b>.
			</div>
		{/if}

		<Button type="submit" class="w-full" disabled={loading}>
			{#if loading}
				<Loader2 class="h-4 w-4 animate-spin" />
				Signing in...
			{:else}
				Sign in
			{/if}
		</Button>
	</form>

	{#snippet footer()}
		Don't have an account?
		<a href={resolve('/register')} class="font-medium text-primary hover:underline">Sign up</a>
	{/snippet}
</AuthLayout>
