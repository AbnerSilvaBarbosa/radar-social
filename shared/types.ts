// Tipos do dominio, compartilhados entre o servidor (Bun/Elysia) e o front (Vite).
// Formatos gerados pela IA (relatorio, negocio) ficam soltos de proposito: variam por modelo.

export type PlatformId = 'instagram' | 'tiktok' | 'facebook' | 'ads' | 'reddit' | 'google';
export type PostPlatform = 'instagram' | 'tiktok' | 'facebook' | 'reddit';

export interface Post {
  platform: PostPlatform;
  id: string;
  handle: string;
  url: string;
  text: string;
  title?: string;
  type?: string;
  /** null quando o Instagram esconde o numero (valor 3 e placeholder). */
  likes: number | null;
  likesHidden?: boolean;
  comments: number;
  shares?: number;
  views?: number;
  postedAt: string | null;
  thumb?: string | null;
  query?: string;
  // calculados
  rate?: number | null;
  engagement?: number | null;
}

export interface Profile {
  handle: string;
  name: string;
  bio: string;
  followers: number;
  following: number;
  postsCount: number;
  verified: boolean;
  avatar: string | null;
  url: string;
  link: string | null;
}

export interface Bucket { score: number; n: number }

export interface Metrics {
  followers: number;
  postsAnalyzed: number;
  hiddenLikes: number;
  avgLikes: number;
  avgComments: number;
  avgViews: number;
  avgEngagement: number;
  engagementRate: number | null;
  postsPerWeek: number | null;
  avgCaptionLength: number;
  bestDay: string | null;
  bestHour: string | null;
  bestType: string | null;
  topHashtags: { tag: string; count: number }[];
}

export interface FacebookPage { name: string; id: string; url: string; likes: number; category: string | null; verified: boolean }

export interface Account {
  handle: string;
  role: 'meu' | 'concorrente';
  name: string;
  profile: Profile | null;
  instagram: { posts: Post[]; metrics: Metrics; error?: string };
  tiktok?: { posts: Post[]; metrics: Metrics; error?: string } | null;
  facebook?: { page: FacebookPage | null; posts: Post[]; metrics: Metrics; error?: string } | null;
  site?: any;
  ads?: any;
  owner?: any;
  metrics?: Metrics;
  excluded?: boolean;
  why?: string;
  kind?: string;
  [k: string]: any;
}

export interface JobInput {
  me: string;
  competitors?: string[];
  maxCompetitors?: number;
  platforms?: PlatformId[];
  objective?: string;
  autoDiscover?: boolean;
  owners?: boolean;
  depth?: number;
  excluded?: string[];
  [k: string]: any;
}

export interface Step { id?: string; group: string; label: string; status: 'running' | 'done' | 'error' | 'skipped'; detail?: string; cost?: number; ms?: number; [k: string]: any }

export type JobStatus = 'running' | 'done' | 'error' | 'cancelled';

export interface JobResult {
  me: Account;
  competitors: Account[];
  business?: any;
  candidates?: any[];
  listening?: any;
  report?: any;
  reportStale?: boolean;
  benchmark?: any[];
  insights?: string[];
  topPosts?: { instagram: Post[]; tiktok: Post[]; facebook: Post[] };
  balanceAfter?: number | null;
  [k: string]: any;
}

export interface Job {
  id: string;
  createdAt: string;
  status: JobStatus;
  input: JobInput;
  steps: Step[];
  cost: number;
  result: JobResult | null;
  error?: string;
  refreshError?: string;
}

export interface EndpointResult { ok: boolean; output?: any; cost: number; cached?: boolean; error?: string; source?: string }
