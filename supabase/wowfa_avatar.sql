-- wowfarsi avatars (17 Dec 2026): run once in the Supabase SQL editor.
-- Adds profiles.avatar_url (a small compressed data URL, max ~120k chars) so
-- other players can see avatars on the leaderboard. Upload/change already
-- works without this file via the user's own auth metadata; this only mirrors
-- it to the public profile. RLS on profiles already restricts updates to the
-- owner's own row (auth.uid() = id), so a user can only change their own avatar.
alter table public.profiles
  add column if not exists avatar_url text
  check (avatar_url is null or (
    length(avatar_url) <= 120000
    and avatar_url ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$'
  ));

-- NOTE: to show avatars on the leaderboard, add p.avatar_url to the SELECT
-- list of the existing public.wowfa_board() function (keep everything else
-- the same). The site code already reads avatar_url/avatar when present and
-- falls back to the initial letter when it is not.
