<script lang="ts">
	import { page } from '$app/state';
	import Button from '#lib/components/ui/Button.svelte';
</script>

<div class="flex min-h-dvh flex-col items-center justify-center px-4 text-center">
	<img src="/favicon.svg" alt="Nagi" width="48" height="48" class="mb-4 h-12 w-12" />
	<h1 class="text-xl font-semibold">
		{page.status === 404 ? 'Page not found' : 'Something went wrong'}
	</h1>
	<p class="mt-2 max-w-sm text-sm text-muted-foreground">
		{page.error?.message || 'An unexpected error occurred.'}
	</p>
	<Button href="/" class="mt-6">Go home</Button>
</div>
