/** Web app manifest, with icons rendered from the game's app icon. */
import type { APIRoute } from 'astro';
import { getImage } from 'astro:assets';
import { BRAND, GAME, STORES } from '~/config/site';
import { gameImage } from '~/lib/game';
import { withBase } from '~/lib/url';

export const GET: APIRoute = async () => {
  const icon = gameImage('brand/icon.png');
  const icons = icon
    ? await Promise.all(
        [192, 512].map(async (size) => {
          const img = await getImage({ src: icon, width: size, height: size, format: 'png', quality: 90 });
          return { src: img.src, sizes: `${size}x${size}`, type: 'image/png' };
        }),
      )
    : [];

  const manifest = {
    name: GAME.fullName,
    short_name: GAME.name,
    description: `${GAME.fullName}: a MOBA esports manager game for iOS and Android by ${GAME.developer}.`,
    start_url: withBase(''),
    scope: withBase(''),
    display: 'browser',
    background_color: BRAND.backgroundColor,
    theme_color: BRAND.themeColor,
    icons,
    related_applications: [
      { platform: 'itunes', url: STORES.appStore },
      { platform: 'play', url: STORES.googlePlay, id: GAME.androidPackage },
    ],
  };

  return new Response(JSON.stringify(manifest, null, 2), {
    headers: { 'Content-Type': 'application/manifest+json; charset=utf-8' },
  });
};
