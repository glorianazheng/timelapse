import { useEffect, useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '../lib/supabase';
import { disableDailyPrompt, enableDailyPrompt, getStoredPromptTime } from '../lib/notifications';
import { Button } from '../components/Button';
import { colors, radii, spacing } from '../lib/theme';

function formatTime(hour: number, minute: number) {
  const period = hour >= 12 ? 'PM' : 'AM';
  const displayHour = ((hour + 11) % 12) + 1;
  return `${displayHour}:${minute.toString().padStart(2, '0')} ${period}`;
}

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const [promptEnabled, setPromptEnabled] = useState(false);
  const [promptTime, setPromptTime] = useState<{ hour: number; minute: number } | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    getStoredPromptTime().then((time) => {
      setPromptTime(time);
      setPromptEnabled(!!time);
    });
  }, []);

  const togglePrompt = async (value: boolean) => {
    setPromptEnabled(value);
    if (value) {
      const time = await enableDailyPrompt();
      if (time) {
        setPromptTime(time);
      } else {
        setPromptEnabled(false);
      }
    } else {
      await disableDailyPrompt();
      setPromptTime(null);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    await supabase.auth.signOut();
    router.replace('/(auth)/login');
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top + spacing.lg }]}>
      <Text style={styles.title}>Settings</Text>

      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Text style={styles.rowLabel}>Daily study reminder</Text>
          {promptTime ? (
            <Text style={styles.rowSubtitle}>Today at {formatTime(promptTime.hour, promptTime.minute)}</Text>
          ) : (
            <Text style={styles.rowSubtitle}>Get a nudge to post your timelapse each day</Text>
          )}
        </View>
        <Switch value={promptEnabled} onValueChange={togglePrompt} />
      </View>

      <Button label="Sign out" variant="danger" onPress={handleSignOut} loading={signingOut} style={{ marginTop: spacing.xl }} />
      <Button label="Close" variant="secondary" onPress={() => router.back()} style={{ marginTop: spacing.md }} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, padding: spacing.lg },
  title: { color: colors.text, fontSize: 24, fontWeight: '700', marginBottom: spacing.lg },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.md,
  },
  rowLabel: { color: colors.text, fontSize: 15, fontWeight: '600' },
  rowSubtitle: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
});
