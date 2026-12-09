(() => {
  const modal = document.getElementById('image-preview-modal');
  const preview = document.getElementById('image-preview');
  const caption = document.getElementById('image-preview-caption');
  const closeButton = document.getElementById('image-preview-close');
  let previousFocus = null;

  function makeImagesAccessible(root = document) {
    root.querySelectorAll('main img:not([aria-hidden="true"])').forEach(image => {
      image.tabIndex = 0;
      image.setAttribute('role', 'button');
      image.setAttribute('aria-label', `Ampliar imagen: ${image.alt || 'producto'}`);
      image.classList.add('cursor-zoom-in');
    });
  }

  function openPreview(image) {
    previousFocus = image;
    preview.src = image.currentSrc || image.src;
    preview.alt = image.alt;
    caption.textContent = image.alt;
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    closeButton.focus();
  }

  function closePreview() {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
    preview.removeAttribute('src');
    previousFocus?.focus();
  }

  makeImagesAccessible();

  document.addEventListener('click', event => {
    if (event.target === modal) {
      closePreview();
      return;
    }

    const image = event.target.closest('main img');
    if (image && !image.closest('[data-product-details-trigger]')) openPreview(image);
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !modal.classList.contains('hidden')) {
      closePreview();
      return;
    }

    if ((event.key === 'Enter' || event.key === ' ') && event.target instanceof HTMLImageElement
      && event.target.matches('main img[role="button"]')
      && !event.target.closest('[data-product-details-trigger]')) {
      event.preventDefault();
      openPreview(event.target);
    }
  });

  closeButton.addEventListener('click', closePreview);
})();
