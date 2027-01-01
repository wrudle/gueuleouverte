
(function () {
  const root = document.documentElement;
  let fontSize = parseInt(localStorage.getItem('archives-font-size') || '19', 10);
  if (!Number.isFinite(fontSize)) fontSize = 19;
  fontSize = Math.max(16, Math.min(26, fontSize));

  function applyFontSize() {
    root.style.setProperty('--reader-font-size', fontSize + 'px');
    document.querySelectorAll('[data-font-label]').forEach(function (label) {
      label.textContent = fontSize + ' px';
    });
    localStorage.setItem('archives-font-size', String(fontSize));
  }
  applyFontSize();
  document.querySelectorAll('[data-font-decrease]').forEach(function (button) {
    button.addEventListener('click', function () { fontSize = Math.max(16, fontSize - 1); applyFontSize(); });
  });
  document.querySelectorAll('[data-font-increase]').forEach(function (button) {
    button.addEventListener('click', function () { fontSize = Math.min(26, fontSize + 1); applyFontSize(); });
  });

  const issueBody = document.querySelector('[data-issue-page]');
  if (issueBody) {
    const pages = Array.from(document.querySelectorAll('.ocr-page[data-page]'));
    const select = document.querySelector('[data-page-select]');
    const facsimile = document.getElementById('facsimile-current');
    const pdfBase = issueBody.getAttribute('data-pdf-base');
    let currentPage = 1;

    function requestedPage() {
      const params = new URLSearchParams(window.location.search);
      const fromQuery = parseInt(params.get('page') || '', 10);
      const fromHash = (window.location.hash.match(/page-(\d+)/) || [])[1];
      const value = fromQuery || parseInt(fromHash || '', 10) || 1;
      return Math.max(1, Math.min(pages.length, value));
    }

    function auxiliaryHash() {
      return /^#(sommaire|article|doute)-/.test(window.location.hash);
    }

    function openAuxiliaryTarget() {
      const details = document.querySelector('.sommaire-details');
      if (details) details.open = true;
      const url = new URL(window.location.href);
      url.searchParams.set('page', String(currentPage));
      history.replaceState(null, '', url.pathname.split('/').pop() + url.search + url.hash);
      const target = document.getElementById(window.location.hash.slice(1));
      if (target) target.scrollIntoView({ block: 'start' });
    }

    function showPage(number, updateUrl) {
      currentPage = number;
      pages.forEach(function (page) {
        page.hidden = parseInt(page.getAttribute('data-page'), 10) !== number;
      });
      if (select) select.value = String(number);
      if (facsimile && pdfBase) facsimile.href = pdfBase + '#page=' + number;
      if (updateUrl) {
        const url = new URL(window.location.href);
        url.searchParams.set('page', String(number));
        url.hash = 'page-' + number;
        history.replaceState(null, '', url.pathname.split('/').pop() + url.search + url.hash);
      }
    }

    showPage(requestedPage(), false);
    if (auxiliaryHash()) openAuxiliaryTarget();
    if (select) {
      select.addEventListener('change', function () {
        const number = parseInt(select.value, 10);
        showPage(number, true);
        const target = document.getElementById('page-' + number);
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
    window.addEventListener('hashchange', function () {
      if (auxiliaryHash()) {
        openAuxiliaryTarget();
        return;
      }
      showPage(requestedPage(), false);
    });
  }

  const searchForm = document.getElementById('search-form');
  if (searchForm) {
    const input = document.getElementById('search-input');
    const issueSelect = document.getElementById('search-issue');
    const status = document.getElementById('search-status');
    const results = document.getElementById('search-results');
    const params = new URLSearchParams(window.location.search);
    input.value = params.get('q') || '';
    issueSelect.value = params.get('numero') || '';
    let index = [];
    let timer = null;

    function normalize(value) {
      return value.toLocaleLowerCase('fr').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    }

    function snippet(text, needle) {
      const normalizedText = normalize(text);
      const position = normalizedText.indexOf(needle);
      if (position < 0) return text.slice(0, 260) + (text.length > 260 ? '…' : '');
      const start = Math.max(0, position - 100);
      const end = Math.min(text.length, position + needle.length + 180);
      return (start > 0 ? '…' : '') + text.slice(start, end) + (end < text.length ? '…' : '');
    }

    function renderResults() {
      const query = input.value.trim();
      const needle = normalize(query);
      const issue = issueSelect.value;
      results.textContent = '';
      if (needle.length < 2) {
        status.textContent = 'Saisissez au moins deux caractères.';
        return;
      }
      const matches = index.filter(function (item) {
        return (!issue || item.issue === issue) && normalize(item.text + ' ' + item.title).includes(needle);
      });
      status.textContent = matches.length + (matches.length > 1 ? ' pages trouvées' : ' page trouvée') + (matches.length > 50 ? '. Les 50 premières sont affichées.' : '.');
      matches.slice(0, 50).forEach(function (item) {
        const link = document.createElement('a');
        link.className = 'search-result';
        link.href = item.url;
        const title = document.createElement('h2');
        title.textContent = item.title;
        const excerpt = document.createElement('p');
        excerpt.textContent = snippet(item.text, needle);
        link.appendChild(title);
        link.appendChild(excerpt);
        results.appendChild(link);
      });
      const url = new URL(window.location.href);
      if (query) url.searchParams.set('q', query); else url.searchParams.delete('q');
      if (issue) url.searchParams.set('numero', issue); else url.searchParams.delete('numero');
      history.replaceState(null, '', url.pathname.split('/').pop() + url.search);
    }

    fetch('search-index.json').then(function (response) {
      if (!response.ok) throw new Error('Index de recherche indisponible');
      return response.json();
    }).then(function (data) {
      index = data;
      renderResults();
    }).catch(function () {
      status.textContent = 'L’index de recherche n’a pas pu être chargé.';
    });
    searchForm.addEventListener('submit', function (event) { event.preventDefault(); renderResults(); });
    input.addEventListener('input', function () {
      clearTimeout(timer);
      timer = setTimeout(renderResults, 250);
    });
    issueSelect.addEventListener('change', renderResults);
  }
}());
