// A user can step through a sample decision without starting a tour or playing sound.
for (const button of document.querySelectorAll('[data-preview]')) {
  const card = button.closest('.proto');
  button.hidden = false;
  button.addEventListener('click', () => {
    const show = card.dataset.frame === '0';
    card.dataset.frame = show ? '1' : '0';
    button.textContent = show ? button.dataset.return : button.dataset.original;
    card.querySelector('.preview-message').textContent = show ? button.dataset.result : '';
  });
}
