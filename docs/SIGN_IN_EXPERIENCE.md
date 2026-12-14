# GHOP sign-in experience

The public sign-in route is `/sign-in`. It uses the existing cookie-backed Supabase SSR identity provider and calls `signInWithPassword` from the browser client. It does not create organization memberships, roles, properties or permissions. A successful identity sign-in is not itself authorization to access a tenant; server-side GHOP membership and permission checks remain authoritative.

## Required deployment configuration

- Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
- Configure the Supabase Auth site URL and allowed redirect URLs for every environment.
- Configure password reset redirect `/auth/update-password` before enabling password recovery. The sign-in form uses this destination; an update-password route and live recovery verification remain follow-up work.
- Keep secret/service-role keys out of all public environment variables.

## Reception footage

The visual panel uses a muted, autoplaying, looping reception video with a gradient fallback. The selected reference clip is Pexels' “Receptionist Receiving Guests at Hotel” by cottonbro studio (video 5378932), listed as free under the Pexels license:
https://www.pexels.com/video/receptionist-receiving-guests-at-hotel-5378932/

The source is loaded from the Pexels video CDN. For production reliability, download the licensed clip from the Pexels source page, review it for suitability, optimize a short seamless loop in MP4/H.264 (and optionally WebM), and serve it from the application's own static media or approved CDN. The page has a visual fallback if the video cannot load. Respect the user's reduced-motion preference through the stylesheet.
