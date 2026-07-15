import { File, Paths } from 'expo-file-system';
import { supabase } from './supabase';
import { PostWithAuthor, Profile, Friendship, ReactionWithReactor } from './database.types';

function startOfTodayUtcIso(): string {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();
}

export async function fetchTodayFeed(): Promise<PostWithAuthor[]> {
  const { data, error } = await supabase
    .from('posts')
    .select('*, author:profiles(*)')
    .gte('posted_at', startOfTodayUtcIso())
    .order('posted_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as unknown as PostWithAuthor[];
}

export async function fetchPost(postId: string): Promise<PostWithAuthor | null> {
  const { data, error } = await supabase
    .from('posts')
    .select('*, author:profiles(*)')
    .eq('id', postId)
    .maybeSingle();
  if (error) throw error;
  return data as unknown as PostWithAuthor | null;
}

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
  if (error) throw error;
  return data;
}

export async function fetchProfilePosts(userId: string): Promise<PostWithAuthor[]> {
  const { data, error } = await supabase
    .from('posts')
    .select('*, author:profiles(*)')
    .eq('user_id', userId)
    .order('posted_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as unknown as PostWithAuthor[];
}

async function uploadLocalFile(bucket: string, path: string, localUri: string, contentType: string) {
  const file = new File(localUri);
  const bytes = await file.arrayBuffer();
  const { error } = await supabase.storage.from(bucket).upload(path, bytes, { contentType, upsert: true });
  if (error) throw error;
  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return data.publicUrl;
}

export async function uploadPostVideo(userId: string, localUri: string) {
  return uploadLocalFile('posts', `${userId}/${Date.now()}.mp4`, localUri, 'video/mp4');
}

export async function uploadPostThumbnail(userId: string, localUri: string) {
  return uploadLocalFile('posts', `${userId}/${Date.now()}-thumb.jpg`, localUri, 'image/jpeg');
}

export async function uploadReactionImage(userId: string, localUri: string) {
  return uploadLocalFile('reactions', `${userId}/${Date.now()}.jpg`, localUri, 'image/jpeg');
}

export async function createPost(params: {
  userId: string;
  videoUrl: string;
  thumbnailUrl?: string | null;
  caption?: string;
  subjectTag?: string;
  durationSeconds?: number;
  playbackRate?: number;
}) {
  const { error } = await supabase.from('posts').insert({
    user_id: params.userId,
    video_url: params.videoUrl,
    thumbnail_url: params.thumbnailUrl ?? null,
    caption: params.caption || null,
    subject_tag: params.subjectTag || null,
    duration_seconds: params.durationSeconds,
    playback_rate: params.playbackRate ?? 8,
  });
  if (error) throw error;
}

export async function fetchFriends(userId: string): Promise<Profile[]> {
  const { data, error } = await supabase
    .from('friendships')
    .select('requester_id, addressee_id, requester:profiles!friendships_requester_id_fkey(*), addressee:profiles!friendships_addressee_id_fkey(*)')
    .eq('status', 'accepted')
    .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`);

  if (error) throw error;
  return (data ?? []).map((row: any) => (row.requester_id === userId ? row.addressee : row.requester));
}

export async function fetchIncomingRequests(userId: string): Promise<(Friendship & { requester: Profile })[]> {
  const { data, error } = await supabase
    .from('friendships')
    .select('*, requester:profiles!friendships_requester_id_fkey(*)')
    .eq('addressee_id', userId)
    .eq('status', 'pending');

  if (error) throw error;
  return (data ?? []) as unknown as (Friendship & { requester: Profile })[];
}

export async function searchProfileByUsername(username: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .ilike('username', username.trim())
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function sendFriendRequest(requesterId: string, addresseeId: string) {
  const { error } = await supabase
    .from('friendships')
    .insert({ requester_id: requesterId, addressee_id: addresseeId, status: 'pending' });
  if (error) throw error;
}

export async function respondToFriendRequest(friendshipId: string, accept: boolean) {
  const { error } = await supabase
    .from('friendships')
    .update({ status: accept ? 'accepted' : 'declined' })
    .eq('id', friendshipId);
  if (error) throw error;
}

export async function fetchReactions(postId: string): Promise<ReactionWithReactor[]> {
  const { data, error } = await supabase
    .from('reactions')
    .select('*, reactor:profiles(*)')
    .eq('post_id', postId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as ReactionWithReactor[];
}

export async function addReaction(params: {
  postId: string;
  reactorId: string;
  reactionImageUrl: string;
  emoji?: string;
}) {
  const { error } = await supabase.from('reactions').upsert(
    {
      post_id: params.postId,
      reactor_id: params.reactorId,
      reaction_image_url: params.reactionImageUrl,
      emoji: params.emoji || null,
    },
    { onConflict: 'post_id,reactor_id' }
  );
  if (error) throw error;
}

export async function reportPost(postId: string, reporterId: string, reason?: string) {
  const { error } = await supabase.from('reports').upsert(
    { post_id: postId, reporter_id: reporterId, reason: reason || null },
    { onConflict: 'post_id,reporter_id' }
  );
  if (error) throw error;
}

export async function blockUser(blockerId: string, blockedId: string) {
  const { error } = await supabase.from('blocks').insert({ blocker_id: blockerId, blocked_id: blockedId });
  if (error && !error.message.includes('duplicate')) throw error;
}

export function tempFilePath(extension: string): string {
  return new File(Paths.cache, `${Date.now()}.${extension}`).uri;
}
