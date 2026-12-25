
/// <reference types="chrome" />

interface Reel {
  url: string;
  caption: string;
  thumbnail?: string;
}

interface SaveResponse {
  success: boolean;
  count?: number;
  error?: string;
}

const sentUrls = new Set<string>();

function collectSavedReels() {
  if (!window.location.pathname.includes('/saved/')) {
    return;
  }

  const clipIndicators = Array.from(
    document.querySelectorAll('svg[aria-label="Clip"]')
  );

  const reels: Reel[] = clipIndicators
    .map((svg): Reel | null => {
      const link = svg.closest('a[href]') as HTMLAnchorElement | null;

      if (!link) return null;

      const image = link.querySelector('img');

      return {
        url: link.href,
        caption: image?.alt ?? '',
        thumbnail: image?.currentSrc || image?.src || undefined,
      };
    })
    .filter((reel): reel is Reel => reel !== null);

  const uniqueReels = Array.from(
    new Map(reels.map((reel) => [reel.url, reel])).values()
  );

  const newReels = uniqueReels.filter(
    (reel) => !sentUrls.has(reel.url)
  );

  if (newReels.length === 0) return;

  newReels.forEach((reel) => sentUrls.add(reel.url));

  chrome.runtime.sendMessage(
    {
      type: 'SAVE_REELS',
      reels: newReels,
    },
    (response: SaveResponse | undefined) => {
      if (chrome.runtime.lastError || !response?.success) {
        console.error(
          '[ReelVault] Save failed:',
          chrome.runtime.lastError?.message || response?.error
        );

        newReels.forEach((reel) => sentUrls.delete(reel.url));
        return;
      }

      console.log(
        `[ReelVault] Saved ${response.count} Reels`
      );
    }
  );
}

collectSavedReels();

let debounceTimer: ReturnType<typeof setTimeout>;

const observer = new MutationObserver(() => {
  clearTimeout(debounceTimer);

  debounceTimer = setTimeout(() => {
    collectSavedReels();
  }, 500);
});

observer.observe(document.documentElement, {
  childList: true,
  subtree: true,
});
