// Client-side content search.
// Fetches the site-wide JSON index (generated at /index.json) and performs
// a simple, dependency-free relevance search as the user types.

(function () {
  var input = document.getElementById("search-input");
  var resultsList = document.getElementById("search-results");
  var status = document.getElementById("search-status");

  if (!input || !resultsList) {
    return;
  }

  var indexData = null;
  var indexPromise = null;
  var debounceTimer = null;

  function loadIndex() {
    if (indexPromise) {
      return indexPromise;
    }
    indexPromise = fetch("/index.json")
      .then(function (response) {
        if (!response.ok) {
          throw new Error("Failed to load search index: " + response.status);
        }
        return response.json();
      })
      .then(function (data) {
        indexData = data;
        return data;
      });
    return indexPromise;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  // Scores an entry against the lowercased query terms. Title matches are
  // weighted highest, followed by section, summary, and full content.
  function scoreEntry(entry, terms) {
    var title = (entry.title || "").toLowerCase();
    var section = (entry.section || "").toLowerCase();
    var summary = (entry.summary || "").toLowerCase();
    var content = (entry.content || "").toLowerCase();

    var score = 0;
    for (var i = 0; i < terms.length; i++) {
      var term = terms[i];
      if (!term) continue;
      if (title.indexOf(term) !== -1) score += 10;
      if (section.indexOf(term) !== -1) score += 5;
      if (summary.indexOf(term) !== -1) score += 3;
      if (content.indexOf(term) !== -1) score += 1;
    }
    return score;
  }

  function renderResults(entries, query) {
    resultsList.innerHTML = "";

    if (!query) {
      status.textContent = "";
      return;
    }

    if (entries.length === 0) {
      status.textContent = 'No results found for "' + query + '".';
      return;
    }

    status.textContent =
      entries.length + " result" + (entries.length === 1 ? "" : "s") +
      ' found for "' + query + '".';

    entries.forEach(function (entry) {
      var li = document.createElement("li");
      li.className = "search-result pv3 bb b--black-10";

      var link = document.createElement("a");
      link.className = "link f4 fw6";
      link.href = entry.permalink;
      link.textContent = entry.title || entry.permalink;
      li.appendChild(link);

      if (entry.section) {
        var sectionSpan = document.createElement("span");
        sectionSpan.className = "f7 ttu tracked gray dib ml2";
        sectionSpan.textContent = entry.section;
        li.appendChild(sectionSpan);
      }

      if (entry.summary) {
        var summaryP = document.createElement("p");
        summaryP.className = "f6 lh-copy mt1 mb0";
        summaryP.innerHTML = escapeHtml(entry.summary);
        li.appendChild(summaryP);
      }

      resultsList.appendChild(li);
    });
  }

  function runSearch(query) {
    var trimmed = query.trim();
    if (!trimmed) {
      renderResults([], "");
      return;
    }

    status.textContent = "Searching…";

    loadIndex()
      .then(function (data) {
        var terms = trimmed.toLowerCase().split(/\s+/);
        var scored = data
          .map(function (entry) {
            return { entry: entry, score: scoreEntry(entry, terms) };
          })
          .filter(function (item) {
            return item.score > 0;
          })
          .sort(function (a, b) {
            return b.score - a.score;
          })
          .map(function (item) {
            return item.entry;
          });

        renderResults(scored, trimmed);
      })
      .catch(function (err) {
        status.textContent = "Search is currently unavailable.";
        // eslint-disable-next-line no-console
        console.error(err);
      });
  }

  input.addEventListener("input", function (event) {
    clearTimeout(debounceTimer);
    var value = event.target.value;
    debounceTimer = setTimeout(function () {
      runSearch(value);
    }, 200);
  });

  // Pre-fetch the index as soon as the search page loads so the first
  // search feels instant.
  loadIndex().catch(function () {
    status.textContent = "Search is currently unavailable.";
  });
})();
