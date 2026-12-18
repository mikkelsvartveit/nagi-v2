export type UserSummary = {
	id: string;
	username: string;
	name: string;
	image: string | null;
	isPublic: boolean;
	bio: string;
};

// Media key plus the full-size image's pixel dimensions, so layout can be reserved before load.
export type PostImage = { key: string; width: number; height: number };

export type PostView = {
	id: string;
	images: PostImage[];
	caption: string;
	location: string;
	createdAt: Date;
	user: UserSummary;
	liked: boolean;
	// Set only for the viewer's own posts that have a share link.
	shareToken: string | null;
};

export type FollowState = {
	accepted: boolean;
};

export type ActivityFollowItem = {
	id: string;
	read: boolean;
	createdAt: Date;
	user: UserSummary;
};

export type ActivityLikeItem = {
	id: string;
	read: boolean;
	createdAt: Date;
	user: UserSummary;
	post: { id: string; images: PostImage[] };
};
