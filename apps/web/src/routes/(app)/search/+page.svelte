<script lang="ts">
	import { Loader2, Search as SearchIcon } from '@lucide/svelte';
	import EmptyStateCard from '#lib/components/EmptyStateCard.svelte';
	import UserListItem from '#lib/components/UserListItem.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Input from '#lib/components/ui/Input.svelte';
	import { searchUsers } from '#lib/nagi.remote.ts';
	import type { UserSummary } from '#lib/types.ts';

	let query = $state('');
	let results = $state.raw<UserSummary[]>([]);
	let loading = $state(false);
	let hasSearched = $state(false);
	let debounceTimer: ReturnType<typeof setTimeout> | undefined;
	let latestRequest = 0;

	$effect(() => {
		return () => clearTimeout(debounceTimer);
	});

	async function run(value: string) {
		clearTimeout(debounceTimer);
		const q = value.trim();
		if (!q) {
			results = [];
			hasSearched = false;
			return;
		}
		const request = ++latestRequest;
		loading = true;
		hasSearched = true;
		try {
			const users = await searchUsers(q);
			if (request === latestRequest) results = users;
		} catch (error) {
			console.error('Search failed:', error);
			if (request === latestRequest) results = [];
		} finally {
			if (request === latestRequest) loading = false;
		}
	}

	function handleInput() {
		clearTimeout(debounceTimer);
		const value = query;
		debounceTimer = setTimeout(() => void run(value), 300);
	}

	function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		void run(query);
	}
</script>

<svelte:head>
	<title>Search - Nagi</title>
</svelte:head>

<div class="pt-6">
	<h1 class="mb-6 text-xl font-semibold">Search Users</h1>

	<search>
		<form onsubmit={handleSubmit} class="mb-6 flex gap-2">
			<label for="user-search" class="sr-only">Search by username or name</label>
			<Input
				id="user-search"
				name="q"
				type="search"
				placeholder="Search by username or name..."
				autocorrect="off"
				autocapitalize="none"
				spellcheck={false}
				enterkeyhint="search"
				bind:value={query}
				oninput={handleInput}
				class="flex-1"
			/>
			<Button type="submit" disabled={loading}>
				{#if loading}
					<Loader2 class="h-4 w-4 animate-spin" />
				{:else}
					Search
				{/if}
			</Button>
		</form>
	</search>

	{#if hasSearched && results.length === 0 && !loading}
		<EmptyStateCard title="No users found" description="Try searching with a different term">
			{#snippet icon()}
				<SearchIcon />
			{/snippet}
		</EmptyStateCard>
	{:else if results.length > 0}
		<div class="space-y-2">
			{#each results as user (user.id)}
				<UserListItem
					{user}
					avatarClass="h-11 w-11"
					class="rounded-xl border bg-card p-4 transition-colors hover:bg-accent"
				>
					{#snippet trailing()}
						{#if user.isPublic}
							<span class="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
								Public
							</span>
						{/if}
					{/snippet}
				</UserListItem>
			{/each}
		</div>
	{:else if !hasSearched}
		<p class="text-center text-sm text-muted-foreground">Start typing to search for users</p>
	{/if}
</div>
