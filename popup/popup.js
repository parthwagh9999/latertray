const $ = (id) => document.getElementById(id);
let filter = "all";
let activeTag = "";
let editingItemId = null;
let readerItemUrl = "";

let toastTimer = null;
function toast(m) {
  const t = $("toast");
  t.textContent = m;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 1800);
}

function parseTags(raw = "") {
  return [...new Set(
    String(raw)
      .split(",")
      .map((s) => s.trim().toLowerCase().replace(/^#/, ""))
      .filter(Boolean)
  )];
}

async function getReadingInfo(tabId) {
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

async function render() {
  const { ltItems = [], ltAutoClose = false, ltSaveExcerpt = true } =
    await chrome.storage.local.get(["ltItems", "ltAutoClose", "ltSaveExcerpt"]);
  $("autoCloseToggle").checked = Boolean(ltAutoClose);
  $("excerptToggle").checked = ltSaveExcerpt !== false;
  $("countLbl").textContent = `${ltItems.filter((i) => !i.archived).length} unread`;
  document.querySelectorAll("#timeFilter .seg-btn").forEach((b) => b.classList.toggle("active", b.dataset.f === filter));

  // Tag bar from current items
  const tagCounts = new Map();
  ltItems.forEach((it) => {
    if (filter === "arch" ? !it.archived : it.archived) return;
    (it.tags || []).forEach((tg) => tagCounts.set(tg, (tagCounts.get(tg) || 0) + 1));
  });
  if (activeTag && !tagCounts.has(activeTag)) activeTag = "";
  const tagBar = $("tagFilterBar");
  tagBar.textContent = "";
  if (tagCounts.size > 0) {
    tagBar.style.display = "flex";
    const allChip = document.createElement("span");
    allChip.className = "pill muted tag-chip" + (!activeTag ? " active" : "");
    allChip.textContent = "All tags";
    allChip.addEventListener("click", () => { activeTag = ""; render(); });
    tagBar.appendChild(allChip);

    for (const [tg, cnt] of [...tagCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10)) {
      const ch = document.createElement("span");
      ch.className = "pill muted tag-chip" + (activeTag === tg ? " active" : "");
      ch.textContent = `#${tg} (${cnt})`;
      ch.addEventListener("click", () => { activeTag = activeTag === tg ? "" : tg; render(); });
      tagBar.appendChild(ch);
    }
  } else {
    tagBar.style.display = "none";
  }

  const q = ($("searchInp").value || "").trim().toLowerCase();
  const visible = ltItems.filter((i) => {
    if (filter === "arch") { if (!i.archived) return false; }
    else {
      if (i.archived) return false;
      if (filter === "fav" && !i.starred) return false;
      if (filter === "quick" && (i.mins || 5) >= 5) return false;
      if (filter === "med" && ((i.mins || 5) < 5 || (i.mins || 5) > 12)) return false;
      if (filter === "deep" && (i.mins || 5) <= 12) return false;
    }
    if (activeTag && !(i.tags || []).includes(activeTag)) return false;
    const hay = `${i.title} ${i.domain} ${i.why || ""} ${(i.tags || []).join(" ")}`.toLowerCase();
    return !q || hay.includes(q);
  });

  const box = $("queueList");
  box.textContent = "";
  if (!visible.length) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = "Shelf is clear for this filter.";
    box.appendChild(empty);
    return;
  }

  visible.forEach((it) => {
    const row = document.createElement("div");
    row.className = "list-item";

    const left = document.createElement("div");
    left.className = "truncate";
    left.style.cursor = "pointer";
    left.style.flex = "1";

    const t = document.createElement("div");
    t.className = "truncate";
    t.style.fontWeight = "600";
    t.textContent = it.title;

    const sub = document.createElement("div");
    sub.className = "truncate";
    sub.style.cssText = "font-size:11px;color:var(--muted)";
    const tagStr = (it.tags || []).length ? " · " + it.tags.map((g) => `#${g}`).join(" ") : "";
    sub.textContent = `${it.domain} · ${it.mins || 5}m${tagStr}` + (it.why ? ` · "${it.why}"` : "");

    left.append(t, sub);
    left.addEventListener("click", () => chrome.tabs.create({ url: it.url }));

    const act = document.createElement("div");
    act.className = "row";
    act.style.gap = "2px";
    act.style.flexShrink = "0";

    if (it.excerpt) {
      const rd = document.createElement("button");
      rd.className = "btn btn-ghost";
      rd.textContent = "📖";
      rd.title = "Read offline excerpt";
      rd.style.padding = "3px 5px";
      rd.addEventListener("click", () => openReaderModal(it));
      act.appendChild(rd);
    }

    const editBtn = document.createElement("button");
    editBtn.className = "btn btn-ghost";
    editBtn.textContent = "✎";
    editBtn.title = "Edit item";
    editBtn.style.padding = "3px 5px";
    editBtn.addEventListener("click", () => openEditModal(it));

    const star = document.createElement("button");
    star.className = "btn btn-ghost";
    star.textContent = it.starred ? "★" : "☆";
    star.title = it.starred ? "Unstar" : "Favorite";
    star.style.padding = "3px 5px";
    star.style.color = it.starred ? "#F59E0B" : "";
    star.addEventListener("click", async () => {
      it.starred = !it.starred;
      await chrome.storage.local.set({ ltItems });
      render();
    });

    const done = document.createElement("button");
    done.className = "btn btn-ghost";
    done.textContent = it.archived ? "↩" : "✓";
    done.title = it.archived ? "Move back to queue" : "Archive";
    done.style.padding = "3px 6px";
    done.addEventListener("click", async () => {
      it.archived = !it.archived;
      await chrome.storage.local.set({ ltItems });
      render();
    });

    const del = document.createElement("button");
    del.className = "btn btn-ghost";
    del.textContent = "×";
    del.title = "Delete";
    del.style.padding = "3px 6px";
    del.addEventListener("click", async () => {
      await chrome.storage.local.set({ ltItems: ltItems.filter((x) => x.id !== it.id) });
      render();
    });

    act.append(editBtn, star, done, del);
    row.append(left, act);
    box.appendChild(row);
  });
}

function openReaderModal(it) {
  readerItemUrl = it.url;
  $("readerTitle").textContent = it.title;
  $("readerMeta").textContent = `${it.domain} · ${it.mins || 5}m read` + (it.why ? ` · "${it.why}"` : "");
  $("readerBody").textContent = it.excerpt || "No offline excerpt saved.";
  $("readerModal").classList.add("open");
}

function openEditModal(it) {
  editingItemId = it.id;
  $("editTitleInp").value = it.title || "";
  $("editTagsInp").value = (it.tags || []).join(", ");
  $("editMinsInp").value = String(it.mins || 5);
  $("editWhyInp").value = it.why || "";
  $("editModal").classList.add("open");
  $("editTitleInp").focus();
}

$("closeReaderBtn").addEventListener("click", () => $("readerModal").classList.remove("open"));
$("readerModal").addEventListener("click", (e) => { if (e.target === $("readerModal")) $("readerModal").classList.remove("open"); });
$("readerOpenTabBtn").addEventListener("click", () => {
  if (readerItemUrl) chrome.tabs.create({ url: readerItemUrl });
});

$("closeEditBtn").addEventListener("click", () => $("editModal").classList.remove("open"));
$("cancelEditBtn").addEventListener("click", () => $("editModal").classList.remove("open"));
$("editModal").addEventListener("click", (e) => { if (e.target === $("editModal")) $("editModal").classList.remove("open"); });

async function saveEditedItem() {
  if (!editingItemId) return;
  const { ltItems = [] } = await chrome.storage.local.get("ltItems");
  const item = ltItems.find((x) => x.id === editingItemId);
  if (item) {
    item.title = $("editTitleInp").value.trim() || item.title;
    item.tags = parseTags($("editTagsInp").value);
    item.mins = Math.max(1, Math.min(240, Math.round(Number($("editMinsInp").value) || item.mins || 5)));
    item.why = $("editWhyInp").value.trim();
    await chrome.storage.local.set({ ltItems });
    toast("Saved changes");
  }
  $("editModal").classList.remove("open");
  render();
}
$("saveEditBtn").addEventListener("click", saveEditedItem);
[$("editTitleInp"), $("editTagsInp"), $("editMinsInp"), $("editWhyInp")].forEach((inp) => {
  inp.addEventListener("keydown", (e) => { if (e.key === "Enter") saveEditedItem(); });
});

async function stashCurrentTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.url || !tab.url.startsWith("http")) return toast("Not a web article");
  const { ltItems = [], ltAutoClose = false, ltSaveExcerpt = true } =
    await chrome.storage.local.get(["ltItems", "ltAutoClose", "ltSaveExcerpt"]);

  const existing = ltItems.find((i) => i.url === tab.url);
  if (existing && !existing.archived) return toast("Already on your shelf!");

  const info = await getReadingInfo(tab.id);
  const tags = parseTags($("tagInput").value);
  const why = $("whyInput").value.trim();

  if (existing && existing.archived) {
    existing.archived = false;
    existing.savedAt = Date.now();
    existing.mins = info.mins;
    if (why) existing.why = why;
    if (tags.length) existing.tags = [...new Set([...(existing.tags || []), ...tags])];
    if (ltSaveExcerpt !== false && info.excerpt) existing.excerpt = info.excerpt;
  } else {
    ltItems.unshift({
      id: "lt_" + Date.now(),
      url: tab.url,
      title: tab.title || tab.url,
      domain: new URL(tab.url).hostname.replace(/^www\./, ""),
      mins: info.mins,
      tags,
      why,
      excerpt: ltSaveExcerpt !== false ? info.excerpt : "",
      starred: false,
      archived: false,
      savedAt: Date.now()
    });
  }

  await chrome.storage.local.set({ ltItems });
  $("whyInput").value = "";
  $("tagInput").value = "";
  toast(`Stashed (${info.mins}m read)!`);
  if (ltAutoClose) chrome.tabs.remove(tab.id).catch(() => {});
  render();
}

