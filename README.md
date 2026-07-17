# Lockedcam

A BeReal-style app for students: film a study session, post the timelapse, react to friends' sessions with a selfie, and keep a streak.

This is an MVP scaffold built with Expo (React Native) + Supabase, following the build order in the product spec.

## Stack

- **App**: Expo SDK 57 (React Native, TypeScript), file-based routing via `expo-router`
- **Backend**: Supabase (Postgres + Auth + Storage), row-level security enforces the friends-only feed
- **Camera/video**: `expo-camera` for capture, `expo-video` for playback
- **Notifications**: `expo-notifications` for the daily study reminder

## Setup

1. Create a Supabase project at [supabase.com](https://supabase.com).
2. Run `supabase/migrations/0001_init.sql` against it (via the SQL editor, or `supabase db push` if you link the project with the Supabase CLI). This creates the schema, RLS policies, triggers, and the `posts`/`reactions` storage buckets.
3. Copy `.env.example` to `.env` and fill in your project's URL and anon key:
   ```
   EXPO_PUBLIC_SUPABASE_URL=...
   EXPO_PUBLIC_SUPABASE_ANON_KEY=...
   ```
4. Install dependencies and start the dev server:
   ```
   npm install
   npx expo start
   ```
   Open in Expo Go or a dev client on iOS/Android (camera/recording features need a real device, not a simulator, for meaningful testing).

## Product decisions locked in for this MVP

- **Daily prompt**: per-user randomized window (picked once when a user enables notifications in Settings), not a single simultaneous BeReal-style push to everyone.
- **No late penalty**: posts aren't marked or penalized for timing.
- **No minimum session length**: any recording length counts as a valid post.
- **Both platforms**: single Expo codebase targets iOS and Android.
- The "post to unlock the feed" mechanic is implemented (feed is locked until you've posted for the day).
- **Calendar view**: the profile shows a monthly calendar of posted days; tapping a green day opens that day's timelapse.
- **Report/block**: any post has a "⋯" menu to report it or block its author; blocking hides posts in both directions at the database (RLS) level.

## Known MVP trade-offs (flagged for follow-up)

- **Timelapse speed-up is done at playback, not upload.** The record screen captures a normal video via `CameraView.recordAsync`; the feed and post-detail screens play it back at 8x speed (muted) via `expo-video`'s `playbackRate`. This avoids depending on `ffmpeg-kit-react-native`, which was retired/archived and is no longer a viable dependency for Expo apps. It means raw (non-sped-up) video is uploaded, which is heavier than the spec's "upload only the sped-up clip" goal — a real fix needs either a server-side transcode step (e.g. a Supabase Edge Function or separate media service running ffmpeg) or a native frame-sampling capture pipeline.
- **No thumbnail generation.** `thumbnail_url` exists in the schema but posts currently render the live video directly in the feed instead of a static thumbnail.
- **Email/password auth only.** Google/Apple sign-in from the spec isn't wired up yet; Supabase Auth supports both as a follow-up (needs OAuth app credentials).
- **Daily reminder time doesn't re-randomize each day.** It's picked once when notifications are enabled and repeats at that same time via a local daily-trigger notification. A different time every day would need a server-scheduled push.
- **Streak/day boundaries use UTC**, not each user's local timezone.

## Design system

The approved visual direction (paper-white + moss green, light-first, system type, camera screens always dark) lives in `lib/theme.ts`. Amber is reserved for streaks. Full spec with palette/typography/component reference: see the "Lockedcam Design System" artifact from the build session.

## Project layout

```
app/                  expo-router screens (file-based routing)
  (auth)/              login, signup
  (tabs)/              feed, friends, profile
  record.tsx           camera capture screen
  post-preview.tsx     caption/tag + upload
  post/[id].tsx        post detail + reaction capture
  settings.tsx
components/           shared UI (Button, TextField, PostCard, CalendarView)
lib/                  supabase client, auth context, data access (api.ts), notifications, theme
supabase/migrations/  SQL schema, RLS policies, triggers, storage bucket policies
```
