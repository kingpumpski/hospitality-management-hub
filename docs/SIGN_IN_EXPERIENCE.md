# GHOP sign-in experience

The public sign-in route is `/sign-in`. It uses the cookie-backed Supabase SSR identity provider and calls `signInWithPassword` from the browser client. It does not create organization memberships, roles, properties or permissions. A successful identity sign-in is not itself authorization to access a tenant; server-side GHOP membership and permission checks remain authoritative.

## Required deployment configuration

- Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
- Configure the Supabase Auth site URL and allowed redirect URLs for every environment.
- Allow the exact password recovery redirect `/auth/update-password` before enabling password recovery. The update-password page and client flow are implemented; live email delivery, redirect exchange and password-update verification remain environment-level release checks.
- Keep secret/service-role keys out of all public environment variables.

## Recovery flow

1. The sign-in page requests a password reset using a generic response that does not disclose whether an account exists.
2. Supabase sends the recovery email using the configured redirect allow-list.
3. The `/auth/update-password` page validates matching passwords and a minimum length of 10 characters, then calls Supabase `updateUser`.
4. The user is returned to `/sign-in` after a successful update.

## Reception footage

The visual panel uses a muted, autoplaying, looping reception video with a gradient fallback. The selected reference clip is Pexels' “Receptionist Receiving Guests at Hotel” by cottonbro studio (video 5378932), listed as free under the Pexels license:
https://www.pexels.com/video/receptionist-receiving-guests-at-hotel-5378932/

The source is loaded from the Pexels video CDN. Actual playback still requires browser verification. For production reliability, download the licensed clip from the Pexels source page, review it for suitability, optimize a short seamless loop in MP4/H.264 (and optionally WebM), and serve it from the application's own static media or approved CDN. The page has a visual fallback if the video cannot load. Respect the user's reduced-motion preference through the stylesheet.
