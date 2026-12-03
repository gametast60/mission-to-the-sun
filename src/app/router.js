export function routeFromHash(hash) {
  const value = hash.replace(/^#/, "");
  if (value === "problems" || value.startsWith("problems/")) {
    const page = value.split("/")[1];
    return {
      module: "problems",
      page: ["home", "library", "pinned", "settings", "trash"].includes(page)
        ? page
        : "home",
    };
  }
  return {
    module: "books",
    page: [
      "today",
      "library",
      "projects",
      "review",
      "settings",
      "inbox",
      "trash",
    ].includes(value)
      ? value
      : "today",
  };
}
export function createRouter({ navigate, initialHash, onError }) {
  let accepted = initialHash,
    queue = Promise.resolve();
  function request(hash) {
    queue = queue
      .catch(() => {})
      .then(async () => {
        try {
          await navigate(routeFromHash(hash));
          accepted = hash;
        } catch (error) {
          history.replaceState(null, "", accepted || "#today");
          onError(error);
        }
      });
    return queue;
  }
  window.addEventListener("hashchange", () => request(location.hash));
  // Editors/details may render locally without changing the hash. A navigation
  // link to the current hash must still leave that local view and persist it.
  document.addEventListener("click", (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (
      !link ||
      event.defaultPrevented ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    const hash = link.getAttribute("href");
    if (hash === location.hash) {
      event.preventDefault();
      request(hash);
    }
  });
  return { start: () => request(initialHash) };
}
