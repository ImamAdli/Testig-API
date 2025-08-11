const STATIC_MODE = typeof window !== 'undefined' && (window.STATIC_MODE === true || /\.github\.io$/.test(location.hostname));

async function fetchJSON(url) {
  // When hosted on GitHub Pages, route API calls to static JSON files
  if (STATIC_MODE) {
    if (url.startsWith('/api/ig/profile')) url = 'profile.json';
    if (url.startsWith('/api/ig/media')) url = 'feed.json';
  }
  const r = await fetch(url);
  if (!r.ok) throw new Error("Request failed");
  return r.json();
}

function fmtDate(ts) {
  try {
    return new Date(ts).toLocaleString();
  } catch {
    return ts;
  }
}

async function loadProfile() {
  try {
    const prof = await fetchJSON("/api/ig/profile");
    const el = document.getElementById("profile");
    el.textContent = `@${prof.username} • ${
      prof.followers_count?.toLocaleString?.() || prof.followers_count || 0
    } followers • ${prof.media_count} posts`;
  } catch (e) {
    console.error("profile", e);
  }
}

let cursors = { after: null, before: null };
let lastNonEmpty = null; // fallback when API returns empty page

function renderMedia(data) {
  const grid = document.getElementById("grid");
  const items = data.data || [];
  grid.innerHTML = "";

  if (items.length === 0) {
    grid.innerHTML =
      '<div class="text-center text-muted py-4">No posts found</div>';
  }

  items.forEach((item) => {
    const col = document.createElement("div");
    col.className = "col-12 col-sm-6 col-md-4 col-lg-3";

    const card = document.createElement("div");
    card.className = "card h-100";

    const img = document.createElement("img");
    img.className = "card-img-top";
    img.alt = item.caption || "";
    img.src =
      item.media_type === "VIDEO"
        ? item.thumbnail_url || ""
        : item.media_url || "";
    img.style.objectFit = "cover";
    img.style.aspectRatio = "1 / 1";

    const body = document.createElement("div");
    body.className = "card-body";

    const cap = document.createElement("p");
    cap.className = "card-text";
    cap.textContent = item.caption || "";

    const small = document.createElement("small");
    small.className = "text-muted";
    small.textContent = `❤ ${item.like_count ?? 0} · 💬 ${
      item.comments_count ?? 0
    } · ${fmtDate(item.timestamp)}`;

    const link = document.createElement("a");
    link.href = item.permalink;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.className = "btn btn-sm btn-outline-primary mt-2";
    link.textContent = "Open on Instagram";

    body.appendChild(cap);
    body.appendChild(small);
    body.appendChild(link);

    card.appendChild(img);
    card.appendChild(body);
    col.appendChild(card);
    grid.appendChild(col);
  });

  // Update cursors and buttons strictly by presence of paging.next/previous
  const hasNext = Boolean(data.paging?.next);
  const hasPrev = Boolean(data.paging?.previous);
  cursors.after = data.paging?.cursors?.after || null;
  cursors.before = data.paging?.cursors?.before || null;
  document.getElementById("nextBtn").disabled = !hasNext;
  document.getElementById("prevBtn").disabled = !hasPrev;

  if (items.length > 0) lastNonEmpty = data; // keep fallback
}

async function loadMedia(params = {}) {
  try {
    const usp = new URLSearchParams(params);
    const url = "/api/ig/media" + (usp.toString() ? `?${usp}` : "");
    const data = await fetchJSON(url);
    renderMedia(data);
  } catch (e) {
    console.error("loadMedia failed", e);
    if (lastNonEmpty) renderMedia(lastNonEmpty);
  }
}

function setupPager() {
  document.getElementById("nextBtn").addEventListener("click", () => {
    // Only navigate if API indicated there is a next page
    if (!document.getElementById("nextBtn").disabled && cursors.after) {
      loadMedia({ after: cursors.after });
    }
  });
  document.getElementById("prevBtn").addEventListener("click", () => {
    if (!document.getElementById("prevBtn").disabled && cursors.before) {
      loadMedia({ before: cursors.before });
    }
  });
}

(async function init() {
  setupPager();
  await loadProfile();
  await loadMedia();
})();
