(function () {
  'use strict';

  var STORAGE_KEYS = {
    theme: 'alma10_theme',
    arch: 'alma10_arch'
  };

  var DASHBOARD_TOPICS = ['overview', 'firewall', 'network', 'security', 'packages', 'services', 'containers', 'stack'];
  var VALID_TOPICS = DASHBOARD_TOPICS.concat(['terminal', 'cheatsheet']);

  var TOOLS_INDEX = [
    {
      id: 'firewalld',
      topic: 'firewall',
      anchor: 'fw-config',
      title: 'Konfigurátor Firewalld & Rich Rules',
      desc: 'Zóny public/internal/dmz/trusted, služby, vlastní porty, rich rules a aplikace do živého dashboardu.',
      tags: ['firewall-cmd', 'nftables', 'zóny', 'porty', 'rich rule']
    },
    {
      id: 'quadlet',
      topic: 'containers',
      anchor: 'cont-quadlet',
      title: 'Podman 6 Quadlet generátor (.container)',
      desc: 'Rootless i systémové systemd kontejnery, Nginx, Valkey 8, PostgreSQL 16, SELinux :Z/:z a /usr/share/containers.',
      tags: ['podman', 'quadlet', 'systemd', 'valkey', 'selinux']
    },
    {
      id: 'network-ssh',
      topic: 'network',
      anchor: 'net-config',
      title: 'Generátor nmcli (keyfile) & OpenSSH 9.9p1 Hardening',
      desc: 'Profil NetworkManager bez ifcfg-rh + drop-in 00-hardening.conf a PQC KexAlgorithms.',
      tags: ['nmcli', 'keyfile', 'ssh', 'sshd', '00-hardening.conf', 'pqc']
    },
    {
      id: 'selinux-wizard',
      topic: 'security',
      anchor: 'sec-tools',
      title: 'SELinux diagnostik & průvodce',
      desc: 'semanage port, semanage fcontext, restorecon, ausearch -m avc a Podman bind mounty.',
      tags: ['selinux', 'semanage', 'restorecon', 'ausearch', 'enforcing']
    }
  ];

  var state = {
    chapters: [],
    cheatsheet: [],
    comparisonRows: [],
    theme: 'light',
    arch: 'v3',
    currentTopic: 'overview',
    initialized: false,
    cheatCategory: 'Vše',
    cheatQuery: '',
    searchResults: [],
    searchSelectedIdx: 0,
    lastFocusedBeforeSearch: null
  };

  var els = {};

  function safeStorageGet(key, fallback) {
    try {
      var val = window.localStorage.getItem(key);
      return val !== null ? val : fallback;
    } catch (err) {
      return fallback;
    }
  }

  function safeStorageSet(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (err) {
      // Ignorovat chyby v sandbox/private režimu
    }
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizeText(str) {
    return String(str == null ? '' : str)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  }

  function stripTags(html) {
    return String(html == null ? '' : html)
      .replace(/<[^>]*>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function sanitizeInlineHtml(str) {
    var raw = String(str == null ? '' : str);
    if (!/[<>&]/.test(raw)) {
      return raw;
    }
    var placeholders = [];
    var protectedStr = raw.replace(
      /<\/?(?:strong|em|code|kbd|br|b|i)\s*\/?>|&(?:amp|lt|gt|quot|apos|nbsp|mdash|ndash|rarr|#\d+|#x[0-9a-fA-F]+);/gi,
      function (match) {
        var idx = placeholders.length;
        placeholders.push(match.charAt(0) === '<' ? match.toLowerCase() : match);
        return '\u0000SAFE_' + idx + '\u0000';
      }
    );
    var escaped = escapeHtml(protectedStr);
    return escaped.replace(/\u0000SAFE_(\d+)\u0000/g, function (_, idx) {
      return placeholders[Number(idx)] || '';
    });
  }

  var BASH_COMMANDS = new Set([
    'sudo', 'dnf', 'yum', 'rpm', 'systemctl', 'journalctl', 'firewall-cmd', 'nmcli',
    'ip', 'ss', 'podman', 'btrfs', 'semanage', 'restorecon', 'getenforce', 'setenforce',
    'sestatus', 'ausearch', 'update-crypto-policies', 'leapp', 'sq', 'sqv', 'sshd',
    'valkey-cli', 'nginx', 'httpd', 'mariadb', 'psql', 'mysql', 'cat', 'ls', 'cp',
    'mv', 'rm', 'mkdir', 'chmod', 'chown', 'ln', 'echo', 'printf', 'grep', 'awk',
    'sed', 'head', 'tail', 'less', 'find', 'curl', 'wget', 'tar', 'uname', 'lscpu',
    'lsblk', 'df', 'du', 'free', 'uptime', 'hostnamectl', 'timedatectl', 'loginctl',
    'arch', 'whoami', 'pwd', 'cd', 'export', 'source', 'openssl', 'ssh', 'scp',
    'ssh-keygen', 'cockpit', 'dnf-automatic', 'grubby', 'dracut', 'mount', 'umount',
    'setsebool', 'chcon', 'mokutil', 'perf', 'bpftool', 'nft', 'tcpdump', 'traceroute',
    'dig', 'resolvectl', 'chronyc', 'useradd', 'usermod', 'passwd', 'visudo', 'tee'
  ]);

  function highlightLine(escapedLine, lang, isIniLike) {
    var tokenRe = /(&(?:amp|lt|gt|quot|#39);)|(#[^\n]*)|(&quot;(?:\\.|(?!&quot;)[^&\n]|&(?!quot;)[a-z0-9#]+;)*&quot;|&#39;(?:\\.|(?!&#39;)[^&\n]|&(?!#39;)[a-z0-9#]+;)*&#39;)|(\$\{[A-Za-z_][A-Za-z0-9_]*\}|\$[A-Za-z_][A-Za-z0-9_]*)|((?:~|\.\.?|(?<![:/\w]))\/[A-Za-z0-9_.\-@:/~*+]+)|((?<![A-Za-z0-9_])--?[A-Za-z0-9][A-Za-z0-9_-]*)|([A-Za-z_][A-Za-z0-9_.-]*)/g;

    var trimmed = escapedLine.trimStart();
    if (isIniLike && trimmed.charAt(0) === ';') {
      var leadLen = escapedLine.length - trimmed.length;
      return escapedLine.slice(0, leadLen) + '<span class="tok-comment">' + trimmed + '</span>';
    }

    var out = '';
    var lastIdx = 0;
    var expectCmd = true;
    var firstWordSeen = false;
    var match;

    while ((match = tokenRe.exec(escapedLine)) !== null) {
      var gap = escapedLine.slice(lastIdx, match.index);
      out += gap;

      if (/[|;]|&amp;&amp;/.test(gap)) {
        expectCmd = true;
      }

      var entity = match[1];
      var comment = match[2];
      var str = match[3];
      var variable = match[4];
      var pathTok = match[5];
      var flag = match[6];
      var word = match[7];

      if (entity) {
        out += entity;
      } else if (comment) {
        out += '<span class="tok-comment">' + comment + '</span>';
      } else if (str) {
        out += '<span class="tok-str">' + str + '</span>';
        expectCmd = false;
      } else if (variable) {
        out += '<span class="tok-var">' + variable + '</span>';
        expectCmd = false;
      } else if (pathTok) {
        out += '<span class="tok-path">' + pathTok + '</span>';
        expectCmd = false;
      } else if (flag) {
        out += '<span class="tok-flag">' + flag + '</span>';
      } else if (word) {
        if (isIniLike) {
          var restAfterWord = escapedLine.slice(match.index + word.length);
          if (!firstWordSeen && (/^\s*[=:]/.test(restAfterWord) || (lang === 'conf' && /^\s+\S/.test(restAfterWord)))) {
            out += '<span class="tok-key">' + word + '</span>';
          } else {
            out += word;
          }
          firstWordSeen = true;
        } else if (expectCmd && (BASH_COMMANDS.has(word) || !firstWordSeen)) {
          out += '<span class="tok-cmd">' + word + '</span>';
          expectCmd = word === 'sudo' || word === 'env' || word === 'time' || word === 'watch';
          firstWordSeen = true;
        } else {
          out += word;
          expectCmd = false;
          firstWordSeen = true;
        }
      }

      lastIdx = tokenRe.lastIndex;
    }

    out += escapedLine.slice(lastIdx);
    return out;
  }

  function highlightCode(code, lang) {
    var escaped = escapeHtml(code);
    var normalizedLang = String(lang || 'bash').toLowerCase();
    var isIniLike = normalizedLang === 'ini' || normalizedLang === 'conf' || normalizedLang === 'yaml' || normalizedLang === 'systemd';
    var lines = escaped.split('\n');

    return lines.map(function (line) {
      if (!line.trim()) return line;
      if (isIniLike && /^\s*\[[^\]]+\]\s*$/.test(line)) {
        return '<span class="tok-key">' + line + '</span>';
      }
      return highlightLine(line, normalizedLang, isIniLike);
    }).join('\n');
  }

  // --- Toast & Clipboard ---

  function showToast(msg) {
    var region = els.toastRegion || document.getElementById('toast-region');
    if (!region || !msg) return;

    var toast = document.createElement('div');
    toast.className = 'toast';
    toast.setAttribute('role', 'status');
    toast.textContent = msg;
    region.appendChild(toast);

    window.requestAnimationFrame(function () {
      window.requestAnimationFrame(function () {
        toast.classList.add('is-visible');
      });
    });

    window.setTimeout(function () {
      toast.classList.remove('is-visible');
      window.setTimeout(function () {
        if (toast.parentNode) {
          toast.parentNode.removeChild(toast);
        }
      }, 260);
    }, 2500);
  }

  function fallbackCopyText(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    var ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (err) {
      ok = false;
    }
    document.body.removeChild(ta);
    return ok;
  }

  function markButtonCopied(btnEl) {
    if (!btnEl) return;
    if (!btnEl.dataset.origLabel) {
      btnEl.dataset.origLabel = btnEl.textContent;
    }
    if (btnEl._copyTimer) {
      window.clearTimeout(btnEl._copyTimer);
    }
    btnEl.textContent = '✓ Zkopírováno';
    btnEl.classList.add('is-copied');
    btnEl._copyTimer = window.setTimeout(function () {
      btnEl.textContent = btnEl.dataset.origLabel || 'Kopírovat';
      btnEl.classList.remove('is-copied');
      btnEl._copyTimer = null;
    }, 1800);
  }

  function copyText(text, btnEl) {
    var value = String(text == null ? '' : text);
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function' && window.isSecureContext) {
      navigator.clipboard.writeText(value).then(
        function () {
          markButtonCopied(btnEl);
          showToast('Zkopírováno do schránky');
        },
        function () {
          if (fallbackCopyText(value)) {
            markButtonCopied(btnEl);
            showToast('Zkopírováno do schránky');
          } else {
            showToast('Nepodařilo se zkopírovat do schránky');
          }
        }
      );
      return;
    }

    if (fallbackCopyText(value)) {
      markButtonCopied(btnEl);
      showToast('Zkopírováno do schránky');
    } else {
      showToast('Nepodařilo se zkopírovat do schránky');
    }
  }

  // --- Theme & Architecture ---

  function applyTheme(theme) {
    state.theme = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.theme = state.theme;
    safeStorageSet(STORAGE_KEYS.theme, state.theme);

    if (els.themeToggleBtn) {
      var isDark = state.theme === 'dark';
      els.themeToggleBtn.setAttribute('aria-pressed', isDark ? 'true' : 'false');
      var label = isDark ? 'Přepnout na světlý režim' : 'Přepnout na tmavý režim';
      els.themeToggleBtn.setAttribute('title', label);
      els.themeToggleBtn.setAttribute('aria-label', label);
    }
  }

  function getArch() {
    return state.arch;
  }

  function updateArchBanners() {
    var banners = document.querySelectorAll('.arch-note-banner');
    var arch = state.arch;
    banners.forEach(function (banner) {
      var noteV3 = banner.dataset.noteV3 || '';
      var noteV2 = banner.dataset.noteV2 || '';
      var text = arch === 'v2' ? noteV2 : noteV3;
      banner.dataset.activeArch = arch;
      banner.classList.toggle('is-v2', arch === 'v2');
      banner.classList.toggle('is-v3', arch === 'v3');
      if (!text) {
        banner.style.display = 'none';
        return;
      }
      banner.style.display = '';
      var badgeLabel = arch === 'v2' ? 'x86_64_v2 (legacy CPU)' : 'x86-64-v3 (výchozí)';
      banner.innerHTML =
        '<span class="badge ' + (arch === 'v2' ? 'badge-warn' : 'badge-teal') + '" style="flex-shrink:0">' +
        escapeHtml(badgeLabel) +
        '</span> <span>' +
        sanitizeInlineHtml(text) +
        '</span>';
    });
  }

  function setArch(arch, skipRerender) {
    var nextArch = arch === 'v2' ? 'v2' : 'v3';
    state.arch = nextArch;
    safeStorageSet(STORAGE_KEYS.arch, nextArch);

    if (els.archSwitch) {
      var buttons = els.archSwitch.querySelectorAll('[data-arch]');
      buttons.forEach(function (btn) {
        var active = btn.dataset.arch === nextArch;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
    }

    if (!skipRerender && DASHBOARD_TOPICS.indexOf(state.currentTopic) !== -1 && els.dashboardRoot) {
      if (window.ALMA_DASHBOARDS && typeof window.ALMA_DASHBOARDS.render === 'function') {
        window.ALMA_DASHBOARDS.render(state.currentTopic, els.dashboardRoot);
      }
    }
    updateArchBanners();
  }

  // --- Missions Badge ---

  function updateMissionsBadge(prog) {
    if (!els.missionsBadgeBtn) return;
    var p = prog || (window.ALMA_TERMINAL && typeof window.ALMA_TERMINAL.getProgress === 'function'
      ? window.ALMA_TERMINAL.getProgress()
      : { completed: 0, total: 5 });
    var dotClass = p.completed >= p.total ? 'is-ok' : (p.completed > 0 ? 'is-warn' : 'is-off');
    els.missionsBadgeBtn.innerHTML =
      '<span class="status-dot ' + dotClass + '" aria-hidden="true"></span>' +
      '<span><span class="missions-label-prefix">Mise </span>' + p.completed + '/' + p.total + '</span>';
  }

  // --- Legacy & Chapter Mappings ---

  function resolveChapterTopic(chapterId, sectionId) {
    if (chapterId === 'uvod') return 'overview';
    if (chapterId === 'instalace-migrace' || chapterId === 'balicky-dnf') return 'packages';
    if (chapterId === 'systemd-sluzby') return 'services';
    if (chapterId === 'site-firewall') {
      if (sectionId === 'ch5-nm-keyfile' || sectionId === 'ch5-diagnostika-site') {
        return 'network';
      }
      return 'firewall';
    }
    if (chapterId === 'bezpecnost-pqc') return 'security';
    if (chapterId === 'kontejnery-podman') return 'containers';
    if (chapterId === 'web-db-stack') return 'stack';
    return 'overview';
  }

  function resolveLegacyTool(toolId) {
    for (var i = 0; i < TOOLS_INDEX.length; i++) {
      if (TOOLS_INDEX[i].id === toolId) {
        return { topic: TOOLS_INDEX[i].topic, anchor: TOOLS_INDEX[i].anchor };
      }
    }
    return { topic: 'firewall', anchor: 'fw-config' };
  }

  function getChapterById(id) {
    for (var i = 0; i < state.chapters.length; i++) {
      if (state.chapters[i].id === id) return state.chapters[i];
    }
    return null;
  }

  // --- Block Renderers ---

  function createCodeCard(options) {
    var card = document.createElement('div');
    card.className = 'code-card';

    var header = document.createElement('div');
    header.className = 'code-header';

    var titleWrap = document.createElement('div');
    titleWrap.className = 'code-title';
    var titleText = document.createElement('span');
    titleText.textContent = options.title || 'Ukázka';
    titleWrap.appendChild(titleText);

    if (options.lang) {
      var langSpan = document.createElement('span');
      langSpan.className = 'code-lang';
      langSpan.textContent = options.lang;
      titleWrap.appendChild(langSpan);
    }

    var actions = document.createElement('div');
    actions.className = 'code-actions';

    var copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'btn btn-sm btn-ghost';
    copyBtn.textContent = 'Kopírovat';
    copyBtn.addEventListener('click', function () {
      copyText(options.code || '', copyBtn);
    });
    actions.appendChild(copyBtn);

    if (options.tryCmd) {
      var tryBtn = document.createElement('button');
      tryBtn.type = 'button';
      tryBtn.className = 'btn btn-sm btn-secondary';
      tryBtn.textContent = 'Vyzkoušet v terminálu';
      tryBtn.addEventListener('click', function () {
        runInTerminal(options.tryCmd);
      });
      actions.appendChild(tryBtn);
    }

    header.appendChild(titleWrap);
    header.appendChild(actions);
    card.appendChild(header);

    var pre = document.createElement('pre');
    pre.className = 'code-pre';
    var codeEl = document.createElement('code');
    codeEl.innerHTML = highlightCode(options.code || '', options.lang || 'bash');
    pre.appendChild(codeEl);
    card.appendChild(pre);

    if (options.archNote && (options.archNote.v3 || options.archNote.v2)) {
      var banner = document.createElement('div');
      banner.className = 'arch-note-banner';
      banner.dataset.noteV3 = options.archNote.v3 || '';
      banner.dataset.noteV2 = options.archNote.v2 || '';
      card.appendChild(banner);
    }

    if (options.caption) {
      var caption = document.createElement('div');
      caption.className = 'diagram-caption';
      caption.textContent = options.caption;
      card.appendChild(caption);
    }

    return card;
  }

  function createCodeTabsCard(block) {
    var tabs = Array.isArray(block.tabs) ? block.tabs : [];
    var card = document.createElement('div');
    card.className = 'code-card code-tabs';

    var activeIdx = 0;

    var header = document.createElement('div');
    header.className = 'code-header';

    var titleWrap = document.createElement('div');
    titleWrap.className = 'code-title';
    var titleText = document.createElement('span');
    titleText.textContent = block.title || 'Ukázky kódu';
    titleWrap.appendChild(titleText);

    var langBadge = document.createElement('span');
    langBadge.className = 'code-lang';
    titleWrap.appendChild(langBadge);

    var actions = document.createElement('div');
    actions.className = 'code-actions';

    var copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'btn btn-sm btn-ghost';
    copyBtn.textContent = 'Kopírovat';

    var tryBtn = document.createElement('button');
    tryBtn.type = 'button';
    tryBtn.className = 'btn btn-sm btn-secondary';
    tryBtn.textContent = 'Vyzkoušet v terminálu';

    actions.appendChild(copyBtn);
    actions.appendChild(tryBtn);

    header.appendChild(titleWrap);
    header.appendChild(actions);
    card.appendChild(header);

    var tabBar = document.createElement('div');
    tabBar.className = 'code-tab-bar';
    tabBar.setAttribute('role', 'tablist');

    var pre = document.createElement('pre');
    pre.className = 'code-pre';
    var codeEl = document.createElement('code');
    pre.appendChild(codeEl);

    function renderActiveTab() {
      var tab = tabs[activeIdx] || { label: '', lang: 'bash', code: '' };
      langBadge.textContent = tab.lang || 'bash';
      codeEl.innerHTML = highlightCode(tab.code || '', tab.lang || 'bash');
      tryBtn.style.display = tab.tryCmd ? '' : 'none';

      var btns = tabBar.querySelectorAll('.code-tab-btn');
      btns.forEach(function (b, idx) {
        var isAct = idx === activeIdx;
        b.classList.toggle('is-active', isAct);
        b.setAttribute('aria-selected', isAct ? 'true' : 'false');
      });
    }

    tabs.forEach(function (tab, idx) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'code-tab-btn' + (idx === 0 ? ' is-active' : '');
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', idx === 0 ? 'true' : 'false');
      btn.textContent = tab.label || ('Varianta ' + (idx + 1));
      btn.addEventListener('click', function () {
        activeIdx = idx;
        renderActiveTab();
      });
      tabBar.appendChild(btn);
    });

    copyBtn.addEventListener('click', function () {
      var tab = tabs[activeIdx];
      copyText(tab ? tab.code : '', copyBtn);
    });

    tryBtn.addEventListener('click', function () {
      var tab = tabs[activeIdx];
      if (tab && tab.tryCmd) {
        runInTerminal(tab.tryCmd);
      }
    });

    card.appendChild(tabBar);
    card.appendChild(pre);
    renderActiveTab();

    return card;
  }

  function createComparisonBlock() {
    var rows = state.comparisonRows || [];
    var wrapper = document.createElement('div');
    wrapper.className = 'comparison-block';

    var categories = ['Vše'];
    rows.forEach(function (row) {
      if (row.category && categories.indexOf(row.category) === -1) {
        categories.push(row.category);
      }
    });

    var activeCat = 'Vše';
    var onlyHighlights = false;

    var filterBar = document.createElement('div');
    filterBar.className = 'filter-bar';

    var tableWrap = document.createElement('div');
    tableWrap.className = 'data-table-wrap';
    var table = document.createElement('table');
    table.className = 'data-table';

    var thead = document.createElement('thead');
    thead.innerHTML =
      '<tr>' +
      '<th>Oblast / vlastnost</th>' +
      '<th>AlmaLinux 9</th>' +
      '<th>AlmaLinux 10</th>' +
      '<th>RHEL 10</th>' +
      '</tr>';
    var tbody = document.createElement('tbody');
    table.appendChild(thead);
    table.appendChild(tbody);
    tableWrap.appendChild(table);

    function renderRows() {
      tbody.innerHTML = '';
      var filtered = rows.filter(function (row) {
        if (activeCat !== 'Vše' && row.category !== activeCat) return false;
        if (onlyHighlights && !row.highlight) return false;
        return true;
      });

      if (filtered.length === 0) {
        var emptyTr = document.createElement('tr');
        var emptyTd = document.createElement('td');
        emptyTd.colSpan = 4;
        emptyTd.textContent = 'Žádné položky pro zvolený filtr.';
        emptyTr.appendChild(emptyTd);
        tbody.appendChild(emptyTr);
        return;
      }

      filtered.forEach(function (row) {
        var tr = document.createElement('tr');
        if (row.highlight) {
          tr.className = 'diff-highlight';
        }

        var tdFeature = document.createElement('td');
        var catSpan = document.createElement('div');
        catSpan.className = 'cheat-cat';
        catSpan.textContent = row.category || '';
        var featStrong = document.createElement('strong');
        featStrong.textContent = row.feature || '';
        tdFeature.appendChild(catSpan);
        tdFeature.appendChild(featStrong);
        if (row.highlight) {
          var badge = document.createElement('span');
          badge.className = 'badge badge-teal';
          badge.style.marginLeft = '0.5rem';
          badge.textContent = 'Rozdíl AL10';
          tdFeature.appendChild(badge);
        }

        var tdAlma9 = document.createElement('td');
        tdAlma9.innerHTML = sanitizeInlineHtml(row.alma9 || '');

        var tdAlma10 = document.createElement('td');
        if (row.highlight) {
          tdAlma10.className = 'diff-highlight';
        }
        tdAlma10.innerHTML = sanitizeInlineHtml(row.alma10 || '');

        var tdRhel10 = document.createElement('td');
        tdRhel10.innerHTML = sanitizeInlineHtml(row.rhel10 || '');

        tr.appendChild(tdFeature);
        tr.appendChild(tdAlma9);
        tr.appendChild(tdAlma10);
        tr.appendChild(tdRhel10);
        tbody.appendChild(tr);
      });
    }

    categories.forEach(function (cat) {
      var chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'filter-chip' + (cat === activeCat ? ' is-active' : '');
      chip.textContent = cat;
      chip.dataset.cat = cat;
      chip.addEventListener('click', function () {
        activeCat = cat;
        filterBar.querySelectorAll('.filter-chip[data-cat]').forEach(function (c) {
          c.classList.toggle('is-active', c.dataset.cat === activeCat);
        });
        renderRows();
      });
      filterBar.appendChild(chip);
    });

    var diffChip = document.createElement('button');
    diffChip.type = 'button';
    diffChip.className = 'filter-chip';
    diffChip.textContent = 'Jen rozdíly AlmaLinux 10';
    diffChip.addEventListener('click', function () {
      onlyHighlights = !onlyHighlights;
      diffChip.classList.toggle('is-active', onlyHighlights);
      renderRows();
    });
    filterBar.appendChild(diffChip);

    wrapper.appendChild(filterBar);
    wrapper.appendChild(tableWrap);
    renderRows();

    return wrapper;
  }

  function renderBlock(block, options) {
    if (!block || !block.type) return null;
    if (options && options.skipToolCta && block.type === 'tool-cta') return null;

    switch (block.type) {
      case 'p': {
        var p = document.createElement('p');
        p.innerHTML = sanitizeInlineHtml(block.html || block.text || '');
        return p;
      }

      case 'list': {
        var listEl = document.createElement(block.ordered ? 'ol' : 'ul');
        listEl.className = 'docs-list';
        (block.items || []).forEach(function (item) {
          var li = document.createElement('li');
          li.innerHTML = sanitizeInlineHtml(item);
          listEl.appendChild(li);
        });
        return listEl;
      }

      case 'callout': {
        var variant = block.variant || 'info';
        if (['info', 'tip', 'warning', 'danger'].indexOf(variant) === -1) {
          variant = 'info';
        }
        var callout = document.createElement('div');
        callout.className = 'callout callout-' + variant;

        if (block.title) {
          var titleEl = document.createElement('div');
          titleEl.className = 'callout-title';
          titleEl.textContent = block.title;
          callout.appendChild(titleEl);
        }

        var bodyEl = document.createElement('div');
        bodyEl.className = 'callout-body';
        bodyEl.innerHTML = sanitizeInlineHtml(block.text || block.html || '');
        callout.appendChild(bodyEl);
        return callout;
      }

      case 'code': {
        return createCodeCard(block);
      }

      case 'code-tabs': {
        return createCodeTabsCard(block);
      }

      case 'table': {
        var wrap = document.createElement('div');
        wrap.className = 'data-table-wrap';
        var table = document.createElement('table');
        table.className = 'data-table';

        if (Array.isArray(block.headers) && block.headers.length) {
          var thead = document.createElement('thead');
          var htr = document.createElement('tr');
          block.headers.forEach(function (h) {
            var th = document.createElement('th');
            th.innerHTML = sanitizeInlineHtml(h);
            htr.appendChild(th);
          });
          thead.appendChild(htr);
          table.appendChild(thead);
        }

        var tbody = document.createElement('tbody');
        (block.rows || []).forEach(function (row) {
          var tr = document.createElement('tr');
          (row || []).forEach(function (cell) {
            var td = document.createElement('td');
            td.innerHTML = sanitizeInlineHtml(cell);
            tr.appendChild(td);
          });
          tbody.appendChild(tr);
        });
        table.appendChild(tbody);
        wrap.appendChild(table);
        return wrap;
      }

      case 'comparison': {
        return createComparisonBlock();
      }

      case 'diagram': {
        var figure = document.createElement('figure');
        figure.className = 'diagram-card';
        var svgContainer = document.createElement('div');
        svgContainer.className = 'diagram-svg-wrap';
        svgContainer.innerHTML = block.svg || '';
        figure.appendChild(svgContainer);
        if (block.caption) {
          var cap = document.createElement('figcaption');
          cap.className = 'diagram-caption';
          cap.textContent = block.caption;
          figure.appendChild(cap);
        }
        return figure;
      }

      case 'tool-cta': {
        var cta = document.createElement('div');
        cta.className = 'tool-cta';
        var content = document.createElement('div');
        content.className = 'tool-cta-body';

        var h4 = document.createElement('h4');
        h4.textContent = block.title || 'Interaktivní nástroj';
        var desc = document.createElement('p');
        desc.textContent = block.description || '';
        content.appendChild(h4);
        content.appendChild(desc);

        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn-primary';
        btn.textContent = block.buttonLabel || 'Otevřít generátor';
        btn.addEventListener('click', function () {
          var mapped = resolveLegacyTool(block.toolId || 'firewalld');
          navigate(mapped.topic, mapped.anchor);
        });

        cta.appendChild(content);
        cta.appendChild(btn);
        return cta;
      }

      case 'steps': {
        var list = document.createElement('ol');
        list.className = 'steps-list';
        (block.items || []).forEach(function (step, idx) {
          var li = document.createElement('li');
          li.className = 'step-item';

          var num = document.createElement('div');
          num.className = 'step-num';
          num.textContent = String(idx + 1);

          var body = document.createElement('div');
          body.className = 'step-body';

          var stepTitle = document.createElement('h4');
          stepTitle.textContent = step.title || ('Krok ' + (idx + 1));
          body.appendChild(stepTitle);

          if (step.detail) {
            var detailP = document.createElement('p');
            detailP.innerHTML = sanitizeInlineHtml(step.detail);
            body.appendChild(detailP);
          }

          if (step.code) {
            body.appendChild(createCodeCard({
              title: step.title || ('Příkaz — krok ' + (idx + 1)),
              lang: step.lang || 'bash',
              code: step.code,
              tryCmd: step.tryCmd
            }));
          } else if (step.tryCmd) {
            var tryOnly = document.createElement('button');
            tryOnly.type = 'button';
            tryOnly.className = 'btn btn-sm btn-secondary';
            tryOnly.textContent = 'Vyzkoušet v terminálu';
            tryOnly.addEventListener('click', function () {
              runInTerminal(step.tryCmd);
            });
            body.appendChild(tryOnly);
          }

          li.appendChild(num);
          li.appendChild(body);
          list.appendChild(li);
        });
        return list;
      }

      default:
        return null;
    }
  }

  function renderBlocks(blocks, containerEl, options) {
    if (!containerEl) return;
    (blocks || []).forEach(function (block) {
      var el = renderBlock(block, options);
      if (el) containerEl.appendChild(el);
    });
    updateArchBanners();
  }

  function renderChapterSections(chapterId, sectionIds, containerEl, options) {
    if (!containerEl) return;
    var chapter = getChapterById(chapterId);
    containerEl.innerHTML = '';
    if (!chapter) return;

    var sections = Array.isArray(chapter.sections) ? chapter.sections : [];
    var chosen = [];
    if (Array.isArray(sectionIds) && sectionIds.length) {
      sectionIds.forEach(function (sid) {
        var found = sections.find(function (s) { return s.id === sid; });
        if (found) chosen.push(found);
      });
    } else {
      chosen = sections;
    }

    chosen.forEach(function (section) {
      var secEl = document.createElement('section');
      secEl.className = 'docs-section';
      secEl.id = 'sec-' + section.id;
      secEl.dataset.sectionId = section.id;

      var h2 = document.createElement('h2');
      h2.textContent = section.title;
      secEl.appendChild(h2);

      renderBlocks(section.blocks || [], secEl, options);
      containerEl.appendChild(secEl);
    });

    updateArchBanners();
  }

  // --- Cheatsheet ---

  function renderCheatsheet() {
    if (!els.cheatsheetRoot) return;
    var items = state.cheatsheet || [];
    els.cheatsheetRoot.innerHTML = '';

    var categories = ['Vše'];
    items.forEach(function (item) {
      if (item.category && categories.indexOf(item.category) === -1) {
        categories.push(item.category);
      }
    });

    var header = document.createElement('div');
    header.className = 'cheatsheet-header';
    var h1 = document.createElement('h1');
    h1.textContent = 'Rychlý tahák příkazů AlmaLinux OS 10';
    var lead = document.createElement('p');
    lead.textContent = 'Kompletní přehled nejpoužívanějších příkazů s okamžitým kopírováním a spuštěním v simulátoru terminálu.';
    header.appendChild(h1);
    header.appendChild(lead);
    els.cheatsheetRoot.appendChild(header);

    var controls = document.createElement('div');
    controls.className = 'cheatsheet-controls';

    var searchInput = document.createElement('input');
    searchInput.type = 'search';
    searchInput.className = 'form-control';
    searchInput.placeholder = 'Filtrovat příkazy (např. dnf, podman, firewall-cmd, pqc, btrfs)...';
    searchInput.value = state.cheatQuery;
    searchInput.setAttribute('aria-label', 'Filtrovat příkazy v taháku');

    var filterBar = document.createElement('div');
    filterBar.className = 'filter-bar';

    var grid = document.createElement('div');
    grid.className = 'cheatsheet-grid';

    function updateGrid() {
      grid.innerHTML = '';
      var qNorm = normalizeText(state.cheatQuery.trim());
      var filtered = items.filter(function (item) {
        if (state.cheatCategory !== 'Vše' && item.category !== state.cheatCategory) {
          return false;
        }
        if (!qNorm) return true;
        var haystack = normalizeText(
          [item.title, item.cmd, item.desc, item.category, (item.tags || []).join(' ')].join(' ')
        );
        return haystack.indexOf(qNorm) !== -1;
      });

      if (filtered.length === 0) {
        var empty = document.createElement('div');
        empty.className = 'callout callout-info';
        empty.innerHTML = '<div class="callout-title">Žádné výsledky</div><div class="callout-body">Pro zadaný dotaz nebyly nalezeny žádné příkazy.</div>';
        grid.appendChild(empty);
        return;
      }

      filtered.forEach(function (item) {
        var card = document.createElement('article');
        card.className = 'cheat-card';

        var catEl = document.createElement('div');
        catEl.className = 'cheat-cat';
        catEl.textContent = item.category || '';

        var titleEl = document.createElement('h3');
        titleEl.textContent = item.title || '';

        var cmdPre = document.createElement('pre');
        cmdPre.className = 'cheat-cmd';
        var cmdCode = document.createElement('code');
        cmdCode.innerHTML = highlightCode(item.cmd || '', 'bash');
        cmdPre.appendChild(cmdCode);

        var descEl = document.createElement('p');
        descEl.className = 'cheat-desc';
        descEl.textContent = item.desc || '';

        var actionsEl = document.createElement('div');
        actionsEl.className = 'cheat-actions';

        var copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'btn btn-sm btn-ghost';
        copyBtn.textContent = 'Kopírovat';
        copyBtn.addEventListener('click', function () {
          copyText(item.cmd || '', copyBtn);
        });
        actionsEl.appendChild(copyBtn);

        if (item.tryCmd) {
          var runBtn = document.createElement('button');
          runBtn.type = 'button';
          runBtn.className = 'btn btn-sm btn-secondary';
          runBtn.textContent = 'Spustit';
          runBtn.addEventListener('click', function () {
            runInTerminal(item.tryCmd);
          });
          actionsEl.appendChild(runBtn);
        }

        card.appendChild(catEl);
        card.appendChild(titleEl);
        card.appendChild(cmdPre);
        card.appendChild(descEl);
        card.appendChild(actionsEl);
        grid.appendChild(card);
      });
    }

    searchInput.addEventListener('input', function () {
      state.cheatQuery = searchInput.value;
      updateGrid();
    });

    categories.forEach(function (cat) {
      var chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'filter-chip' + (cat === state.cheatCategory ? ' is-active' : '');
      chip.textContent = cat;
      chip.dataset.cat = cat;
      chip.addEventListener('click', function () {
        state.cheatCategory = cat;
        filterBar.querySelectorAll('.filter-chip').forEach(function (c) {
          c.classList.toggle('is-active', c.dataset.cat === state.cheatCategory);
        });
        updateGrid();
      });
      filterBar.appendChild(chip);
    });

    controls.appendChild(searchInput);
    controls.appendChild(filterBar);
    els.cheatsheetRoot.appendChild(controls);
    els.cheatsheetRoot.appendChild(grid);

    updateGrid();
  }

  // --- Fulltext Search Modal ---

  function extractSectionPlainText(section) {
    var parts = [section.title || ''];
    (section.blocks || []).forEach(function (b) {
      if (!b) return;
      if (b.html) parts.push(stripTags(b.html));
      if (b.text) parts.push(stripTags(b.text));
      if (b.title) parts.push(b.title);
      if (b.code) parts.push(b.code);
      if (b.description) parts.push(b.description);
      if (Array.isArray(b.items)) {
        b.items.forEach(function (it) {
          if (typeof it === 'string') {
            parts.push(stripTags(it));
          } else if (it && typeof it === 'object') {
            parts.push(it.title || '', stripTags(it.detail || ''), it.code || '');
          }
        });
      }
      if (Array.isArray(b.tabs)) {
        b.tabs.forEach(function (t) {
          parts.push(t.label || '', t.code || '');
        });
      }
      if (Array.isArray(b.rows)) {
        b.rows.forEach(function (r) {
          parts.push((r || []).map(stripTags).join(' '));
        });
      }
    });
    return parts.join(' ');
  }

  function performSearch(query) {
    var qNorm = normalizeText(String(query || '').trim());
    var results = [];
    var dashTopics = (window.ALMA_DASHBOARDS && window.ALMA_DASHBOARDS.TOPICS) || [];

    if (!qNorm) {
      dashTopics.forEach(function (t) {
        results.push({
          type: 'Dashboard',
          title: t.label,
          snippet: t.subtitle,
          action: function () { navigate(t.id); }
        });
      });
      return results.slice(0, 8);
    }

    var terms = qNorm.split(/\s+/).filter(Boolean);
    function scoreMatch(primary, secondary) {
      var pNorm = normalizeText(primary);
      var sNorm = normalizeText(secondary);
      var combined = pNorm + ' ' + sNorm;
      for (var i = 0; i < terms.length; i++) {
        if (combined.indexOf(terms[i]) === -1) return 0;
      }
      var score = 10;
      if (pNorm.indexOf(qNorm) !== -1) score += 40;
      terms.forEach(function (term) {
        if (pNorm.indexOf(term) !== -1) score += 15;
      });
      return score;
    }

    dashTopics.forEach(function (t) {
      var dScore = scoreMatch(t.label + ' ' + t.badge, t.subtitle);
      if (dScore > 0) {
        results.push({
          score: dScore + 18,
          type: 'Dashboard',
          title: t.label + ' — interaktivní přehled',
          snippet: t.subtitle,
          action: function () { navigate(t.id); }
        });
      }
    });

    TOOLS_INDEX.forEach(function (tool) {
      var tScore = scoreMatch(tool.title, tool.desc + ' ' + tool.tags.join(' '));
      if (tScore > 0) {
        results.push({
          score: tScore + 12,
          type: 'Konfigurátor',
          title: tool.title,
          snippet: tool.desc,
          action: function () { navigate(tool.topic, tool.anchor); }
        });
      }
    });

    state.chapters.forEach(function (ch) {
      (ch.sections || []).forEach(function (sec) {
        var secText = extractSectionPlainText(sec);
        var secScore = scoreMatch(sec.title + ' ' + ch.title, secText);
        if (secScore > 0) {
          var idx = normalizeText(secText).indexOf(terms[0]);
          var start = Math.max(0, idx - 35);
          var snippet = secText.slice(start, start + 110).trim();
          if (start > 0) snippet = '…' + snippet;
          if (start + 110 < secText.length) snippet += '…';
          var targetTopic = resolveChapterTopic(ch.id, sec.id);

          results.push({
            score: secScore,
            type: 'Průvodce • ' + (ch.shortTitle || ch.title),
            title: sec.title,
            snippet: snippet,
            action: function () {
              navigate(targetTopic, 'sec-' + sec.id);
              if (ch.id === 'instalace-migrace') {
                window.setTimeout(function () {
                  var tabBtn = document.querySelector('[data-pkg-guide-tab="instalace-migrace"]');
                  if (tabBtn) tabBtn.click();
                  scrollToTarget('sec-' + sec.id);
                }, 40);
              }
            }
          });
        }
      });
    });

    state.cheatsheet.forEach(function (item) {
      var cScore = scoreMatch(
        item.title + ' ' + item.cmd,
        (item.desc || '') + ' ' + (item.category || '') + ' ' + (item.tags || []).join(' ')
      );
      if (cScore > 0) {
        results.push({
          score: cScore + 5,
          type: 'Tahák • ' + (item.category || ''),
          title: item.title + ' — ' + item.cmd,
          snippet: item.desc || '',
          action: function () {
            state.cheatCategory = item.category || 'Vše';
            state.cheatQuery = item.cmd || item.title || '';
            navigate('cheatsheet');
          }
        });
      }
    });

    results.sort(function (a, b) {
      return (b.score || 0) - (a.score || 0);
    });

    return results.slice(0, 20);
  }

  function renderSearchResults() {
    if (!els.searchResults) return;
    els.searchResults.innerHTML = '';

    if (state.searchResults.length === 0) {
      var empty = document.createElement('div');
      empty.className = 'search-empty';
      empty.textContent = 'Žádné výsledky neodpovídají hledanému výrazu.';
      els.searchResults.appendChild(empty);
      return;
    }

    state.searchResults.forEach(function (res, idx) {
      var item = document.createElement('button');
      item.type = 'button';
      item.className = 'search-item' + (idx === state.searchSelectedIdx ? ' is-selected' : '');
      item.setAttribute('role', 'option');
      item.setAttribute('aria-selected', idx === state.searchSelectedIdx ? 'true' : 'false');

      var meta = document.createElement('span');
      meta.className = 'search-item-type badge badge-teal';
      meta.textContent = res.type;

      var title = document.createElement('span');
      title.className = 'search-item-title';
      title.textContent = res.title;

      var snippet = document.createElement('span');
      snippet.className = 'search-item-snippet';
      snippet.textContent = res.snippet;

      item.appendChild(meta);
      item.appendChild(title);
      item.appendChild(snippet);

      item.addEventListener('click', function () {
        closeSearchModal();
        res.action();
      });

      item.addEventListener('mouseenter', function () {
        state.searchSelectedIdx = idx;
        updateSearchSelection();
      });

      els.searchResults.appendChild(item);
    });
  }

  function updateSearchSelection() {
    if (!els.searchResults) return;
    var items = els.searchResults.querySelectorAll('.search-item');
    items.forEach(function (el, idx) {
      var sel = idx === state.searchSelectedIdx;
      el.classList.toggle('is-selected', sel);
      el.setAttribute('aria-selected', sel ? 'true' : 'false');
      if (sel && typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ block: 'nearest' });
      }
    });
  }

  function getSearchModalContainer() {
    if (!els.searchModal) return null;
    if (els.searchModal.classList.contains('modal-backdrop')) return els.searchModal;
    return els.searchModal.closest('.modal-backdrop') || els.searchModal;
  }

  function isSearchModalOpen() {
    var container = getSearchModalContainer();
    return Boolean(container && container.classList.contains('is-open'));
  }

  function openSearchModal() {
    var container = getSearchModalContainer();
    if (!container) return;
    state.lastFocusedBeforeSearch = document.activeElement;
    container.classList.add('is-open');
    container.removeAttribute('hidden');

    state.searchResults = performSearch(els.searchInput ? els.searchInput.value : '');
    state.searchSelectedIdx = 0;
    renderSearchResults();

    if (els.searchInput) {
      window.setTimeout(function () {
        els.searchInput.focus();
        els.searchInput.select();
      }, 20);
    }
  }

  function closeSearchModal() {
    var container = getSearchModalContainer();
    if (!container) return;
    container.classList.remove('is-open');
    if (state.lastFocusedBeforeSearch && typeof state.lastFocusedBeforeSearch.focus === 'function') {
      state.lastFocusedBeforeSearch.focus();
      state.lastFocusedBeforeSearch = null;
    }
  }

  // --- Navigation & Reading Progress ---

  function updateReadingProgress() {
    if (!els.readingProgress) return;
    if (state.currentTopic === 'terminal') {
      els.readingProgress.style.width = '0%';
      return;
    }
    var docHeight = document.documentElement.scrollHeight - window.innerHeight;
    if (docHeight <= 0) {
      els.readingProgress.style.width = '0%';
      return;
    }
    var pct = Math.min(100, Math.max(0, (window.scrollY / docHeight) * 100));
    els.readingProgress.style.width = pct.toFixed(1) + '%';
  }

  function scrollToTarget(anchorId) {
    if (!anchorId) return;
    var el = document.getElementById(anchorId) || document.getElementById('sec-' + anchorId);
    if (!el) return;
    var headerEl = document.querySelector('.site-header');
    var offset = (headerEl ? headerEl.offsetHeight : 104) + 14;
    var top = el.getBoundingClientRect().top + window.scrollY - offset;
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }

  function setActivePanelAndTopic(topic) {
    var panelMap = {
      terminal: 'view-terminal',
      cheatsheet: 'view-cheatsheet'
    };
    var activePanelId = panelMap[topic] || 'view-dashboard';

    ['view-dashboard', 'view-terminal', 'view-cheatsheet'].forEach(function (id) {
      var panel = document.getElementById(id);
      if (!panel) return;
      var active = id === activePanelId;
      panel.classList.toggle('is-active', active);
    });

    if (els.topicNav) {
      var tabs = els.topicNav.querySelectorAll('[data-topic]');
      tabs.forEach(function (tab) {
        var active = tab.dataset.topic === topic;
        tab.classList.toggle('is-active', active);
        if (active) {
          tab.setAttribute('aria-current', 'page');
          if (typeof tab.scrollIntoView === 'function') {
            try {
              tab.scrollIntoView({ inline: 'nearest', block: 'nearest' });
            } catch (err) {
              // ignore
            }
          }
        } else {
          tab.removeAttribute('aria-current');
        }
      });
    }
  }

  function renderCurrentTopic(topic, anchorId) {
    setActivePanelAndTopic(topic);

    if (DASHBOARD_TOPICS.indexOf(topic) !== -1) {
      if (window.ALMA_DASHBOARDS && typeof window.ALMA_DASHBOARDS.render === 'function' && els.dashboardRoot) {
        window.ALMA_DASHBOARDS.render(topic, els.dashboardRoot);
      }
      if (anchorId) {
        window.requestAnimationFrame(function () {
          scrollToTarget(anchorId);
        });
      } else {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    } else if (topic === 'terminal') {
      window.scrollTo({ top: 0, behavior: 'auto' });
      focusTerminalInput();
    } else if (topic === 'cheatsheet') {
      renderCheatsheet();
      window.scrollTo({ top: 0, behavior: 'auto' });
    }

    updateReadingProgress();
  }

  function navigate(topicOrView, subId, sectionId) {
    var topic = topicOrView;
    var anchor = subId;

    if (topicOrView === 'docs') {
      topic = resolveChapterTopic(subId, sectionId);
      anchor = sectionId || null;
    } else if (topicOrView === 'tools') {
      var mappedTool = resolveLegacyTool(subId || 'firewalld');
      topic = mappedTool.topic;
      anchor = mappedTool.anchor;
    }

    if (VALID_TOPICS.indexOf(topic) === -1) {
      topic = 'overview';
      anchor = null;
    }

    state.currentTopic = topic;
    var targetHash = '#' + encodeURIComponent(topic) + (anchor ? '/' + encodeURIComponent(anchor) : '');
    if (window.location.hash !== targetHash) {
      try {
        window.history.pushState(null, '', targetHash);
      } catch (err) {
        window.location.hash = targetHash;
      }
    }

    renderCurrentTopic(topic, anchor);
  }

  function applyRouteFromHash() {
    var rawHash = (window.location.hash || '').replace(/^#/, '');
    if (!rawHash) {
      state.currentTopic = 'overview';
      renderCurrentTopic('overview');
      return;
    }

    var parts = rawHash.split('/').map(function (p) {
      try {
        return decodeURIComponent(p);
      } catch (err) {
        return p;
      }
    });

    var head = parts[0];
    var subId = parts[1];
    var secId = parts[2];

    if (head === 'docs') {
      var mappedDocTopic = resolveChapterTopic(subId, secId);
      state.currentTopic = mappedDocTopic;
      renderCurrentTopic(mappedDocTopic, secId || null);
      return;
    }

    if (head === 'tools') {
      var mappedTool = resolveLegacyTool(subId || 'firewalld');
      state.currentTopic = mappedTool.topic;
      renderCurrentTopic(mappedTool.topic, mappedTool.anchor);
      return;
    }

    if (VALID_TOPICS.indexOf(head) === -1) {
      state.currentTopic = 'overview';
      renderCurrentTopic('overview');
      return;
    }

    state.currentTopic = head;
    renderCurrentTopic(head, subId || null);
  }

  function focusTerminalInput() {
    if (!els.terminalRoot) return;
    window.requestAnimationFrame(function () {
      var input = els.terminalRoot.querySelector('.terminal-input, input[type="text"], input:not([type])');
      if (input && typeof input.focus === 'function') {
        input.focus();
      }
    });
  }

  function runInTerminal(cmd) {
    navigate('terminal');
    if (window.ALMA_TERMINAL && typeof window.ALMA_TERMINAL.runCommand === 'function') {
      window.ALMA_TERMINAL.runCommand(String(cmd || ''));
    }
    focusTerminalInput();
  }

  // --- Initialization ---

  function cacheElements() {
    els.readingProgress = document.getElementById('reading-progress');
    els.brandHomeBtn = document.getElementById('brand-home-btn');
    els.topicNav = document.getElementById('topic-nav');
    els.archSwitch = document.getElementById('arch-switch');
    els.missionsBadgeBtn = document.getElementById('missions-badge-btn');
    els.searchTriggerBtn = document.getElementById('search-trigger-btn');
    els.themeToggleBtn = document.getElementById('theme-toggle-btn');
    els.dashboardRoot = document.getElementById('dashboard-root');
    els.terminalRoot = document.getElementById('terminal-root');
    els.cheatsheetRoot = document.getElementById('cheatsheet-root');
    els.searchModal = document.getElementById('search-modal');
    els.searchInput = document.getElementById('search-input');
    els.searchResults = document.getElementById('search-results');
    els.searchCloseBtn = document.getElementById('search-close-btn');
    els.toastRegion = document.getElementById('toast-region');
  }

  function bindEvents() {
    if (els.themeToggleBtn) {
      els.themeToggleBtn.addEventListener('click', function () {
        applyTheme(state.theme === 'dark' ? 'light' : 'dark');
      });
    }

    if (els.archSwitch) {
      els.archSwitch.querySelectorAll('[data-arch]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          setArch(btn.dataset.arch);
        });
      });
    }

    if (els.topicNav) {
      els.topicNav.querySelectorAll('[data-topic]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          navigate(btn.dataset.topic);
        });
      });
    }

    if (els.brandHomeBtn) {
      els.brandHomeBtn.addEventListener('click', function (e) {
        if (e.preventDefault) e.preventDefault();
        navigate('overview');
      });
    }

    if (els.missionsBadgeBtn) {
      els.missionsBadgeBtn.addEventListener('click', function () {
        navigate('terminal');
      });
    }

    if (els.searchTriggerBtn) {
      els.searchTriggerBtn.addEventListener('click', openSearchModal);
    }

    if (els.searchCloseBtn) {
      els.searchCloseBtn.addEventListener('click', closeSearchModal);
    }

    var searchContainer = getSearchModalContainer();
    if (searchContainer) {
      searchContainer.addEventListener('click', function (e) {
        if (e.target === searchContainer) {
          closeSearchModal();
        }
      });
    }

    if (els.searchInput) {
      els.searchInput.addEventListener('input', function () {
        state.searchResults = performSearch(els.searchInput.value);
        state.searchSelectedIdx = 0;
        renderSearchResults();
      });

      els.searchInput.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (state.searchResults.length > 0) {
            state.searchSelectedIdx = (state.searchSelectedIdx + 1) % state.searchResults.length;
            updateSearchSelection();
          }
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          if (state.searchResults.length > 0) {
            state.searchSelectedIdx = (state.searchSelectedIdx - 1 + state.searchResults.length) % state.searchResults.length;
            updateSearchSelection();
          }
        } else if (e.key === 'Enter') {
          e.preventDefault();
          var chosen = state.searchResults[state.searchSelectedIdx];
          if (chosen) {
            closeSearchModal();
            chosen.action();
          }
        } else if (e.key === 'Escape') {
          e.preventDefault();
          closeSearchModal();
        }
      });
    }

    document.addEventListener('keydown', function (e) {
      var tag = document.activeElement ? document.activeElement.tagName : '';
      var isEditable =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        (document.activeElement && document.activeElement.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === 'k') {
        e.preventDefault();
        if (isSearchModalOpen()) {
          closeSearchModal();
        } else {
          openSearchModal();
        }
        return;
      }

      if (e.key === '/' && !isEditable && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        openSearchModal();
        return;
      }

      if (e.key === 'Escape' && isSearchModalOpen()) {
        closeSearchModal();
      }
    });

    window.addEventListener('hashchange', applyRouteFromHash);
    window.addEventListener('scroll', updateReadingProgress, { passive: true });
  }

  function init() {
    if (state.initialized) return;
    state.initialized = true;

    cacheElements();

    var docs = window.ALMA_DOCS || {};
    state.chapters = [].concat(docs.chaptersPart1 || [], docs.chaptersPart2 || []);
    state.cheatsheet = docs.cheatsheet || [];
    state.comparisonRows = docs.comparisonRows || [];

    applyTheme(safeStorageGet(STORAGE_KEYS.theme, 'light'));
    setArch(safeStorageGet(STORAGE_KEYS.arch, 'v3'), true);

    if (window.ALMA_TERMINAL && typeof window.ALMA_TERMINAL.init === 'function' && els.terminalRoot) {
      window.ALMA_TERMINAL.init(els.terminalRoot);
    }

    if (window.ALMA_TERMINAL && typeof window.ALMA_TERMINAL.subscribe === 'function') {
      window.ALMA_TERMINAL.subscribe(function (st, prog) {
        updateMissionsBadge(prog);
        if (DASHBOARD_TOPICS.indexOf(state.currentTopic) !== -1 && els.dashboardRoot) {
          if (window.ALMA_DASHBOARDS && typeof window.ALMA_DASHBOARDS.refreshLive === 'function') {
            window.ALMA_DASHBOARDS.refreshLive(state.currentTopic, els.dashboardRoot);
          }
        }
      });
    }

    updateMissionsBadge();
    bindEvents();
    renderCheatsheet();
    applyRouteFromHash();
  }

  window.ALMA_APP = {
    navigate: navigate,
    runInTerminal: runInTerminal,
    copyText: copyText,
    showToast: showToast,
    getArch: getArch,
    setArch: setArch,
    highlightCode: highlightCode,
    renderBlocks: renderBlocks,
    renderChapterSections: renderChapterSections,
    getChapterById: getChapterById
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
