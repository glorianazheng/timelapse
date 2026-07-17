import { useEffect, useRef, useState } from 'react';
import { Alert, FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { StatusBar } from 'expo-status-bar';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../lib/auth-context';
import { blockUser, fetchPost, fetchReactions, addReaction, reportPost, uploadReactionImage } from '../../lib/api';
import { PostWithAuthor, ReactionWithReactor } from '../../lib/database.types';
import { Button } from '../../components/Button';
import { colors, radii, spacing } from '../../lib/theme';
import { timeAgo } from '../../lib/date';

const EMOJIS = ['🔥', '😮', '💀', '🥹', '👏', '💪'];

export default function PostDetailScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const [post, setPost] = useState<PostWithAuthor | null>(null);
  const [reactions, setReactions] = useState<ReactionWithReactor[]>([]);
  const [isReacting, setIsReacting] = useState(false);
  const [selfieUri, setSelfieUri] = useState<string | null>(null);
  const [selectedEmoji, setSelectedEmoji] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);

  const player = useVideoPlayer(post?.video_url ?? null, (p) => {
    p.loop = true;
    p.playbackRate = post?.playback_rate ?? 8;
    p.play();
  });

  const load = async () => {
    if (!id) return;
    const [postData, reactionData] = await Promise.all([fetchPost(id), fetchReactions(id)]);
    setPost(postData);
    setReactions(reactionData);
  };

  useEffect(() => {
    load();
  }, [id]);

  const startReacting = async () => {
    if (!cameraPermission?.granted) await requestCameraPermission();
    setIsReacting(true);
  };

  const takeSelfie = async () => {
    const photo = await cameraRef.current?.takePictureAsync();
    if (photo?.uri) setSelfieUri(photo.uri);
  };

  const submitReaction = async () => {
    if (!session || !selfieUri || !id) return;
    setSubmitting(true);
    try {
      const imageUrl = await uploadReactionImage(session.user.id, selfieUri);
      await addReaction({
        postId: id,
        reactorId: session.user.id,
        reactionImageUrl: imageUrl,
        emoji: selectedEmoji ?? undefined,
      });
      setIsReacting(false);
      setSelfieUri(null);
      setSelectedEmoji(null);
      await load();
    } finally {
      setSubmitting(false);
    }
  };

  const showModerationMenu = () => {
    if (!post || !session || post.user_id === session.user.id) return;
    Alert.alert(post.author.username, undefined, [
      {
        text: 'Report post',
        style: 'destructive',
        onPress: async () => {
          await reportPost(post.id, session.user.id);
          Alert.alert('Reported', "Thanks — we'll take a look.");
        },
      },
      {
        text: `Block ${post.author.username}`,
        style: 'destructive',
        onPress: async () => {
          await blockUser(session.user.id, post.user_id);
          router.back();
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  if (isReacting) {
    return (
      <View style={[styles.container, styles.reactingContainer]}>
        <StatusBar style="light" />
        {selfieUri ? (
          <Image source={{ uri: selfieUri }} style={StyleSheet.absoluteFill} />
        ) : (
          <CameraView ref={cameraRef} style={StyleSheet.absoluteFill} facing="front" />
        )}

        <View style={[styles.reactBottomBar, { bottom: insets.bottom + spacing.lg }]}>
          {selfieUri ? (
            <>
              <View style={styles.emojiRow}>
                {EMOJIS.map((emoji) => (
                  <Text
                    key={emoji}
                    onPress={() => setSelectedEmoji(selectedEmoji === emoji ? null : emoji)}
                    style={[styles.emoji, selectedEmoji === emoji && styles.emojiSelected]}
                  >
                    {emoji}
                  </Text>
                ))}
              </View>
              <Button label="Send reaction" onPress={submitReaction} loading={submitting} />
              <Button label="Retake" variant="secondary" onPress={() => setSelfieUri(null)} disabled={submitting} />
            </>
          ) : (
            <Pressable style={styles.shutter} onPress={takeSelfie} />
          )}
        </View>

        <Pressable style={[styles.closeButton, { top: insets.top + spacing.sm }]} onPress={() => setIsReacting(false)}>
          <Text style={styles.closeText}>✕</Text>
        </Pressable>
      </View>
    );
  }

  if (!post) {
    return <View style={styles.container} />;
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingTop: insets.top + spacing.md }}>
      <View style={styles.topRow}>
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backText}>← Back</Text>
        </Pressable>
        {session && post.user_id !== session.user.id ? (
          <Pressable style={styles.backButton} onPress={showModerationMenu}>
            <Text style={styles.backText}>⋯</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.header}>
        <Text style={styles.username}>{post.author.username}</Text>
        <Text style={styles.meta}>
          {timeAgo(post.posted_at)}
          {post.subject_tag ? ` · ${post.subject_tag}` : ''}
        </Text>
      </View>

      <VideoView style={styles.video} player={player} contentFit="cover" nativeControls />

      {post.caption ? <Text style={styles.caption}>{post.caption}</Text> : null}

      <Button label="React with a selfie" onPress={startReacting} style={{ margin: spacing.md }} />

      <Text style={styles.reactionsTitle}>Reactions ({reactions.length})</Text>
      <FlatList
        data={reactions}
        keyExtractor={(item) => item.id}
        horizontal
        contentContainerStyle={{ gap: spacing.sm, paddingHorizontal: spacing.md, paddingBottom: spacing.xl }}
        renderItem={({ item }) => (
          <View style={styles.reactionItem}>
            <Image source={{ uri: item.reaction_image_url }} style={styles.reactionImage} />
            {item.emoji ? <Text style={styles.reactionEmoji}>{item.emoji}</Text> : null}
            <Text style={styles.reactionName}>{item.reactor.username}</Text>
          </View>
        )}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  reactingContainer: { backgroundColor: colors.cameraBackground },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  backButton: { paddingHorizontal: spacing.md, marginBottom: spacing.sm },
  backText: { color: colors.text, fontSize: 16 },
  header: { paddingHorizontal: spacing.md, marginBottom: spacing.sm },
  username: { color: colors.text, fontSize: 18, fontWeight: '700' },
  meta: { color: colors.textMuted, fontSize: 13 },
  video: { width: '100%', aspectRatio: 9 / 16, backgroundColor: '#000' },
  caption: { color: colors.text, padding: spacing.md, fontSize: 15 },
  reactionsTitle: { color: colors.text, fontWeight: '600', paddingHorizontal: spacing.md, marginBottom: spacing.sm },
  reactionItem: { alignItems: 'center', width: 72 },
  reactionImage: { width: 64, height: 64, borderRadius: radii.pill, backgroundColor: colors.surfaceAlt },
  reactionEmoji: { fontSize: 16, marginTop: -12 },
  reactionName: { color: colors.textMuted, fontSize: 11, marginTop: spacing.xs },
  reactBottomBar: { position: 'absolute', left: spacing.lg, right: spacing.lg, alignItems: 'center', gap: spacing.md },
  emojiRow: { flexDirection: 'row', gap: spacing.sm, backgroundColor: 'rgba(0,0,0,0.5)', padding: spacing.sm, borderRadius: radii.pill },
  emoji: { fontSize: 24, opacity: 0.5 },
  emojiSelected: { opacity: 1 },
  shutter: {
    width: 72,
    height: 72,
    borderRadius: radii.pill,
    borderWidth: 4,
    borderColor: '#fff',
    alignSelf: 'center',
  },
  closeButton: {
    position: 'absolute',
    left: spacing.md,
    width: 36,
    height: 36,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: { color: colors.cameraText, fontSize: 16 },
});
