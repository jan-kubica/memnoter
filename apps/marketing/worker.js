import { renderChangelog } from './changelog.mjs';
import { latestCompleteRelease, releaseSite, releasesUrl } from './releases.mjs';

async function recentReleases() {
  const response = await fetch(`${releasesUrl}?per_page=10`, {
    headers: { 'User-Agent': 'memnoter-website', Accept: 'application/vnd.github+json' },
    cf: { cacheTtl: 300, cacheEverything: true },
    signal: AbortSignal.timeout(3000),
  });
  if (!response.ok) throw new Error(`GitHub returned ${response.status}`);
  const releases = await response.json();
  return releases.filter((release) => !release.draft && release.published_at)
    .sort((a, b) => b.published_at.localeCompare(a.published_at));
}

export default {
  async fetch(request, env) {
    const page = await env.ASSETS.fetch(request);
    if (!page.ok || !page.headers.get('content-type')?.includes('text/html')) return page;
    let releases;
    try { releases = await recentReleases(); } catch { return page; }
    const rewriter = new HTMLRewriter();
    if (new URL(request.url).pathname.startsWith('/changelog')) {
      rewriter.on('[data-history-since]', {
        element(history) {
          const since = history.getAttribute('data-history-since');
          const newer = releases.filter(({ published_at }) => published_at > since);
          if (newer.length) history.prepend(renderChangelog(newer), { html: true });
        },
      });
    } else {
      const release = latestCompleteRelease(releases);
      if (!release) return page;
      const { tag, installers } = release;
      rewriter.on('a[data-platform]', {
        element(link) {
          const url = installers[link.getAttribute('data-platform')];
          if (url) link.setAttribute('href', url);
        },
      })
        .on('a[data-release]', { element(link) { link.setAttribute('href', `${releaseSite}/tag/${tag}`); } })
        .on('[data-version]', { element(node) { node.setInnerContent(tag.slice(1)); } });
    }
    const rewritten = rewriter.transform(page);
    const response = new Response(rewritten.body, rewritten);
    response.headers.set('cache-control', 'public, max-age=300');
    return response;
  },
};
