export function observeVideos(
  callback: (video: HTMLVideoElement) => void,
): MutationObserver {
  const seen = new WeakSet<HTMLVideoElement>();

  const listenVideoChange = (video: HTMLVideoElement): void => {
    video.addEventListener("loadstart", () => {
      callback(video);
    });
  };

  const report = (video: HTMLVideoElement) => {
    if (seen.has(video)) return;
    seen.add(video);
    listenVideoChange(video);
    callback(video);
  };

  const scan = (root: Element) => {
    if (root instanceof HTMLVideoElement) report(root);
    root.querySelectorAll("video").forEach(report);
  };

  // Video elements that are already present in the DOM when the content script runs
  scan(document.documentElement);

  // Observe for new video elements that are added to the DOM
  const observer = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      mutation.addedNodes.forEach((node) => {
        if (node instanceof Element) scan(node);
      });
    });
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
  });
  return observer;
}
