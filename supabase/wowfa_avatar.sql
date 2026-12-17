-- wowfarsi avatars (17 Dec 2026): run once in the Supabase SQL editor.
-- 1) profiles.avatar_url: a small compressed data URL (max ~120k chars),
--    mirrored from the user's own auth metadata on upload/change.
-- 2) wowfa_board() now also returns avatar_url, so the leaderboard can show
--    every player's avatar. (The first version of this file only added the
--    column, which is why avatars still did not appear on the board.)
-- RLS on profiles already restricts updates to the owner's own row
-- (auth.uid() = id), so a user can only change their own avatar.
alter table public.profiles
  add column if not exists avatar_url text
  check (avatar_url is null or (
    length(avatar_url) <= 120000
    and avatar_url ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$'
  ));

-- return type changes (new avatar_url column), so drop first
drop function if exists public.wowfa_board();

create function public.wowfa_board()
returns table (username text, display_name text, joined timestamptz,
               rid text, sent timestamptz, avatar_url text)
language sql stable security definer set search_path = '' as $$
  select p.username, p.display_name, p.created_at, r.id, r.created_at,
         p.avatar_url
  from public.profiles p
  join public.reports r on r.user_id = p.id
  where p.show_on_board
  order by r.created_at desc;
$$;

revoke all on function public.wowfa_board() from public;
grant execute on function public.wowfa_board() to anon, authenticated;
