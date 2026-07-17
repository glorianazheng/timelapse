import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { router } from 'expo-router';
import { PostWithAuthor } from '../lib/database.types';
import { colors, radii, spacing } from '../lib/theme';
import { timeAgo } from '../lib/date';

export function PostCard({ post }: { post: PostWithAuthor }) {
  const player = useVideoPlayer(post.video_url, (p) => {
    p.loop = true;
    p.muted = true;
    p.playbackRate = post.playback_rate ?? 8;
    p.play();
  });

  useEffect(() => {
    return () => player.release();
  }, [player]);

  return (
    <Pressable style={styles.card} onPress={() => router.push(`/post/${post.id}`)}>
      <View style={styles.header}>
        {post.author.avatar_url ? (
          <Image source={{ uri: post.author.avatar_url }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, styles.avatarFallback]}>
            <Text style={styles.avatarInitial}>{post.author.username[0]?.toUpperCase()}</Text>
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Text style={styles.username}>{post.author.username}</Text>
          <Text style={styles.meta}>
            {timeAgo(post.posted_at)}
            {post.subject_tag ? ` · ${post.subject_tag}` : ''}
          </Text>
        </View>
      </View>

      <VideoView style={styles.video} player={player} contentFit="cover" nativeControls={false} />

      {post.caption ? <Text style={styles.caption}>{post.caption}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    marginHorizontal: spacing.md,
    marginBottom: spacing.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    gap: spacing.sm,
  },
  avatar: { width: 36, height: 36, borderRadius: radii.pill },
  avatarFallback: {
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: { color: colors.primary, fontWeight: '700' },
  username: { color: colors.text, fontWeight: '600', fontSize: 15 },
  meta: { color: colors.textMuted, fontSize: 12 },
  video: { width: '100%', aspectRatio: 9 / 16, backgroundColor: '#000' },
  caption: { color: colors.text, padding: spacing.md, fontSize: 14 },
});
