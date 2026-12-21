(function () {
  const buttons = Array.from(document.querySelectorAll('[data-filter]'));
  const modules = Array.from(document.querySelectorAll('[data-tags]'));
  buttons.forEach((button) => {
    button.addEventListener('click', () => {
      const filter = button.dataset.filter;
      buttons.forEach((b) => b.classList.toggle('active', b === button));
      modules.forEach((module) => {
        const tags = module.dataset.tags.split(' ');
        module.classList.toggle('hidden', filter !== 'all' && !tags.includes(filter));
      });
      document.querySelector('.requirement-content').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
})();
