
/// <reference types="chrome" />

import { db } from './database/db';

interface ReelMessage {
  type: 'SAVE_REELS';
  reels: {
    url: string;
    caption: string;
    thumbnail?: string;
  }[];
}

interface SaveResponse {
  success: boolean;
  count?: number;
  error?: string;
}

// Open ReelVault in a full browser tab when clicking the extension icon.
chrome.action.onClicked.addListener(() => {
  chrome.tabs.create({
    url: chrome.runtime.getURL('index.html'),
  });
});

// Existing Instagram Reel-saving functionality.
chrome.runtime.onMessage.addListener(
  (
    message: ReelMessage,
    sender: chrome.runtime.MessageSender,
    sendResponse: (response: SaveResponse) => void
  ) => {
    if (!message || message.type !== 'SAVE_REELS') {
      return;
    }

    if (
      !sender.url ||
      !sender.url.startsWith('https://www.instagram.com/')
    ) {
      sendResponse({ success: false, error: 'Invalid sender' });
      return;
    }

    const reels = message.reels.filter((reel) => {
      try {
        const url = new URL(reel.url);

        return (
          url.hostname === 'www.instagram.com' &&
          (url.pathname.startsWith('/p/') ||
            url.pathname.startsWith('/reel/'))
        );
      } catch {
        return false;
      }
    });

    db.transaction('rw', db.reels, async () => {
      for (const reel of reels) {
        let thumbnail: string | undefined;

        if (reel.thumbnail) {
          try {
            const imageUrl = new URL(reel.thumbnail);

            const allowedHost =
              imageUrl.hostname.endsWith('.cdninstagram.com') ||
              imageUrl.hostname.endsWith('.fbcdn.net');

            if (imageUrl.protocol === 'https:' && allowedHost) {
              thumbnail = imageUrl.href;
            }
          } catch {
            thumbnail = undefined;
          }
        }

        const existing = await db.reels.get(reel.url);

        const caption = reel.caption || existing?.caption || '';

        await db.reels.put({
          url: reel.url,
          caption,
          thumbnail: thumbnail || existing?.thumbnail,
          savedAt: existing?.savedAt || new Date(),
          source: 'Instagram',
          isFavorite: existing?.isFavorite || false,

          // Preserve existing AI information.
          aiCategories: existing?.aiCategories,
          aiTags: existing?.aiTags,
          aiSummary: existing?.aiSummary,
          aiConfidence: existing?.aiConfidence,
          aiAnalyzedAt: existing?.aiAnalyzedAt,

          // Only genuinely new Reels become pending.
          aiStatus: existing
            ? existing.aiStatus
            : caption.trim()
              ? 'pending'
              : undefined,
        });
      }
    })
      .then(() => {
        sendResponse({ success: true, count: reels.length });
      })
      .catch((error: unknown) => {
        console.error('[ReelVault] Database error:', error);

        sendResponse({
          success: false,
          error: String(error),
        });
      });

    return true;
  }
);
