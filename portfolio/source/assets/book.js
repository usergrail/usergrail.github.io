const modal = document.querySelector('#art-window');
if (modal && typeof modal.showModal === 'function') {
  document.querySelectorAll('[data-preview]').forEach(link => {
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const image = modal.querySelector('img');
      image.src = link.href;
      image.alt = link.dataset.alt;
      modal.querySelector('#art-window-title').textContent = link.dataset.title;
      modal.showModal();
    });
  });
}
