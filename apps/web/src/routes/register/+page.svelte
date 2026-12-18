<script lang="ts">
	import { Loader2 } from '@lucide/svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import AuthLayout from '#lib/components/AuthLayout.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Input from '#lib/components/ui/Input.svelte';
	import { authClient } from '#lib/auth-client.ts';
	import { cn } from '#lib/utils.ts';

	type Errors = Partial<
		Record<'username' | 'email' | 'password' | 'passwordConfirm' | 'general', string>
	>;

	let username = $state('');
	let name = $state('');
	let email = $state('');
	let password = $state('');
	let passwordConfirm = $state('');
	let errors = $state<Errors>({});
	let loading = $state(false);
	let registered = $state(false);
	let resendState = $state<'idle' | 'sending' | 'sent'>('idle');

	function validateUsername(value: string) {
		if (!value) return 'Username is required';
		if (value.length < 3) return 'Username must be at least 3 characters';
		if (value.length > 20) return 'Username must be at most 20 characters';
		if (!/^[a-z0-9_]+$/.test(value))
			return 'Username can only contain lowercase letters, numbers, and underscores';
		return undefined;
	}

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		const next: Errors = {};
		const usernameError = validateUsername(username);
		if (usernameError) next.username = usernameError;
		if (!email) next.email = 'Email is required';
		if (!password) next.password = 'Password is required';
		else if (password.length < 8) next.password = 'Password must be at least 8 characters';
		if (password !== passwordConfirm) next.passwordConfirm = 'Passwords do not match';
		errors = next;
		if (Object.keys(next).length > 0) return;

		loading = true;
		const { data, error } = await authClient.signUp.email({
			username,
			name: name.trim(),
			email,
			password,
			callbackURL: '/verify-email'
		});
		if (error) {
			const code = error.code ?? '';
			const message = error.message ?? 'Something went wrong. Please try again.';
			if (code.includes('USERNAME')) errors = { username: message };
			else if (code.includes('EMAIL') || code.includes('USER_ALREADY_EXISTS'))
				errors = { email: message };
			else if (code.includes('PASSWORD')) errors = { password: message };
			else errors = { general: message };
			loading = false;
			return;
		}
		// A token means the account is signed in already (no email verification configured).
		if (data?.token) {
			await goto(resolve('/(app)/home'), { invalidateAll: true });
			return;
		}
		registered = true;
	}

	async function resend() {
		resendState = 'sending';
		await authClient.sendVerificationEmail({ email, callbackURL: '/verify-email' });
		resendState = 'sent';
	}
</script>

<svelte:head>
	<title>Create account - Nagi</title>
	<meta
		name="description"
		content="Create a Nagi account and join the back-to-basics social media platform"
	/>
</svelte:head>

{#if registered}
	<AuthLayout title="Check your email" subtitle="One last step to finish creating your account">
		<div class="space-y-4">
			<div role="status" class="rounded-md bg-muted px-3 py-2 text-sm">
				We sent a verification link to <b>{email}</b>. Open it to finish creating your account.
			</div>
			<Button variant="outline" class="w-full" disabled={resendState !== 'idle'} onclick={resend}>
				{resendState === 'sent'
					? 'Link sent'
					: resendState === 'sending'
						? 'Sending...'
						: 'Resend link'}
			</Button>
		</div>

		{#snippet footer()}
			<a href={resolve('/login')} class="font-medium text-primary hover:underline">
				Back to sign in
			</a>
		{/snippet}
	</AuthLayout>
{:else}
	<AuthLayout title="Create an account" subtitle="Join Nagi today">
		<form onsubmit={handleSubmit} class="space-y-4">
			<div class="space-y-2">
				<label for="username" class="block text-sm font-medium">Username</label>
				<Input
					id="username"
					name="username"
					placeholder="your_username"
					autocomplete="username"
					autocorrect="off"
					autocapitalize="none"
					spellcheck={false}
					enterkeyhint="next"
					required
					aria-invalid={!!errors.username}
					aria-describedby={errors.username ? 'username-error' : undefined}
					class={cn(errors.username && 'border-destructive')}
					bind:value={username}
					oninput={() => {
						if (errors.username) errors = { ...errors, username: undefined };
					}}
				/>
				{#if errors.username}
					<p id="username-error" role="alert" class="text-xs text-destructive">{errors.username}</p>
				{/if}
			</div>

			<div class="space-y-2">
				<label for="name" class="block text-sm font-medium">
					Name <span class="font-normal text-muted-foreground">(optional)</span>
				</label>
				<Input
					id="name"
					name="name"
					placeholder="Your display name"
					autocomplete="name"
					enterkeyhint="next"
					aria-describedby="name-hint"
					bind:value={name}
				/>
				<p id="name-hint" class="text-xs text-muted-foreground">
					This shows up as your name on your profile
				</p>
			</div>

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
					aria-invalid={!!errors.email}
					aria-describedby={errors.email ? 'email-error' : undefined}
					class={cn(errors.email && 'border-destructive')}
					bind:value={email}
					oninput={() => {
						if (errors.email) errors = { ...errors, email: undefined };
					}}
				/>
				{#if errors.email}
					<p id="email-error" role="alert" class="text-xs text-destructive">{errors.email}</p>
				{/if}
			</div>

			<div class="space-y-2">
				<label for="password" class="block text-sm font-medium">Password</label>
				<Input
					id="password"
					name="password"
					type="password"
					placeholder="Create a password"
					autocomplete="new-password"
					enterkeyhint="next"
					required
					aria-invalid={!!errors.password}
					aria-describedby={errors.password ? 'password-error' : undefined}
					class={cn(errors.password && 'border-destructive')}
					bind:value={password}
					oninput={() => {
						if (errors.password) errors = { ...errors, password: undefined };
					}}
				/>
				{#if errors.password}
					<p id="password-error" role="alert" class="text-xs text-destructive">{errors.password}</p>
				{/if}
			</div>

			<div class="space-y-2">
				<label for="passwordConfirm" class="block text-sm font-medium">Confirm password</label>
				<Input
					id="passwordConfirm"
					name="passwordConfirm"
					type="password"
					placeholder="Confirm your password"
					autocomplete="new-password"
					enterkeyhint="done"
					required
					aria-invalid={!!errors.passwordConfirm}
					aria-describedby={errors.passwordConfirm ? 'passwordConfirm-error' : undefined}
					class={cn(errors.passwordConfirm && 'border-destructive')}
					bind:value={passwordConfirm}
					oninput={() => {
						if (errors.passwordConfirm) errors = { ...errors, passwordConfirm: undefined };
					}}
				/>
				{#if errors.passwordConfirm}
					<p id="passwordConfirm-error" role="alert" class="text-xs text-destructive">
						{errors.passwordConfirm}
					</p>
				{/if}
			</div>

			{#if errors.general}
				<div role="alert" class="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
					{errors.general}
				</div>
			{/if}

			<Button type="submit" class="w-full" disabled={loading}>
				{#if loading}
					<Loader2 class="h-4 w-4 animate-spin" />
					Creating account...
				{:else}
					Create account
				{/if}
			</Button>
		</form>

		{#snippet footer()}
			Already have an account?
			<a href={resolve('/login')} class="font-medium text-primary hover:underline">Sign in</a>
		{/snippet}
	</AuthLayout>
{/if}
