(function (global) {
  'use strict';

  var VALID_TOOLS = ['firewalld', 'quadlet', 'network-ssh', 'selinux-wizard'];

  var rootContainer = null;
  var activeTool = 'firewalld';
  var pendingToolId = null;
  var embeddedMode = false;
  var embeddedOptions = {};

  var QUADLET_PRESETS = {
    nginx: {
      label: 'Nginx 1.26',
      name: 'web-nginx',
      image: 'docker.io/library/nginx:1.26-alpine',
      ports: '8080:80',
      volumeHost: '%h/www',
      volumeContainer: '/usr/share/nginx/html',
      selinuxLabel: 'Z',
      autoUpdate: true,
      env: 'TZ=Europe/Prague\nNGINX_ENTRYPOINT_QUIET_LOGS=1',
      description: 'Nginx 1.26 reverzní proxy / webový server'
    },
    valkey: {
      label: 'Valkey 8',
      name: 'cache-valkey',
      image: 'docker.io/valkey/valkey:8.0-alpine',
      ports: '6379:6379',
      volumeHost: '%h/valkey-data',
      volumeContainer: '/data',
      selinuxLabel: 'Z',
      autoUpdate: true,
      env: 'TZ=Europe/Prague',
      description: 'Valkey 8.0 in-memory úložiště (náhrada Redisu v EL10)'
    },
    postgres: {
      label: 'PostgreSQL 16',
      name: 'db-postgres',
      image: 'docker.io/library/postgres:16-alpine',
      ports: '5432:5432',
      volumeHost: '%h/pgdata',
      volumeContainer: '/var/lib/postgresql/data',
      selinuxLabel: 'Z',
      autoUpdate: true,
      env: 'POSTGRES_DB=appdb\nPOSTGRES_USER=appuser\nPOSTGRES_PASSWORD=ZmenTotoHeslo10!',
      description: 'PostgreSQL 16 relační databáze s persistentním svazkem'
    },
    custom: {
      label: 'Vlastní obraz',
      name: 'moje-aplikace',
      image: 'quay.io/almalinuxorg/10-base:10.3',
      ports: '9000:9000',
      volumeHost: '/srv/app/data',
      volumeContainer: '/app/data',
      selinuxLabel: 'Z',
      autoUpdate: true,
      env: 'APP_ENV=production\nTZ=Europe/Prague',
      description: 'Vlastní kontejnerová služba na bázi AlmaLinux 10'
    }
  };

  var state = {
    firewalld: {
      zone: 'public',
      services: {
        ssh: true,
        http: false,
        https: true,
        cockpit: false,
        postgresql: false,
        valkey: false
      },
      useCustomPort: true,
      customPort: '8080',
      customProto: 'tcp',
      useRichRule: false,
      richIp: '10.20.30.0/24',
      richTargetType: 'service',
      richService: 'ssh',
      richPort: '5432/tcp',
      richAction: 'accept',
      iface: '',
      permanent: true
    },
    quadlet: {
      preset: 'nginx',
      mode: 'rootless',
      name: QUADLET_PRESETS.nginx.name,
      image: QUADLET_PRESETS.nginx.image,
      ports: QUADLET_PRESETS.nginx.ports,
      volumeHost: QUADLET_PRESETS.nginx.volumeHost,
      volumeContainer: QUADLET_PRESETS.nginx.volumeContainer,
      selinuxLabel: QUADLET_PRESETS.nginx.selinuxLabel,
      autoUpdate: true,
      env: QUADLET_PRESETS.nginx.env,
      description: QUADLET_PRESETS.nginx.description
    },
    networkSsh: {
      iface: 'ens192',
      conName: 'prod-ens192',
      conNameManual: false,
      ipv4Method: 'manual',
      ipAddr: '192.168.10.50/24',
      gateway: '192.168.10.1',
      dns: '1.1.1.1,9.9.9.9',
      sshPort: '22',
      permitRootNo: true,
      passwordAuthNo: true,
      pqcKex: true,
      allowUsers: 'admin'
    },
    selinux: {
      scenario: 'port',
      portType: 'http_port_t',
      portNum: '8088',
      portProto: 'tcp',
      webrootPath: '/srv/www',
      webrootRw: false,
      mountHost: '/srv/app/data',
      mountContainer: '/data',
      mountLabel: 'Z',
      auditWindow: 'recent',
      auditService: 'nginx',
      permissiveTarget: '0',
      permissiveDomain: ''
    }
  };

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function sanitizeShellToken(val, fallback) {
    var cleaned = String(val == null ? '' : val)
      .replace(/[\r\n\t`$;|&<>\\'"()]/g, '')
      .trim();
    return cleaned || (fallback || '');
  }

  function sanitizePortSpec(val, fallback) {
    var s = String(val == null ? '' : val).trim();
    if (/^\d{1,5}(-\d{1,5})?$/.test(s)) {
      return s;
    }
    return fallback || '8080';
  }

  function sanitizeIpCidr(val, fallback) {
    var s = String(val == null ? '' : val).trim();
    if (/^[0-9a-fA-F.:/]+$/.test(s)) {
      return s;
    }
    return fallback || '10.20.30.0/24';
  }

  function highlightLine(line) {
    if (!line) return '';
    var trimmed = line.trim();
    if (trimmed.charAt(0) === '#') {
      return '<span class="tok-comment">' + escapeHtml(line) + '</span>';
    }
    if (trimmed.charAt(0) === '[' && trimmed.charAt(trimmed.length - 1) === ']') {
      return '<span class="tok-key">' + escapeHtml(line) + '</span>';
    }
    // Key=Value INI lines
    var iniMatch = line.match(/^([A-Za-z0-9_.-]+)(=)(.*)$/);
    if (iniMatch) {
      return '<span class="tok-key">' + escapeHtml(iniMatch[1]) + '</span>' +
        escapeHtml(iniMatch[2]) +
        '<span class="tok-str">' + escapeHtml(iniMatch[3]) + '</span>';
    }
    // Tokenize shell/config words safely without altering escaped characters
    var parts = line.split(/(\s+)/);
    var seenCmd = false;
    var out = [];
    for (var i = 0; i < parts.length; i++) {
      var part = parts[i];
      if (!part) continue;
      if (/^\s+$/.test(part)) {
        out.push(part);
        continue;
      }
      if (!seenCmd) {
        if (part === 'sudo') {
          out.push('<span class="tok-cmd">' + escapeHtml(part) + '</span>');
        } else {
          seenCmd = true;
          out.push('<span class="tok-cmd">' + escapeHtml(part) + '</span>');
        }
        continue;
      }
      if (part === '&&' || part === '||' || part === '|' || part === ';') {
        seenCmd = false;
        out.push('<span class="tok-var">' + escapeHtml(part) + '</span>');
      } else if (part.charAt(0) === '-') {
        out.push('<span class="tok-flag">' + escapeHtml(part) + '</span>');
      } else if (part.charAt(0) === '/' || part.indexOf('~/') === 0 || part.indexOf('%h/') === 0) {
        out.push('<span class="tok-path">' + escapeHtml(part) + '</span>');
      } else if (part.charAt(0) === '$' || part.indexOf('=') > 0) {
        var eqIdx = part.indexOf('=');
        if (eqIdx > 0 && part.charAt(0) !== '-') {
          out.push(
            '<span class="tok-key">' + escapeHtml(part.slice(0, eqIdx + 1)) + '</span>' +
            '<span class="tok-str">' + escapeHtml(part.slice(eqIdx + 1)) + '</span>'
          );
        } else {
          out.push('<span class="tok-var">' + escapeHtml(part) + '</span>');
        }
      } else if (part.charAt(0) === '\'' || part.charAt(0) === '"') {
        out.push('<span class="tok-str">' + escapeHtml(part) + '</span>');
      } else {
        out.push(escapeHtml(part));
      }
    }
    return out.join('');
  }

  function highlightCode(code) {
    var lines = String(code || '').split('\n');
    var result = [];
    for (var i = 0; i < lines.length; i++) {
      result.push(highlightLine(lines[i]));
    }
    return result.join('\n');
  }

  function copyText(text, btnEl) {
    if (global.ALMA_APP && typeof global.ALMA_APP.copyText === 'function') {
      global.ALMA_APP.copyText(text, btnEl);
      return;
    }
    var doneFeedback = function () {
      if (!btnEl) return;
      var orig = btnEl.getAttribute('data-orig-label') || btnEl.textContent;
      btnEl.setAttribute('data-orig-label', orig);
      btnEl.textContent = 'Zkopírováno';
      setTimeout(function () {
        btnEl.textContent = orig;
      }, 1500);
    };
    if (global.navigator && global.navigator.clipboard && typeof global.navigator.clipboard.writeText === 'function') {
      global.navigator.clipboard.writeText(text).then(doneFeedback, function () {
        fallbackCopy(text);
        doneFeedback();
      });
    } else {
      fallbackCopy(text);
      doneFeedback();
    }
  }

  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    } catch (e) {
      // ignore clipboard fallback failure
    }
  }

  function runInTerminal(cmd) {
    if (!cmd) return;
    if (global.ALMA_APP && typeof global.ALMA_APP.runInTerminal === 'function') {
      global.ALMA_APP.runInTerminal(cmd);
      return;
    }
    if (global.ALMA_TERMINAL && typeof global.ALMA_TERMINAL.runCommand === 'function') {
      global.ALMA_TERMINAL.runCommand(cmd, { focus: true });
    }
  }

  // =========================================================================
  // 1) FIREWALLD GENERATOR
  // =========================================================================
  function buildFirewalldOutput() {
    var fw = state.firewalld;
    var zone = sanitizeShellToken(fw.zone, 'public');
    var permFlag = fw.permanent ? ' --permanent' : '';
    var zoneFlag = ' --zone=' + zone;

    var selectedServices = [];
    var serviceOrder = ['ssh', 'http', 'https', 'cockpit', 'postgresql', 'valkey'];
    for (var i = 0; i < serviceOrder.length; i++) {
      if (fw.services[serviceOrder[i]]) {
        selectedServices.push(serviceOrder[i]);
      }
    }

    var lines = [];
    var termParts = [];
    var explanations = [];

    lines.push('# Konfigurace Firewalld (nftables backend v AlmaLinux 10.3)');

    var addFlags = [];
    for (var s = 0; s < selectedServices.length; s++) {
      var svc = selectedServices[s];
      lines.push('sudo firewall-cmd' + permFlag + zoneFlag + ' --add-service=' + svc);
      addFlags.push('--add-service=' + svc);
    }

    if (fw.useCustomPort && fw.customPort.trim() !== '') {
      var cleanPort = sanitizePortSpec(fw.customPort, '8080');
      var proto = fw.customProto === 'udp' ? 'udp' : 'tcp';
      lines.push('sudo firewall-cmd' + permFlag + zoneFlag + ' --add-port=' + cleanPort + '/' + proto);
      addFlags.push('--add-port=' + cleanPort + '/' + proto);
      explanations.push(
        '<strong>Vlastní port <code>' + escapeHtml(cleanPort + '/' + proto) + '</code></strong>: ' +
        'Otevře přímo daný port/rozsah a protokol v zóně <code>' + escapeHtml(zone) + '</code>.'
      );
    }

    if (addFlags.length > 0) {
      termParts.push('sudo firewall-cmd' + permFlag + zoneFlag + ' ' + addFlags.join(' '));
    }

    if (fw.useRichRule) {
      var srcIp = sanitizeIpCidr(fw.richIp, '10.20.30.0/24');
      var action = ['accept', 'reject', 'drop'].indexOf(fw.richAction) !== -1 ? fw.richAction : 'accept';
      var targetClause = '';
      var targetDesc = '';
      if (fw.richTargetType === 'port') {
        var rp = sanitizeShellToken(fw.richPort, '5432/tcp');
        var rpParts = rp.split('/');
        var rPortNum = sanitizePortSpec(rpParts[0], '5432');
        var rProto = rpParts[1] === 'udp' ? 'udp' : 'tcp';
        targetClause = 'port port="' + rPortNum + '" protocol="' + rProto + '"';
        targetDesc = 'port ' + rPortNum + '/' + rProto;
      } else {
        var rSvc = sanitizeShellToken(fw.richService, 'ssh');
        targetClause = 'service name="' + rSvc + '"';
        targetDesc = 'službu ' + rSvc;
      }
      var richExpr = 'rule family="ipv4" source address="' + srcIp + '" ' + targetClause + ' ' + action;
      var richCmd = "sudo firewall-cmd" + permFlag + zoneFlag + " --add-rich-rule='" + richExpr + "'";
      lines.push(richCmd);
      termParts.push(richCmd);
      explanations.push(
        '<strong>Rich Rule pro <code>' + escapeHtml(srcIp) + '</code></strong>: ' +
        'Aplikuje akci <code>' + escapeHtml(action) + '</code> pouze pro provoz ze zdrojové IP/podsítě na ' + escapeHtml(targetDesc) +
        ' bez globálního otevření portu.'
      );
    }

    if (fw.iface) {
      var cleanIface = sanitizeShellToken(fw.iface, 'ens192');
      var ifaceCmd = 'sudo firewall-cmd' + permFlag + zoneFlag + ' --change-interface=' + cleanIface;
      lines.push(ifaceCmd);
      termParts.push(ifaceCmd);
      explanations.push(
        '<strong>Rozhraní <code>' + escapeHtml(cleanIface) + '</code></strong>: ' +
        'Přiřadí síťovou kartu do zóny <code>' + escapeHtml(zone) + '</code> (spolupracuje s NetworkManagerem).'
      );
    }

    if (lines.length === 1) {
      lines.push('# Vyberte alespoň jednu službu, port, rich rule nebo rozhraní.');
    }

    if (fw.permanent) {
      lines.push('sudo firewall-cmd --reload');
      if (termParts.length > 0) {
        termParts.push('sudo firewall-cmd --reload');
      } else {
        termParts.push('sudo firewall-cmd --reload');
      }
      explanations.unshift(
        '<strong><code>--permanent</code> + <code>--reload</code></strong>: ' +
        'Parametr <code>--permanent</code> zapíše pravidla do XML souborů v <code>/etc/firewalld/zones/</code> (přežijí restart). ' +
        'Bez následného <code>--reload</code> by se však neprojevila v aktivní runtime konfiguraci.'
      );
    } else {
      explanations.unshift(
        '<strong>Pouze runtime režim (bez <code>--permanent</code>)</strong>: ' +
        'Pravidla platí okamžitě, ale po restartu serveru nebo <code>firewall-cmd --reload</code> zmizí — vhodné pro bezpečné testování.'
      );
    }

    lines.push('sudo firewall-cmd' + zoneFlag + ' --list-all');

    if (selectedServices.length > 0) {
      var svcPortMap = {
        ssh: '22/tcp',
        http: '80/tcp',
        https: '443/tcp',
        cockpit: '9090/tcp',
        postgresql: '5432/tcp',
        valkey: '6379/tcp (v XML případně definice valkey/redis)'
      };
      var descItems = [];
      for (var j = 0; j < selectedServices.length; j++) {
        var sv = selectedServices[j];
        descItems.push('<code>' + escapeHtml(sv) + '</code> (' + escapeHtml(svcPortMap[sv] || '') + ')');
      }
      explanations.push(
        '<strong>Povolené služby</strong>: ' + descItems.join(', ') + ' v zóně <code>' + escapeHtml(zone) + '</code>.'
      );
    }

    explanations.push(
      '<strong>Ověření (<code>--list-all</code>)</strong>: Vypíše aktivní rozhraní, povolené služby, porty i rich rules v zóně <code>' +
      escapeHtml(zone) + '</code> nad jádrovým backendem <code>nftables</code>.'
    );

    var terminalCmd = termParts.join(' && ');
    if (!terminalCmd) {
      terminalCmd = 'sudo firewall-cmd' + zoneFlag + ' --list-all';
    }

    return {
      code: lines.join('\n'),
      terminalCmd: terminalCmd,
      explanations: explanations
    };
  }

  function renderFirewalldForm() {
    var fw = state.firewalld;
    var services = [
      { id: 'ssh', label: 'ssh (22)' },
      { id: 'http', label: 'http (80)' },
      { id: 'https', label: 'https (443)' },
      { id: 'cockpit', label: 'cockpit (9090)' },
      { id: 'postgresql', label: 'postgresql (5432)' },
      { id: 'valkey', label: 'valkey (6379)' }
    ];

    var chipsHtml = '';
    for (var i = 0; i < services.length; i++) {
      var s = services[i];
      var activeCls = fw.services[s.id] ? ' is-active' : '';
      chipsHtml += '<button type="button" class="chip-toggle' + activeCls + '" data-fw-service="' + s.id + '">' +
        escapeHtml(s.label) + '</button>';
    }

    return '' +
      '<div class="form-group">' +
        '<label class="form-label" for="fw-zone">Cílová zóna Firewalld</label>' +
        '<select id="fw-zone" class="form-select" data-fw-field="zone">' +
          '<option value="public"' + (fw.zone === 'public' ? ' selected' : '') + '>public — Výchozí veřejná zóna</option>' +
          '<option value="internal"' + (fw.zone === 'internal' ? ' selected' : '') + '>internal — Důvěryhodná interní síť</option>' +
          '<option value="dmz"' + (fw.zone === 'dmz' ? ' selected' : '') + '>dmz — Demilitarizovaná zóna</option>' +
          '<option value="trusted"' + (fw.zone === 'trusted' ? ' selected' : '') + '>trusted — Důvěryhodná (povolí veškerý provoz)</option>' +
        '</select>' +
      '</div>' +
      '<div class="form-group">' +
        '<span class="form-label">Systémové služby</span>' +
        '<div class="chip-group">' + chipsHtml + '</div>' +
      '</div>' +
      '<div class="form-group">' +
        '<label class="form-check">' +
          '<input type="checkbox" data-fw-check="useCustomPort"' + (fw.useCustomPort ? ' checked' : '') + ' />' +
          '<span>Otevřít vlastní port / rozsah</span>' +
        '</label>' +
        '<div style="display:flex;gap:8px;margin-top:8px;">' +
          '<input type="text" class="form-control" data-fw-field="customPort" value="' + escapeHtml(fw.customPort) + '" placeholder="např. 8080 nebo 8000-8010" aria-label="Číslo vlastního portu" />' +
          '<select class="form-select" style="max-width:110px;" data-fw-field="customProto" aria-label="Protokol">' +
            '<option value="tcp"' + (fw.customProto === 'tcp' ? ' selected' : '') + '>TCP</option>' +
            '<option value="udp"' + (fw.customProto === 'udp' ? ' selected' : '') + '>UDP</option>' +
          '</select>' +
        '</div>' +
      '</div>' +
      '<div class="form-group">' +
        '<label class="form-check">' +
          '<input type="checkbox" data-fw-check="useRichRule"' + (fw.useRichRule ? ' checked' : '') + ' />' +
          '<span>Rich Rule (omezení podle zdrojové IP / podsítě)</span>' +
        '</label>' +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px;">' +
          '<input type="text" class="form-control" data-fw-field="richIp" value="' + escapeHtml(fw.richIp) + '" placeholder="10.20.30.0/24" aria-label="Zdrojová IP nebo CIDR" />' +
          '<select class="form-select" data-fw-field="richAction" aria-label="Akce Rich Rule">' +
            '<option value="accept"' + (fw.richAction === 'accept' ? ' selected' : '') + '>accept (povolit)</option>' +
            '<option value="reject"' + (fw.richAction === 'reject' ? ' selected' : '') + '>reject (odmítnout)</option>' +
            '<option value="drop"' + (fw.richAction === 'drop' ? ' selected' : '') + '>drop (zahodit)</option>' +
          '</select>' +
        '</div>' +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px;">' +
          '<select class="form-select" data-fw-field="richTargetType" aria-label="Typ cíle Rich Rule">' +
            '<option value="service"' + (fw.richTargetType === 'service' ? ' selected' : '') + '>Služba</option>' +
            '<option value="port"' + (fw.richTargetType === 'port' ? ' selected' : '') + '>Port/Protokol</option>' +
          '</select>' +
          (fw.richTargetType === 'port'
            ? '<input type="text" class="form-control" data-fw-field="richPort" value="' + escapeHtml(fw.richPort) + '" placeholder="5432/tcp" aria-label="Port pro Rich Rule" />'
            : '<select class="form-select" data-fw-field="richService" aria-label="Služba pro Rich Rule">' +
                '<option value="ssh"' + (fw.richService === 'ssh' ? ' selected' : '') + '>ssh</option>' +
                '<option value="cockpit"' + (fw.richService === 'cockpit' ? ' selected' : '') + '>cockpit</option>' +
                '<option value="postgresql"' + (fw.richService === 'postgresql' ? ' selected' : '') + '>postgresql</option>' +
                '<option value="valkey"' + (fw.richService === 'valkey' ? ' selected' : '') + '>valkey</option>' +
                '<option value="http"' + (fw.richService === 'http' ? ' selected' : '') + '>http</option>' +
                '<option value="https"' + (fw.richService === 'https' ? ' selected' : '') + '>https</option>' +
              '</select>') +
        '</div>' +
      '</div>' +
      '<div class="form-group">' +
        '<label class="form-label" for="fw-iface">Přiřadit síťové rozhraní (volitelné)</label>' +
        '<select id="fw-iface" class="form-select" data-fw-field="iface">' +
          '<option value=""' + (fw.iface === '' ? ' selected' : '') + '>Neměnit přiřazení rozhraní</option>' +
          '<option value="ens192"' + (fw.iface === 'ens192' ? ' selected' : '') + '>ens192</option>' +
          '<option value="enp1s0"' + (fw.iface === 'enp1s0' ? ' selected' : '') + '>enp1s0</option>' +
          '<option value="eth0"' + (fw.iface === 'eth0' ? ' selected' : '') + '>eth0</option>' +
          '<option value="wg0"' + (fw.iface === 'wg0' ? ' selected' : '') + '>wg0 (WireGuard)</option>' +
        '</select>' +
      '</div>' +
      '<div class="form-group">' +
        '<label class="form-check">' +
          '<input type="checkbox" data-fw-check="permanent"' + (fw.permanent ? ' checked' : '') + ' />' +
          '<span>Trvalá změna (<code>--permanent</code>) + okamžitý <code>--reload</code></span>' +
        '</label>' +
      '</div>';
  }

  function applyFirewalldToLiveState() {
    var fw = state.firewalld;
    var zone = sanitizeShellToken(fw.zone, 'public');
    var out = buildFirewalldOutput();
    if (!global.ALMA_TERMINAL || typeof global.ALMA_TERMINAL.runCommand !== 'function') return;
    global.ALMA_TERMINAL.runCommand(out.terminalCmd, { silent: true, focus: false });
    if (global.ALMA_APP && typeof global.ALMA_APP.showToast === 'function') {
      global.ALMA_APP.showToast('Pravidla Firewalld (' + zone + ') aplikována do živého stavu.');
    }
  }

  function renderFirewalldOutput() {
    var out = buildFirewalldOutput();
    var explainHtml = '';
    for (var i = 0; i < out.explanations.length; i++) {
      explainHtml += '<li>' + out.explanations[i] + '</li>';
    }
    return '' +
      '<div class="output-block code-card">' +
        '<div class="code-header">' +
          '<span class="code-title">Vygenerované příkazy Firewalld</span>' +
          '<div class="code-actions">' +
            '<button type="button" class="btn btn-sm btn-teal" data-apply-fw="1">Aplikovat do živého dashboardu</button>' +
            '<button type="button" class="btn btn-sm btn-secondary" data-copy-target="fw-main">Kopírovat</button>' +
            '<button type="button" class="btn btn-sm btn-primary" data-run-target="fw-term">Spustit v terminálu</button>' +
          '</div>' +
        '</div>' +
        '<pre class="output-pre" style="border:none;border-radius:0;"><code>' + highlightCode(out.code) + '</code></pre>' +
      '</div>' +
      '<div class="output-block code-card">' +
        '<div class="code-header">' +
          '<span class="code-title">Jednořádkový příkaz pro rychlé nasazení</span>' +
          '<div class="code-actions">' +
            '<button type="button" class="btn btn-sm btn-secondary" data-copy-target="fw-term">Kopírovat</button>' +
          '</div>' +
        '</div>' +
        '<pre class="output-pre" style="border:none;border-radius:0;"><code>' + highlightCode(out.terminalCmd) + '</code></pre>' +
      '</div>' +
      '<div class="callout callout-info">' +
        '<div class="callout-title">Co příkazy dělají</div>' +
        '<ul class="explain-list">' + explainHtml + '</ul>' +
      '</div>';
  }

  // =========================================================================
  // 2) PODMAN 6 QUADLET GENERATOR
  // =========================================================================
  function buildQuadletOutput() {
    var q = state.quadlet;
    var unitName = sanitizeShellToken(q.name, 'web-nginx').replace(/[^a-zA-Z0-9_.-]/g, '-');
    var image = sanitizeShellToken(q.image, 'docker.io/library/nginx:1.26-alpine');
    var ports = sanitizeShellToken(q.ports, '');
    var volHost = sanitizeShellToken(q.volumeHost, '');
    var volCont = sanitizeShellToken(q.volumeContainer, '');
    var desc = String(q.description || unitName).replace(/[\r\n]/g, ' ').trim();
    var isRootless = q.mode !== 'system';

    var unitPath = isRootless
      ? '~/.config/containers/systemd/' + unitName + '.container'
      : '/etc/containers/systemd/' + unitName + '.container';

    var unitLines = [];
    unitLines.push('# ' + unitPath);
    unitLines.push('[Unit]');
    unitLines.push('Description=' + desc);
    unitLines.push('After=network-online.target');
    unitLines.push('');
    unitLines.push('[Container]');
    unitLines.push('Image=' + image);
    unitLines.push('ContainerName=' + unitName);
    if (ports) {
      var portList = ports.split(',');
      for (var p = 0; p < portList.length; p++) {
        var pt = portList[p].trim();
        if (pt) unitLines.push('PublishPort=' + pt);
      }
    }
    if (volHost && volCont) {
      var seSuffix = q.selinuxLabel === 'Z' ? ':Z' : (q.selinuxLabel === 'z' ? ':z' : '');
      unitLines.push('Volume=' + volHost + ':' + volCont + seSuffix);
    }
    if (q.env) {
      var envLines = String(q.env).split('\n');
      for (var e = 0; e < envLines.length; e++) {
        var ev = envLines[e].trim();
        if (ev && ev.indexOf('=') > 0) {
          unitLines.push('Environment=' + ev);
        }
      }
    }
    if (q.autoUpdate) {
      unitLines.push('AutoUpdate=registry');
    }
    unitLines.push('');
    unitLines.push('[Service]');
    unitLines.push('Restart=always');
    unitLines.push('TimeoutStartSec=300');
    unitLines.push('');
    unitLines.push('[Install]');
    unitLines.push('WantedBy=' + (isRootless ? 'default.target' : 'multi-user.target'));

    var cmdLines = [];
    var terminalCmd = '';
    if (isRootless) {
      cmdLines.push('# 1. Vytvoření adresáře a uložení Quadlet jednotky (rootless)');
      cmdLines.push('mkdir -p ~/.config/containers/systemd');
      cmdLines.push('# Uložte obsah výše do ' + unitPath);
      cmdLines.push('');
      cmdLines.push('# 2. Přegenerování systemd jednotek a spuštění');
      cmdLines.push('systemctl --user daemon-reload');
      cmdLines.push('systemctl --user enable --now ' + unitName + '.service');
      cmdLines.push('');
      cmdLines.push('# 3. Zachování běhu rootless kontejnerů i po odhlášení uživatele');
      cmdLines.push('sudo loginctl enable-linger $USER');
      cmdLines.push('systemctl --user status ' + unitName + '.service');
      cmdLines.push('podman ps');
      terminalCmd = 'systemctl --user daemon-reload && systemctl --user enable --now ' + unitName + '.service && podman ps';
    } else {
      cmdLines.push('# 1. Uložte obsah výše do ' + unitPath);
      cmdLines.push('sudo systemctl daemon-reload');
      cmdLines.push('sudo systemctl enable --now ' + unitName + '.service');
      cmdLines.push('sudo systemctl status ' + unitName + '.service');
      cmdLines.push('sudo podman ps');
      terminalCmd = 'sudo systemctl daemon-reload && sudo systemctl enable --now ' + unitName + '.service && podman ps';
    }

    var hostPortNum = ports ? parseInt(ports.split(':')[0], 10) : NaN;
    var portWarning = isRootless && !isNaN(hostPortNum) && hostPortNum < 1024;

    return {
      unitPath: unitPath,
      unitFile: unitLines.join('\n'),
      commands: cmdLines.join('\n'),
      terminalCmd: terminalCmd,
      portWarning: portWarning,
      isRootless: isRootless,
      unitName: unitName
    };
  }

  function renderQuadletForm() {
    var q = state.quadlet;
    var presetKeys = ['nginx', 'valkey', 'postgres', 'custom'];
    var presetBtns = '';
    for (var i = 0; i < presetKeys.length; i++) {
      var k = presetKeys[i];
      var cls = q.preset === k ? ' is-active' : '';
      presetBtns += '<button type="button" class="chip-toggle' + cls + '" data-quad-preset="' + k + '">' +
        escapeHtml(QUADLET_PRESETS[k].label) + '</button>';
    }

    return '' +
      '<div class="form-group">' +
        '<span class="form-label">Preset služby</span>' +
        '<div class="chip-group">' + presetBtns + '</div>' +
      '</div>' +
      '<div class="form-group">' +
        '<span class="form-label">Režim běhu Quadlet</span>' +
        '<div class="chip-group">' +
          '<button type="button" class="chip-toggle' + (q.mode === 'rootless' ? ' is-active' : '') + '" data-quad-mode="rootless">Rootless (~/.config/containers/systemd/)</button>' +
          '<button type="button" class="chip-toggle' + (q.mode === 'system' ? ' is-active' : '') + '" data-quad-mode="system">Systémový (/etc/containers/systemd/)</button>' +
        '</div>' +
      '</div>' +
      '<div class="form-group">' +
        '<label class="form-label" for="quad-name">Název jednotky (.container)</label>' +
        '<input id="quad-name" type="text" class="form-control" data-quad-field="name" value="' + escapeHtml(q.name) + '" />' +
      '</div>' +
      '<div class="form-group">' +
        '<label class="form-label" for="quad-image">OCI Obraz (Image=)</label>' +
        '<input id="quad-image" type="text" class="form-control" data-quad-field="image" value="' + escapeHtml(q.image) + '" />' +
      '</div>' +
      '<div class="form-group">' +
        '<label class="form-label" for="quad-ports">Mapování portů (PublishPort=)</label>' +
        '<input id="quad-ports" type="text" class="form-control" data-quad-field="ports" value="' + escapeHtml(q.ports) + '" placeholder="např. 8080:80 nebo 127.0.0.1:6379:6379" />' +
      '</div>' +
      '<div class="form-group">' +
        '<label class="form-label">Svazek a SELinux kontext (Volume=)</label>' +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">' +
          '<input type="text" class="form-control" data-quad-field="volumeHost" value="' + escapeHtml(q.volumeHost) + '" placeholder="Cesta na hostiteli" aria-label="Hostitelská cesta svazku" />' +
          '<input type="text" class="form-control" data-quad-field="volumeContainer" value="' + escapeHtml(q.volumeContainer) + '" placeholder="Cesta v kontejneru" aria-label="Kontejnerová cesta svazku" />' +
        '</div>' +
        '<select class="form-select" style="margin-top:8px;" data-quad-field="selinuxLabel" aria-label="SELinux label svazku">' +
          '<option value="Z"' + (q.selinuxLabel === 'Z' ? ' selected' : '') + '>:Z — Privátní SELinux štítek (pouze tento kontejner)</option>' +
          '<option value="z"' + (q.selinuxLabel === 'z' ? ' selected' : '') + '>:z — Sdílený SELinux štítek (více kontejnerů)</option>' +
          '<option value=""' + (q.selinuxLabel === '' ? ' selected' : '') + '>Bez SELinux příznaku (pouze pokud už má container_file_t)</option>' +
        '</select>' +
      '</div>' +
      '<div class="form-group">' +
        '<label class="form-label" for="quad-env">Proměnné prostředí (Environment=, 1 na řádek)</label>' +
        '<textarea id="quad-env" class="form-control" rows="3" data-quad-field="env">' + escapeHtml(q.env) + '</textarea>' +
      '</div>' +
      '<div class="form-group">' +
        '<label class="form-check">' +
          '<input type="checkbox" data-quad-check="autoUpdate"' + (q.autoUpdate ? ' checked' : '') + ' />' +
          '<span>Povolit <code>AutoUpdate=registry</code> (podman-auto-update.timer)</span>' +
        '</label>' +
      '</div>';
  }

  function renderQuadletOutput() {
    var out = buildQuadletOutput();
    return '' +
      (out.portWarning
        ? '<div class="callout callout-warning"><div class="callout-title">Rootless port pod 1024</div>' +
          '<div>V rootless režimu běžný uživatel nemůže vázat porty nižší než 1024. Použijte např. <code>8080:80</code> nebo snižte <code>net.ipv4.ip_unprivileged_port_start</code>.</div></div>'
        : '') +
      '<div class="output-block code-card">' +
        '<div class="code-header">' +
          '<span class="code-title">Quadlet jednotka: <span class="tok-path">' + escapeHtml(out.unitPath) + '</span></span>' +
          '<div class="code-actions">' +
            '<button type="button" class="btn btn-sm btn-secondary" data-copy-target="quad-unit">Kopírovat .container</button>' +
          '</div>' +
        '</div>' +
        '<pre class="output-pre" style="border:none;border-radius:0;"><code>' + highlightCode(out.unitFile) + '</code></pre>' +
      '</div>' +
      '<div class="output-block code-card">' +
        '<div class="code-header">' +
          '<span class="code-title">Aktivace přes systemd (Podman 6.1)</span>' +
          '<div class="code-actions">' +
            '<button type="button" class="btn btn-sm btn-secondary" data-copy-target="quad-cmds">Kopírovat</button>' +
            '<button type="button" class="btn btn-sm btn-primary" data-run-target="quad-term">Spustit v terminálu</button>' +
          '</div>' +
        '</div>' +
        '<pre class="output-pre" style="border:none;border-radius:0;"><code>' + highlightCode(out.commands) + '</code></pre>' +
      '</div>' +
      '<div class="callout callout-info">' +
        '<div class="callout-title">Podman 6.1 &amp; containers-common 6.0 v AlmaLinux 10.3</div>' +
        '<ul class="explain-list">' +
          '<li><strong>Vendor defaults v <code>/usr/share/containers</code></strong>: Od <code>containers-common 6.0</code> v AlmaLinux 10.3 byly výchozí konfigurační soubory přesunuty z <code>/etc/containers</code> do <code>/usr/share/containers</code>. Vlastní úpravy správce nadále patří do <code>/etc/containers/</code>, kde mají přednost.</li>' +
          '<li><strong>SELinux <code>:Z</code> vs <code>:z</code></strong>: Při aktivním SELinuxu (<code>Enforcing</code>) bez přeznačení dostane kontejner <code>Permission denied</code>. Příznak <code>:Z</code> nastaví unikátní MCS kategorii jen pro daný kontejner; <code>:z</code> sdílí obsah mezi více kontejnery.</li>' +
          '<li><strong><code>loginctl enable-linger</code></strong>: U rootless kontejnerů zajistí start uživatelské systemd instance při bootu i bez interaktivního přihlášení.</li>' +
        '</ul>' +
      '</div>';
  }

  // =========================================================================
  // 3) NETWORKMANAGER (nmcli) + OPENSSH 9.9p1 DROP-IN GENERATOR
  // =========================================================================
  function buildNetworkSshOutput() {
    var ns = state.networkSsh;
    var iface = sanitizeShellToken(ns.iface, 'ens192');
    var conName = sanitizeShellToken(ns.conName, 'prod-' + iface);
    var ipAddr = sanitizeIpCidr(ns.ipAddr, '192.168.10.50/24');
    var gateway = sanitizeIpCidr(ns.gateway, '192.168.10.1');
    var dns = sanitizeShellToken(ns.dns, '1.1.1.1,9.9.9.9').replace(/\s+/g, ',');
    var sshPort = sanitizePortSpec(ns.sshPort, '22');

    var nmLines = [];
    nmLines.push('# AlmaLinux 10 používá výhradně keyfile profily v /etc/NetworkManager/system-connections/');
    nmLines.push('# (legacy ifcfg-rh skripty byly v EL10 zcela odstraněny)');
    if (ns.ipv4Method === 'manual') {
      nmLines.push(
        'sudo nmcli connection add type ethernet ifname ' + iface + ' con-name ' + conName +
        ' ipv4.method manual ipv4.addresses ' + ipAddr +
        (gateway ? ' ipv4.gateway ' + gateway : '') +
        (dns ? ' ipv4.dns "' + dns + '"' : '')
      );
    } else {
      nmLines.push(
        'sudo nmcli connection add type ethernet ifname ' + iface + ' con-name ' + conName +
        ' ipv4.method auto' +
        (dns ? ' ipv4.ignore-auto-dns yes ipv4.dns "' + dns + '"' : '')
      );
    }
    nmLines.push('sudo nmcli connection up ' + conName);
    nmLines.push('nmcli connection show');

    var sshConf = [];
    sshConf.push('# /etc/ssh/sshd_config.d/00-hardening.conf');
    sshConf.push('# Prefix 00- zajistí abecední prioritu před 01-permitrootlogin.conf i 40-redhat-crypto-policies.conf');
    sshConf.push('Port ' + sshPort);
    if (ns.permitRootNo) {
      sshConf.push('PermitRootLogin no');
    }
    if (ns.passwordAuthNo) {
      sshConf.push('PasswordAuthentication no');
      sshConf.push('KbdInteractiveAuthentication no');
    }
    sshConf.push('PubkeyAuthentication yes');
    if (ns.pqcKex) {
      sshConf.push('# OpenSSH 9.9p1 post-kvantová hybridní výměna klíčů (ML-KEM-768 + X25519)');
      sshConf.push('KexAlgorithms mlkem768x25519-sha256,sntrup761x25519-sha512@openssh.com');
    }
    if (ns.allowUsers && ns.allowUsers.trim()) {
      sshConf.push('AllowUsers ' + sanitizeShellToken(ns.allowUsers, 'admin'));
    }

    var sshApply = [];
    if (sshPort !== '22') {
      sshApply.push('# Před restartem SSH povolte vlastní port ' + sshPort + ' v SELinuxu a Firewalld:');
      sshApply.push('sudo semanage port -a -t ssh_port_t -p tcp ' + sshPort);
      sshApply.push('sudo firewall-cmd --permanent --add-port=' + sshPort + '/tcp && sudo firewall-cmd --reload');
    }
    sshApply.push('sudo sshd -t && sudo systemctl restart sshd');
    sshApply.push('sudo sshd -T | grep -iE "port|permitrootlogin|passwordauthentication|kexalgorithms"');

    var nmTermCmd = ns.ipv4Method === 'manual'
      ? 'sudo nmcli connection add type ethernet ifname ' + iface + ' con-name ' + conName + ' ipv4.method manual ipv4.addresses ' + ipAddr + ' && nmcli connection show'
      : 'sudo nmcli connection add type ethernet ifname ' + iface + ' con-name ' + conName + ' ipv4.method auto && nmcli connection show';

    var sshTermCmd = 'ls -la /etc/ssh/sshd_config.d/ && sudo sshd -T && sudo systemctl restart sshd';

    return {
      nmCode: nmLines.join('\n'),
      nmTermCmd: nmTermCmd,
      sshConfCode: sshConf.join('\n') + '\n\n' + sshApply.join('\n'),
      sshTermCmd: sshTermCmd,
      conName: conName,
      sshPort: sshPort
    };
  }

  function renderNetworkSshForm() {
    var ns = state.networkSsh;
    var focus = embeddedMode && embeddedOptions && embeddedOptions.focusSection ? embeddedOptions.focusSection : '';

    var networkBlock = '' +
      '<div class="tool-subsection' + (focus === 'network' ? ' is-focused-subsection' : '') + '">' +
        '<div class="form-group">' +
          '<span class="form-label">1. Síťový profil (nmcli / keyfile)</span>' +
          '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">' +
            '<select class="form-select" data-ns-field="iface" aria-label="Síťové rozhraní">' +
              '<option value="ens192"' + (ns.iface === 'ens192' ? ' selected' : '') + '>ens192</option>' +
              '<option value="enp1s0"' + (ns.iface === 'enp1s0' ? ' selected' : '') + '>enp1s0</option>' +
              '<option value="eth0"' + (ns.iface === 'eth0' ? ' selected' : '') + '>eth0</option>' +
              '<option value="ens3"' + (ns.iface === 'ens3' ? ' selected' : '') + '>ens3</option>' +
            '</select>' +
            '<input type="text" class="form-control" data-ns-field="conName" value="' + escapeHtml(ns.conName) + '" placeholder="Název profilu" aria-label="Název nmcli profilu" />' +
          '</div>' +
        '</div>' +
        '<div class="form-group">' +
          '<div class="chip-group">' +
            '<button type="button" class="chip-toggle' + (ns.ipv4Method === 'manual' ? ' is-active' : '') + '" data-ns-method="manual">Statická IPv4</button>' +
            '<button type="button" class="chip-toggle' + (ns.ipv4Method === 'auto' ? ' is-active' : '') + '" data-ns-method="auto">DHCP (auto)</button>' +
          '</div>' +
        '</div>' +
        (ns.ipv4Method === 'manual'
          ? '<div class="form-group">' +
              '<label class="form-label" for="ns-ip">IPv4 adresa/CIDR &amp; Brána</label>' +
              '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">' +
                '<input id="ns-ip" type="text" class="form-control" data-ns-field="ipAddr" value="' + escapeHtml(ns.ipAddr) + '" placeholder="192.168.10.50/24" />' +
                '<input type="text" class="form-control" data-ns-field="gateway" value="' + escapeHtml(ns.gateway) + '" placeholder="192.168.10.1" aria-label="Výchozí brána" />' +
              '</div>' +
            '</div>'
          : '') +
        '<div class="form-group">' +
          '<label class="form-label" for="ns-dns">DNS servery (oddělené čárkou)</label>' +
          '<input id="ns-dns" type="text" class="form-control" data-ns-field="dns" value="' + escapeHtml(ns.dns) + '" placeholder="1.1.1.1,9.9.9.9" />' +
        '</div>' +
      '</div>';

    var sshBlock = '' +
      '<div class="tool-subsection' + (focus === 'ssh' ? ' is-focused-subsection' : '') + '">' +
        '<div class="form-group">' +
          '<span class="form-label">2. OpenSSH 9.9p1 drop-in (<code>00-hardening.conf</code>)</span>' +
          '<div style="display:grid;grid-template-columns:120px 1fr;gap:8px;">' +
            '<input type="text" class="form-control" data-ns-field="sshPort" value="' + escapeHtml(ns.sshPort) + '" placeholder="22" aria-label="SSH Port" />' +
            '<input type="text" class="form-control" data-ns-field="allowUsers" value="' + escapeHtml(ns.allowUsers) + '" placeholder="AllowUsers (např. admin)" aria-label="AllowUsers" />' +
          '</div>' +
        '</div>' +
        '<div class="form-group">' +
          '<label class="form-check">' +
            '<input type="checkbox" data-ns-check="permitRootNo"' + (ns.permitRootNo ? ' checked' : '') + ' />' +
            '<span><code>PermitRootLogin no</code> (zákaz přihlášení jako root)</span>' +
          '</label>' +
          '<label class="form-check">' +
            '<input type="checkbox" data-ns-check="passwordAuthNo"' + (ns.passwordAuthNo ? ' checked' : '') + ' />' +
            '<span><code>PasswordAuthentication no</code> (pouze SSH klíče)</span>' +
          '</label>' +
          '<label class="form-check">' +
            '<input type="checkbox" data-ns-check="pqcKex"' + (ns.pqcKex ? ' checked' : '') + ' />' +
            '<span>PQC <code>KexAlgorithms mlkem768x25519-sha256</code> (post-kvantové)</span>' +
          '</label>' +
        '</div>' +
      '</div>';

    var divider = '<hr style="border:none;border-top:1px solid var(--alma-border, #e2e8f0);margin:14px 0;" />';
    return focus === 'ssh' ? (sshBlock + divider + networkBlock) : (networkBlock + divider + sshBlock);
  }

  function renderNetworkSshOutput() {
    var out = buildNetworkSshOutput();
    var focus = embeddedMode && embeddedOptions && embeddedOptions.focusSection ? embeddedOptions.focusSection : '';

    var nmCard = '' +
      '<div class="output-block code-card">' +
        '<div class="code-header">' +
          '<span class="code-title">nmcli profil → <span class="tok-path">/etc/NetworkManager/system-connections/' + escapeHtml(out.conName) + '.nmconnection</span></span>' +
          '<div class="code-actions">' +
            '<button type="button" class="btn btn-sm btn-secondary" data-copy-target="ns-nm">Kopírovat</button>' +
            '<button type="button" class="btn btn-sm btn-primary" data-run-target="ns-nm-term">Spustit v terminálu</button>' +
          '</div>' +
        '</div>' +
        '<pre class="output-pre" style="border:none;border-radius:0;"><code>' + highlightCode(out.nmCode) + '</code></pre>' +
      '</div>';

    var sshCard = '' +
      '<div class="output-block code-card">' +
        '<div class="code-header">' +
          '<span class="code-title">OpenSSH 9.9p1: <span class="tok-path">/etc/ssh/sshd_config.d/00-hardening.conf</span></span>' +
          '<div class="code-actions">' +
            '<button type="button" class="btn btn-sm btn-secondary" data-copy-target="ns-ssh">Kopírovat</button>' +
            '<button type="button" class="btn btn-sm btn-primary" data-run-target="ns-ssh-term">Spustit v terminálu</button>' +
          '</div>' +
        '</div>' +
        '<pre class="output-pre" style="border:none;border-radius:0;"><code>' + highlightCode(out.sshConfCode) + '</code></pre>' +
      '</div>';

    var noteCard = '' +
      '<div class="callout callout-info">' +
        '<div class="callout-title">Proč právě název <code>00-hardening.conf</code>?</div>' +
        '<ul class="explain-list">' +
          '<li><strong>Abecední priorita (první výskyt vyhrává)</strong>: OpenSSH 9.9p1 v AlmaLinuxu 10 načítá <code>Include /etc/ssh/sshd_config.d/*.conf</code> v lexikografickém pořadí a u každé direktivy aplikuje <strong>první nalezenou hodnotu</strong>.</li>' +
          '<li><strong>Přebití systémových drop-inů</strong>: Soubor <code>00-hardening.conf</code> tak spolehlivě přepíše výchozí <code>01-permitrootlogin.conf</code>, <code>40-redhat-crypto-policies.conf</code> i <code>50-redhat.conf</code>, aniž byste museli upravovat distribuční soubory.</li>' +
          '<li><strong>Post-kvantová výměna klíčů</strong>: <code>mlkem768x25519-sha256</code> kombinuje standardizovaný ML-KEM-768 s X25519 (lze zapnout i globálně přes <code>sudo update-crypto-policies --set DEFAULT:PQ</code>).</li>' +
        '</ul>' +
      '</div>';

    return focus === 'ssh' ? (sshCard + noteCard + nmCard) : (nmCard + sshCard + noteCard);
  }

  // =========================================================================
  // 4) SELINUX WIZARD & DIAGNOSTIC
  // =========================================================================
  function buildSelinuxOutput() {
    var se = state.selinux;
    var lines = [];
    var termCmd = '';
    var title = '';
    var reasons = [];

    if (se.scenario === 'port') {
      var pType = sanitizeShellToken(se.portType, 'http_port_t');
      var pNum = sanitizePortSpec(se.portNum, '8088');
      var pProto = se.portProto === 'udp' ? 'udp' : 'tcp';
      title = 'Povolení nestandardního portu v SELinuxu';
      lines.push('# 1. Zkontrolujte aktuálně povolené porty pro typ ' + pType);
      lines.push('sudo semanage port -l | grep ' + pType);
      lines.push('');
      lines.push('# 2. Zaregistrujte nový port ' + pNum + '/' + pProto + ' pod typ ' + pType);
      lines.push('sudo semanage port -a -t ' + pType + ' -p ' + pProto + ' ' + pNum);
      lines.push('');
      lines.push('# 3. Otestujte a restartujte službu');
      lines.push('sudo systemctl restart ' + (pType === 'http_port_t' ? 'nginx' : (pType === 'ssh_port_t' ? 'sshd' : (pType === 'postgresql_port_t' ? 'postgresql' : 'valkey'))));
      termCmd = 'sudo semanage port -a -t ' + pType + ' -p ' + pProto + ' ' + pNum + ' && semanage port -l | grep ' + pType;
      reasons = [
        '<strong>Proč to nastalo</strong>: Démoni pod SELinuxem (např. <code>httpd_t</code> pro Nginx/Apache) smějí poslouchat jen na portech označených příslušným SELinux typem (<code>http_port_t</code>). Samotná úprava konfigurace služby a otevření portu ve Firewalld nestačí — jádro spojení zablokuje ještě před startem socketu.',
        '<strong>Proč <code>semanage port -a</code></strong>: Trvale zapíše mapování portu do místní SELinux politiky (pokud je port již přiřazen jinému typu, použijte přepínač <code>-m</code> místo <code>-a</code>).'
      ];
    } else if (se.scenario === 'webroot') {
      var wPath = sanitizeShellToken(se.webrootPath, '/srv/www').replace(/\/+$/, '') || '/srv/www';
      var fType = se.webrootRw ? 'httpd_sys_rw_content_t' : 'httpd_sys_content_t';
      title = 'Oprava SELinux kontextu pro vlastní webroot (' + wPath + ')';
      lines.push('# 1. Zapsání trvalého pravidla kontextu pro adresář i podadresáře');
      lines.push('sudo semanage fcontext -a -t ' + fType + ' "' + wPath + '(/.*)?"');
      lines.push('');
      lines.push('# 2. Rekurzivní aplikace kontextu na soubory na disku');
      lines.push('sudo restorecon -Rv ' + wPath);
      lines.push('');
      lines.push('# 3. Ověření kontextu');
      lines.push('ls -Z ' + wPath);
      termCmd = 'sudo restorecon -Rv ' + wPath + ' && getenforce';
      reasons = [
        '<strong>Proč to nastalo</strong>: Adresář mimo <code>/var/www</code> má výchozí typ <code>var_t</code> nebo <code>user_home_t</code> (pokud jste soubory přesunuli příkazem <code>mv</code> z domovského adresáře). Proces <code>httpd_t</code> (Apache/Nginx) do takových souborů nesmí číst ani při právech <code>chmod 755</code>.',
        '<strong>Proč <code>semanage fcontext</code> + <code>restorecon</code> (nikoli <code>chcon</code>)</strong>: <code>chcon</code> změní štítek jen dočasně a při příštím přeznačení systému nebo <code>restorecon</code> zmizí. Kombinace <code>semanage fcontext</code> + <code>restorecon</code> je trvalá.'
      ];
    } else if (se.scenario === 'podman-mount') {
      var mHost = sanitizeShellToken(se.mountHost, '/srv/app/data');
      var mCont = sanitizeShellToken(se.mountContainer, '/data');
      var mLbl = se.mountLabel === 'z' ? ':z' : ':Z';
      title = 'Bind mount v Podmanu pod SELinux Enforcing';
      lines.push('# Spuštění kontejneru s automatickým SELinux přeznačením svazku (' + mLbl + ')');
      lines.push('podman run -d --name app-kontejner -v ' + mHost + ':' + mCont + mLbl + ' quay.io/almalinuxorg/10-base:10.3');
      lines.push('');
      lines.push('# Alternativa: ruční nastavení typu container_file_t bez :Z v příkazu');
      lines.push('sudo semanage fcontext -a -t container_file_t "' + mHost + '(/.*)?"');
      lines.push('sudo restorecon -Rv ' + mHost);
      termCmd = 'getenforce && podman ps';
      reasons = [
        '<strong>Proč to nastalo</strong>: Kontejnerové procesy běží v sandboxu <code>container_t</code>, který má z bezpečnostních důvodů zakázán přístup k běžným souborům hostitele (<code>default_t</code>, <code>user_home_t</code>), i kdyby kontejner uvnitř běžel jako UID 0.',
        '<strong>Rozdíl <code>:Z</code> vs <code>:z</code></strong>: Příznak <code>:Z</code> nastaví <code>container_file_t</code> s unikátní MCS kategorií (např. <code>s0:c123,c456</code>) exkluzivně pro jeden kontejner. <code>:z</code> nastaví sdílený kontext bez exkluzivní MCS izolace. Nikdy nepoužívejte <code>:Z</code> na systémové adresáře jako <code>/etc</code> nebo <code>/home</code>!'
      ];
    } else if (se.scenario === 'audit-eacces') {
      var win = sanitizeShellToken(se.auditWindow, 'recent');
      var svc = sanitizeShellToken(se.auditService, 'nginx');
      title = 'Diagnostika AVC odmítnutí (EACCES) v logu auditu';
      lines.push('# 1. Vyhledání nedávných AVC odmítnutí v jádrovém auditu');
      lines.push('sudo ausearch -m avc,user_avc -ts ' + win + (svc && svc !== 'all' ? ' -c ' + svc : ''));
      lines.push('');
      lines.push('# 2. Čitelná analýza a doporučení opravy (pokud je nainstalován setroubleshoot-server)');
      lines.push('sudo sealert -a /var/log/audit/audit.log');
      lines.push('');
      lines.push('# 3. Rychlé vyhledání souvisejících hlášení v systemd journalu');
      lines.push('sudo journalctl -t setroubleshoot -b --no-pager');
      termCmd = 'sudo ausearch -m avc -ts ' + win;
      reasons = [
        '<strong>Proč to nastalo</strong>: Když aplikace dostane chybu <code>Permission denied</code> (<code>EACCES</code>), přestože UNIX oprávnění (<code>ls -l</code>) vypadají správně, zasáhl SELinux Mandatory Access Control (MAC) a zapsal záznam <code>type=AVC</code> do <code>/var/log/audit/audit.log</code>.',
        '<strong>Jak číst výstup <code>ausearch</code></strong>: Sledujte pole <code>scontext</code> (kontext procesu), <code>tcontext</code> (kontext cílového souboru/portu) a <code>tclass</code> (např. <code>file</code> nebo <code>tcp_socket</code>). Ve většině případů stačí opravit kontext přes <code>restorecon</code> nebo <code>semanage</code>, nikoli slepě generovat nový modul.'
      ];
    } else {
      var target = se.permissiveTarget === '1' ? '1' : '0';
      var dom = sanitizeShellToken(se.permissiveDomain, '');
      title = 'Bezpečné ladění: Permissive vs Enforcing';
      lines.push('# 1. Kontrola aktuálního stavu SELinuxu');
      lines.push('getenforce');
      lines.push('sestatus');
      lines.push('');
      if (dom) {
        lines.push('# 2. Přepnutí JEDINÉ domény (' + dom + ') do Permissive (zbytek systému zůstává chráněný!)');
        lines.push('sudo semanage permissive -a ' + dom);
        lines.push('# Návrat domény zpět do Enforcing:');
        lines.push('sudo semanage permissive -d ' + dom);
      } else {
        lines.push('# 2. Dočasné globální přepnutí (' + (target === '0' ? 'Permissive — jen loguje, neblokuje' : 'Enforcing — plně vynucuje politiku') + ')');
        lines.push('sudo setenforce ' + target);
        lines.push('# Po otestování vždy vraťte zpět Enforcing:');
        lines.push('sudo setenforce 1');
      }
      termCmd = 'getenforce && sestatus';
      reasons = [
        '<strong><code>Permissive</code> místo vypnutí (<code>disabled</code>)</strong>: V režimu <code>Permissive</code> SELinux nezablokuje operaci, ale stále zapisuje přesné AVC záznamy do auditu, takže okamžitě vidíte, co by v režimu <code>Enforcing</code> selhalo.',
        '<strong>Proč nikdy nevypínat SELinux v <code>/etc/selinux/config</code></strong>: Přepnutí na <code>disabled</code> vyžaduje restart a při pozdějším zapnutí je nutné kompletní přeznačení celého souborového systému (<code>fixfiles -F onboot</code>). Na produkčním AlmaLinuxu 10 vždy udržujte <code>Enforcing</code>.'
      ];
    }

    return {
      title: title,
      code: lines.join('\n'),
      terminalCmd: termCmd,
      reasons: reasons
    };
  }

  function renderSelinuxForm() {
    var se = state.selinux;
    var scenarios = [
      { id: 'port', label: 'Nestandardní port (Nginx/DB)' },
      { id: 'webroot', label: 'Webroot v /srv/www' },
      { id: 'podman-mount', label: 'Bind mount pro Podman' },
      { id: 'audit-eacces', label: 'EACCES logy / ausearch' },
      { id: 'permissive', label: 'Permissive vs Enforcing' }
    ];

    var chipsHtml = '';
    for (var i = 0; i < scenarios.length; i++) {
      var sc = scenarios[i];
      chipsHtml += '<button type="button" class="chip-toggle' + (se.scenario === sc.id ? ' is-active' : '') +
        '" data-se-scenario="' + sc.id + '">' + escapeHtml(sc.label) + '</button>';
    }

    var paramsHtml = '';
    if (se.scenario === 'port') {
      paramsHtml =
        '<div class="form-group">' +
          '<label class="form-label" for="se-port-type">SELinux typ portu</label>' +
          '<select id="se-port-type" class="form-select" data-se-field="portType">' +
            '<option value="http_port_t"' + (se.portType === 'http_port_t' ? ' selected' : '') + '>http_port_t (Nginx / Apache HTTPD)</option>' +
            '<option value="ssh_port_t"' + (se.portType === 'ssh_port_t' ? ' selected' : '') + '>ssh_port_t (OpenSSH)</option>' +
            '<option value="postgresql_port_t"' + (se.portType === 'postgresql_port_t' ? ' selected' : '') + '>postgresql_port_t (PostgreSQL 16)</option>' +
            '<option value="redis_port_t"' + (se.portType === 'redis_port_t' ? ' selected' : '') + '>redis_port_t (Valkey 8 / Redis)</option>' +
          '</select>' +
        '</div>' +
        '<div class="form-group">' +
          '<label class="form-label" for="se-port-num">Číslo portu a protokol</label>' +
          '<div style="display:flex;gap:8px;">' +
            '<input id="se-port-num" type="text" class="form-control" data-se-field="portNum" value="' + escapeHtml(se.portNum) + '" placeholder="8088" />' +
            '<select class="form-select" style="max-width:110px;" data-se-field="portProto" aria-label="Protokol">' +
              '<option value="tcp"' + (se.portProto === 'tcp' ? ' selected' : '') + '>TCP</option>' +
              '<option value="udp"' + (se.portProto === 'udp' ? ' selected' : '') + '>UDP</option>' +
            '</select>' +
          '</div>' +
        '</div>';
    } else if (se.scenario === 'webroot') {
      paramsHtml =
        '<div class="form-group">' +
          '<label class="form-label" for="se-webroot">Cesta k vlastnímu webrootu</label>' +
          '<input id="se-webroot" type="text" class="form-control" data-se-field="webrootPath" value="' + escapeHtml(se.webrootPath) + '" placeholder="/srv/www" />' +
        '</div>' +
        '<div class="form-group">' +
          '<label class="form-check">' +
            '<input type="checkbox" data-se-check="webrootRw"' + (se.webrootRw ? ' checked' : '') + ' />' +
            '<span>Webová aplikace do adresáře i zapisuje (<code>httpd_sys_rw_content_t</code>)</span>' +
          '</label>' +
        '</div>';
    } else if (se.scenario === 'podman-mount') {
      paramsHtml =
        '<div class="form-group">' +
          '<label class="form-label" for="se-mhost">Adresář na hostiteli</label>' +
          '<input id="se-mhost" type="text" class="form-control" data-se-field="mountHost" value="' + escapeHtml(se.mountHost) + '" placeholder="/srv/app/data" />' +
        '</div>' +
        '<div class="form-group">' +
          '<label class="form-label" for="se-mcont">Cesta v kontejneru</label>' +
          '<input id="se-mcont" type="text" class="form-control" data-se-field="mountContainer" value="' + escapeHtml(se.mountContainer) + '" placeholder="/data" />' +
        '</div>' +
        '<div class="form-group">' +
          '<label class="form-label" for="se-mlbl">Režim SELinux štítku</label>' +
          '<select id="se-mlbl" class="form-select" data-se-field="mountLabel">' +
            '<option value="Z"' + (se.mountLabel === 'Z' ? ' selected' : '') + '>:Z — Privátní pro jeden kontejner (doporučeno)</option>' +
            '<option value="z"' + (se.mountLabel === 'z' ? ' selected' : '') + '>:z — Sdílený mezi více kontejnery</option>' +
          '</select>' +
        '</div>';
    } else if (se.scenario === 'audit-eacces') {
      paramsHtml =
        '<div class="form-group">' +
          '<label class="form-label" for="se-win">Časové okno pro ausearch</label>' +
          '<select id="se-win" class="form-select" data-se-field="auditWindow">' +
            '<option value="recent"' + (se.auditWindow === 'recent' ? ' selected' : '') + '>recent (posledních 10 minut)</option>' +
            '<option value="today"' + (se.auditWindow === 'today' ? ' selected' : '') + '>today (dnešní den)</option>' +
            '<option value="boot"' + (se.auditWindow === 'boot' ? ' selected' : '') + '>boot (od posledního startu)</option>' +
          '</select>' +
        '</div>' +
        '<div class="form-group">' +
          '<label class="form-label" for="se-asvc">Filtrovat proces (volitelné)</label>' +
          '<select id="se-asvc" class="form-select" data-se-field="auditService">' +
            '<option value="nginx"' + (se.auditService === 'nginx' ? ' selected' : '') + '>nginx</option>' +
            '<option value="httpd"' + (se.auditService === 'httpd' ? ' selected' : '') + '>httpd (Apache)</option>' +
            '<option value="valkey"' + (se.auditService === 'valkey' ? ' selected' : '') + '>valkey-server</option>' +
            '<option value="all"' + (se.auditService === 'all' ? ' selected' : '') + '>Všechny procesy</option>' +
          '</select>' +
        '</div>';
    } else {
      paramsHtml =
        '<div class="form-group">' +
          '<label class="form-label" for="se-perm-target">Cílový stav pro setenforce</label>' +
          '<select id="se-perm-target" class="form-select" data-se-field="permissiveTarget">' +
            '<option value="0"' + (se.permissiveTarget === '0' ? ' selected' : '') + '>0 — Permissive (dočasně jen logovat pro diagnostiku)</option>' +
            '<option value="1"' + (se.permissiveTarget === '1' ? ' selected' : '') + '>1 — Enforcing (návrat do plného zabezpečení)</option>' +
          '</select>' +
        '</div>' +
        '<div class="form-group">' +
          '<label class="form-label" for="se-perm-dom">Nebo pouze jediná doména (doporučeno před globálním přepnutím)</label>' +
          '<input id="se-perm-dom" type="text" class="form-control" data-se-field="permissiveDomain" value="' + escapeHtml(se.permissiveDomain) + '" placeholder="např. httpd_t (nechte prázdné pro globální setenforce)" />' +
        '</div>';
    }

    return '' +
      '<div class="form-group">' +
        '<span class="form-label">Vyberte problém nebo scénář SELinuxu</span>' +
        '<div class="chip-group">' + chipsHtml + '</div>' +
      '</div>' +
      paramsHtml;
  }

  function renderSelinuxOutput() {
    var out = buildSelinuxOutput();
    var reasonsHtml = '';
    for (var i = 0; i < out.reasons.length; i++) {
      reasonsHtml += '<li>' + out.reasons[i] + '</li>';
    }
    return '' +
      '<div class="output-block code-card">' +
        '<div class="code-header">' +
          '<span class="code-title">' + escapeHtml(out.title) + '</span>' +
          '<div class="code-actions">' +
            '<button type="button" class="btn btn-sm btn-secondary" data-copy-target="se-main">Kopírovat</button>' +
            '<button type="button" class="btn btn-sm btn-primary" data-run-target="se-term">Spustit v terminálu</button>' +
          '</div>' +
        '</div>' +
        '<pre class="output-pre" style="border:none;border-radius:0;"><code>' + highlightCode(out.code) + '</code></pre>' +
      '</div>' +
      '<div class="callout callout-tip">' +
        '<div class="callout-title">Proč to nastalo &amp; doporučený postup</div>' +
        '<ul class="explain-list">' + reasonsHtml + '</ul>' +
      '</div>';
  }

  // =========================================================================
  // RENDERING & EVENT WIRING
  // =========================================================================
  function getCopyAndRunText(key) {
    if (key === 'fw-main') return buildFirewalldOutput().code;
    if (key === 'fw-term') return buildFirewalldOutput().terminalCmd;
    if (key === 'quad-unit') return buildQuadletOutput().unitFile;
    if (key === 'quad-cmds') return buildQuadletOutput().commands;
    if (key === 'quad-term') return buildQuadletOutput().terminalCmd;
    if (key === 'ns-nm') return buildNetworkSshOutput().nmCode;
    if (key === 'ns-nm-term') return buildNetworkSshOutput().nmTermCmd;
    if (key === 'ns-ssh') return buildNetworkSshOutput().sshConfCode;
    if (key === 'ns-ssh-term') return buildNetworkSshOutput().sshTermCmd;
    if (key === 'se-main') return buildSelinuxOutput().code;
    if (key === 'se-term') return buildSelinuxOutput().terminalCmd;
    return '';
  }

  function renderFormHtml() {
    if (activeTool === 'firewalld') return renderFirewalldForm();
    if (activeTool === 'quadlet') return renderQuadletForm();
    if (activeTool === 'network-ssh') return renderNetworkSshForm();
    return renderSelinuxForm();
  }

  function renderOutputHtml() {
    if (activeTool === 'firewalld') return renderFirewalldOutput();
    if (activeTool === 'quadlet') return renderQuadletOutput();
    if (activeTool === 'network-ssh') return renderNetworkSshOutput();
    return renderSelinuxOutput();
  }

  function updateOutputOnly() {
    if (!rootContainer) return;
    var outPanel = rootContainer.querySelector('.tool-output-panel');
    if (outPanel) {
      outPanel.innerHTML = renderOutputHtml();
    }
  }

  function renderFullShell() {
    if (!rootContainer) return;

    var tabsHtml = '';
    if (!embeddedMode) {
      var tabs = [
        { id: 'firewalld', label: 'Firewalld pravidla' },
        { id: 'quadlet', label: 'Podman 6 Quadlet' },
        { id: 'network-ssh', label: 'Síť (nmcli) & SSH 9.9' },
        { id: 'selinux-wizard', label: 'SELinux průvodce' }
      ];

      var buttonsHtml = '';
      for (var i = 0; i < tabs.length; i++) {
        var t = tabs[i];
        var isAct = activeTool === t.id;
        buttonsHtml += '<button type="button" class="tool-tab-btn' + (isAct ? ' is-active' : '') +
          '" data-tool="' + t.id + '" role="tab" aria-selected="' + (isAct ? 'true' : 'false') + '">' +
          escapeHtml(t.label) + '</button>';
      }
      tabsHtml = '<div class="tools-tabs" role="tablist" aria-label="Interaktivní generátory AlmaLinux 10">' +
        buttonsHtml +
      '</div>';
    }

    rootContainer.innerHTML = '' +
      '<div class="tools-shell' + (embeddedMode ? ' is-embedded' : '') + '">' +
        tabsHtml +
        '<div class="tool-workspace">' +
          '<div class="tool-form-panel">' + renderFormHtml() + '</div>' +
          '<div class="tool-output-panel">' + renderOutputHtml() + '</div>' +
        '</div>' +
      '</div>';
  }

  function bindContainerEvents(targetEl) {
    var el = targetEl || rootContainer;
    if (!el) return;
    if ((el.dataset && el.dataset.almaToolsBound === '1') || el.__almaToolsBound) return;
    if (el.dataset) el.dataset.almaToolsBound = '1';
    el.__almaToolsBound = true;

    el.addEventListener('click', function (e) {
      if (el !== rootContainer) return;
      var target = e.target;
      if (!target || !target.closest) return;

      // Tab switching
      var tabBtn = target.closest('.tool-tab-btn[data-tool]');
      if (tabBtn) {
        selectTool(tabBtn.getAttribute('data-tool'));
        return;
      }

      // Apply Firewalld to live simulator
      var applyFwBtn = target.closest('[data-apply-fw]');
      if (applyFwBtn) {
        applyFirewalldToLiveState();
        return;
      }

      // Copy button
      var copyBtn = target.closest('[data-copy-target]');
      if (copyBtn) {
        var copyKey = copyBtn.getAttribute('data-copy-target');
        copyText(getCopyAndRunText(copyKey), copyBtn);
        return;
      }

      // Run in terminal button
      var runBtn = target.closest('[data-run-target]');
      if (runBtn) {
        var runKey = runBtn.getAttribute('data-run-target');
        runInTerminal(getCopyAndRunText(runKey));
        return;
      }

      // Firewalld service chip toggle
      var fwChip = target.closest('[data-fw-service]');
      if (fwChip) {
        var svc = fwChip.getAttribute('data-fw-service');
        state.firewalld.services[svc] = !state.firewalld.services[svc];
        fwChip.classList.toggle('is-active', state.firewalld.services[svc]);
        updateOutputOnly();
        return;
      }

      // Quadlet preset
      var quadPreset = target.closest('[data-quad-preset]');
      if (quadPreset) {
        var pk = quadPreset.getAttribute('data-quad-preset');
        var p = QUADLET_PRESETS[pk];
        if (p) {
          state.quadlet.preset = pk;
          state.quadlet.name = p.name;
          state.quadlet.image = p.image;
          state.quadlet.ports = p.ports;
          state.quadlet.volumeHost = p.volumeHost;
          state.quadlet.volumeContainer = p.volumeContainer;
          state.quadlet.selinuxLabel = p.selinuxLabel;
          state.quadlet.autoUpdate = p.autoUpdate;
          state.quadlet.env = p.env;
          state.quadlet.description = p.description;
          renderFullShell();
        }
        return;
      }

      // Quadlet mode
      var quadMode = target.closest('[data-quad-mode]');
      if (quadMode) {
        state.quadlet.mode = quadMode.getAttribute('data-quad-mode');
        renderFullShell();
        return;
      }

      // Network/SSH IPv4 method
      var nsMethod = target.closest('[data-ns-method]');
      if (nsMethod) {
        state.networkSsh.ipv4Method = nsMethod.getAttribute('data-ns-method');
        renderFullShell();
        return;
      }

      // SELinux scenario
      var seScen = target.closest('[data-se-scenario]');
      if (seScen) {
        state.selinux.scenario = seScen.getAttribute('data-se-scenario');
        renderFullShell();
        return;
      }
    });

    function handleFieldEvent(e) {
      if (el !== rootContainer) return;
      var fieldEl = e.target;
      if (!fieldEl || !fieldEl.getAttribute) return;

      // Firewalld fields
      var fwField = fieldEl.getAttribute('data-fw-field');
      if (fwField) {
        state.firewalld[fwField] = fieldEl.value;
        if (fwField === 'richTargetType') {
          renderFullShell();
        } else {
          updateOutputOnly();
        }
        return;
      }
      var fwCheck = fieldEl.getAttribute('data-fw-check');
      if (fwCheck) {
        state.firewalld[fwCheck] = !!fieldEl.checked;
        updateOutputOnly();
        return;
      }

      // Quadlet fields
      var qField = fieldEl.getAttribute('data-quad-field');
      if (qField) {
        state.quadlet[qField] = fieldEl.value;
        updateOutputOnly();
        return;
      }
      var qCheck = fieldEl.getAttribute('data-quad-check');
      if (qCheck) {
        state.quadlet[qCheck] = !!fieldEl.checked;
        updateOutputOnly();
        return;
      }

      // Network/SSH fields
      var nsField = fieldEl.getAttribute('data-ns-field');
      if (nsField) {
        state.networkSsh[nsField] = fieldEl.value;
        if (nsField === 'conName') {
          state.networkSsh.conNameManual = true;
        }
        if (nsField === 'iface' && !state.networkSsh.conNameManual) {
          state.networkSsh.conName = 'prod-' + fieldEl.value;
          var conInput = rootContainer.querySelector('[data-ns-field="conName"]');
          if (conInput) conInput.value = state.networkSsh.conName;
        }
        updateOutputOnly();
        return;
      }
      var nsCheck = fieldEl.getAttribute('data-ns-check');
      if (nsCheck) {
        state.networkSsh[nsCheck] = !!fieldEl.checked;
        updateOutputOnly();
        return;
      }

      // SELinux fields
      var seField = fieldEl.getAttribute('data-se-field');
      if (seField) {
        state.selinux[seField] = fieldEl.value;
        updateOutputOnly();
        return;
      }
      var seCheck = fieldEl.getAttribute('data-se-check');
      if (seCheck) {
        state.selinux[seCheck] = !!fieldEl.checked;
        updateOutputOnly();
        return;
      }
    }

    el.addEventListener('input', handleFieldEvent);
    el.addEventListener('change', handleFieldEvent);
  }

  function init(containerEl, initialToolId) {
    if (!containerEl) return;
    rootContainer = containerEl;
    embeddedMode = false;
    embeddedOptions = {};
    if (initialToolId && VALID_TOOLS.indexOf(initialToolId) !== -1) {
      activeTool = initialToolId;
      pendingToolId = null;
    } else if (pendingToolId && VALID_TOOLS.indexOf(pendingToolId) !== -1) {
      activeTool = pendingToolId;
      pendingToolId = null;
    }
    bindContainerEvents(containerEl);
    renderFullShell();
  }

  function mountEmbedded(containerEl, toolId, options) {
    if (!containerEl || VALID_TOOLS.indexOf(toolId) === -1) return;
    rootContainer = containerEl;
    activeTool = toolId;
    pendingToolId = null;
    embeddedMode = true;
    embeddedOptions = options || {};
    bindContainerEvents(containerEl);
    renderFullShell();
  }

  function selectTool(toolId) {
    if (VALID_TOOLS.indexOf(toolId) === -1) return;
    activeTool = toolId;
    if (!rootContainer) {
      pendingToolId = toolId;
      return;
    }
    renderFullShell();
  }

  global.ALMA_TOOLS = {
    init: init,
    mountEmbedded: mountEmbedded,
    selectTool: selectTool
  };
})(window);
