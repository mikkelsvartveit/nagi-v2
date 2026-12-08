export type UserSummary = {
  id: string;
  username: string;
  name: string;
  image: string | null;
  isPublic: boolean;
  bio: string;
};

export type PostView = {
  id: string;
  images: string[];
  caption: string;
  location: string;
  createdAt: Date;
  user: UserSummary;
  liked: boolean;
};
