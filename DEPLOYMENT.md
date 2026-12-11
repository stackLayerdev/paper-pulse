# Vercel Deployment Guide

## Prerequisites
1. Vercel CLI authenticated (`vercel whoami`).
2. Firebase project (`paper-pulse-98634`) with Google Sign-In enabled and Vercel domain added to Firebase Authorized Domains.

## Environment Variables
Configure in Vercel Project Settings (Development, Preview, Production):
- `NEXT_PUBLIC_FIREBASE_API_KEY`
- `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
- `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
- `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
- `NEXT_PUBLIC_FIREBASE_APP_ID`
- `NEXT_PUBLIC_APP_NAME`
- `NEXT_PUBLIC_APP_URL`
- `FEATURE_VERSION=1.0`
- Server-only: `FIREBASE_SERVICE_ACCOUNT_JSON` (or `FIREBASE_ADMIN_*`), `ADMIN_EMAILS`

## Commands
- Preview deploy: `vercel`
- Production deploy (only after explicit approval): `vercel --prod`