$("saveBtn").addEventListener("click", stashCurrentTab);
[$("whyInput"), $("tagInput")].forEach((inp) => {
  inp.addEventListener("keydown", (e) => { if (e.key === "Enter") stashCurrentTab(); });
});

$("diceBtn").addEventListener("click", async () => {
  const { ltItems = [] } = await chrome.storage.local.get("ltItems");
  const pool = ltItems.filter((i) => {
    if (i.archived) return false;
    if (filter === "fav" && !i.starred) return false;
    if (filter === "quick" && (i.mins || 5) >= 5) return false;
    if (filter === "med" && ((i.mins || 5) < 5 || (i.mins || 5) > 12)) return false;
    if (filter === "deep" && (i.mins || 5) <= 12) return false;
    if (activeTag && !(i.tags || []).includes(activeTag)) return false;
    return true;
  });
  if (!pool.length) return toast("No matching unread articles!");
  const pick = pool[Math.floor(Math.random() * pool.length)];
  chrome.tabs.create({ url: pick.url });
});

$("searchInp").addEventListener("input", render);
$("resetFilterBtn").addEventListener("click", () => {
  filter = "all";
  activeTag = "";
  $("searchInp").value = "";
  toast("Filters reset");
  render();
});

$("autoCloseToggle").addEventListener("change", (e) => chrome.storage.local.set({ ltAutoClose: e.target.checked }));
$("excerptToggle").addEventListener("change", (e) => chrome.storage.local.set({ ltSaveExcerpt: e.target.checked }));
document.querySelectorAll("#timeFilter .seg-btn").forEach((b) => b.addEventListener("click", () => { filter = b.dataset.f; render(); }));

