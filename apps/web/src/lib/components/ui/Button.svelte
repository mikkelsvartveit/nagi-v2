<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAnchorAttributes, HTMLButtonAttributes } from 'svelte/elements';
	import { cn } from '#lib/utils.ts';

	type Variant = 'default' | 'outline' | 'secondary' | 'ghost' | 'destructive';
	type Size = 'default' | 'sm' | 'lg';

	type BaseProps = {
		variant?: Variant;
		size?: Size;
		class?: string;
		children?: Snippet;
	};

	type ButtonProps = BaseProps &
		(
			| ({ href: string } & Omit<HTMLAnchorAttributes, 'class'>)
			| ({ href?: undefined } & Omit<HTMLButtonAttributes, 'class'>)
		);

	let {
		variant = 'default',
		size = 'default',
		class: className,
		href,
		children,
		...rest
	}: ButtonProps = $props();

	const variantClasses: Record<Variant, string> = {
		default: 'bg-primary text-primary-foreground shadow-xs hover:bg-primary/90',
		destructive: 'bg-destructive text-destructive-foreground shadow-xs hover:bg-destructive/90',
		outline:
			'border border-input bg-background shadow-xs hover:bg-accent hover:text-accent-foreground',
		secondary: 'bg-secondary text-secondary-foreground shadow-xs hover:bg-secondary/80',
		ghost: 'hover:bg-accent hover:text-accent-foreground'
	};

	const sizeClasses: Record<Size, string> = {
		default: 'h-9 px-4 py-2 text-sm',
		sm: 'h-8 rounded-md px-3 text-xs',
		lg: 'h-10 rounded-md px-6 text-sm'
	};

	const classes = $derived(
		cn(
			'inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-md font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
			variantClasses[variant],
			sizeClasses[size],
			className
		)
	);
</script>

{#if href !== undefined}
	<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
	<a {href} class={classes} {...rest as HTMLAnchorAttributes}>
		{@render children?.()}
	</a>
{:else}
	{@const buttonRest = rest as HTMLButtonAttributes}
	<button type={buttonRest.type ?? 'button'} class={classes} {...buttonRest}>
		{@render children?.()}
	</button>
{/if}
