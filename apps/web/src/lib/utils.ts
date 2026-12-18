import type { ClassValue } from 'clsx';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
	return twMerge(clsx(inputs));
}

export function formatDate(date: string | Date, options: Intl.DateTimeFormatOptions) {
	return new Date(date).toLocaleDateString('en-US', options);
}

export function displayName(user: { name: string; username: string }) {
	return user.name || `@${user.username}`;
}
