import { useCallback, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, router } from 'expo-router';
import { useAuth } from '../../lib/auth-context';
import { fetchTodayFeed } from '../../lib/api';
import { PostWithAuthor } from '../../lib/database.types';
import { PostCard } from '../../components/PostCard';
import { Button } from '../../components/Button';
import { colors, spacing } from '../../lib/theme';
import { isTodayUtc } from '../../lib/date';

export default function FeedScreen() {
  const { profile, refreshProfile } = useAuth();
  const [posts, setPosts] = useState<PostWithAuthor[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    await refreshProfile();
    const data = await fetchTodayFeed();
    setPosts(data);
  }, [refreshProfile]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      load().finally(() => setLoading(false));
    }, [load])
  );

  const hasPostedToday = isTodayUtc(profile?.last_post_date ?? null);

  if (loading) {
    return <View style={styles.container} />;
  }

  if (!hasPostedToday) {
    return (
      <View style={[styles.container, styles.locked]}>
        <Text style={styles.lockedTitle}>Time to study 📚</Text>
        <Text style={styles.lockedSubtitle}>
          Post your own timelapse to unlock today's feed and see what your friends are working on.
        </Text>
        <Button label="Start Timelapse" onPress={() => router.push('/record')} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={posts}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <PostCard post={item} />}
        contentContainerStyle={{ paddingTop: spacing.lg, paddingBottom: spacing.xl }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
            tintColor={colors.primary}
          />
        }
        ListHeaderComponent={
          <View style={styles.listHeader}>
            <Text style={styles.title}>Today's timelapses</Text>
            <Button label="+ Post" onPress={() => router.push('/record')} style={styles.postButton} />
          </View>
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>No posts yet today. Check back soon!</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  locked: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xl, gap: spacing.md },
  lockedTitle: { color: colors.text, fontSize: 24, fontWeight: '700' },
  lockedSubtitle: { color: colors.textMuted, fontSize: 15, textAlign: 'center', marginBottom: spacing.md },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
  },
  title: { color: colors.text, fontSize: 22, fontWeight: '700' },
  postButton: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  empty: { padding: spacing.xl, alignItems: 'center' },
  emptyText: { color: colors.textMuted },
});
