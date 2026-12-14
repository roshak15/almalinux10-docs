(function (global) {
  'use strict';

  var TOPICS = [
    {
      id: 'overview',
      label: 'Přehled',
      subtitle: 'AlmaLinux OS 10.3 „Mauve Lion“ · Kernel 6.12 LTS · DNF 4.20 · podpora do 31. 5. 2035',
      badge: '10.3 Mauve Lion',
      chapters: ['uvod']
    },
    {
      id: 'firewall',
      label: 'Firewall',
      subtitle: 'Živý přehled firewalld nad nftables, správa zón, služeb, portů, rich rules a praktické ukázky',
      badge: 'firewalld + nftables',
      chapters: ['site-firewall']
    },
    {
      id: 'network',
      label: 'Sítě',
      subtitle: 'NetworkManager 1.50 výhradně s keyfile profily (konec ifcfg-rh), diagnostika ip a ss',
      badge: 'nmcli & keyfile',
      chapters: ['site-firewall']
    },
    {
      id: 'security',
      label: 'Bezpečnost',
      subtitle: 'SELinux Enforcing, post-kvantová kryptografie DEFAULT:PQ, OpenSSH 9.9p1 a Sequoia PGP',
      badge: 'SELinux & PQC',
      chapters: ['bezpecnost-pqc']
    },
    {
      id: 'packages',
      label: 'Balíčky & Btrfs',
      subtitle: 'DNF 4.20.0 (ploché repozitáře bez modulů), CRB/EPEL v3/v2, nativní Btrfs a ELevate 9→10',
      badge: 'DNF 4 & Btrfs',
      chapters: ['balicky-dnf', 'instalace-migrace']
    },
    {
      id: 'services',
      label: 'Služby',
      subtitle: 'systemd 257, cgroups v2, živá správa jednotek, časovače, journalctl a webová konzole Cockpit',
      badge: 'systemd 257',
      chapters: ['systemd-sluzby']
    },
    {
      id: 'containers',
      label: 'Kontejnery',
      subtitle: 'Podman 6.1.0, vendor defaults v /usr/share/containers, Quadlet jednotky, SELinux :Z/:z a i686',
      badge: 'Podman 6 Quadlet',
      chapters: ['kontejnery-podman']
    },
    {
      id: 'stack',
      label: 'Web & DB',
      subtitle: 'Nginx 1.26, Apache 2.4 + ModSecurity CRS 4.22, Valkey 8.0, PostgreSQL 16, MariaDB 10.11 a Python 3.12',
      badge: 'App Stack EL10',
      chapters: ['web-db-stack']
    }
  ];

  var localState = {
    firewallZone: 'public',
    firewallPreviewMode: 'runtime',
    firewallExampleTab: 0,
    lastFirewallCmd: 'sudo firewall-cmd --list-all',
    lastFirewallOut: '',
    networkExampleTab: 0,
    networkDiagCmd: '',
    networkDiagOut: '',
    securityToolMode: 'selinux-wizard',
    securityDiagCmd: '',
    securityDiagOut: '',
    packagesGuideTab: 'balicky-dnf',
    packagesDiagCmd: '',
    packagesDiagOut: '',
    servicesLogCmd: '',
    servicesLogOut: '',
    stackDiagCmd: '',
    stackDiagOut: ''
  };

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function highlight(code, lang) {
    if (global.ALMA_APP && typeof global.ALMA_APP.highlightCode === 'function') {
      return global.ALMA_APP.highlightCode(code, lang || 'bash');
    }
    return escapeHtml(code);
  }

  function getTermState() {
    if (global.ALMA_TERMINAL && typeof global.ALMA_TERMINAL.getState === 'function') {
      return global.ALMA_TERMINAL.getState();
    }
    return null;
  }

  function getTermProgress() {
    if (global.ALMA_TERMINAL && typeof global.ALMA_TERMINAL.getProgress === 'function') {
      return global.ALMA_TERMINAL.getProgress();
    }
    return { completed: 0, total: 5, percent: 0, missions: [] };
  }

  function runSilent(cmd) {
    if (!global.ALMA_TERMINAL || typeof global.ALMA_TERMINAL.runCommand !== 'function') {
      return { output: '', exitCode: 1 };
    }
    return global.ALMA_TERMINAL.runCommand(cmd, { silent: true, focus: false });
  }

  function navigate(topicId, anchorId) {
    if (global.ALMA_APP && typeof global.ALMA_APP.navigate === 'function') {
      global.ALMA_APP.navigate(topicId, anchorId);
    }
  }

  function copyText(text, btnEl) {
    if (global.ALMA_APP && typeof global.ALMA_APP.copyText === 'function') {
      global.ALMA_APP.copyText(text, btnEl);
    }
  }

  function runInTerminal(cmd) {
    if (global.ALMA_APP && typeof global.ALMA_APP.runInTerminal === 'function') {
      global.ALMA_APP.runInTerminal(cmd);
    }
  }

  function showToast(msg) {
    if (global.ALMA_APP && typeof global.ALMA_APP.showToast === 'function') {
      global.ALMA_APP.showToast(msg);
    }
  }

  function getArch() {
    if (global.ALMA_APP && typeof global.ALMA_APP.getArch === 'function') {
      return global.ALMA_APP.getArch();
    }
    return 'v3';
  }

  function arrEquals(a, b) {
    var sa = (a || []).slice().sort();
    var sb = (b || []).slice().sort();
    if (sa.length !== sb.length) return false;
    for (var i = 0; i < sa.length; i++) {
      if (sa[i] !== sb[i]) return false;
    }
    return true;
  }

  function isZoneSynced(zObj) {
    if (!zObj) return true;
    return arrEquals(zObj.runtimeServices, zObj.permanentServices) &&
      arrEquals(zObj.runtimePorts, zObj.permanentPorts) &&
      arrEquals(zObj.runtimeRichRules, zObj.permanentRichRules);
  }

  function isFirewallSynced(st) {
    if (!st || !st.firewall || !st.firewall.zones) return true;
    var zones = st.firewall.zones;
    var keys = Object.keys(zones);
    for (var i = 0; i < keys.length; i++) {
      if (!isZoneSynced(zones[keys[i]])) return false;
    }
    return true;
  }

  function buildZoneListAllText(st, zoneName, mode) {
    var fw = st.firewall;
    var zObj = fw.zones[zoneName] || fw.zones.public;
    var isPerm = mode === 'permanent';
    var svcs = isPerm ? zObj.permanentServices : zObj.runtimeServices;
    var ports = isPerm ? zObj.permanentPorts : zObj.runtimePorts;
    var riches = isPerm ? zObj.permanentRichRules : zObj.runtimeRichRules;
    return [
      zoneName + (zoneName === fw.defaultZone ? ' (active)' : '') + (isPerm ? ' [permanent]' : ' [runtime]'),
      '  target: ' + (zoneName === 'trusted' ? 'ACCEPT' : 'default'),
      '  icmp-block-inversion: no',
      '  interfaces: ' + (zObj.interfaces.join(' ') || '(žádné)'),
      '  sources: ',
      '  services: ' + (svcs.join(' ') || '(žádné)'),
      '  ports: ' + (ports.join(' ') || '(žádné)'),
      '  protocols: ',
      '  forward: yes',
      '  masquerade: no',
      '  rich rules:' + (riches.length ? '\n\t' + riches.join('\n\t') : '')
    ].join('\n');
  }

  function renderHero(title, subtitle, badges, subnavItems) {
    var badgesHtml = '';
    for (var i = 0; i < badges.length; i++) {
      var b = badges[i];
      badgesHtml += '<span class="badge ' + (b.cls || 'badge-navy') + '">' + escapeHtml(b.text) + '</span>';
    }
    var subnavHtml = '';
    if (subnavItems && subnavItems.length) {
      var links = '';
      for (var j = 0; j < subnavItems.length; j++) {
        links += '<button type="button" class="dash-subnav-btn" data-scroll-target="' +
          escapeHtml(subnavItems[j].id) + '">' + escapeHtml(subnavItems[j].label) + '</button>';
      }
      subnavHtml = '<nav class="dash-subnav" aria-label="Sekce přehledu">' + links + '</nav>';
    }
    return '' +
      '<header class="dash-hero">' +
        '<div class="dash-hero-top">' +
          '<div class="dash-hero-badges">' + badgesHtml + '</div>' +
        '</div>' +
        '<h1>' + escapeHtml(title) + '</h1>' +
        '<p class="dash-hero-sub">' + escapeHtml(subtitle) + '</p>' +
        subnavHtml +
      '</header>';
  }

  function renderCodeCardsGrid(items) {
    var html = '<div class="examples-grid">';
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      html += '' +
        '<div class="code-card">' +
          '<div class="code-header">' +
            '<span class="code-title">' + escapeHtml(it.title) + (it.lang ? '<span class="code-lang">' + escapeHtml(it.lang) + '</span>' : '') + '</span>' +
            '<div class="code-actions">' +
              '<button type="button" class="btn btn-sm btn-ghost" data-dash-copy="' + escapeHtml(it.code) + '">Kopírovat</button>' +
              (it.tryCmd ? '<button type="button" class="btn btn-sm btn-secondary" data-dash-term="' + escapeHtml(it.tryCmd) + '">Vyzkoušet</button>' : '') +
            '</div>' +
          '</div>' +
          '<pre class="code-pre"><code>' + highlight(it.code, it.lang || 'bash') + '</code></pre>' +
          (it.caption ? '<div class="code-caption">' + escapeHtml(it.caption) + '</div>' : '') +
        '</div>';
    }
    html += '</div>';
    return html;
  }

  function renderTabbedExamples(tabPrefix, activeIndex, tabs) {
    var idx = Number(activeIndex) || 0;
    if (idx < 0 || idx >= tabs.length) idx = 0;
    var tabBtns = '';
    for (var i = 0; i < tabs.length; i++) {
      tabBtns += '<button type="button" class="code-tab-btn' + (i === idx ? ' is-active' : '') +
        '" data-ex-group="' + escapeHtml(tabPrefix) + '" data-ex-idx="' + i + '">' +
        escapeHtml(tabs[i].label) + '</button>';
    }
    var activeTab = tabs[idx];
    return '' +
      '<div class="code-tabs">' +
        '<div class="code-tab-bar" role="tablist">' + tabBtns + '</div>' +
        '<div class="examples-tab-body">' +
          renderCodeCardsGrid(activeTab.items) +
        '</div>' +
      '</div>';
  }

  function renderDiagOutputBox(cmd, out, label) {
    if (!cmd) return '';
    return '' +
      '<div class="live-diag-box">' +
        '<div class="live-diag-header">' +
          '<span><strong>' + escapeHtml(label || 'Živý výstup příkazu') + ':</strong> <code>' + escapeHtml(cmd) + '</code></span>' +
          '<div class="code-actions">' +
            '<button type="button" class="btn btn-sm btn-ghost" data-dash-copy="' + escapeHtml(cmd) + '">Kopírovat příkaz</button>' +
            '<button type="button" class="btn btn-sm btn-secondary" data-dash-term="' + escapeHtml(cmd) + '">Otevřít v terminálu</button>' +
          '</div>' +
        '</div>' +
        '<pre class="output-pre"><code>' + escapeHtml(out || '(příkaz proběhl bez výstupu)') + '</code></pre>' +
      '</div>';
  }

  // =========================================================================
  // 1) OVERVIEW DASHBOARD
  // =========================================================================
  function renderOverviewLive(st, prog) {
    var fwSynced = isFirewallSynced(st);
    var defZone = st.firewall.defaultZone || 'public';
    var zObj = st.firewall.zones[defZone] || st.firewall.zones.public;
    var activeSvcs = Object.keys(st.services).filter(function (k) {
      return st.services[k].installed && st.services[k].active;
    }).length;
    var enabledRepos = Object.keys(st.repos).filter(function (k) {
      return st.repos[k].enabled;
    }).length;
    var totalRepos = Object.keys(st.repos).length;
    var runningCont = (st.containers || []).filter(function (c) { return c.running; }).length;
    var pqcOn = st.cryptoPolicy === 'DEFAULT:PQ';

    return '' +
      '<div class="kpi-grid">' +
        '<button type="button" class="kpi-card kpi-card-clickable" data-nav-topic="firewall">' +
          '<div class="kpi-top">' +
            '<span class="kpi-label">Firewall (firewalld)</span>' +
            '<span class="badge ' + (fwSynced ? 'badge-teal' : 'badge-warn') + '">' +
              (fwSynced ? 'Synchronizováno' : 'Čeká na --reload') +
            '</span>' +
          '</div>' +
          '<div class="kpi-value">' + escapeHtml(defZone) + ' · ' + zObj.runtimeServices.length + ' služeb, ' + zObj.runtimePorts.length + ' portů</div>' +
          '<div class="kpi-sub">Backend nftables · Otevřít dashboard Firewall →</div>' +
        '</button>' +
        '<button type="button" class="kpi-card kpi-card-clickable" data-nav-topic="security">' +
          '<div class="kpi-top">' +
            '<span class="kpi-label">Bezpečnost &amp; PQC</span>' +
            '<span class="badge ' + (pqcOn ? 'badge-teal' : 'badge-navy') + '">' + escapeHtml(st.cryptoPolicy) + '</span>' +
          '</div>' +
          '<div class="kpi-value">SELinux ' + escapeHtml(st.selinuxMode) + '</div>' +
          '<div class="kpi-sub">OpenSSH 9.9p1 · Sequoia PGP · Otevřít Bezpečnost →</div>' +
        '</button>' +
        '<button type="button" class="kpi-card kpi-card-clickable" data-nav-topic="services">' +
          '<div class="kpi-top">' +
            '<span class="kpi-label">Služby &amp; Balíčky</span>' +
            '<span class="badge badge-navy">DNF 4.20.0</span>' +
          '</div>' +
          '<div class="kpi-value">' + activeSvcs + ' aktivních · ' + enabledRepos + '/' + totalRepos + ' repo</div>' +
          '<div class="kpi-sub">systemd 257 · CRB zapnuto · Otevřít Služby →</div>' +
        '</button>' +
        '<button type="button" class="kpi-card kpi-card-clickable" data-nav-topic="terminal">' +
          '<div class="kpi-top">' +
            '<span class="kpi-label">Kontejnery &amp; Mise</span>' +
            '<span class="badge ' + (prog.completed === prog.total ? 'badge-teal' : 'badge-navy') + '">' + prog.completed + ' / ' + prog.total + ' misí</span>' +
          '</div>' +
          '<div class="kpi-value">' + runningCont + ' běžící kontejner · Podman 6.1</div>' +
          '<div class="kpi-sub">Interaktivní simulátor · Spustit Terminál →</div>' +
        '</button>' +
      '</div>';
  }

  function renderOverviewStatic() {
    var arch = getArch();
    var archLabel = arch === 'v2' ? 'x86_64_v2 (starší CPU + EPEL v2)' : 'x86-64-v3 (výchozí EL10)';
    var st = getTermState();

    var modules = [
      {
        id: 'firewall',
        title: 'Firewall (firewalld)',
        pill: st ? ('zóna ' + st.firewall.defaultZone) : 'nftables',
        desc: 'Živý přehled zón, rychlé zapínání služeb a portů, kontrola --permanent vs runtime, Rich Rules generátor a praktické scénáře.'
      },
      {
        id: 'network',
        title: 'Sítě & nmcli',
        pill: 'keyfile',
        desc: 'Přechod z ifcfg na keyfile profily, statická IPv4/IPv6, VLAN, bonding, živá tabulka socketů ss -tulnp a generátor nmcli.'
      },
      {
        id: 'security',
        title: 'Bezpečnost & PQC',
        pill: st ? st.cryptoPolicy : 'DEFAULT',
        desc: 'Aktivace post-kvantových algoritmů DEFAULT:PQ, abecední priorita OpenSSH 00-hardening.conf, SELinux Enforcing a Sequoia sq/sqv.'
      },
      {
        id: 'packages',
        title: 'Balíčky & Btrfs',
        pill: 'DNF 4.20',
        desc: 'Správa plochých repozitářů (BaseOS, AppStream, CRB, EPEL), rozdíly oproti DNF 5, nativní boot z Btrfs a ELevate 9→10.'
      },
      {
        id: 'services',
        title: 'Služby & systemd',
        pill: 'systemd 257',
        desc: 'Živé spouštění a logy jednotek v simulátoru, drop-in přepisy, systemd časovače a webová konzole Cockpit na portu 9090.'
      },
      {
        id: 'containers',
        title: 'Kontejnery & Quadlet',
        pill: 'Podman 6.1',
        desc: 'Přesun vendor konfigurace do /usr/share/containers, generátor .container jednotek, SELinux :Z/:z a 32bitový i686 userspace.'
      },
      {
        id: 'stack',
        title: 'Web & DB Stack',
        pill: 'Valkey 8 + Nginx',
        desc: 'Rychlé nasazení Nginx 1.26, Apache 2.4 + ModSecurity CRS 4.22, Valkey 8.0, PostgreSQL 16, MariaDB 10.11 a Python 3.12.'
      }
    ];

    var modCards = '<div class="module-cards-grid">';
    for (var i = 0; i < modules.length; i++) {
      var m = modules[i];
      modCards += '' +
        '<article class="module-card">' +
          '<div class="module-card-head">' +
            '<h3>' + escapeHtml(m.title) + '</h3>' +
            '<span class="badge badge-navy">' + escapeHtml(m.pill) + '</span>' +
          '</div>' +
          '<p>' + escapeHtml(m.desc) + '</p>' +
          '<div class="module-card-foot">' +
            '<button type="button" class="btn btn-sm btn-primary" data-nav-topic="' + m.id + '">Otevřít dashboard →</button>' +
          '</div>' +
        '</article>';
    }
    modCards += '</div>';

    var quickExamples = [
      {
        title: 'Identifikace systému a jádra',
        lang: 'bash',
        code: 'cat /etc/almalinux-release\nuname -r',
        tryCmd: 'cat /etc/almalinux-release && uname -r',
        caption: 'AlmaLinux OS 10.3 „Mauve Lion“ s jádrem 6.12 LTS a podporou do roku 2035.'
      },
      {
        title: 'Ověření CPU úrovně (' + archLabel + ')',
        lang: 'bash',
        code: arch === 'v2'
          ? '# Kontrola podpory x86-64-v2 na starším CPU\n/lib64/ld-linux-x86-64.so.2 --help | grep x86-64-v2\nlscpu | head -n 12'
          : '# Ověření podpory x86-64-v3 (AVX2/BMI2/FMA)\n/lib64/ld-linux-x86-64.so.2 --help | grep x86-64-v3\nlscpu',
        tryCmd: 'lscpu',
        caption: arch === 'v2'
          ? 'AlmaLinux 10 jako jediný z hlavní rodiny EL10 dodává samostatný build x86_64_v2 vč. EPEL.'
          : 'Výchozí binárky EL10 vyžadují x86-64-v3; pro starší HW nabízí AlmaLinux 10 větev x86_64_v2.'
      },
      {
        title: 'Správce balíčků DNF 4 (ne DNF 5) a repozitáře',
        lang: 'bash',
        code: 'dnf --version\ndnf repolist',
        tryCmd: 'dnf --version && dnf repolist',
        caption: 'AlmaLinux 10.3 zůstává u DNF 4.20.0 a od verze 10.3 má CRB povolené ve výchozím stavu.'
      },
      {
        title: 'Rychlá kontrola Firewalld nad nftables',
        lang: 'bash',
        code: 'sudo firewall-cmd --state\nsudo firewall-cmd --list-all',
        tryCmd: 'firewall-cmd --state && firewall-cmd --list-all',
        caption: 'Kompletní správu zón a rich rules najdete v sekci Firewall v horním navbaru.'
      }
    ];

    return '' +
      '<section class="dash-section">' +
        '<div class="dash-section-head">' +
          '<h2>Moduly interaktivního průvodce</h2>' +
          '<p>Vyberte oblast v horním navbaru nebo níže — každý modul kombinuje živý přehled stavu, interaktivní generátor a ověřené příklady.</p>' +
        '</div>' +
        modCards +
      '</section>' +
      '<section class="dash-section">' +
        '<div class="dash-section-head">' +
          '<h2>Rychlé ukázky pro start na AlmaLinux 10</h2>' +
          '<p>Všechny příkazy můžete jedním kliknutím zkopírovat nebo rovnou spustit v živém simulátoru terminálu.</p>' +
        '</div>' +
        renderCodeCardsGrid(quickExamples) +
      '</section>';
  }

  // =========================================================================
  // 2) FIREWALL DASHBOARD (FLAGSHIP)
  // =========================================================================
  function renderFirewallLive(st) {
    var fw = st.firewall;
    var activeZone = localState.firewallZone;
    if (!fw.zones[activeZone]) activeZone = fw.defaultZone || 'public';
    localState.firewallZone = activeZone;
    var zObj = fw.zones[activeZone];
    var synced = isZoneSynced(zObj);
    var allSynced = isFirewallSynced(st);
    var fwRunning = st.services.firewalld.active;

    var zoneBtns = '';
    var zoneList = ['public', 'internal', 'dmz', 'trusted'];
    for (var zi = 0; zi < zoneList.length; zi++) {
      var zn = zoneList[zi];
      zoneBtns += '<button type="button" class="chip-toggle' + (activeZone === zn ? ' is-active' : '') +
        '" data-fw-dash-zone="' + zn + '">' + zn + (zn === fw.defaultZone ? ' ★' : '') + '</button>';
    }

    var quickServices = [
      { id: 'ssh', label: 'ssh (22/tcp)' },
      { id: 'http', label: 'http (80/tcp)' },
      { id: 'https', label: 'https (443/tcp)' },
      { id: 'cockpit', label: 'cockpit (9090/tcp)' },
      { id: 'postgresql', label: 'postgresql (5432/tcp)' },
      { id: 'valkey', label: 'valkey (6379/tcp)' },
      { id: 'dhcpv6-client', label: 'dhcpv6-client' }
    ];

    var svcChips = '';
    for (var si = 0; si < quickServices.length; si++) {
      var qs = quickServices[si];
      var isPermOn = zObj.permanentServices.indexOf(qs.id) !== -1;
      var isRunOn = zObj.runtimeServices.indexOf(qs.id) !== -1;
      svcChips += '' +
        '<button type="button" class="rule-chip' + (isPermOn ? ' is-active' : '') + '" data-fw-toggle-svc="' + qs.id + '">' +
          '<span class="status-dot ' + (isRunOn ? 'is-ok' : (isPermOn ? 'is-warn' : 'is-off')) + '"></span>' +
          '<span>' + escapeHtml(qs.label) + '</span>' +
        '</button>';
    }

    var portChips = '';
    if (zObj.permanentPorts.length === 0) {
      portChips = '<span class="muted-note">Žádné vlastní porty v trvalé konfiguraci této zóny.</span>';
    } else {
      for (var pi = 0; pi < zObj.permanentPorts.length; pi++) {
        var pt = zObj.permanentPorts[pi];
        var ptActive = zObj.runtimePorts.indexOf(pt) !== -1;
        portChips += '' +
          '<span class="rule-chip is-active">' +
            '<span class="status-dot ' + (ptActive ? 'is-ok' : 'is-warn') + '"></span>' +
            '<code>' + escapeHtml(pt) + '</code>' +
            '<button type="button" class="chip-remove-btn" data-fw-remove-port="' + escapeHtml(pt) + '" aria-label="Odebrat port ' + escapeHtml(pt) + '">×</button>' +
          '</span>';
      }
    }

    var richChips = '';
    if (zObj.permanentRichRules.length > 0) {
      richChips = '<div class="dash-control-block"><span class="form-label">Aktivní Rich Rules v zóně ' + escapeHtml(activeZone) + '</span><div class="rule-chips">';
      for (var ri = 0; ri < zObj.permanentRichRules.length; ri++) {
        var rr = zObj.permanentRichRules[ri];
        richChips += '' +
          '<span class="rule-chip is-active">' +
            '<code>' + escapeHtml(rr) + '</code>' +
            '<button type="button" class="chip-remove-btn" data-fw-remove-rich="' + escapeHtml(rr) + '" aria-label="Odebrat rich rule">×</button>' +
          '</span>';
      }
      richChips += '</div></div>';
    }

    var previewText = buildZoneListAllText(st, activeZone, localState.firewallPreviewMode);

    return '' +
      '<div class="kpi-grid">' +
        '<div class="kpi-card">' +
          '<div class="kpi-top">' +
            '<span class="kpi-label">Stav služby firewalld</span>' +
            '<span class="badge ' + (fwRunning ? 'badge-teal' : 'badge-danger') + '">' + (fwRunning ? 'running' : 'stopped') + '</span>' +
          '</div>' +
          '<div class="kpi-value">nftables backend</div>' +
          '<div class="kpi-actions-row">' +
            '<button type="button" class="btn btn-sm btn-secondary" data-fw-live-cmd="firewall-cmd --state">Ověřit --state</button>' +
          '</div>' +
        '</div>' +
        '<div class="kpi-card">' +
          '<div class="kpi-top">' +
            '<span class="kpi-label">Výchozí zóna &amp; rozhraní</span>' +
            '<span class="badge badge-navy">' + escapeHtml(fw.defaultZone) + '</span>' +
          '</div>' +
          '<div class="kpi-value">' + escapeHtml(zObj.interfaces.join(', ') || 'bez rozhraní') + '</div>' +
          '<div class="kpi-sub">Právě zobrazena zóna: <strong>' + escapeHtml(activeZone) + '</strong>' +
            (activeZone !== fw.defaultZone
              ? ' · <button type="button" class="link-inline-btn" data-fw-set-default="' + escapeHtml(activeZone) + '">Nastavit jako výchozí</button>'
              : '') +
          '</div>' +
        '</div>' +
        '<div class="kpi-card">' +
          '<div class="kpi-top">' +
            '<span class="kpi-label">Povolené služby &amp; porty</span>' +
            '<span class="badge badge-navy">runtime</span>' +
          '</div>' +
          '<div class="kpi-value">' + zObj.runtimeServices.length + ' služeb · ' + zObj.runtimePorts.length + ' portů</div>' +
          '<div class="kpi-sub">Trvale (--permanent): ' + zObj.permanentServices.length + ' služeb, ' + zObj.permanentPorts.length + ' portů, ' + zObj.permanentRichRules.length + ' rich rules</div>' +
        '</div>' +
        '<div class="kpi-card">' +
          '<div class="kpi-top">' +
            '<span class="kpi-label">Synchronizace změn</span>' +
            '<span class="badge ' + (allSynced ? 'badge-teal' : 'badge-warn') + '">' +
              (allSynced ? 'Synchronizováno' : 'Čeká na --reload') +
            '</span>' +
          '</div>' +
          '<div class="kpi-value">' + (synced ? 'Runtime = Permanent' : 'Neaplikované --permanent změny') + '</div>' +
          '<div class="kpi-actions-row">' +
            '<button type="button" class="btn btn-sm ' + (allSynced ? 'btn-secondary' : 'btn-primary') + '" data-fw-reload="1">Aplikovat --reload</button>' +
          '</div>' +
        '</div>' +
      '</div>' +

      '<div class="dash-grid-2">' +
        '<div class="dash-panel">' +
          '<div class="dash-panel-head">' +
            '<div>' +
              '<h3>Živá správa zóny <code>' + escapeHtml(activeZone) + '</code></h3>' +
              '<p>Kliknutím na službu nebo přidáním portu okamžitě změníte konfiguraci v simulátoru (<code>--permanent</code>).</p>' +
            '</div>' +
          '</div>' +
          '<div class="dash-control-block">' +
            '<span class="form-label">Vybrat zónu ke kontrole a úpravě</span>' +
            '<div class="chip-group">' + zoneBtns + '</div>' +
          '</div>' +
          '<div class="dash-control-block">' +
            '<span class="form-label">Rychlé přepínače služeb (zelená = aktivní v runtime, oranžová = čeká na --reload)</span>' +
            '<div class="rule-chips">' + svcChips + '</div>' +
          '</div>' +
          '<div class="dash-control-block">' +
            '<label class="form-label" for="dash-fw-port-input">Rychle přidat nebo odebrat port</label>' +
            '<div class="inline-add-row">' +
              '<input id="dash-fw-port-input" type="text" class="form-control" value="8080/tcp" placeholder="např. 8080/tcp nebo 9000-9010/udp" />' +
              '<button type="button" class="btn btn-sm btn-primary" data-fw-add-port="1">Přidat port</button>' +
            '</div>' +
            '<div class="rule-chips" style="margin-top:8px;">' + portChips + '</div>' +
          '</div>' +
          richChips +
          '<div class="live-cmd-bar">' +
            '<div class="live-cmd-meta">' +
              '<span class="live-cmd-label">Poslední příkaz:</span>' +
              '<code>' + escapeHtml(localState.lastFirewallCmd) + '</code>' +
            '</div>' +
            '<div class="code-actions">' +
              '<button type="button" class="btn btn-sm btn-ghost" data-dash-copy="' + escapeHtml(localState.lastFirewallCmd) + '">Kopírovat</button>' +
              '<button type="button" class="btn btn-sm btn-secondary" data-dash-term="' + escapeHtml(localState.lastFirewallCmd) + '">Terminál</button>' +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div class="dash-panel">' +
          '<div class="dash-panel-head">' +
            '<div>' +
              '<h3>Živý výstup <code>firewall-cmd --list-all</code></h3>' +
              '<p>Porovnejte aktivní runtime stav s trvalou XML konfigurací na disku.</p>' +
            '</div>' +
            '<div class="chip-group">' +
              '<button type="button" class="chip-toggle' + (localState.firewallPreviewMode === 'runtime' ? ' is-active' : '') + '" data-fw-preview="runtime">Runtime</button>' +
              '<button type="button" class="chip-toggle' + (localState.firewallPreviewMode === 'permanent' ? ' is-active' : '') + '" data-fw-preview="permanent">Permanent</button>' +
            '</div>' +
          '</div>' +
          '<div class="code-card" style="margin:0;">' +
            '<div class="code-header">' +
              '<span class="code-title">firewall-cmd --zone=' + escapeHtml(activeZone) + (localState.firewallPreviewMode === 'permanent' ? ' --permanent' : '') + ' --list-all</span>' +
              '<div class="code-actions">' +
                '<button type="button" class="btn btn-sm btn-ghost" data-dash-copy="' + escapeHtml(previewText) + '">Kopírovat výstup</button>' +
              '</div>' +
            '</div>' +
            '<pre class="output-pre" style="border:none;border-radius:0;"><code>' + highlight(previewText, 'conf') + '</code></pre>' +
          '</div>' +
          (localState.lastFirewallOut ? renderDiagOutputBox(localState.lastFirewallCmd, localState.lastFirewallOut, 'Poslední odpověď simulátoru') : '') +
        '</div>' +
      '</div>';
  }

  function renderFirewallExamplesSection() {
    var tabs = [
      {
        label: 'Zóny a stav',
        items: [
          {
            title: 'Aktivní zóny, rozhraní a výchozí zóna',
            lang: 'bash',
            code: 'sudo firewall-cmd --state\nsudo firewall-cmd --get-default-zone\nsudo firewall-cmd --get-active-zones\nsudo firewall-cmd --list-all',
            tryCmd: 'firewall-cmd --get-active-zones && firewall-cmd --list-all',
            caption: 'Základní kontrola běžícího firewalld a zóny přiřazené k síťové kartě.'
          },
          {
            title: 'Změna zóny rozhraní (např. na internal nebo dmz)',
            lang: 'bash',
            code: 'sudo firewall-cmd --permanent --zone=internal --change-interface=ens192\nsudo firewall-cmd --reload\nsudo firewall-cmd --get-active-zones',
            tryCmd: 'sudo firewall-cmd --get-zones',
            caption: 'Zóny oddělují úroveň důvěry jednotlivých rozhraní nebo zdrojových sítí.'
          }
        ]
      },
      {
        label: 'Služby a porty',
        items: [
          {
            title: 'Otevření webu HTTPS a vlastního aplikačního portu',
            lang: 'bash',
            code: 'sudo firewall-cmd --permanent --add-service=https\nsudo firewall-cmd --permanent --add-port=8080/tcp\nsudo firewall-cmd --reload',
            tryCmd: 'sudo firewall-cmd --permanent --add-service=https && sudo firewall-cmd --reload',
            caption: 'Splní také Misi 4 v terminálovém simulátoru.'
          },
          {
            title: 'Bezpečné dočasné pravidlo (jen runtime bez --permanent)',
            lang: 'bash',
            code: '# Platí ihned, ale zmizí po --reload nebo restartu\nsudo firewall-cmd --add-port=9099/tcp\n# Uzavření trvalé služby:\nsudo firewall-cmd --permanent --remove-service=cockpit && sudo firewall-cmd --reload',
            tryCmd: 'firewall-cmd --list-all',
            caption: 'Ideální při vzdáleném ladění — pokud se odříznete, restart nebo reload pravidlo vrátí.'
          }
        ]
      },
      {
        label: 'Rich Rules (omezení IP)',
        items: [
          {
            title: 'Povolit SSH nebo PostgreSQL pouze pro firemní podsíť',
            lang: 'bash',
            code: 'sudo firewall-cmd --permanent --zone=public \\\n  --add-rich-rule=\'rule family="ipv4" source address="10.20.30.0/24" service name="ssh" accept\'\nsudo firewall-cmd --permanent --zone=public \\\n  --add-rich-rule=\'rule family="ipv4" source address="192.168.50.10/32" port port="5432" protocol="tcp" accept\'\nsudo firewall-cmd --reload',
            tryCmd: 'firewall-cmd --list-all',
            caption: 'Rich rules umožňují granulární pravidla s omezením podle zdrojové IP adresy či logováním.'
          },
          {
            title: 'Blokování útočící IP adresy s logováním',
            lang: 'bash',
            code: 'sudo firewall-cmd --permanent --add-rich-rule=\'rule family="ipv4" source address="203.0.113.42" log prefix="FW-DROP: " level="warning" drop\'\nsudo firewall-cmd --reload',
            caption: 'Zahodí provoz z konkrétní IP a zapíše hlášení do jádrového logu.'
          }
        ]
      },
      {
        label: 'Port forwarding, NAT & kontejnery',
        items: [
          {
            title: 'Maskarada (NAT) a přesměrování portu 80 → 8080',
            lang: 'bash',
            code: 'sudo firewall-cmd --permanent --zone=public --add-masquerade\nsudo firewall-cmd --permanent --zone=public --add-forward-port=port=80:proto=tcp:toport=8080\nsudo firewall-cmd --reload',
            caption: 'Přesměruje příchozí provoz z privilegovaného portu 80 na rootless službu na 8080.'
          },
          {
            title: 'Podman 6 (netavark) vs Docker při firewall-cmd --reload',
            lang: 'bash',
            code: '# Kontrola backendu a aktivních pravidel nftables:\nsudo nft list ruleset | head -n 40\n# Při použití Docker Engine po reloadu firewallu vždy restartujte docker:\nsudo firewall-cmd --reload && sudo systemctl restart docker',
            tryCmd: 'podman network ls',
            caption: 'Podman s netavark 2.1 pracuje nad nftables čistě; Docker při reloadu ztrácí své dynamické řetězce.'
          }
        ]
      }
    ];

    return '' +
      '<section id="fw-examples" class="dash-section">' +
        '<div class="dash-section-head">' +
          '<h2>Praktické ukázky Firewalld &amp; nftables</h2>' +
          '<p>Přepínejte mezi kategoriemi příkladů — každá ukázka je připravena pro AlmaLinux 10.3.</p>' +
        '</div>' +
        renderTabbedExamples('fw-ex', localState.firewallExampleTab, tabs) +
      '</section>';
  }

  // =========================================================================
  // 3) NETWORK DASHBOARD
  // =========================================================================
  function renderNetworkLive(st) {
    var con = (st.nmConnections && st.nmConnections[0]) || {
      name: 'prod-ens192',
      device: 'ens192',
      method: 'manual',
      ip: '192.168.10.50/24',
      gateway: '192.168.10.1',
      dns: '1.1.1.1,9.9.9.9',
      uuid: 'c4b2101a-7e31-4f9b-9a14-18c6e04f1101'
    };
    var nmActive = st.services.NetworkManager && st.services.NetworkManager.active;

    var keyfilePreview = [
      '# /etc/NetworkManager/system-connections/' + con.name + '.nmconnection',
      '[connection]',
      'id=' + con.name,
      'uuid=' + con.uuid,
      'type=ethernet',
      'interface-name=' + con.device,
      '',
      '[ipv4]',
      'method=' + con.method,
      'address1=' + con.ip + (con.gateway ? ',' + con.gateway : ''),
      'dns=' + String(con.dns || '1.1.1.1').replace(/,/g, ';') + ';'
    ].join('\n');

    var sockets = [];
    if (st.services.sshd.active) sockets.push(['tcp', '0.0.0.0:22', 'sshd (PID ' + st.services.sshd.pid + ')']);
    if (st.services['cockpit.socket'].active) sockets.push(['tcp', '*:9090', 'systemd (cockpit.socket)']);
    if (st.services.valkey.active) sockets.push(['tcp', '127.0.0.1:6379', 'valkey-server']);
    if (st.services.nginx.active) sockets.push(['tcp', '0.0.0.0:80', 'nginx']);
    if (st.services.httpd.active) sockets.push(['tcp', '*:80', 'httpd']);
    if (st.services.postgresql.active) sockets.push(['tcp', '127.0.0.1:5432', 'postgres']);
    if (st.services.mariadb.active) sockets.push(['tcp', '*:3306', 'mariadbd']);

    var socketRows = '';
    for (var i = 0; i < sockets.length; i++) {
      socketRows += '<tr><td><code>' + escapeHtml(sockets[i][0]) + '</code></td><td><code>' + escapeHtml(sockets[i][1]) + '</code></td><td>' + escapeHtml(sockets[i][2]) + '</td></tr>';
    }

    return '' +
      '<div class="kpi-grid">' +
        '<div class="kpi-card">' +
          '<div class="kpi-top"><span class="kpi-label">NetworkManager 1.50</span><span class="badge ' + (nmActive ? 'badge-teal' : 'badge-danger') + '">' + (nmActive ? 'Aktivní' : 'Neaktivní') + '</span></div>' +
          '<div class="kpi-value">Démon sítě běží</div>' +
          '<div class="kpi-actions-row"><button type="button" class="btn btn-sm btn-secondary" data-net-diag="nmcli device status">nmcli device status</button></div>' +
        '</div>' +
        '<div class="kpi-card">' +
          '<div class="kpi-top"><span class="kpi-label">Formát profilů</span><span class="badge badge-navy">keyfile</span></div>' +
          '<div class="kpi-value">Bez legacy ifcfg-rh</div>' +
          '<div class="kpi-sub">/etc/NetworkManager/system-connections/</div>' +
        '</div>' +
        '<div class="kpi-card">' +
          '<div class="kpi-top"><span class="kpi-label">Rozhraní ' + escapeHtml(con.device) + '</span><span class="badge badge-teal">UP</span></div>' +
          '<div class="kpi-value">' + escapeHtml(con.ip) + '</div>' +
          '<div class="kpi-actions-row"><button type="button" class="btn btn-sm btn-secondary" data-net-diag="ip addr">ip addr</button></div>' +
        '</div>' +
        '<div class="kpi-card">' +
          '<div class="kpi-top"><span class="kpi-label">Aktivní profily</span><span class="badge badge-navy">' + st.nmConnections.length + ' celkem</span></div>' +
          '<div class="kpi-value">' + escapeHtml(con.name) + '.nmconnection</div>' +
          '<div class="kpi-actions-row"><button type="button" class="btn btn-sm btn-secondary" data-net-diag="ss -tulnp">ss -tulnp</button></div>' +
        '</div>' +
      '</div>' +

      '<div class="dash-grid-2">' +
        '<div class="dash-panel">' +
          '<div class="dash-panel-head">' +
            '<div><h3>Aktivní keyfile profil</h3><p>Ukázka souboru uloženého na disku v AlmaLinux 10.</p></div>' +
            '<button type="button" class="btn btn-sm btn-ghost" data-dash-copy="' + escapeHtml(keyfilePreview) + '">Kopírovat</button>' +
          '</div>' +
          '<pre class="output-pre"><code>' + highlight(keyfilePreview, 'ini') + '</code></pre>' +
          renderDiagOutputBox(localState.networkDiagCmd, localState.networkDiagOut, 'Výstup síťové diagnostiky') +
        '</div>' +
        '<div class="dash-panel">' +
          '<div class="dash-panel-head">' +
            '<div><h3>Poslouchající porty (<code>ss -tulnp</code>)</h3><p>Automaticky reflektuje spuštěné služby v simulátoru.</p></div>' +
          '</div>' +
          '<div class="data-table-wrap"><table class="data-table"><thead><tr><th>Protokol</th><th>Adresa:Port</th><th>Proces</th></tr></thead><tbody>' + socketRows + '</tbody></table></div>' +
        '</div>' +
      '</div>';
  }

  function renderNetworkExamplesSection() {
    var tabs = [
      {
        label: 'Statická IPv4/IPv6',
        items: [
          {
            title: 'Konfigurace statické IPv4 přes nmcli',
            lang: 'bash',
            code: 'sudo nmcli connection add type ethernet ifname ens192 con-name prod-ens192 \\\n  ipv4.method manual ipv4.addresses 192.168.10.50/24 \\\n  ipv4.gateway 192.168.10.1 ipv4.dns "1.1.1.1,9.9.9.9"\nsudo nmcli connection up prod-ens192',
            tryCmd: 'nmcli connection show',
            caption: 'Vytvoří keyfile profil v /etc/NetworkManager/system-connections/.'
          },
          {
            title: 'Přidání sekundární IP a IPv6 adresy',
            lang: 'bash',
            code: 'sudo nmcli connection modify prod-ens192 +ipv4.addresses 192.168.10.51/24\nsudo nmcli connection modify prod-ens192 ipv6.method manual ipv6.addresses 2001:db8:10::50/64\nsudo nmcli connection up prod-ens192',
            tryCmd: 'ip addr'
          }
        ]
      },
      {
        label: 'VLAN & LACP Bonding',
        items: [
          {
            title: '802.1Q VLAN rozhraní (ID 120)',
            lang: 'bash',
            code: 'sudo nmcli connection add type vlan ifname ens192.120 con-name vlan120 \\\n  dev ens192 id 120 ipv4.method manual ipv4.addresses 10.120.0.15/24',
            caption: 'Čisté VLAN připojení bez ručních konfiguračních skriptů.'
          },
          {
            title: 'LACP Bond (802.3ad) ze dvou síťových karet',
            lang: 'bash',
            code: 'sudo nmcli connection add type bond con-name bond0 ifname bond0 bond.options "mode=802.3ad,miimon=100"\nsudo nmcli connection add type ethernet slave-type bond con-name bond0-p1 ifname ens192 master bond0\nsudo nmcli connection add type ethernet slave-type bond con-name bond0-p2 ifname ens224 master bond0',
            caption: 'Redundantní agregace linek pro produkční servery.'
          }
        ]
      },
      {
        label: 'Diagnostika (ip, ss)',
        items: [
          {
            title: 'Směrovací tabulka a otevřené sockety',
            lang: 'bash',
            code: 'ip route show\nss -tulnp\nnmcli -f GENERAL.STATE,IP4.ADDRESS,IP4.DNS device show ens192',
            tryCmd: 'ip route && ss -tulnp',
            caption: 'Nahrazuje zastaralé příkazy route a netstat.'
          }
        ]
      }
    ];

    return '' +
      '<section id="net-examples" class="dash-section">' +
        '<div class="dash-section-head"><h2>Praktické ukázky NetworkManager &amp; nmcli</h2></div>' +
        renderTabbedExamples('net-ex', localState.networkExampleTab, tabs) +
      '</section>';
  }

  // =========================================================================
  // 4) SECURITY DASHBOARD
  // =========================================================================
  function renderSecurityLive(st) {
    var pqcOn = st.cryptoPolicy === 'DEFAULT:PQ';
    var selEnf = st.selinuxMode === 'Enforcing';

    return '' +
      '<div class="kpi-grid">' +
        '<div class="kpi-card">' +
          '<div class="kpi-top"><span class="kpi-label">SELinux režim</span><span class="badge ' + (selEnf ? 'badge-teal' : 'badge-warn') + '">' + escapeHtml(st.selinuxMode) + '</span></div>' +
          '<div class="kpi-value">Targeted MAC politika</div>' +
          '<div class="kpi-actions-row"><button type="button" class="btn btn-sm btn-secondary" data-sec-cmd="sestatus">Ověřit sestatus</button></div>' +
        '</div>' +
        '<div class="kpi-card">' +
          '<div class="kpi-top"><span class="kpi-label">Krypto politika (PQC)</span><span class="badge ' + (pqcOn ? 'badge-teal' : 'badge-navy') + '">' + escapeHtml(st.cryptoPolicy) + '</span></div>' +
          '<div class="kpi-value">' + (pqcOn ? 'ML-KEM hybrid aktivní' : 'Výchozí politika') + '</div>' +
          '<div class="kpi-actions-row">' +
            (!pqcOn
              ? '<button type="button" class="btn btn-sm btn-primary" data-sec-cmd="update-crypto-policies --show && sudo update-crypto-policies --set DEFAULT:PQ">Aktivovat DEFAULT:PQ</button>'
              : '<button type="button" class="btn btn-sm btn-secondary" data-sec-cmd="sudo update-crypto-policies --set DEFAULT">Vrátit DEFAULT</button>') +
          '</div>' +
        '</div>' +
        '<div class="kpi-card">' +
          '<div class="kpi-top"><span class="kpi-label">OpenSSH 9.9p1</span><span class="badge ' + (st.sshdRestartedAfterPqc ? 'badge-teal' : 'badge-navy') + '">' + (st.sshdRestartedAfterPqc ? 'PQ restartováno' : 'Port 22 aktivní') + '</span></div>' +
          '<div class="kpi-value">00-hardening.conf</div>' +
          '<div class="kpi-actions-row">' +
            '<button type="button" class="btn btn-sm btn-secondary" data-sec-cmd="sudo systemctl restart sshd">Restartovat sshd</button>' +
            '<button type="button" class="btn btn-sm btn-ghost" data-sec-cmd="sudo sshd -T">sshd -T</button>' +
          '</div>' +
        '</div>' +
        '<div class="kpi-card">' +
          '<div class="kpi-top"><span class="kpi-label">Sequoia PGP</span><span class="badge badge-navy">Rust 1.2.0</span></div>' +
          '<div class="kpi-value">Nástroje sq &amp; sqv</div>' +
          '<div class="kpi-actions-row"><button type="button" class="btn btn-sm btn-secondary" data-sec-cmd="sq --version">Ověřit sq</button></div>' +
        '</div>' +
      '</div>' +
      renderDiagOutputBox(localState.securityDiagCmd, localState.securityDiagOut, 'Živá odpověď bezpečnostního příkazu');
  }

  // =========================================================================
  // 5) PACKAGES & BTRFS DASHBOARD
  // =========================================================================
  function renderPackagesLive(st) {
    var enabledCount = Object.keys(st.repos).filter(function (k) { return st.repos[k].enabled; }).length;
    var totalRepos = Object.keys(st.repos).length;
    var arch = getArch();

    var repoChips = '';
    Object.keys(st.repos).forEach(function (rid) {
      var r = st.repos[rid];
      repoChips += '' +
        '<button type="button" class="rule-chip' + (r.enabled ? ' is-active' : '') + '" data-pkg-repo="' + escapeHtml(rid) + '">' +
          '<span class="status-dot ' + (r.enabled ? 'is-ok' : 'is-off') + '"></span>' +
          '<span>' + escapeHtml(r.id) + '</span>' +
        '</button>';
    });

    var quickPkgs = ['valkey', 'nginx', 'httpd', 'mariadb-server', 'postgresql-server', 'epel-release'];
    var pkgChips = '';
    for (var i = 0; i < quickPkgs.length; i++) {
      var pn = quickPkgs[i];
      var inst = st.packages[pn] && st.packages[pn].installed;
      pkgChips += '' +
        '<button type="button" class="rule-chip' + (inst ? ' is-active' : '') + '" data-pkg-install="' + escapeHtml(pn) + '">' +
          '<span class="status-dot ' + (inst ? 'is-ok' : 'is-off') + '"></span>' +
          '<span>' + escapeHtml(pn) + (inst ? ' ✓' : ' (instalovat)') + '</span>' +
        '</button>';
    }

    var btrfsRows = '';
    (st.btrfsSubvolumes || []).forEach(function (sub) {
      btrfsRows += '<tr><td><code>' + sub.id + '</code></td><td>' + sub.gen + '</td><td><code>@' + escapeHtml(sub.path) + '</code></td><td><code>/' + (sub.path === 'root' ? '' : escapeHtml(sub.path.replace('_', '/'))) + '</code></td></tr>';
    });

    var txRows = '';
    (st.dnfHistory || []).slice().reverse().slice(0, 4).forEach(function (tx) {
      txRows += '<tr><td><code>#' + tx.id + '</code></td><td><code>' + escapeHtml(tx.cmd) + '</code></td><td>' + escapeHtml(tx.action) + '</td><td>' + tx.altered + '</td></tr>';
    });

    return '' +
      '<div class="kpi-grid">' +
        '<div class="kpi-card">' +
          '<div class="kpi-top"><span class="kpi-label">Správce balíčků</span><span class="badge badge-navy">DNF 4.20.0</span></div>' +
          '<div class="kpi-value">Ploché repozitáře (ne DNF 5)</div>' +
          '<div class="kpi-actions-row"><button type="button" class="btn btn-sm btn-secondary" data-pkg-cmd="dnf --version">dnf --version</button></div>' +
        '</div>' +
        '<div class="kpi-card">' +
          '<div class="kpi-top"><span class="kpi-label">Aktivní repozitáře</span><span class="badge badge-teal">' + enabledCount + ' / ' + totalRepos + '</span></div>' +
          '<div class="kpi-value">' + (st.repos.crb.enabled ? 'CRB zapnuto (výchozí 10.3)' : 'CRB vypnuto') + '</div>' +
          '<div class="kpi-actions-row"><button type="button" class="btn btn-sm btn-secondary" data-pkg-cmd="dnf repolist">dnf repolist</button></div>' +
        '</div>' +
        '<div class="kpi-card">' +
          '<div class="kpi-top"><span class="kpi-label">Nativní Btrfs</span><span class="badge badge-teal">' + (st.btrfsSubvolumes || []).length + ' subvolumes</span></div>' +
          '<div class="kpi-value">Boot z Btrfs podporován</div>' +
          '<div class="kpi-actions-row"><button type="button" class="btn btn-sm btn-secondary" data-pkg-cmd="btrfs subvolume list /">Subvolumes</button></div>' +
        '</div>' +
        '<div class="kpi-card">' +
          '<div class="kpi-top"><span class="kpi-label">Architektura &amp; ELevate</span><span class="badge badge-navy">' + (arch === 'v2' ? 'x86_64_v2' : 'x86-64-v3') + '</span></div>' +
          '<div class="kpi-value">Upgrade 9 → 10</div>' +
          '<div class="kpi-actions-row"><button type="button" class="btn btn-sm btn-secondary" data-pkg-cmd="sudo leapp preupgrade">leapp preupgrade</button></div>' +
        '</div>' +
      '</div>' +

      '<div class="dash-grid-2">' +
        '<div class="dash-panel">' +
          '<div class="dash-panel-head"><div><h3>Živá správa repozitářů a balíčků (DNF 4)</h3><p>Kliknutím povolíte repozitář nebo nainstalujete ukázkový balíček.</p></div></div>' +
          '<div class="dash-control-block"><span class="form-label">Repozitáře AlmaLinux 10</span><div class="rule-chips">' + repoChips + '</div></div>' +
          '<div class="dash-control-block"><span class="form-label">Rychlá instalace přes DNF 4</span><div class="rule-chips">' + pkgChips + '</div></div>' +
          '<div class="dash-control-block"><span class="form-label">Poslední DNF transakce</span>' +
            '<div class="data-table-wrap"><table class="data-table"><thead><tr><th>ID</th><th>Příkaz</th><th>Akce</th><th>Změn</th></tr></thead><tbody>' + txRows + '</tbody></table></div>' +
          '</div>' +
        '</div>' +
        '<div class="dash-panel">' +
          '<div class="dash-panel-head"><div><h3>Btrfs subvolumes (<code>btrfs subvolume list /</code>)</h3><p>Unikátní funkce AlmaLinux 10 oproti RHEL 10 — vč. bootování z Btrfs.</p></div></div>' +
          '<div class="data-table-wrap"><table class="data-table"><thead><tr><th>ID</th><th>Gen</th><th>Subvolume</th><th>Mountpoint</th></tr></thead><tbody>' + btrfsRows + '</tbody></table></div>' +
          renderDiagOutputBox(localState.packagesDiagCmd, localState.packagesDiagOut, 'Živý výstup DNF / Btrfs / ELevate') +
        '</div>' +
      '</div>';
  }

  // =========================================================================
  // 6) SERVICES DASHBOARD
  // =========================================================================
  function renderServicesLive(st) {
    var svcKeys = Object.keys(st.services);
    var installedCount = 0;
    var activeCount = 0;
    var rows = '';

    for (var i = 0; i < svcKeys.length; i++) {
      var name = svcKeys[i];
      var sv = st.services[name];
      if (sv.installed) installedCount++;
      if (sv.installed && sv.active) activeCount++;
      var unitName = name + (sv.type === 'service' ? '.service' : '');

      var statusBadge = !sv.installed
        ? '<span class="badge badge-navy">nenainstalováno</span>'
        : (sv.active ? '<span class="badge badge-teal">active</span>' : '<span class="badge badge-warn">inactive</span>');

      var actions = '';
      if (!sv.installed) {
        var pkgName = name === 'mariadb' ? 'mariadb-server' : (name === 'postgresql' ? 'postgresql-server' : name);
        actions = '<button type="button" class="btn btn-sm btn-primary" data-svc-install="' + escapeHtml(pkgName) + '">Instalovat (' + escapeHtml(pkgName) + ')</button>';
      } else {
        actions = '' +
          (sv.active
            ? '<button type="button" class="btn btn-sm btn-ghost" data-svc-act="stop" data-svc-name="' + escapeHtml(name) + '">Stop</button>'
            : '<button type="button" class="btn btn-sm btn-primary" data-svc-act="start" data-svc-name="' + escapeHtml(name) + '">Start</button>') +
          '<button type="button" class="btn btn-sm btn-secondary" data-svc-act="restart" data-svc-name="' + escapeHtml(name) + '">Restart</button>' +
          '<button type="button" class="btn btn-sm btn-ghost" data-svc-act="log" data-svc-name="' + escapeHtml(name) + '">Log</button>';
      }

      rows += '' +
        '<tr>' +
          '<td><code>' + escapeHtml(unitName) + '</code><div class="table-subdesc">' + escapeHtml(sv.desc) + '</div></td>' +
          '<td>' + statusBadge + '</td>' +
          '<td>' + (sv.enabled ? '<code>enabled</code>' : '<code>disabled</code>') + '</td>' +
          '<td><div class="table-actions">' + actions + '</div></td>' +
        '</tr>';
    }

    var cockpitOn = st.services['cockpit.socket'] && st.services['cockpit.socket'].active;

    return '' +
      '<div class="kpi-grid">' +
        '<div class="kpi-card">' +
          '<div class="kpi-top"><span class="kpi-label">Init systém</span><span class="badge badge-navy">systemd 257</span></div>' +
          '<div class="kpi-value">cgroups v2 · drop-iny</div>' +
          '<div class="kpi-sub">Čisté oddělení konfigurace v /etc/systemd/system/*.d/</div>' +
        '</div>' +
        '<div class="kpi-card">' +
          '<div class="kpi-top"><span class="kpi-label">Aktivní jednotky</span><span class="badge badge-teal">' + activeCount + ' / ' + installedCount + '</span></div>' +
          '<div class="kpi-value">Běžících služeb &amp; timerů</div>' +
          '<div class="kpi-sub">Včetně dnf-automatic.timer</div>' +
        '</div>' +
        '<div class="kpi-card">' +
          '<div class="kpi-top"><span class="kpi-label">Selhané jednotky</span><span class="badge badge-teal">0 failed</span></div>' +
          '<div class="kpi-value">Systém je zdravý</div>' +
          '<div class="kpi-actions-row"><button type="button" class="btn btn-sm btn-secondary" data-svc-global="systemctl --failed">systemctl --failed</button></div>' +
        '</div>' +
        '<div class="kpi-card">' +
          '<div class="kpi-top"><span class="kpi-label">Cockpit Web UI (:9090)</span><span class="badge ' + (cockpitOn ? 'badge-teal' : 'badge-warn') + '">' + (cockpitOn ? 'listening' : 'disabled') + '</span></div>' +
          '<div class="kpi-value">' + (cockpitOn ? 'Dostupný na :9090' : 'Vypnutý socket') + '</div>' +
          '<div class="kpi-actions-row">' +
            (cockpitOn
              ? '<button type="button" class="btn btn-sm btn-ghost" data-svc-act="stop" data-svc-name="cockpit.socket">Zastavit socket</button>'
              : '<button type="button" class="btn btn-sm btn-primary" data-svc-global="sudo systemctl enable --now cockpit.socket">Zapnout cockpit.socket</button>') +
          '</div>' +
        '</div>' +
      '</div>' +

      '<div id="svc-manager" class="dash-panel">' +
        '<div class="dash-panel-head">' +
          '<div><h3>Živá správa systemd jednotek</h3><p>Ovládejte služby napřímo — stav se ihned propíše do tabulky, poslouchajících portů i terminálu.</p></div>' +
          '<button type="button" class="btn btn-sm btn-secondary" data-svc-global="journalctl -b -p err">Chyby od bootu</button>' +
        '</div>' +
        '<div class="data-table-wrap"><table class="data-table service-table"><thead><tr><th>Jednotka</th><th>Stav</th><th>Autostart</th><th>Akce</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
        renderDiagOutputBox(localState.servicesLogCmd, localState.servicesLogOut, 'Výstup systemctl / journalctl') +
      '</div>';
  }

  // =========================================================================
  // 7) CONTAINERS DASHBOARD
  // =========================================================================
  function renderContainersLive(st) {
    var running = (st.containers || []).filter(function (c) { return c.running; }).length;
    var cRows = '';
    (st.containers || []).forEach(function (c) {
      cRows += '' +
        '<tr>' +
          '<td><code>' + escapeHtml(c.names) + '</code><div class="table-subdesc"><code>' + escapeHtml(c.image) + '</code></div></td>' +
          '<td><span class="badge ' + (c.running ? 'badge-teal' : 'badge-navy') + '">' + (c.running ? 'Up' : 'Exited') + '</span></td>' +
          '<td><code>' + escapeHtml(c.ports || '—') + '</code></td>' +
          '<td>' +
            (c.running
              ? '<button type="button" class="btn btn-sm btn-ghost" data-podman-cmd="podman stop ' + escapeHtml(c.names) + '">Stop</button>'
              : '<button type="button" class="btn btn-sm btn-secondary" data-podman-cmd="podman ps -a">Detail</button>') +
          '</td>' +
        '</tr>';
    });

    return '' +
      '<div class="kpi-grid">' +
        '<div class="kpi-card">' +
          '<div class="kpi-top"><span class="kpi-label">Podman 6.1.0</span><span class="badge badge-teal">Daemonless</span></div>' +
          '<div class="kpi-value">OCI &amp; rootless kontejnery</div>' +
          '<div class="kpi-actions-row"><button type="button" class="btn btn-sm btn-secondary" data-podman-cmd="podman --version">podman --version</button></div>' +
        '</div>' +
        '<div class="kpi-card">' +
          '<div class="kpi-top"><span class="kpi-label">containers-common 6.0</span><span class="badge badge-navy">10.3 změna</span></div>' +
          '<div class="kpi-value">/usr/share/containers</div>' +
          '<div class="kpi-sub">Výchozí soubory přesunuty z /etc/containers (vlastní v /etc mají přednost)</div>' +
        '</div>' +
        '<div class="kpi-card">' +
          '<div class="kpi-top"><span class="kpi-label">Běžící kontejnery</span><span class="badge badge-teal">' + running + ' / ' + (st.containers || []).length + '</span></div>' +
          '<div class="kpi-value">Mise 5: podman ps</div>' +
          '<div class="kpi-actions-row"><button type="button" class="btn btn-sm btn-primary" data-podman-cmd="podman ps">Spustit podman ps</button></div>' +
        '</div>' +
        '<div class="kpi-card">' +
          '<div class="kpi-top"><span class="kpi-label">32bit userspace (od 10.2)</span><span class="badge badge-navy">i686</span></div>' +
          '<div class="kpi-value">--platform linux/386</div>' +
          '<div class="kpi-sub">Unikátní pro CI/CD a 32bit aplikace</div>' +
        '</div>' +
      '</div>' +

      '<div class="dash-panel">' +
        '<div class="dash-panel-head">' +
          '<div><h3>Kontejnery v živém prostředí (<code>podman ps -a</code>)</h3><p>Přehled kontejnerů, mapování portů a rychlé ovládání.</p></div>' +
          '<div class="code-actions">' +
            '<button type="button" class="btn btn-sm btn-secondary" data-podman-cmd="podman images">podman images</button>' +
            '<button type="button" class="btn btn-sm btn-ghost" data-podman-cmd="ls /usr/share/containers">ls /usr/share/containers</button>' +
          '</div>' +
        '</div>' +
        '<div class="data-table-wrap"><table class="data-table"><thead><tr><th>Kontejner / Obraz</th><th>Stav</th><th>Porty</th><th>Akce</th></tr></thead><tbody>' + cRows + '</tbody></table></div>' +
      '</div>';
  }

  // =========================================================================
  // 8) WEB & DB STACK DASHBOARD
  // =========================================================================
  function renderStackLive(st) {
    var stackItems = [
      {
        pkg: 'nginx',
        svc: 'nginx',
        title: 'Nginx 1.26',
        badge: 'TLS 1.3 + PQC',
        desc: 'Vysoce výkonná reverzní proxy a webový server s podporou X25519MLKEM768.',
        testCmd: 'nginx -t'
      },
      {
        pkg: 'valkey',
        svc: 'valkey',
        title: 'Valkey 8.0',
        badge: 'Náhrada Redisu',
        desc: 'Oficiální open-source in-memory úložiště v EL10 (služba valkey, klient valkey-cli).',
        testCmd: 'valkey-cli ping'
      },
      {
        pkg: 'postgresql-server',
        svc: 'postgresql',
        title: 'PostgreSQL 16',
        badge: 'Relační DB',
        desc: 'Výchozí enterprise PostgreSQL 16 v AppStream s podporou SCRAM-SHA-256.',
        testCmd: 'psql --version'
      },
      {
        pkg: 'mariadb-server',
        svc: 'mariadb',
        title: 'MariaDB 10.11 / MySQL 8.4',
        badge: 'SQL DB',
        desc: 'Stabilní databázové servery bez nutnosti modulových streamů.',
        testCmd: 'mariadb --version'
      },
      {
        pkg: 'httpd',
        svc: 'httpd',
        title: 'Apache HTTPD 2.4 + WAF',
        badge: 'CRS 4.22.0',
        desc: 'V AlmaLinux 10.3 doplněno o ModSecurity 2.9.14 s přepracovanou sadou OWASP CRS 4.22.0.',
        testCmd: 'httpd -t'
      },
      {
        pkg: 'python3',
        svc: null,
        title: 'Python 3.12 · Node 22 · GCC 14.4',
        badge: 'Frame pointers ON',
        desc: 'Výchozí frame pointers v celém systému umožňují okamžité profilování přes perf a eBPF.',
        testCmd: 'dnf info python3'
      }
    ];

    var cards = '<div class="module-cards-grid">';
    for (var i = 0; i < stackItems.length; i++) {
      var item = stackItems[i];
      var isInstalled = st.packages[item.pkg] && st.packages[item.pkg].installed;
      var sv = item.svc ? st.services[item.svc] : null;
      var isActive = sv && sv.active;

      var statusBadge = item.svc
        ? (isActive ? '<span class="badge badge-teal">active</span>' : (isInstalled ? '<span class="badge badge-warn">nainstalováno</span>' : '<span class="badge badge-navy">' + escapeHtml(item.badge) + '</span>'))
        : '<span class="badge badge-teal">' + escapeHtml(item.badge) + '</span>';

      var actionBtns = '';
      if (item.svc && !isInstalled) {
        actionBtns += '<button type="button" class="btn btn-sm btn-primary" data-stack-install="' + escapeHtml(item.pkg) + '" data-stack-svc="' + escapeHtml(item.svc) + '">Nainstalovat &amp; spustit</button>';
      } else if (item.svc && !isActive) {
        actionBtns += '<button type="button" class="btn btn-sm btn-primary" data-stack-cmd="sudo systemctl enable --now ' + escapeHtml(item.svc) + '">Spustit službu</button>';
      }
      if (item.testCmd) {
        actionBtns += '<button type="button" class="btn btn-sm btn-secondary" data-stack-cmd="' + escapeHtml(item.testCmd) + '">' + escapeHtml(item.testCmd) + '</button>';
      }

      cards += '' +
        '<article class="module-card">' +
          '<div class="module-card-head"><h3>' + escapeHtml(item.title) + '</h3>' + statusBadge + '</div>' +
          '<p>' + escapeHtml(item.desc) + '</p>' +
          '<div class="module-card-foot">' + actionBtns + '</div>' +
        '</article>';
    }
    cards += '</div>';

    return cards + renderDiagOutputBox(localState.stackDiagCmd, localState.stackDiagOut, 'Výstup Web & DB akce');
  }

  // =========================================================================
  // MAIN TOPIC RENDERING & LIVE REFRESH
  // =========================================================================
  function mountDeepDive(guideSlot, chapterId, sectionIds) {
    if (!guideSlot || !global.ALMA_APP || typeof global.ALMA_APP.renderChapterSections !== 'function') return;
    global.ALMA_APP.renderChapterSections(chapterId, sectionIds, guideSlot, { skipToolCta: true });
  }

  function renderTopicBody(topicId, containerEl) {
    var st = getTermState();
    var prog = getTermProgress();
    var arch = getArch();

    if (topicId === 'overview') {
      containerEl.innerHTML =
        renderHero(
          'Interaktivní průvodce AlmaLinux OS 10',
          'Praktický přehledový systém pro správu AlmaLinux 10.3 „Mauve Lion“: živé dashboardy propojené se simulátorem, konfigurační generátory a ověřené příklady.',
          [
            { text: 'AlmaLinux 10.3 Mauve Lion', cls: 'badge-teal' },
            { text: 'Kernel 6.12 LTS', cls: 'badge-navy' },
            { text: 'DNF 4.20.0 (ne DNF 5)', cls: 'badge-navy' },
            { text: arch === 'v2' ? 'Cíl: x86_64_v2' : 'Cíl: x86-64-v3', cls: 'badge-navy' }
          ],
          null
        ) +
        '<div data-dash-live="true">' + (st ? renderOverviewLive(st, prog) : '') + '</div>' +
        renderOverviewStatic() +
        '<section id="overview-guide" class="dash-section"><div class="dash-section-head"><h2>Architektura a srovnání s RHEL 10 / AlmaLinux 9</h2></div><div data-dash-guide-slot="true" class="guide-deepdive"></div></section>';

      mountDeepDive(
        containerEl.querySelector('[data-dash-guide-slot]'),
        'uvod',
        ['uvod-architektura', 'uvod-rozdily', 'uvod-cpu-overeni']
      );
      return;
    }

    if (topicId === 'firewall') {
      containerEl.innerHTML =
        renderHero(
          'Firewall (firewalld & nftables)',
          'Živý přehled zón, rychlé přepínání služeb a portů, okamžité porovnání runtime vs. permanentní konfigurace, generátor Rich Rules a praktické ukázky.',
          [
            { text: 'firewalld + nftables', cls: 'badge-teal' },
            { text: 'Zóny public / internal / dmz', cls: 'badge-navy' },
            { text: 'Mise 4 propojena', cls: 'badge-navy' }
          ],
          [
            { id: 'fw-live', label: 'Živý přehled' },
            { id: 'fw-config', label: 'Konfigurátor pravidel' },
            { id: 'fw-examples', label: 'Praktické ukázky' },
            { id: 'fw-guide', label: 'Podrobný průvodce' }
          ]
        ) +
        '<section id="fw-live" class="dash-section"><div data-dash-live="true">' + (st ? renderFirewallLive(st) : '') + '</div></section>' +
        '<section id="fw-config" class="dash-section">' +
          '<div class="dash-section-head"><h2>Interaktivní konfigurátor Firewalld &amp; Rich Rules</h2><p>Sestavte komplexní pravidla včetně zdrojových podsítí a jedním klikem je aplikujte do živého dashboardu.</p></div>' +
          '<div data-dash-tool-slot="true"></div>' +
        '</section>' +
        renderFirewallExamplesSection() +
        '<section id="fw-guide" class="dash-section"><div class="dash-section-head"><h2>Podrobný průvodce a architektura toku paketů</h2></div><div data-dash-guide-slot="true" class="guide-deepdive"></div></section>';

      if (global.ALMA_TOOLS && typeof global.ALMA_TOOLS.mountEmbedded === 'function') {
        global.ALMA_TOOLS.mountEmbedded(containerEl.querySelector('[data-dash-tool-slot]'), 'firewalld');
      }
      mountDeepDive(
        containerEl.querySelector('[data-dash-guide-slot]'),
        'site-firewall',
        ['ch5-firewalld-nftables', 'ch5-kontejnery-firewalld']
      );
      return;
    }

    if (topicId === 'network') {
      containerEl.innerHTML =
        renderHero(
          'Sítě (NetworkManager 1.50 & nmcli)',
          'Moderní správa sítě v AlmaLinux 10 výhradně pomocí keyfile profilů v /etc/NetworkManager/system-connections/ bez legacy ifcfg skriptů.',
          [
            { text: 'keyfile profily', cls: 'badge-teal' },
            { text: 'Bez ifcfg-rh', cls: 'badge-navy' },
            { text: 'iproute2 & ss', cls: 'badge-navy' }
          ],
          [
            { id: 'net-live', label: 'Živý přehled' },
            { id: 'net-config', label: 'Generátor nmcli' },
            { id: 'net-examples', label: 'Praktické ukázky' },
            { id: 'net-guide', label: 'Podrobný průvodce' }
          ]
        ) +
        '<section id="net-live" class="dash-section"><div data-dash-live="true">' + (st ? renderNetworkLive(st) : '') + '</div></section>' +
        '<section id="net-config" class="dash-section">' +
          '<div class="dash-section-head"><h2>Generátor nmcli profilu</h2><p>Vytvořte statický nebo DHCP profil a ihned zkontrolujte cílový příkaz i syntaxi keyfile.</p></div>' +
          '<div data-dash-tool-slot="true"></div>' +
        '</section>' +
        renderNetworkExamplesSection() +
        '<section id="net-guide" class="dash-section"><div class="dash-section-head"><h2>Podrobný průvodce sítí v AlmaLinux 10</h2></div><div data-dash-guide-slot="true" class="guide-deepdive"></div></section>';

      if (global.ALMA_TOOLS && typeof global.ALMA_TOOLS.mountEmbedded === 'function') {
        global.ALMA_TOOLS.mountEmbedded(containerEl.querySelector('[data-dash-tool-slot]'), 'network-ssh', { focusSection: 'network' });
      }
      mountDeepDive(
        containerEl.querySelector('[data-dash-guide-slot]'),
        'site-firewall',
        ['ch5-nm-keyfile', 'ch5-diagnostika-site']
      );
      return;
    }

    if (topicId === 'security') {
      containerEl.innerHTML =
        renderHero(
          'Bezpečnost, SELinux & Post-kvantová kryptografie',
          'Živé řízení crypto-policies (DEFAULT:PQ), diagnostika SELinux Enforcing, OpenSSH 9.9p1 drop-in priorita a Sequoia PGP.',
          [
            { text: 'SELinux Enforcing', cls: 'badge-teal' },
            { text: 'DEFAULT:PQ (ML-KEM)', cls: 'badge-navy' },
            { text: '00-hardening.conf', cls: 'badge-navy' }
          ],
          [
            { id: 'sec-live', label: 'Živý přehled' },
            { id: 'sec-tools', label: 'SELinux & SSH nástroj' },
            { id: 'sec-guide', label: 'Ukázky a průvodce' }
          ]
        ) +
        '<section id="sec-live" class="dash-section"><div data-dash-live="true">' + (st ? renderSecurityLive(st) : '') + '</div></section>' +
        '<section id="sec-tools" class="dash-section">' +
          '<div class="dash-section-head">' +
            '<h2>Interaktivní bezpečnostní nástroje</h2>' +
            '<div class="chip-group" style="margin-top:10px;">' +
              '<button type="button" class="chip-toggle' + (localState.securityToolMode === 'selinux-wizard' ? ' is-active' : '') + '" data-sec-tool="selinux-wizard">SELinux diagnostik &amp; průvodce</button>' +
              '<button type="button" class="chip-toggle' + (localState.securityToolMode === 'network-ssh' ? ' is-active' : '') + '" data-sec-tool="network-ssh">OpenSSH 9.9p1 Hardening (00-hardening.conf)</button>' +
            '</div>' +
          '</div>' +
          '<div data-dash-tool-slot="true"></div>' +
        '</section>' +
        '<section id="sec-guide" class="dash-section"><div class="dash-section-head"><h2>Podrobný průvodce a praktické ukázky</h2></div><div data-dash-guide-slot="true" class="guide-deepdive"></div></section>';

      if (global.ALMA_TOOLS && typeof global.ALMA_TOOLS.mountEmbedded === 'function') {
        global.ALMA_TOOLS.mountEmbedded(
          containerEl.querySelector('[data-dash-tool-slot]'),
          localState.securityToolMode,
          localState.securityToolMode === 'network-ssh' ? { focusSection: 'ssh' } : {}
        );
      }
      mountDeepDive(
        containerEl.querySelector('[data-dash-guide-slot]'),
        'bezpecnost-pqc',
        ['ch6-pqc-policies', 'ch6-openssh-dropin', 'ch6-selinux-enforcing', 'ch6-sequoia-pgp']
      );
      return;
    }

    if (topicId === 'packages') {
      containerEl.innerHTML =
        renderHero(
          'Balíčky (DNF 4.20), Btrfs & ELevate migrace',
          'Správa repozitářů BaseOS, AppStream, CRB a EPEL 10 (vč. x86_64_v2), nativní podpora Btrfs a upgrade z AlmaLinux 9.',
          [
            { text: 'DNF 4.20.0', cls: 'badge-teal' },
            { text: 'Nativní Btrfs + boot', cls: 'badge-navy' },
            { text: 'ELevate 9 → 10', cls: 'badge-navy' }
          ],
          [
            { id: 'pkg-live', label: 'Živý přehled' },
            { id: 'pkg-guide', label: 'Ukázky a průvodce' }
          ]
        ) +
        '<section id="pkg-live" class="dash-section"><div data-dash-live="true">' + (st ? renderPackagesLive(st) : '') + '</div></section>' +
        '<section id="pkg-guide" class="dash-section">' +
          '<div class="dash-section-head">' +
            '<h2>Podrobný průvodce a praktické ukázky</h2>' +
            '<div class="chip-group" style="margin-top:10px;">' +
              '<button type="button" class="chip-toggle' + (localState.packagesGuideTab === 'balicky-dnf' ? ' is-active' : '') + '" data-pkg-guide-tab="balicky-dnf">DNF 4, CRB, EPEL &amp; dnf-automatic</button>' +
              '<button type="button" class="chip-toggle' + (localState.packagesGuideTab === 'instalace-migrace' ? ' is-active' : '') + '" data-pkg-guide-tab="instalace-migrace">Instalace, Btrfs &amp; ELevate migrace</button>' +
            '</div>' +
          '</div>' +
          '<div data-dash-guide-slot="true" class="guide-deepdive"></div>' +
        '</section>';

      mountDeepDive(
        containerEl.querySelector('[data-dash-guide-slot]'),
        localState.packagesGuideTab,
        null
      );
      return;
    }

    if (topicId === 'services') {
      containerEl.innerHTML =
        renderHero(
          'Služby (systemd 257), journalctl & Cockpit',
          'Interaktivní správa démonů, časovačů a socketů v reálném čase včetně webového rozhraní Cockpit na portu 9090.',
          [
            { text: 'systemd 257', cls: 'badge-teal' },
            { text: 'Cockpit :9090', cls: 'badge-navy' },
            { text: 'journalctl', cls: 'badge-navy' }
          ],
          [
            { id: 'svc-live', label: 'Živý správce služeb' },
            { id: 'svc-guide', label: 'Ukázky a průvodce' }
          ]
        ) +
        '<section id="svc-live" class="dash-section"><div data-dash-live="true">' + (st ? renderServicesLive(st) : '') + '</div></section>' +
        '<section id="svc-guide" class="dash-section"><div class="dash-section-head"><h2>Podrobný průvodce systemd 257</h2></div><div data-dash-guide-slot="true" class="guide-deepdive"></div></section>';

      mountDeepDive(
        containerEl.querySelector('[data-dash-guide-slot]'),
        'systemd-sluzby',
        ['systemd-zaklady', 'systemd-dropin', 'systemd-timery', 'systemd-journalctl']
      );
      return;
    }

    if (topicId === 'containers') {
      containerEl.innerHTML =
        renderHero(
          'Kontejnery, Podman 6.1 & Quadlet',
          'Bez-démonové OCI kontejnery, nové výchozí cesty v /usr/share/containers, nativní .container jednotky pod systemd a 32bit i686 userspace.',
          [
            { text: 'Podman 6.1.0', cls: 'badge-teal' },
            { text: 'Quadlet (.container)', cls: 'badge-navy' },
            { text: 'i686 userspace', cls: 'badge-navy' }
          ],
          [
            { id: 'cont-live', label: 'Živý přehled' },
            { id: 'cont-quadlet', label: 'Quadlet generátor' },
            { id: 'cont-guide', label: 'Ukázky a průvodce' }
          ]
        ) +
        '<section id="cont-live" class="dash-section"><div data-dash-live="true">' + (st ? renderContainersLive(st) : '') + '</div></section>' +
        '<section id="cont-quadlet" class="dash-section">' +
          '<div class="dash-section-head"><h2>Generátor Podman 6 Quadlet (.container)</h2><p>Sestavte rootless nebo systémovou jednotku vč. SELinux štítků :Z/:z a automatických aktualizací.</p></div>' +
          '<div data-dash-tool-slot="true"></div>' +
        '</section>' +
        '<section id="cont-guide" class="dash-section"><div class="dash-section-head"><h2>Podrobný průvodce Podman 6 &amp; SELinux izolací</h2></div><div data-dash-guide-slot="true" class="guide-deepdive"></div></section>';

      if (global.ALMA_TOOLS && typeof global.ALMA_TOOLS.mountEmbedded === 'function') {
        global.ALMA_TOOLS.mountEmbedded(containerEl.querySelector('[data-dash-tool-slot]'), 'quadlet');
      }
      mountDeepDive(
        containerEl.querySelector('[data-dash-guide-slot]'),
        'kontejnery-podman',
        ['ch7-podman6-vendor', 'ch7-quadlet-systemd', 'ch7-selinux-volumes']
      );
      return;
    }

    if (topicId === 'stack') {
      containerEl.innerHTML =
        renderHero(
          'Webový a databázový stack AlmaLinux 10',
          'Přehled aplikačního stacku v plochých repozitářích: Nginx 1.26, Apache 2.4 + ModSecurity CRS 4.22, Valkey 8.0, PostgreSQL 16 a MariaDB 10.11.',
          [
            { text: 'Valkey 8.0', cls: 'badge-teal' },
            { text: 'Nginx 1.26 & CRS 4.22', cls: 'badge-navy' },
            { text: 'PostgreSQL 16 & Python 3.12', cls: 'badge-navy' }
          ],
          [
            { id: 'stack-live', label: 'Živý přehled stacku' },
            { id: 'stack-guide', label: 'Ukázky a průvodce' }
          ]
        ) +
        '<section id="stack-live" class="dash-section"><div data-dash-live="true">' + (st ? renderStackLive(st) : '') + '</div></section>' +
        '<section id="stack-guide" class="dash-section"><div class="dash-section-head"><h2>Konfigurace, ukázky a rozdíly oproti RHEL 9</h2></div><div data-dash-guide-slot="true" class="guide-deepdive"></div></section>';

      mountDeepDive(
        containerEl.querySelector('[data-dash-guide-slot]'),
        'web-db-stack',
        ['ch8-stack-prehled', 'ch8-nginx-httpd-waf', 'ch8-valkey8', 'ch8-db-runtimes']
      );
    }
  }

  function refreshLiveWidgets(topicId, containerEl) {
    if (!containerEl) return;
    var liveSlot = containerEl.querySelector('[data-dash-live="true"]');
    if (!liveSlot) return;
    var st = getTermState();
    var prog = getTermProgress();
    if (!st) return;

    if (topicId === 'overview') liveSlot.innerHTML = renderOverviewLive(st, prog);
    else if (topicId === 'firewall') liveSlot.innerHTML = renderFirewallLive(st);
    else if (topicId === 'network') liveSlot.innerHTML = renderNetworkLive(st);
    else if (topicId === 'security') liveSlot.innerHTML = renderSecurityLive(st);
    else if (topicId === 'packages') liveSlot.innerHTML = renderPackagesLive(st);
    else if (topicId === 'services') liveSlot.innerHTML = renderServicesLive(st);
    else if (topicId === 'containers') liveSlot.innerHTML = renderContainersLive(st);
    else if (topicId === 'stack') liveSlot.innerHTML = renderStackLive(st);
  }

  function bindDashboardEvents(containerEl, getActiveTopic) {
    if (!containerEl || (containerEl.dataset && containerEl.dataset.almaDashBound === '1') || containerEl.__almaDashBound) return;
    if (containerEl.dataset) containerEl.dataset.almaDashBound = '1';
    containerEl.__almaDashBound = true;

    containerEl.addEventListener('click', function (e) {
      var target = e.target;
      if (!target || !target.closest) return;

      var scrollBtn = target.closest('[data-scroll-target]');
      if (scrollBtn) {
        var tid = scrollBtn.getAttribute('data-scroll-target');
        var secEl = document.getElementById(tid);
        if (secEl && typeof secEl.scrollIntoView === 'function') {
          secEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        return;
      }

      var navBtn = target.closest('[data-nav-topic]');
      if (navBtn) {
        navigate(navBtn.getAttribute('data-nav-topic'));
        return;
      }

      var copyBtn = target.closest('[data-dash-copy]');
      if (copyBtn) {
        copyText(copyBtn.getAttribute('data-dash-copy'), copyBtn);
        return;
      }

      var termBtn = target.closest('[data-dash-term]');
      if (termBtn) {
        runInTerminal(termBtn.getAttribute('data-dash-term'));
        return;
      }

      // Tabbed examples
      var exBtn = target.closest('[data-ex-group]');
      if (exBtn) {
        var grp = exBtn.getAttribute('data-ex-group');
        var idx = Number(exBtn.getAttribute('data-ex-idx')) || 0;
        if (grp === 'fw-ex') {
          localState.firewallExampleTab = idx;
          var fwSec = document.getElementById('fw-examples');
          if (fwSec) fwSec.outerHTML = renderFirewallExamplesSection();
        } else if (grp === 'net-ex') {
          localState.networkExampleTab = idx;
          var netSec = document.getElementById('net-examples');
          if (netSec) netSec.outerHTML = renderNetworkExamplesSection();
        }
        return;
      }

      // Firewall live controls
      var fwZoneBtn = target.closest('[data-fw-dash-zone]');
      if (fwZoneBtn) {
        localState.firewallZone = fwZoneBtn.getAttribute('data-fw-dash-zone');
        refreshLiveWidgets('firewall', containerEl);
        return;
      }

      var fwPrevBtn = target.closest('[data-fw-preview]');
      if (fwPrevBtn) {
        localState.firewallPreviewMode = fwPrevBtn.getAttribute('data-fw-preview');
        refreshLiveWidgets('firewall', containerEl);
        return;
      }

      var fwDefaultBtn = target.closest('[data-fw-set-default]');
      if (fwDefaultBtn) {
        var zn = fwDefaultBtn.getAttribute('data-fw-set-default');
        var defCmd = 'sudo firewall-cmd --set-default-zone=' + zn;
        localState.lastFirewallCmd = defCmd;
        localState.lastFirewallOut = runSilent(defCmd).output;
        showToast('Výchozí zóna přepnuta na ' + zn + '.');
        return;
      }

      var fwSvcBtn = target.closest('[data-fw-toggle-svc]');
      if (fwSvcBtn) {
        var svc = fwSvcBtn.getAttribute('data-fw-toggle-svc');
        var st = getTermState();
        var z = st && st.firewall.zones[localState.firewallZone];
        var isPresent = z && z.permanentServices.indexOf(svc) !== -1;
        var op = isPresent ? '--remove-service=' : '--add-service=';
        var cmd = 'sudo firewall-cmd --permanent --zone=' + localState.firewallZone + ' ' + op + svc;
        localState.lastFirewallCmd = cmd;
        localState.lastFirewallOut = runSilent(cmd).output;
        showToast((isPresent ? 'Odebrána služba ' : 'Přidána služba ') + svc + ' (čeká na --reload).');
        return;
      }

      var fwAddPortBtn = target.closest('[data-fw-add-port]');
      if (fwAddPortBtn) {
        var pInput = containerEl.querySelector('#dash-fw-port-input');
        var rawPort = pInput ? String(pInput.value || '').trim() : '8080/tcp';
        if (!/^\d{1,5}(?:-\d{1,5})?\/(tcp|udp)$/i.test(rawPort)) {
          rawPort = /^\d{1,5}(?:-\d{1,5})?$/.test(rawPort) ? rawPort + '/tcp' : '8080/tcp';
        } else {
          rawPort = rawPort.toLowerCase();
        }
        var addPCmd = 'sudo firewall-cmd --permanent --zone=' + localState.firewallZone + ' --add-port=' + rawPort;
        localState.lastFirewallCmd = addPCmd;
        localState.lastFirewallOut = runSilent(addPCmd).output;
        showToast('Přidán port ' + rawPort + ' (aplikujte --reload).');
        return;
      }

      var fwRemPortBtn = target.closest('[data-fw-remove-port]');
      if (fwRemPortBtn) {
        var remPort = fwRemPortBtn.getAttribute('data-fw-remove-port');
        var remPCmd = 'sudo firewall-cmd --permanent --zone=' + localState.firewallZone + ' --remove-port=' + remPort;
        localState.lastFirewallCmd = remPCmd;
        localState.lastFirewallOut = runSilent(remPCmd).output;
        showToast('Odebrán port ' + remPort + '.');
        return;
      }

      var fwRemRichBtn = target.closest('[data-fw-remove-rich]');
      if (fwRemRichBtn) {
        var remRich = fwRemRichBtn.getAttribute('data-fw-remove-rich');
        var remRCmd = "sudo firewall-cmd --permanent --zone=" + localState.firewallZone + " --remove-rich-rule='" + remRich + "'";
        localState.lastFirewallCmd = remRCmd;
        localState.lastFirewallOut = runSilent(remRCmd).output;
        showToast('Rich rule odebráno.');
        return;
      }

      var fwReloadBtn = target.closest('[data-fw-reload]');
      if (fwReloadBtn) {
        var relCmd = 'sudo firewall-cmd --reload';
        localState.lastFirewallCmd = relCmd;
        localState.lastFirewallOut = runSilent(relCmd).output;
        showToast('Firewalld pravidla aplikována (--reload success).');
        return;
      }

      var fwLiveCmdBtn = target.closest('[data-fw-live-cmd]');
      if (fwLiveCmdBtn) {
        var fCmd = fwLiveCmdBtn.getAttribute('data-fw-live-cmd');
        localState.lastFirewallCmd = fCmd;
        localState.lastFirewallOut = runSilent(fCmd).output;
        refreshLiveWidgets('firewall', containerEl);
        return;
      }

      // Network live diagnostics
      var netDiagBtn = target.closest('[data-net-diag]');
      if (netDiagBtn) {
        var nCmd = netDiagBtn.getAttribute('data-net-diag');
        localState.networkDiagCmd = nCmd;
        localState.networkDiagOut = runSilent(nCmd).output;
        refreshLiveWidgets('network', containerEl);
        return;
      }

      // Security live controls & tool switcher
      var secCmdBtn = target.closest('[data-sec-cmd]');
      if (secCmdBtn) {
        var sCmd = secCmdBtn.getAttribute('data-sec-cmd');
        localState.securityDiagCmd = sCmd;
        localState.securityDiagOut = runSilent(sCmd).output;
        showToast('Provedeno: ' + sCmd);
        return;
      }

      var secToolBtn = target.closest('[data-sec-tool]');
      if (secToolBtn) {
        localState.securityToolMode = secToolBtn.getAttribute('data-sec-tool');
        var allSecBtns = containerEl.querySelectorAll('[data-sec-tool]');
        for (var sb = 0; sb < allSecBtns.length; sb++) {
          allSecBtns[sb].classList.toggle('is-active', allSecBtns[sb].getAttribute('data-sec-tool') === localState.securityToolMode);
        }
        if (global.ALMA_TOOLS && typeof global.ALMA_TOOLS.mountEmbedded === 'function') {
          global.ALMA_TOOLS.mountEmbedded(
            containerEl.querySelector('[data-dash-tool-slot]'),
            localState.securityToolMode,
            localState.securityToolMode === 'network-ssh' ? { focusSection: 'ssh' } : {}
          );
        }
        return;
      }

      // Packages & Btrfs live controls
      var pkgRepoBtn = target.closest('[data-pkg-repo]');
      if (pkgRepoBtn) {
        var rid = pkgRepoBtn.getAttribute('data-pkg-repo');
        var stP = getTermState();
        var repo = stP && stP.repos[rid];
        var pCmd = '';
        if (rid === 'epel') {
          if (repo && repo.enabled) {
            pCmd = 'sudo dnf config-manager --set-disabled epel';
          } else {
            pCmd = 'sudo dnf install -y epel-release';
          }
        } else {
          pCmd = 'sudo dnf config-manager ' + (repo && repo.enabled ? '--set-disabled ' : '--set-enabled ') + rid;
        }
        localState.packagesDiagCmd = pCmd;
        localState.packagesDiagOut = runSilent(pCmd).output;
        showToast('Repozitář ' + rid + ' aktualizován.');
        return;
      }

      var pkgInstBtn = target.closest('[data-pkg-install]');
      if (pkgInstBtn) {
        var pn = pkgInstBtn.getAttribute('data-pkg-install');
        var iCmd = 'sudo dnf install -y ' + pn;
        localState.packagesDiagCmd = iCmd;
        localState.packagesDiagOut = runSilent(iCmd).output;
        showToast('Balíček ' + pn + ' nainstalován přes DNF 4.');
        return;
      }

      var pkgCmdBtn = target.closest('[data-pkg-cmd]');
      if (pkgCmdBtn) {
        var pkCmd = pkgCmdBtn.getAttribute('data-pkg-cmd');
        localState.packagesDiagCmd = pkCmd;
        localState.packagesDiagOut = runSilent(pkCmd).output;
        refreshLiveWidgets('packages', containerEl);
        return;
      }

      var pkgTabBtn = target.closest('[data-pkg-guide-tab]');
      if (pkgTabBtn) {
        localState.packagesGuideTab = pkgTabBtn.getAttribute('data-pkg-guide-tab');
        var allPkgBtns = containerEl.querySelectorAll('[data-pkg-guide-tab]');
        for (var pb = 0; pb < allPkgBtns.length; pb++) {
          allPkgBtns[pb].classList.toggle('is-active', allPkgBtns[pb].getAttribute('data-pkg-guide-tab') === localState.packagesGuideTab);
        }
        mountDeepDive(containerEl.querySelector('[data-dash-guide-slot]'), localState.packagesGuideTab, null);
        return;
      }

      // Services live controls
      var svcInstallBtn = target.closest('[data-svc-install]');
      if (svcInstallBtn) {
        var spkg = svcInstallBtn.getAttribute('data-svc-install');
        var sInstCmd = 'sudo dnf install -y ' + spkg;
        localState.servicesLogCmd = sInstCmd;
        localState.servicesLogOut = runSilent(sInstCmd).output;
        showToast('Nainstalováno: ' + spkg);
        return;
      }

      var svcActBtn = target.closest('[data-svc-act]');
      if (svcActBtn) {
        var act = svcActBtn.getAttribute('data-svc-act');
        var sName = svcActBtn.getAttribute('data-svc-name');
        var sCmdRun = act === 'log'
          ? 'journalctl -u ' + sName + ' --no-pager'
          : 'sudo systemctl ' + act + ' ' + sName;
        localState.servicesLogCmd = sCmdRun;
        var resSvc = runSilent(sCmdRun);
        localState.servicesLogOut = resSvc.output || ('Jednotka ' + sName + ': příkaz `' + act + '` úspěšně proveden.');
        if (act !== 'log') showToast(sName + ': ' + act);
        else refreshLiveWidgets('services', containerEl);
        return;
      }

      var svcGlobalBtn = target.closest('[data-svc-global]');
      if (svcGlobalBtn) {
        var gCmd = svcGlobalBtn.getAttribute('data-svc-global');
        localState.servicesLogCmd = gCmd;
        localState.servicesLogOut = runSilent(gCmd).output;
        refreshLiveWidgets('services', containerEl);
        return;
      }

      // Containers live controls
      var podBtn = target.closest('[data-podman-cmd]');
      if (podBtn) {
        var podCmd = podBtn.getAttribute('data-podman-cmd');
        var resPod = runSilent(podCmd);
        showToast('Provedeno: ' + podCmd);
        if (resPod && resPod.output && getActiveTopic() === 'containers') {
          var liveSlot = containerEl.querySelector('[data-dash-live="true"]');
          if (liveSlot) {
            var oldBox = liveSlot.querySelector('.live-diag-box');
            if (oldBox) oldBox.remove();
            liveSlot.insertAdjacentHTML('beforeend', renderDiagOutputBox(podCmd, resPod.output, 'Výstup Podman 6.1'));
          }
        }
        return;
      }

      // Stack live controls
      var stackInstBtn = target.closest('[data-stack-install]');
      if (stackInstBtn) {
        var stPkg = stackInstBtn.getAttribute('data-stack-install');
        var stSvc = stackInstBtn.getAttribute('data-stack-svc');
        var stCmd = 'sudo dnf install -y ' + stPkg + ' && sudo systemctl enable --now ' + stSvc;
        localState.stackDiagCmd = stCmd;
        localState.stackDiagOut = runSilent(stCmd).output;
        showToast(stPkg + ' nainstalováno a spuštěno.');
        return;
      }

      var stackCmdBtn = target.closest('[data-stack-cmd]');
      if (stackCmdBtn) {
        var scCmd = stackCmdBtn.getAttribute('data-stack-cmd');
        localState.stackDiagCmd = scCmd;
        localState.stackDiagOut = runSilent(scCmd).output;
        refreshLiveWidgets('stack', containerEl);
      }
    });
  }

  var currentTopicRef = 'overview';

  function render(topicId, containerEl) {
    if (!containerEl) return;
    var valid = TOPICS.some(function (t) { return t.id === topicId; });
    currentTopicRef = valid ? topicId : 'overview';
    bindDashboardEvents(containerEl, function () { return currentTopicRef; });
    renderTopicBody(currentTopicRef, containerEl);
  }

  global.ALMA_DASHBOARDS = {
    TOPICS: TOPICS,
    render: render,
    refreshLive: refreshLiveWidgets
  };
})(window);
