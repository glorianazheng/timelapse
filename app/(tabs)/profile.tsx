import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Image } from 'expo-image';
import { useAuth } from '../../lib/auth-context';
import { fetchProfilePosts } from '../../lib/api';
import { PostWithAuthor } from '../../lib/database.types';
import { CalendarView } from '../../components/CalendarView';
import { colors, radii, spacing } from '../../lib/theme';

const COLUMN_COUNT = 3;

export default function ProfileScreen() {
  const { session, profile, refreshProfile } = useAuth();
  const [posts, setPosts] = useState<PostWithAuthor[]>([]);

  useFocusEffect(
    useCallback(() => {
      if (!session) return;
      refreshProfile();
      fetchProfilePosts(session.user.id).then(setPosts);
    }, [session, refreshProfile])
  );

  if (!profile) return <View style={styles.container} />;

  return (
    <FlatList
      style={styles.container}
      data={posts}
      keyExtractor={(item) => item.id}
      numColumns={COLUMN_COUNT}
      contentContainerStyle={{ padding: spacing.sm }}
      ListHeaderComponent={
        <View style={styles.header}>
          <Pressable style={styles.settingsButton} onPress={() => router.push('/settings')}>
            <Text style={styles.settingsText}>⚙️</Text>
          </Pressable>

          {profile.avatar_url ? (
            <Image source={{ uri: profile.avatar_url }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.avatarFallback]}>
              <Text style={styles.avatarInitial}>{profile.username[0]?.toUpperCase()}</Text>
            </View>
          )}
          <Text style={styles.username}>{profile.username}</Text>

          <View style={styles.streakPill}>
            <Text style={styles.streakEmoji}>🔥</Text>
            <Text style={styles.streakText}>{profile.streak_count} day streak</Text>
          </View>

          <View style={{ alignSelf: 'stretch', paddingHorizontal: spacing.sm, marginTop: spacing.sm }}>
            <CalendarView posts={posts} />
          </View>

          <Text style={styles.sectionTitle}>Your timelapses ({posts.length})</Text>
        </View>
      }
      renderItem={({ item }) => (
        <Pressable style={styles.gridItem} onPress={() => router.push(`/post/${item.id}`)}>
          <View style={styles.gridThumb}>
            <Text style={styles.gridSubject}>{item.subject_tag ?? '📚'}</Text>
          </View>
        </Pressable>
      )}
      ListEmptyComponent={<Text style={styles.empty}>No timelapses posted yet.</Text>}
    />
  );
}

const THUMB_SIZE = 110;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { alignItems: 'center', paddingVertical: spacing.lg, gap: spacing.sm },
  settingsButton: { position: 'absolute', right: spacing.md, top: spacing.md },
  settingsText: { fontSize: 22 },
  avatar: { width: 84, height: 84, borderRadius: radii.pill },
  avatarFallback: {
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: { color: colors.primary, fontSize: 28, fontWeight: '700' },
  username: { color: colors.text, fontSize: 20, fontWeight: '700' },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.amberSoft,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
  },
  streakEmoji: { fontSize: 14 },
  streakText: { color: colors.amber, fontSize: 13, fontWeight: '700' },
  sectionTitle: { color: colors.textMuted, fontSize: 13, fontWeight: '600', marginTop: spacing.md },
  gridItem: { width: THUMB_SIZE, height: THUMB_SIZE, margin: spacing.xs / 2 },
  gridThumb: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridSubject: { fontSize: 24 },
  empty: { color: colors.textMuted, textAlign: 'center', marginTop: spacing.lg },
});
