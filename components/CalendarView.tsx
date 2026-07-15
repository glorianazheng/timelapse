import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Post } from '../lib/database.types';
import { colors, radii, spacing } from '../lib/theme';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

// Day keys use the UTC calendar date of posted_at, matching how streaks are
// counted in the update_streak_on_post trigger.
function dayKey(year: number, month: number, day: number) {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function CalendarView({ posts }: { posts: Post[] }) {
  const now = new Date();
  const [year, setYear] = useState(now.getUTCFullYear());
  const [month, setMonth] = useState(now.getUTCMonth());

  const postsByDay = useMemo(() => {
    const map = new Map<string, string>();
    // Feed order is newest-first; keep the earliest post of each day so a
    // tap opens that day's first session.
    for (const post of posts) {
      map.set(post.posted_at.slice(0, 10), post.id);
    }
    return map;
  }, [posts]);

  const todayKey = new Date().toISOString().slice(0, 10);
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const firstWeekday = new Date(Date.UTC(year, month, 1)).getUTCDay();
  const isCurrentMonth = year === now.getUTCFullYear() && month === now.getUTCMonth();

  const goToPrevMonth = () => {
    if (month === 0) {
      setYear(year - 1);
      setMonth(11);
    } else {
      setMonth(month - 1);
    }
  };

  const goToNextMonth = () => {
    if (isCurrentMonth) return;
    if (month === 11) {
      setYear(year + 1);
      setMonth(0);
    } else {
      setMonth(month + 1);
    }
  };

  const cells: (number | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={goToPrevMonth} hitSlop={8} style={styles.arrow}>
          <Text style={styles.arrowText}>‹</Text>
        </Pressable>
        <Text style={styles.month}>
          {MONTHS[month]} {year}
        </Text>
        <Pressable onPress={goToNextMonth} hitSlop={8} style={[styles.arrow, isCurrentMonth && styles.arrowDisabled]}>
          <Text style={styles.arrowText}>›</Text>
        </Pressable>
      </View>

      <View style={styles.grid}>
        {WEEKDAYS.map((d, i) => (
          <Text key={`dow-${i}`} style={styles.weekday}>
            {d}
          </Text>
        ))}
        {cells.map((day, i) => {
          if (day === null) return <View key={`blank-${i}`} style={styles.cell} />;
          const key = dayKey(year, month, day);
          const postId = postsByDay.get(key);
          const isToday = key === todayKey;
          return (
            <Pressable
              key={key}
              style={[styles.cell, styles.day, postId && styles.dayFilled, isToday && styles.dayToday]}
              onPress={postId ? () => router.push(`/post/${postId}`) : undefined}
            >
              <Text style={[styles.dayText, postId && styles.dayTextFilled]}>{day}</Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.hint}>Tap a green day to rewatch that session</Text>
    </View>
  );
}

const CELL_GAP = 4;
// 7 columns at 13% + 6 gaps must stay under 100% of the container width.
const CELL_WIDTH = '13%' as const;

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.sm,
    alignSelf: 'stretch',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  arrow: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowDisabled: { opacity: 0.3 },
  arrowText: { color: colors.textMuted, fontSize: 20, lineHeight: 22 },
  month: { color: colors.text, fontSize: 15, fontWeight: '700' },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: CELL_GAP,
  },
  weekday: {
    width: CELL_WIDTH,
    textAlign: 'center',
    color: colors.textMuted,
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  cell: {
    width: CELL_WIDTH,
    aspectRatio: 1,
  },
  day: {
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayFilled: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  dayToday: {
    borderColor: colors.amber,
    borderWidth: 2,
  },
  dayText: { color: colors.textMuted, fontSize: 12 },
  dayTextFilled: { color: colors.primary, fontWeight: '700' },
  hint: { color: colors.textMuted, fontSize: 11, textAlign: 'center' },
});
