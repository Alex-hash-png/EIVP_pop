export type ResourceType = 'link' | 'file' | 'question';

export interface Profile {
  id: string;
  pseudo: string;
  email: string | null;
  avatar_url: string | null;
  created_at: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  parent_id: string | null;
  icon: string | null;
  sort_order: number;
  created_at: string;
}

export interface Attachment {
  id: string;
  file_path: string;
  file_name: string;
  file_size: number | null;
  file_mime: string | null;
}

export interface ResourceAttachment extends Attachment {
  resource_id: string;
  user_id: string;
  created_at: string;
}

export interface CommentAttachment extends Attachment {
  comment_id: string;
  user_id: string;
  created_at: string;
}

export interface Resource {
  id: string;
  title: string;
  description: string | null;
  content: string | null;
  type: ResourceType;
  url: string | null;
  file_path: string | null;
  file_name: string | null;
  file_size: number | null;
  file_mime: string | null;
  category_id: string;
  user_id: string;
  created_at: string;
}

export interface ResourceWithRelations extends Resource {
  category: Category | null;
  author: Profile | null;
  comment_count?: number;
  attachments?: ResourceAttachment[];
}

export interface Comment {
  id: string;
  resource_id: string;
  user_id: string;
  content: string;
  created_at: string;
}

export interface CommentWithAuthor extends Comment {
  author: Profile | null;
  attachments?: CommentAttachment[];
}
