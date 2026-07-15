import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Image } from 'expo-image';
import { useAuth } from '../../lib/auth-context';
import {
  fetchFriends,
  fetchIncomingRequests,
  respondToFriendRequest,
  searchProfileByUsername,
  sendFriendRequest,
} from '../../lib/api';
import { Friendship, Profile } from '../../lib/database.types';
import { Button } from '../../components/Button';
import { TextField } from '../../components/TextField';
import { colors, radii, spacing } from '../../lib/theme';

export default function FriendsScreen() {
  const { session } = useAuth();
  const [friends, setFriends] = useState<Profile[]>([]);
  const [requests, setRequests] = useState<(Friendship & { requester: Profile })[]>([]);
  const [query, setQuery] = useState('');
  const [searchResult, setSearchResult] = useState<Profile | null | undefined>(undefined);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    if (!session) return;
    const [friendsData, requestsData] = await Promise.all([
      fetchFriends(session.user.id),
      fetchIncomingRequests(session.user.id),
    ]);
    setFriends(friendsData);
    setRequests(requestsData);
  }, [session]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const handleSearch = async () => {
    setSearchError(null);
    setSearchResult(undefined);
    if (!query.trim()) return;
    const result = await searchProfileByUsername(query);
    if (result?.id === session?.user.id) {
      setSearchError("That's you!");
      setSearchResult(null);
      return;
    }
    setSearchResult(result);
    if (!result) setSearchError('No user found with that username.');
  };

  const handleAdd = async () => {
    if (!session || !searchResult) return;
    setSending(true);
    try {
      await sendFriendRequest(session.user.id, searchResult.id);
      setSearchResult(null);
      setQuery('');
    } catch (e: any) {
      setSearchError(e.message ?? 'Could not send request.');
    } finally {
      setSending(false);
    }
  };

  const handleRespond = async (friendshipId: string, accept: boolean) => {
    await respondToFriendRequest(friendshipId, accept);
    load();
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={friends}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: spacing.md, gap: spacing.sm }}
        ListHeaderComponent={
          <View style={{ gap: spacing.lg, marginBottom: spacing.lg }}>
            <Text style={styles.title}>Friends</Text>

            <View style={styles.searchRow}>
              <View style={{ flex: 1 }}>
                <TextField
                  placeholder="Search by username"
                  value={query}
                  onChangeText={(t) => {
                    setQuery(t);
                    setSearchResult(undefined);
                    setSearchError(null);
                  }}
                  onSubmitEditing={handleSearch}
                />
              </View>
              <Button label="Search" onPress={handleSearch} style={styles.searchButton} />
            </View>

            {searchError ? <Text style={styles.error}>{searchError}</Text> : null}

            {searchResult ? (
              <View style={styles.row}>
                <Text style={styles.username}>{searchResult.username}</Text>
                <Button label="Add friend" onPress={handleAdd} loading={sending} style={styles.smallButton} />
              </View>
            ) : null}

            {requests.length > 0 ? (
              <View style={{ gap: spacing.sm }}>
                <Text style={styles.sectionTitle}>Friend requests</Text>
                {requests.map((req) => (
                  <View key={req.id} style={styles.row}>
                    <Text style={styles.username}>{req.requester.username}</Text>
                    <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                      <Button label="Accept" onPress={() => handleRespond(req.id, true)} style={styles.smallButton} />
                      <Button
                        label="Decline"
                        variant="secondary"
                        onPress={() => handleRespond(req.id, false)}
                        style={styles.smallButton}
                      />
                    </View>
                  </View>
                ))}
              </View>
            ) : null}

            <Text style={styles.sectionTitle}>Your friends ({friends.length})</Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.row}>
            {item.avatar_url ? (
              <Image source={{ uri: item.avatar_url }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.avatarFallback]}>
                <Text style={styles.avatarInitial}>{item.username[0]?.toUpperCase()}</Text>
              </View>
            )}
            <Text style={styles.username}>{item.username}</Text>
          </View>
        )}
        ListEmptyComponent={
          <Text style={styles.empty}>No friends yet. Search for a username above to add one.</Text>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  title: { color: colors.text, fontSize: 22, fontWeight: '700' },
  sectionTitle: { color: colors.textMuted, fontSize: 13, fontWeight: '600', textTransform: 'uppercase' },
  searchRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  searchButton: { paddingHorizontal: spacing.md },
  smallButton: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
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
  username: { color: colors.text, fontSize: 15, fontWeight: '600', flex: 1 },
  error: { color: colors.danger, fontSize: 13 },
  empty: { color: colors.textMuted, textAlign: 'center', marginTop: spacing.lg },
});
