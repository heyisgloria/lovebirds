# Lovebirds 🐦💞

A private app for two: POV stories, a locked daily question, 11 games with crowns, Sunday letters,
open-when letters, time capsules, a shared baby to raise, chat with voice notes, and push
notifications on iPhone and Android.

Live: https://heyisgloria.github.io/lovebirds/

## Stack
- React + Vite installable web app (PWA) with a service worker for push notifications
- Supabase (free tier): Postgres functions for pairing/sync (`supabase/schema.sql`), realtime broadcast for instant updates,
  Storage for photos and voice notes, Edge Functions `push` and `nudge`, and pg_cron for the hourly reminders
- Hosted free on GitHub Pages

## Develop
    npm install
    npm run build          # real app -> dist/ (needs .env.production from supabase/setup.py)
    npm run build:demo     # single-file preview with a simulated partner -> dist-demo/
