# Photo timeline

Behind the feature flag `photos` (off by default; turn it on in the back office, for early-access accounts first). With the flag off nothing about photos shows and nothing changes.

## What it does

On a culture, **Take photo** or **Choose photo** adds a photo to its history, next to notes and transfers. Photos are shrunk on the phone (longest side 1,600 px, JPEG, about 200 to 400 KB). A photo can be removed (confirm first); the file is kept until a cleanup runs (below). Viewers see photos but can't add or remove them.

Phones keep working without signal: the photo is saved in the app's own folder, shows in the history straight away ("Waiting to upload"), and uploads when there's signal, through the same outbox as every other offline change. On the web there is no offline copy; the photo uploads immediately.

## How it is stored

- A photo is a history entry: `events.type = 'photo'`, `photo_key = <lab id>/<entry id>.jpg`.
- Files live in the **private** Supabase Storage bucket `culture-photos` (JPEG only, 3 MB limit). Nothing is public; the app asks for one-hour signed addresses.
- Access follows lab membership (storage policies use `private.is_member()` / `private.can_write()` on the lab id in the path). Nobody changes or deletes files from the app.
- `apply_photo()` and `remove_photo()` are idempotent (safe to retry from the outbox). `apply_photo()` refuses a key that isn't in the item's own lab folder.
- Rules: only photos and notes can be removed (soft: `deleted_at`); a photo's file, caption, date and culture never change (trigger `events_protect`).
- Plan limit `photos` (per lab, by the owner's plan; removed photos don't count): 300 / 3,000 / 20,000 / unlimited. See `docs/PLANS.md`.

## Offline details

- `src/offline/outbox.ts`: ops `photo` and `remove_photo`. A rejected photo is undone locally and listed under failed changes; a photo depends on its culture, so it fails with it.
- The local `events.local_uri` column (schema step 9) holds the phone's copy until the server has the photo; then the file is deleted.
- Removing a photo that never uploaded drops it from the queue and deletes the file.
- Upload and entry are two steps. If the connection drops between them, the retry finds the file already there (409) and carries on.

## Not done yet (tracked)

- **Purging removed files and deleted accounts' files.** Removing a photo hides it; the file stays in storage. Files must be deleted through the Storage API (not SQL), so this needs an Edge Function with the service role that deletes files for removed photos and for purged accounts. Until it exists, deleted data can remain in the bucket. Do this before opening to people beyond the invited group, and add it to the account-deletion promise.
- Captions can't be edited, and a photo can't be added to several cultures at once.
- On the web, photos need a connection.

## Testing

- Database: `supabase/tests/database/20_photos.test.sql` (entries, history protection, limit, roles, storage access).
- Unit: `src/offline/__tests__/outbox.test.ts` (queue, offline, removal, rejection), `remoteWrite.test.ts` (upload order and clean-up), `src/domain/__tests__/photos.test.ts`.
- Screens: `e2e/photos.spec.ts` (flag off and on, add, remove, cancel, limit message, viewer).
- Not covered: the real camera, the image picker and file system on a device (needs a development build; see `docs/LAUNCH-SETUP.md` Run 3).

## Turning it on

Back office → Feature flags → `photos` → on (early access only first). Phones read flags when the app opens, so close and reopen it. A new Android build is needed first, because photos use new native modules (expo-image-picker, expo-image-manipulator, expo-file-system).
