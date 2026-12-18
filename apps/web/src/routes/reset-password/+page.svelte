<script lang="ts">
	import { Loader2 } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import AuthLayout from '#lib/components/AuthLayout.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Input from '#lib/components/ui/Input.svelte';
	import { authClient } from '#lib/auth-client.ts';
	import { cn } from '#lib/utils.ts';

	const token = $derived(page.url.searchParams.get('token') ?? undefined);
	const linkError = $derived(page.url.searchParams.get('error') ?? undefined);

	let password = $state('');
	let passwordConfirm = $state('');
	let errors = $state<{ password?: string; passwordConfirm?: string }>({});
	let formError = $state('');
	let loading = $state(false);
	let done = $state(false);

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		if (!token) return;
		formError = '';
		const next: { password?: string; passwordConfirm?: string } = {};
		if (password.length < 8) next.password = 'Password must be at least 8 characters';
		if (password !== passwordConfirm) next.passwordConfirm = 'Passwords do not match';
		errors = next;
		if (Object.keys(next).length > 0) return;

		loading = true;
		const { error } = await authClient.resetPassword({ newPassword: password, token });
		loading = false;
		if (error) {
			if (error.code === 'INVALID_TOKEN') {
				formError = 'This link is invalid or has expired. Request a new one.';
			} else {
				formError = error.message ?? 'Something went wrong. Please try again.';
			}
			return;
		}
		done = true;
	}
</script>

<svelte:head>
	<title>Choose a new password - Nagi</title>
	<meta name="description" content="Choose a new Nagi password" />
</svelte:head>

{#if !token || linkError}
	<AuthLayout title="Link expired" subtitle="This password reset link is invalid or has expired">
		<Button href={resolve('/forgot-password')} class="w-full">Send a new link</Button>
		{#snippet footer()}
			<a href={resolve('/login')} class="font-medium text-primary hover:underline">
				Back to sign in
			</a>
		{/snippet}
	</AuthLayout>
{:else if done}
	<AuthLayout title="Password updated" subtitle="Sign in with your new password">
		<Button href={resolve('/login')} class="w-full">Sign in</Button>
	</AuthLayout>
{:else}
	<AuthLayout title="Choose a new password" subtitle="You'll be signed out on all devices">
		<form onsubmit={handleSubmit} class="space-y-4">
			<div class="space-y-2">
				<label for="password" class="block text-sm font-medium">New password</label>
				<Input
					id="password"
					name="password"
					type="password"
					placeholder="Create a password"
					autocomplete="new-password"
					enterkeyhint="next"
					required
					aria-invalid={!!errors.password}
					class={cn(errors.password && 'border-destructive')}
					bind:value={password}
				/>
				{#if errors.password}
					<p role="alert" class="text-xs text-destructive">{errors.password}</p>
				{/if}
			</div>

			<div class="space-y-2">
				<label for="passwordConfirm" class="block text-sm font-medium">Confirm new password</label>
				<Input
					id="passwordConfirm"
					name="passwordConfirm"
					type="password"
					placeholder="Confirm your password"
					autocomplete="new-password"
					enterkeyhint="done"
					required
					aria-invalid={!!errors.passwordConfirm}
					class={cn(errors.passwordConfirm && 'border-destructive')}
					bind:value={passwordConfirm}
				/>
				{#if errors.passwordConfirm}
					<p role="alert" class="text-xs text-destructive">{errors.passwordConfirm}</p>
				{/if}
			</div>

			{#if formError}
				<div role="alert" class="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
					{formError}
				</div>
			{/if}

			<Button type="submit" class="w-full" disabled={loading}>
				{#if loading}
					<Loader2 class="h-4 w-4 animate-spin" />
					Saving...
				{:else}
					Save new password
				{/if}
			</Button>
		</form>

		{#snippet footer()}
			<a href={resolve('/login')} class="font-medium text-primary hover:underline">
				Back to sign in
			</a>
		{/snippet}
	</AuthLayout>
{/if}
