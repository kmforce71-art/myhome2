(() => {
  if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const observer = new IntersectionObserver((entries, watch) => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('motion-enter');
      watch.unobserve(entry.target);
    });
  }, { threshold: 0.15 });
  document.querySelectorAll('.intro, .greeting, .portrait, .values').forEach(element => observer.observe(element));
})();
