(() => {
  const prefersReducedMotion = () =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // =========================================================================
  // 1. Interactive Side Panel Preview (All 6 Tabs + Live Highlight Overlay)
  // =========================================================================
  const tabs = Array.from(document.querySelectorAll('.inspector-tab'));
  const panels = Array.from(document.querySelectorAll('.inspector-tabpanel'));
  const coverageEl = document.getElementById('demo-coverage');
  const statusEl = document.getElementById('demo-status');
  const demoPage = document.getElementById('demo-page');
  const highlightBox = document.getElementById('demo-highlight');
  const rescanBtn = document.getElementById('demo-rescan');
  const outcomeFilter = document.getElementById('demo-outcome-filter');
  const automatedRules = Array.from(document.querySelectorAll('#demo-automated-list .automated-rule'));

  const DEFAULT_TARGET_BY_TAB = {
    headings: 'heading-h3-skip',
    contrast: 'contrast-meta',
    images: 'img-missing',
    forms: 'form-email',
    aria: 'aria-broken',
    automated: 'img-missing',
  };

  let currentTargetId = 'heading-h3-skip';

  function positionHighlight(targetId) {
    if (!demoPage || !highlightBox || !targetId) return;
    const target = demoPage.querySelector(`[data-demo-target="${targetId}"]`);
    if (!target) {
      highlightBox.classList.remove('is-visible');
      return;
    }

    const pageRect = demoPage.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();
    const pad = 4;

    highlightBox.style.top = `${targetRect.top - pageRect.top - pad}px`;
    highlightBox.style.left = `${targetRect.left - pageRect.left - pad}px`;
    highlightBox.style.width = `${targetRect.width + pad * 2}px`;
    highlightBox.style.height = `${targetRect.height + pad * 2}px`;
    highlightBox.classList.add('is-visible');
    currentTargetId = targetId;
  }

  function setActiveTrigger(activeEl) {
    document.querySelectorAll('.finding-card--active').forEach((el) => {
      el.classList.remove('finding-card--active');
    });
    if (activeEl && activeEl.classList.contains('finding-card')) {
      activeEl.classList.add('finding-card--active');
    }
  }

  function activateTab(tabId, focusTab = false) {
    tabs.forEach((tab) => {
      const selected = tab.dataset.tab === tabId;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      if (selected && focusTab) tab.focus();
    });

    panels.forEach((panel) => {
      panel.hidden = panel.id !== `demo-panel-${tabId}`;
    });

    if (coverageEl) {
      coverageEl.textContent =
        tabId === 'automated'
          ? 'Automated audit: top document and open shadow roots. Frame contents and closed shadow roots are not scanned.'
          : 'Top document only; embedded frames and shadow-root content are not scanned.';
    }

    const defaultTarget = DEFAULT_TARGET_BY_TAB[tabId];
    if (defaultTarget) {
      const panel = document.getElementById(`demo-panel-${tabId}`);
      const matchingCard = panel?.querySelector(`[data-highlight-target="${defaultTarget}"]`);
      setActiveTrigger(matchingCard || null);
      positionHighlight(defaultTarget);
    }
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => activateTab(tab.dataset.tab));

    tab.addEventListener('keydown', (event) => {
      let nextIndex;
      if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length;
      else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length;
      else if (event.key === 'Home') nextIndex = 0;
      else if (event.key === 'End') nextIndex = tabs.length - 1;
      else return;

      event.preventDefault();
      activateTab(tabs[nextIndex].dataset.tab, true);
    });
  });

  document.querySelectorAll('[data-highlight-target]').forEach((trigger) => {
    trigger.addEventListener('click', () => {
      const targetId = trigger.dataset.highlightTarget;
      setActiveTrigger(trigger);
      positionHighlight(targetId);
      if (statusEl) {
        statusEl.textContent = 'Highlighted element in the live page preview.';
      }
    });
  });

  if (rescanBtn) {
    rescanBtn.addEventListener('click', () => {
      const activeTab = tabs.find((t) => t.getAttribute('aria-selected') === 'true');
      const label = activeTab ? activeTab.textContent.replace(/\d+$/, '').trim() : 'Page';
      if (statusEl) {
        statusEl.textContent = `${label} scan refreshed. Automated checks do not establish WCAG conformance.`;
      }
      positionHighlight(currentTargetId);
    });
  }

  if (outcomeFilter) {
    outcomeFilter.addEventListener('change', () => {
      const value = outcomeFilter.value;
      automatedRules.forEach((rule) => {
        rule.hidden = value !== 'all' && rule.dataset.outcome !== value;
      });
    });
  }

  // Keep highlight geometry aligned on resize and font load
  const reposition = () => positionHighlight(currentTargetId);
  window.addEventListener('resize', reposition);
  window.addEventListener('load', reposition);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(reposition);
  }
  requestAnimationFrame(reposition);

  // =========================================================================
  // 2. Sticky Editorial Walkthrough (01–04 Scroll & Click Sync)
  // =========================================================================
  const chapterBtns = Array.from(document.querySelectorAll('.chapter-btn'));
  const plates = Array.from(document.querySelectorAll('.plate'));

  function setActiveChapter(chapterId) {
    chapterBtns.forEach((btn) => {
      const active = btn.dataset.chapter === chapterId;
      btn.classList.toggle('is-active', active);
      if (active) {
        btn.setAttribute('aria-current', 'step');
      } else {
        btn.removeAttribute('aria-current');
      }
    });
  }

  chapterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const chapterId = btn.dataset.chapter;
      setActiveChapter(chapterId);
      const plate = document.getElementById(`chapter-${chapterId}`);
      if (plate) {
        plate.scrollIntoView({
          behavior: prefersReducedMotion() ? 'auto' : 'smooth',
          block: 'start',
        });
      }
    });
  });

  if ('IntersectionObserver' in window && plates.length > 0) {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible.length > 0) {
          const id = visible[0].target.dataset.plate;
          if (id) setActiveChapter(id);
        }
      },
      {
        rootMargin: '-20% 0px -45% 0px',
        threshold: [0.15, 0.4, 0.7],
      }
    );

    plates.forEach((plate) => observer.observe(plate));
  }
})();
