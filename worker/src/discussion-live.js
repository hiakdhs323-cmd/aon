// The laptop serves both origins from one SQLite process. Each database has
// its own short-lived invalidation tokens. No posts, identities or ACLs are
// cached. A restart or eviction just makes the next watcher reload via GET.
const feeds = new WeakMap();
const maxThreads = 2048;
const maxWatchers = 512;

export function discussionVersion(db, id) {
  let feed = feeds.get(db);
  if (!feed) {
    feed = {threads:new Map(), waiting:0};
    feeds.set(db, feed);
  }
  const {threads} = feed;
  let entry = threads.get(id);
  if (!entry) {
    if (threads.size >= maxThreads) {
      // More slots than watchers guarantees an idle slot is available.
      for (const [key, item] of threads) {
        if (!item.listeners.size) { threads.delete(key); break; }
      }
    }
    entry = {version:crypto.randomUUID(), listeners:new Set()};
    threads.set(id, entry);
  }
  return entry.version;
}

export function discussionChanged(db, id) {
  const threads = feeds.get(db)?.threads;
  const entry = threads?.get(id);
  if (!entry) return;
  threads.delete(id);
  for (const notify of entry.listeners) notify(true);
}

export function watchDiscussion(db, id, version, signal) {
  const feed = feeds.get(db);
  const entry = feed?.threads.get(id);
  // Check and subscribe synchronously so writes during ACL checks are seen.
  if (!entry || entry.version !== version) return true;
  if (signal.aborted) return false;
  if (feed.waiting >= maxWatchers) return null;
  return new Promise(resolve => {
    const stop = () => finish(false);
    const timer = setTimeout(stop, 20000);
    function finish(changed) {
      clearTimeout(timer);
      signal.removeEventListener("abort", stop);
      entry.listeners.delete(finish);
      feed.waiting--;
      resolve(changed);
    }
    feed.waiting++;
    entry.listeners.add(finish);
    signal.addEventListener("abort", stop, {once:true});
  });
}
