for (const library of document.querySelectorAll('.library')) {
  const filters = library.querySelector('[data-library-filter]');
  if (!filters) continue;

  const query = filters.querySelector('[data-library-query]');
  const topic = filters.querySelector('[data-library-topic]');
  const count = filters.querySelector('[data-library-count]');
  const empty = library.querySelector('[data-library-empty]');
  const searchIndex = Array.from(library.querySelectorAll('[data-library-card]'), card => ({
    card,
    topic: card.dataset.libraryCard,
    text: card.textContent.toLocaleLowerCase(),
  }));

  function updateResults() {
    const terms = query.value.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
    let visible = 0;
    for (const result of searchIndex) {
      const isTopic = !topic.value || topic.value === result.topic;
      const matches = isTopic && terms.every(term => result.text.includes(term));
      result.card.hidden = !matches;
      if (matches) visible += 1;
    }
    count.textContent = `${visible} ${visible === 1 ? 'article' : 'articles'}`;
    empty.hidden = visible !== 0;
  }

  query.addEventListener('input', updateResults);
  topic.addEventListener('change', updateResults);
  updateResults();
  filters.hidden = false;
}
