import type { User, Session } from 'better-auth';

declare global {
	namespace App {
		interface Locals {
			user?: User;
			session?: Session;
		}
	}
}

declare module '*.svg?raw' {
	const content: string;
	export default content;
}

export {};
