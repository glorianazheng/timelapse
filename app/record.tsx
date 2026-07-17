import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CameraView, CameraType, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../components/Button';
import { colors, radii, spacing } from '../lib/theme';

const MAX_DURATION_SECONDS = 3 * 60 * 60;

function formatElapsed(seconds: number) {
  const mins = Math.floor(seconds / 60)
    .toString()
    .padStart(2, '0');
  const secs = Math.floor(seconds % 60)
    .toString()
    .padStart(2, '0');
  return `${mins}:${secs}`;
}

export default function RecordScreen() {
  const insets = useSafeAreaInsets();
  const cameraRef = useRef<CameraView>(null);
  const [facing, setFacing] = useState<CameraType>('back');
  const [isRecording, setIsRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [micPermission, requestMicPermission] = useMicrophonePermissions();

  useEffect(() => {
    if (!cameraPermission?.granted) requestCameraPermission();
    if (!micPermission?.granted) requestMicPermission();
  }, [cameraPermission, micPermission]);

  useEffect(() => {
    if (!isRecording) return;
    const interval = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(interval);
  }, [isRecording]);

  if (!cameraPermission || !micPermission) {
    return <View style={styles.container} />;
  }

  if (!cameraPermission.granted || !micPermission.granted) {
    return (
      <View style={[styles.container, styles.permissionContainer]}>
        <StatusBar style="light" />
        <Text style={styles.permissionText}>
          Lockedcam needs camera and microphone access to record your study timelapse.
        </Text>
        <Button
          label="Grant permissions"
          onPress={() => {
            requestCameraPermission();
            requestMicPermission();
          }}
        />
      </View>
    );
  }

  const startRecording = async () => {
    if (!cameraRef.current) return;
    setIsRecording(true);
    setElapsed(0);
    try {
      const video = await cameraRef.current.recordAsync({ maxDuration: MAX_DURATION_SECONDS });
      setIsRecording(false);
      if (video?.uri) {
        router.replace({
          pathname: '/post-preview',
          params: { videoUri: video.uri, duration: String(elapsed) },
        });
      }
    } catch {
      setIsRecording(false);
    }
  };

  const stopRecording = () => {
    cameraRef.current?.stopRecording();
  };

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      <CameraView ref={cameraRef} style={StyleSheet.absoluteFill} facing={facing} mode="video" mute={false} />

      <View style={[styles.topBar, { top: insets.top + spacing.sm }]}>
        <Pressable style={styles.iconButton} onPress={() => router.back()}>
          <Text style={styles.iconText}>✕</Text>
        </Pressable>
        {isRecording ? (
          <View style={styles.timerPill}>
            <View style={styles.recDot} />
            <Text style={styles.timerText}>{formatElapsed(elapsed)}</Text>
          </View>
        ) : (
          <View />
        )}
        <Pressable
          style={styles.iconButton}
          onPress={() => setFacing((f) => (f === 'back' ? 'front' : 'back'))}
          disabled={isRecording}
        >
          <Text style={styles.iconText}>🔄</Text>
        </Pressable>
      </View>

      <View style={[styles.bottomBar, { bottom: insets.bottom + spacing.lg }]}>
        <Pressable
          style={[styles.shutter, isRecording && styles.shutterRecording]}
          onPress={isRecording ? stopRecording : startRecording}
        >
          <View style={isRecording ? styles.shutterStopIcon : styles.shutterRecordIcon} />
        </Pressable>
        <Text style={styles.hint}>{isRecording ? 'Tap to stop' : 'Tap to start your study timelapse'}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.cameraBackground },
  permissionContainer: { alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.md },
  permissionText: { color: colors.cameraText, textAlign: 'center', fontSize: 15 },
  topBar: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconText: { fontSize: 18 },
  timerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: 'rgba(0,0,0,0.4)',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
  },
  recDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#E06D50' },
  timerText: { color: colors.cameraText, fontVariant: ['tabular-nums'], fontWeight: '600' },
  bottomBar: { position: 'absolute', left: 0, right: 0, alignItems: 'center', gap: spacing.sm },
  shutter: {
    width: 76,
    height: 76,
    borderRadius: radii.pill,
    borderWidth: 4,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterRecording: { borderColor: '#E06D50' },
  shutterRecordIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#E06D50' },
  shutterStopIcon: { width: 28, height: 28, borderRadius: 6, backgroundColor: '#E06D50' },
  hint: { color: colors.cameraTextMuted, fontSize: 13 },
});
