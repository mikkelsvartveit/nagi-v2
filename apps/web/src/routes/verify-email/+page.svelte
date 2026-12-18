<script lang="ts">
	import AuthLayout from '#lib/components/AuthLayout.svelte';
	import Button from '#lib/components/ui/Button.svelte';
</script>

<svelte:head>
	<title>Verify email - Nagi</title>
	<meta name="description" content="Verify your Nagi email address" />
</svelte:head>

<AuthLayout
	title="Link expired"
	subtitle="This verification link is invalid or has expired. Sign in and we'll send you a new one."
>
	<Button href="/login" class="w-full">Sign in</Button>
</AuthLayout>
