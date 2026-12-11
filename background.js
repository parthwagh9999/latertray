// LaterTray — Context Menu & Unread Badge Worker
async function refreshBadge() {
  const { ltItems = [] } = await chrome.storage.local.get("ltItems");
  const unread = ltItems.filter((i) => !i.archived).length;
  await chrome.action.setBadgeText({ text: unread ? String(unread) : "" });
  await chrome.action.setBadgeBackgroundColor({ color: "#E11D48" });
}

async function flashBadge(text, color = "#10B981") {
  await chrome.action.setBadgeText({ text });
  await chrome.action.setBadgeBackgroundColor({ color });
  setTimeout(() => refreshBadge(), 1800);
}

function setupMenus() {
  try {
    chrome.contextMenus.removeAll(() => {
      chrome.contextMenus.create({ id: "lt_stash_link", title: "Stash link in LaterTray", contexts: ["link"] });
      chrome.contextMenus.create({ id: "lt_stash_page", title: "Stash this page in LaterTray", contexts: ["page"] });
    });
  } catch {}
}

chrome.runtime.onInstalled.addListener(() => {
  setupMenus();
  refreshBadge();
});

chrome.runtime.onStartup.addListener(() => {
  setupMenus();
  refreshBadge();
});

chrome.storage.onChanged.addListener((c) => {
  if (c.ltItems) refreshBadge();
});

async function getTabReadingInfo(tabId) {
  try {
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId },
      func: () => {
        const root = document.querySelector("article, main") || document.body;
        const text = (root?.innerText || "").replace(/\s+\n/g, "\n").trim();
        const words = text.split(/\s+/).filter(Boolean).length;
        return {
          mins: Math.max(1, Math.round(words / 225)),
          excerpt: text.slice(0, 6000)
        };
      }
    });
    return result || { mins: 4, excerpt: "" };
  } catch {
    return { mins: 4, excerpt: "" };
  }
}

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== "lt_stash_link" && info.menuItemId !== "lt_stash_page") return;
  const targetUrl = info.menuItemId === "lt_stash_link" ? info.linkUrl : (info.pageUrl || tab?.url);
  if (!targetUrl || !/^https?:/i.test(targetUrl)) return;

  const { ltItems = [], ltSaveExcerpt = true } = await chrome.storage.local.get(["ltItems", "ltSaveExcerpt"]);
  const existingIdx = ltItems.findIndex((i) => i.url === targetUrl);

  if (existingIdx !== -1) {
    const existing = ltItems[existingIdx];
    if (existing.archived) {
      existing.archived = false;
      existing.savedAt = Date.now();
      ltItems.splice(existingIdx, 1);
      ltItems.unshift(existing);
      await chrome.storage.local.set({ ltItems });
      await flashBadge("↩", "#0284C7");
    } else {
      await flashBadge("✓", "#64748B");
    }
    return;
  }

  let dom = "";
  try { dom = new URL(targetUrl).hostname.replace(/^www\./, ""); } catch {}

  let mins = 5;
  let excerpt = "";
  let title = info.menuItemId === "lt_stash_link"
    ? (info.selectionText || dom || targetUrl)
    : (tab?.title || dom || targetUrl);

  if (tab?.id && tab.url === targetUrl) {
    const infoRes = await getTabReadingInfo(tab.id);
    mins = infoRes.mins;
    if (ltSaveExcerpt) excerpt = infoRes.excerpt;
  }

  ltItems.unshift({
    id: "lt_" + Date.now(),
    url: targetUrl,
    title,
    domain: dom,
    mins,
    tags: [],
    why: "",
    excerpt,
    starred: false,
    archived: false,
    savedAt: Date.now()
  });
  await chrome.storage.local.set({ ltItems });
  await flashBadge("+1", "#10B981");
});