$("importBtn").addEventListener("click", () => $("importFileInp").click());
$("importFileInp").addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  e.target.value = "";
  if (!file) return;
  try {
    const text = await file.text();
    let incoming = [];
    if (file.name.toLowerCase().endsWith(".json")) {
      const parsed = JSON.parse(text);
      incoming = Array.isArray(parsed) ? parsed : (parsed?.items || []);
    } else {
      // Netscape bookmarks HTML import
      const doc = new DOMParser().parseFromString(text, "text/html");
      incoming = [...doc.querySelectorAll("a[href]")].map((a) => ({
        url: a.getAttribute("href"),
        title: a.textContent.trim(),
        mins: 5
      }));
    }
    const { ltItems = [] } = await chrome.storage.local.get("ltItems");
    const seen = new Set(ltItems.map((i) => i.url));
    let added = 0;
    for (const raw of incoming) {
      if (!raw?.url || !/^https?:/i.test(raw.url) || seen.has(raw.url)) continue;
      seen.add(raw.url);
      let dom = "";
      try { dom = new URL(raw.url).hostname.replace(/^www\./, ""); } catch {}
      ltItems.push({
        id: `lt_${Date.now()}_${added}`,
        url: raw.url,
        title: String(raw.title || dom || raw.url),
        domain: dom,
        mins: Number(raw.mins) || 5,
        tags: Array.isArray(raw.tags) ? raw.tags : [],
        why: String(raw.why || ""),
        excerpt: String(raw.excerpt || ""),
        starred: Boolean(raw.starred),
        archived: Boolean(raw.archived),
        savedAt: Number(raw.savedAt) || Date.now()
      });
      added++;
    }
    await chrome.storage.local.set({ ltItems });
    toast(`Imported ${added} item${added === 1 ? "" : "s"}`);
    render();
  } catch {
    toast("Could not import file");
  }
});

