"use client";

export function scrollFadeRef(node: HTMLElement | null) {
  if (!node) return;

  node.dataset.scrollFade = "";

  const update = () => {
    const canScroll = node.scrollHeight - node.clientHeight > 2;
    const hasMoreBelow =
      canScroll && node.scrollHeight - node.clientHeight - Math.max(0, node.scrollTop) > 2;
    if (hasMoreBelow) {
      node.dataset.fadeBottom = "true";
    } else {
      delete node.dataset.fadeBottom;
    }
  };

  update();
  const frame = requestAnimationFrame(update);
  const resize = new ResizeObserver(update);
  resize.observe(node);
  if (node.firstElementChild) {
    resize.observe(node.firstElementChild);
  }
  const mutation = new MutationObserver(update);
  mutation.observe(node, { childList: true, subtree: true });
  node.addEventListener("scroll", update, { passive: true });

  return () => {
    cancelAnimationFrame(frame);
    resize.disconnect();
    mutation.disconnect();
    node.removeEventListener("scroll", update);
    delete node.dataset.scrollFade;
    delete node.dataset.fadeBottom;
  };
}
