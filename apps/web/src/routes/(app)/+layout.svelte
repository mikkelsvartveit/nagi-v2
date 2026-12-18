<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Bell, CircleUser, House, Search, Settings, SquarePlus } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { mediaUrl } from '#lib/media.ts';
	import { requireViewer } from '#lib/nagi.remote.ts';
	import { cn } from '#lib/utils.ts';

	let { children }: { children: Snippet } = $props();

	const viewer = $derived(await requireViewer());
	const pathname = $derived(page.url.pathname);
	const showSettingsAction = $derived(
		pathname !== '/search' && pathname !== '/create' && pathname !== '/activity'
	);

	type NavRoute =
		| '/(app)/home'
		| '/(app)/search'
		| '/(app)/create'
		| '/(app)/activity'
		| '/(app)/profile'
		| '/(app)/settings';

	function isActive(to: NavRoute) {
		const target = resolve(to);
		if (to === '/(app)/profile') {
			return pathname === target || pathname.startsWith(`${target}/`);
		}
		return pathname === target;
	}
</script>

{#snippet activityIcon()}
	<span class="relative inline-flex">
		<Bell />
		{#if viewer.badgeCount > 0}
			<span
				class="absolute -top-1 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold text-white"
			>
				{viewer.badgeCount > 99 ? '99+' : viewer.badgeCount}
			</span>
		{/if}
	</span>
{/snippet}

{#snippet profileIcon(active: boolean)}
	{#if viewer.image}
		<img
			src={mediaUrl(viewer.image)}
			alt="Profile"
			class={cn('rounded-full object-cover', active && 'ring-2 ring-primary')}
		/>
	{:else}
		<CircleUser />
	{/if}
{/snippet}

{#snippet sidebarLink(to: NavRoute, label: string, icon: Snippet)}
	{@const active = isActive(to)}
	<a
		href={resolve(to)}
		aria-current={active ? 'page' : undefined}
		class={cn(
			'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors [&_img]:h-5 [&_img]:w-5 [&_img]:shrink-0 [&_svg]:h-5 [&_svg]:w-5 [&_svg]:shrink-0',
			active
				? 'bg-accent text-primary'
				: 'text-muted-foreground hover:bg-accent hover:text-foreground'
		)}
	>
		{@render icon()}
		<span>{label}</span>
	</a>
{/snippet}

{#snippet bottomNavLink(to: NavRoute, label: string, icon: Snippet)}
	{@const active = isActive(to)}
	<a
		href={resolve(to)}
		aria-current={active ? 'page' : undefined}
		class={cn(
			'flex flex-1 flex-col items-center gap-1 text-muted-foreground [&_img]:h-6 [&_img]:w-6 [&_img]:shrink-0 [&_svg]:h-6 [&_svg]:w-6 [&_svg]:shrink-0',
			active && 'text-primary'
		)}
	>
		{@render icon()}
		<span class="text-xs">{label}</span>
	</a>
{/snippet}

{#snippet feedIcon()}<House />{/snippet}
{#snippet searchIcon()}<Search />{/snippet}
{#snippet createIcon()}<SquarePlus />{/snippet}
{#snippet settingsIcon()}<Settings />{/snippet}
{#snippet activeProfileIcon()}{@render profileIcon(isActive('/(app)/profile'))}{/snippet}

<div class="flex min-h-dvh flex-col md:flex-row">
	<!-- Desktop / Tablet Sidebar -->
	<aside
		class="sticky top-0 hidden h-dvh w-56 shrink-0 flex-col border-r bg-background px-3 py-4 md:flex"
	>
		<a href={resolve('/(app)/home')} class="mb-6 flex items-center gap-2.5 px-3 py-1">
			<img src="/favicon.svg" alt="Nagi logo" width="32" height="32" class="h-8 w-8" />
			<span class="text-lg font-semibold tracking-tight">Nagi</span>
		</a>

		<nav class="flex flex-1 flex-col gap-1" aria-label="Primary navigation">
			{@render sidebarLink('/(app)/home', 'Feed', feedIcon)}
			{@render sidebarLink('/(app)/search', 'Search', searchIcon)}
			{@render sidebarLink('/(app)/create', 'Create', createIcon)}
			{@render sidebarLink('/(app)/activity', 'Activity', activityIcon)}
			{@render sidebarLink('/(app)/profile', 'Profile', activeProfileIcon)}
			{@render sidebarLink('/(app)/settings', 'Settings', settingsIcon)}
		</nav>
	</aside>

	<!-- Main Column -->
	<div class="flex min-w-0 flex-1 flex-col">
		{#if showSettingsAction}
			<header class="border-b bg-background md:hidden">
				<div class="mx-auto flex h-14 max-w-lg items-center justify-between px-4">
					<a href={resolve('/(app)/home')} class="flex items-center gap-2">
						<img src="/favicon.svg" alt="Nagi logo" width="28" height="28" class="h-7 w-7" />
						<span class="font-semibold">Nagi</span>
					</a>

					<a
						href={resolve('/(app)/settings')}
						aria-label="Settings"
						aria-current={isActive('/(app)/settings') ? 'page' : undefined}
						title="Settings"
						class={cn(
							'inline-flex h-9 w-9 items-center justify-center rounded-lg transition-colors [&_svg]:h-5 [&_svg]:w-5',
							isActive('/(app)/settings')
								? 'bg-accent text-primary'
								: 'text-muted-foreground hover:bg-accent hover:text-foreground'
						)}
					>
						<Settings />
					</a>
				</div>
			</header>
		{/if}

		<main class="flex-1">
			<div class="mx-auto max-w-lg px-4 pb-12">
				{@render children()}
			</div>
		</main>

		<!-- Mobile Bottom Tab Bar -->
		<nav
			class="sticky bottom-0 z-30 border-t bg-background md:hidden"
			aria-label="Primary navigation"
		>
			<div class="mx-auto flex h-16 max-w-lg items-center justify-around">
				{@render bottomNavLink('/(app)/home', 'Feed', feedIcon)}
				{@render bottomNavLink('/(app)/search', 'Search', searchIcon)}
				{@render bottomNavLink('/(app)/create', 'Create', createIcon)}
				{@render bottomNavLink('/(app)/activity', 'Activity', activityIcon)}
				{@render bottomNavLink('/(app)/profile', 'Profile', activeProfileIcon)}
			</div>
		</nav>
	</div>
</div>