$("exportJsonBtn").addEventListener("click", async () => {
  const { ltItems = [] } = await chrome.storage.local.get("ltItems");
  const url = URL.createObjectURL(new Blob([JSON.stringify(ltItems, null, 2)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "latertray-queue.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast("Exported JSON!");
});

$("exportBtn").addEventListener("click", async () => {
  const { ltItems = [] } = await chrome.storage.local.get("ltItems");
  const md = "# LaterTray Reading Queue\n\n" + ltItems.map((i) => {
    const tags = (i.tags || []).map((t) => `#${t}`).join(" ");
    return `- [${i.archived ? "x" : " "}] [${i.title}](${i.url}) (${i.mins || 5}m)${tags ? " " + tags : ""}`;
  }).join("\n");
  const url = URL.createObjectURL(new Blob([md], { type: "text/markdown" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "latertray-queue.md";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast("Exported Markdown!");
});

$("clearArchBtn").addEventListener("click", async () => {
  const { ltItems = [] } = await chrome.storage.local.get("ltItems");
  const next = ltItems.filter((i) => !i.archived);
  const removed = ltItems.length - next.length;
  await chrome.storage.local.set({ ltItems: next });
  toast(removed ? `Cleared ${removed} archived` : "Archive is already empty");
  render();
});

let clearAllConfirm = false;
let clearAllTimer = null;
$("clearAllBtn").addEventListener("click", async () => {
  if (!clearAllConfirm) {
    clearAllConfirm = true;
    $("clearAllBtn").textContent = "Confirm?";
    clearTimeout(clearAllTimer);
    clearAllTimer = setTimeout(() => {
      clearAllConfirm = false;
      $("clearAllBtn").textContent = "Clear All";
    }, 3000);
    return;
  }
  clearAllConfirm = false;
  clearTimeout(clearAllTimer);
  $("clearAllBtn").textContent = "Clear All";
  await chrome.storage.local.set({ ltItems: [] });
  toast("All items cleared");
  render();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    $("readerModal").classList.remove("open");
    $("editModal").classList.remove("open");
  }
});

render();
