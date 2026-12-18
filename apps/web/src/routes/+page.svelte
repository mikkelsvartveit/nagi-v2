<script lang="ts">
	import Logo from '#lib/components/Logo.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import { ensureGuest } from '#lib/nagi.remote.ts';

	await ensureGuest();
</script>

<svelte:head>
	<title>Nagi - Back-to-basics social media platform</title>
	<meta
		name="description"
		content="A simple social media platform for sharing photos with close friends."
	/>
	<meta property="og:title" content="Nagi - Back-to-basics social media platform" />
	<meta
		property="og:description"
		content="A simple social media platform for sharing photos with close friends."
	/>
	<meta property="og:type" content="website" />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content="Nagi - Back-to-basics social media platform" />
	<meta
		name="twitter:description"
		content="A simple social media platform for sharing photos with close friends."
	/>
</svelte:head>

<div class="flex min-h-dvh flex-col items-center justify-center px-4 py-8">
	<div class="w-full max-w-md text-center">
		<div class="mb-8">
			<Logo size="lg" />
			<h1 class="mb-3 text-4xl font-bold tracking-tight">Nagi</h1>
			<p class="text-lg text-muted-foreground">Back-to-basics social media platform</p>
		</div>
		<div class="flex flex-col gap-3">
			<Button href="/register" size="lg" class="w-full">Create account</Button>
			<Button href="/login" size="lg" variant="outline" class="w-full">Sign in</Button>
		</div>
	</div>
</div>
