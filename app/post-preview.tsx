import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../lib/auth-context';
import { createPost, uploadPostVideo } from '../lib/api';
import { Button } from '../components/Button';
import { TextField } from '../components/TextField';
import { colors, spacing } from '../lib/theme';

const SUBJECT_TAGS = ['Math', 'Chem', 'Bio', 'CS', 'Thesis', 'Reading', 'Other'];

export default function PostPreviewScreen() {
  const insets = useSafeAreaInsets();
  const { videoUri, duration } = useLocalSearchParams<{ videoUri: string; duration: string }>();
  const { session, refreshProfile } = useAuth();
  const [caption, setCaption] = useState('');
  const [subjectTag, setSubjectTag] = useState<string | null>(null);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const player = useVideoPlayer(videoUri, (p) => {
    p.loop = true;
    p.muted = true;
    p.playbackRate = 8;
    p.play();
  });

  const handlePost = async () => {
    if (!session || !videoUri) return;
    setPosting(true);
    setError(null);
    try {
      const videoUrl = await uploadPostVideo(session.user.id, videoUri);
      await createPost({
        userId: session.user.id,
        videoUrl,
        caption,
        subjectTag: subjectTag ?? undefined,
        durationSeconds: Number(duration) || undefined,
      });
      await refreshProfile();
      router.replace('/(tabs)');
    } catch (e: any) {
      setError(e.message ?? 'Something went wrong while posting.');
      setPosting(false);
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Ready to post?</Text>

        <VideoView style={styles.video} player={player} contentFit="cover" nativeControls={false} />

        <TextField
          label="Caption (optional)"
          value={caption}
          onChangeText={setCaption}
          placeholder="How'd it go?"
          multiline
        />

        <View>
          <Text style={styles.tagLabel}>Subject (optional)</Text>
          <View style={styles.tagRow}>
            {SUBJECT_TAGS.map((tag) => {
              const selected = subjectTag === tag;
              return (
                <Text
                  key={tag}
                  onPress={() => setSubjectTag(selected ? null : tag)}
                  style={[styles.tag, selected && styles.tagSelected]}
                >
                  {tag}
                </Text>
              );
            })}
          </View>
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Button label="Post" onPress={handlePost} loading={posting} />
        <Button label="Discard" variant="secondary" onPress={() => router.replace('/record')} disabled={posting} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xl },
  title: { color: colors.text, fontSize: 22, fontWeight: '700', textAlign: 'center' },
  video: { width: '100%', aspectRatio: 9 / 16, borderRadius: 20, backgroundColor: '#000' },
  tagLabel: { color: colors.textMuted, fontSize: 13, fontWeight: '500', marginBottom: spacing.xs },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tag: {
    color: colors.textMuted,
    backgroundColor: 'transparent',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 999,
    fontSize: 13,
    fontWeight: '600',
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  tagSelected: { backgroundColor: colors.primarySoft, borderColor: colors.primary, color: colors.primary },
  error: { color: colors.danger, textAlign: 'center' },
});
