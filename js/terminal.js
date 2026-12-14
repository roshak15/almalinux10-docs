(function (global) {
  'use strict';

  var container = null;
  var pendingCommands = [];
  var preInitLog = [];
  var listeners = [];
  var maxHistory = 100;

  var state = null;
  var cmdHistory = [];
  var historyIdx = -1;
  var historyDraft = '';
  var tabPressCount = 0;
  var lastTabValue = '';

  function ensureState() {
    if (!state) state = createInitialState();
    return state;
  }

  function createInitialState() {
    return {
      cwd: '/home/admin',
      hostname: 'alma10-lab.localdomain',
      cryptoPolicy: 'DEFAULT',
      checkedCryptoPolicy: false,
      sshdRestartedAfterPqc: false,
      selinuxMode: 'Enforcing',
      selinuxConfigured: 'enforcing',
      checkedSelinux: false,
      checkedReleaseOrKernel: false,
      checkedCpu: false,
      checkedPodmanPs: false,
      valkeyPinged: false,
      lingerEnabled: false,
      valkeyData: {
        'alma:version': '10.3 Mauve Lion'
      },
      repos: {
        baseos: { id: 'baseos', name: 'AlmaLinux 10 - BaseOS', enabled: true },
        appstream: { id: 'appstream', name: 'AlmaLinux 10 - AppStream', enabled: true },
        crb: { id: 'crb', name: 'AlmaLinux 10 - CRB', enabled: true },
        extras: { id: 'extras', name: 'AlmaLinux 10 - Extras', enabled: true },
        epel: { id: 'epel', name: 'Extra Packages for Enterprise Linux 10 - x86_64', enabled: false }
      },
      packages: {
        'almalinux-release': { version: '10.3-1.el10', arch: 'x86_64', installed: true, summary: 'AlmaLinux release files' },
        'kernel': { version: '6.12.0-264.16.1.el10_3', arch: 'x86_64', installed: true, summary: 'The Linux kernel (6.12 LTS)' },
        'dnf': { version: '4.20.0-8.el10', arch: 'noarch', installed: true, summary: 'Package manager (DNF 4)' },
        'systemd': { version: '257-16.el10_3', arch: 'x86_64', installed: true, summary: 'System and Service Manager' },
        'openssh-server': { version: '9.9p1-6.el10', arch: 'x86_64', installed: true, summary: 'An open source SSH server daemon' },
        'firewalld': { version: '2.3.0-4.el10', arch: 'noarch', installed: true, summary: 'A firewall daemon with D-Bus interface (nftables)' },
        'NetworkManager': { version: '1.50.0-4.el10', arch: 'x86_64', installed: true, summary: 'Network connection manager and user applications' },
        'podman': { version: '6.1.0-2.el10_3', arch: 'x86_64', installed: true, summary: 'Manage Pods, Containers and Container Images' },
        'containers-common': { version: '6.0-3.el10_3', arch: 'noarch', installed: true, summary: 'Common configuration and documentation for containers' },
        'cockpit': { version: '334-1.el10', arch: 'x86_64', installed: true, summary: 'Web Console for Linux servers' },
        'dnf-automatic': { version: '4.20.0-8.el10', arch: 'noarch', installed: true, summary: 'Automated DNF updates' },
        'crypto-policies': { version: '20250602-1.el10', arch: 'noarch', installed: true, summary: 'System-wide crypto policies' },
        'policycoreutils-python-utils': { version: '3.7-2.el10', arch: 'noarch', installed: true, summary: 'SELinux policy core python utilities (semanage)' },
        'sequoia-sq': { version: '1.2.0-1.el10', arch: 'x86_64', installed: true, summary: 'Sequoia PGP command-line tool' },
        'btrfs-progs': { version: '6.12-1.el10', arch: 'x86_64', installed: true, summary: 'Userspace programs for Btrfs filesystems' },
        'python3': { version: '3.12.8-2.el10', arch: 'x86_64', installed: true, summary: 'Version 3 of the Python programming language' },
        'nodejs': { version: '22.14.0-1.el10', arch: 'x86_64', installed: true, summary: 'JavaScript runtime' },
        'git': { version: '2.47.1-1.el10', arch: 'x86_64', installed: true, summary: 'Fast Version Control System' },
        'valkey': { version: '8.0.3-1.el10', arch: 'x86_64', installed: false, summary: 'A persistent key-value database (Redis fork)' },
        'nginx': { version: '1.26.2-2.el10', arch: 'x86_64', installed: false, summary: 'A high performance web server and reverse proxy' },
        'httpd': { version: '2.4.62-3.el10', arch: 'x86_64', installed: false, summary: 'Apache HTTP Server' },
        'mod_security': { version: '2.9.14-1.el10_3', arch: 'x86_64', installed: false, summary: 'Security module for Apache HTTP Server (CRS 4.22.0)' },
        'mariadb-server': { version: '10.11.11-1.el10', arch: 'x86_64', installed: false, summary: 'The MariaDB server and related files' },
        'postgresql-server': { version: '16.8-1.el10', arch: 'x86_64', installed: false, summary: 'The programs needed to create and run a PostgreSQL server' },
        'epel-release': { version: '10-5.el10', arch: 'noarch', installed: false, summary: 'Extra Packages for Enterprise Linux repository configuration' },
        'leapp-upgrade': { version: '0.22.0-1.el10', arch: 'noarch', installed: false, summary: 'ELevate / Leapp upgrade tool' }
      },
      services: {
        sshd: { installed: true, active: true, enabled: true, desc: 'OpenSSH server daemon', pid: 1142, type: 'service' },
        firewalld: { installed: true, active: true, enabled: true, desc: 'firewalld - dynamic firewall daemon', pid: 948, type: 'service' },
        NetworkManager: { installed: true, active: true, enabled: true, desc: 'Network Manager', pid: 985, type: 'service' },
        'dnf-automatic.timer': { installed: true, active: true, enabled: true, desc: 'dnf-automatic download updates timer', pid: null, type: 'timer' },
        'cockpit.socket': { installed: true, active: false, enabled: false, desc: 'Cockpit Web Service Socket', pid: null, type: 'socket' },
        valkey: { installed: false, active: false, enabled: false, desc: 'Valkey persistent key-value database', pid: null, type: 'service' },
        nginx: { installed: false, active: false, enabled: false, desc: 'The nginx HTTP and reverse proxy server', pid: null, type: 'service' },
        httpd: { installed: false, active: false, enabled: false, desc: 'The Apache HTTP Server', pid: null, type: 'service' },
        mariadb: { installed: false, active: false, enabled: false, desc: 'MariaDB 10.11 database server', pid: null, type: 'service' },
        postgresql: { installed: false, active: false, enabled: false, desc: 'PostgreSQL 16 database server', pid: null, type: 'service' }
      },
      userUnits: {},
      dnfHistory: [
        { id: 1, cmd: 'install @minimal-environment podman cockpit dnf-automatic', date: '2026-11-20 10:15', action: 'Install', altered: 312 },
        { id: 2, cmd: 'upgrade --security', date: '2026-12-08 04:12', action: 'Upgrade', altered: 14 }
      ],
      firewall: {
        defaultZone: 'public',
        reloaded: false,
        zones: {
          public: {
            interfaces: ['ens192'],
            runtimeServices: ['cockpit', 'dhcpv6-client', 'ssh'],
            runtimePorts: [],
            runtimeRichRules: [],
            permanentServices: ['cockpit', 'dhcpv6-client', 'ssh'],
            permanentPorts: [],
            permanentRichRules: []
          },
          internal: {
            interfaces: [],
            runtimeServices: ['cockpit', 'dhcpv6-client', 'mdns', 'samba-client', 'ssh'],
            runtimePorts: [],
            runtimeRichRules: [],
            permanentServices: ['cockpit', 'dhcpv6-client', 'mdns', 'samba-client', 'ssh'],
            permanentPorts: [],
            permanentRichRules: []
          },
          dmz: {
            interfaces: [],
            runtimeServices: ['ssh'],
            runtimePorts: [],
            runtimeRichRules: [],
            permanentServices: ['ssh'],
            permanentPorts: [],
            permanentRichRules: []
          },
          trusted: {
            interfaces: [],
            runtimeServices: [],
            runtimePorts: [],
            runtimeRichRules: [],
            permanentServices: [],
            permanentPorts: [],
            permanentRichRules: []
          }
        }
      },
      selinuxPorts: {
        http_port_t: ['80/tcp', '81/tcp', '443/tcp', '488/tcp', '8008/tcp', '8009/tcp', '8443/tcp', '9000/tcp'],
        ssh_port_t: ['22/tcp'],
        postgresql_port_t: ['5432/tcp'],
        redis_port_t: ['6379/tcp']
      },
      selinuxFcontexts: [
        '/var/www(/.*)?          all files  system_u:object_r:httpd_sys_content_t:s0'
      ],
      nmConnections: [
        { name: 'prod-ens192', uuid: 'c4b2101a-7e31-4f9b-9a14-18c6e04f1101', type: 'ethernet', device: 'ens192', method: 'manual', ip: '192.168.10.50/24', gateway: '192.168.10.1', dns: '1.1.1.1,9.9.9.9', active: true },
        { name: 'lo', uuid: '8d1f7702-2c10-4b08-a2f2-001122334455', type: 'loopback', device: 'lo', method: 'manual', ip: '127.0.0.1/8', gateway: '', dns: '', active: true }
      ],
      btrfsSubvolumes: [
        { id: 256, gen: 142, top: 5, path: 'root' },
        { id: 257, gen: 140, top: 5, path: 'home' },
        { id: 258, gen: 139, top: 5, path: 'var_log' }
      ],
      containers: [
        { id: '7a3c9e12b401', image: 'quay.io/almalinuxorg/10-base:10.3', command: '"/usr/sbin/init"', created: '2 hours ago', status: 'Up 2 hours', ports: '0.0.0.0:8080->80/tcp', names: 'web-alma10', running: true },
        { id: '4d19f820a9c3', image: 'docker.io/library/nginx:1.26-alpine', command: '"nginx -g daemon o..."', created: '3 days ago', status: 'Exited (0) 3 days ago', ports: '', names: 'nginx-staging', running: false }
      ],
      images: [
        { repo: 'quay.io/almalinuxorg/10-base', tag: '10.3', id: 'a91f34c01b22', created: '5 days ago', size: '192 MB' },
        { repo: 'docker.io/library/nginx', tag: '1.26-alpine', id: '3b2e77d190a4', created: '2 weeks ago', size: '48.2 MB' },
        { repo: 'docker.io/valkey/valkey', tag: '8.0-alpine', id: '8c40d112ef09', created: '6 days ago', size: '41.6 MB' }
      ],
      volumes: [
        { driver: 'local', name: 'nginx-data' },
        { driver: 'local', name: 'valkey-data' }
      ]
    };
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getPromptLabel() {
    var cwdShort = '~';
    if (state && state.cwd && state.cwd !== '/home/admin') {
      if (state.cwd === '/') {
        cwdShort = '/';
      } else {
        var parts = state.cwd.split('/').filter(Boolean);
        cwdShort = parts.length ? parts[parts.length - 1] : '/';
      }
    }
    return '[admin@alma10-lab ' + cwdShort + ']$';
  }

  function cloneArr(arr) {
    return (arr || []).slice();
  }

  function formatTable(rows, padding) {
    var pad = padding || 2;
    if (!rows.length) return '';
    var widths = [];
    for (var r = 0; r < rows.length; r++) {
      for (var c = 0; c < rows[r].length; c++) {
        var len = String(rows[r][c] || '').length;
        if (!widths[c] || len > widths[c]) widths[c] = len;
      }
    }
    var out = [];
    for (var i = 0; i < rows.length; i++) {
      var line = '';
      for (var j = 0; j < rows[i].length; j++) {
        var cell = String(rows[i][j] || '');
        if (j < rows[i].length - 1) {
          var gap = (widths[j] - cell.length) + pad;
          line += cell + new Array(gap + 1).join(' ');
        } else {
          line += cell;
        }
      }
      out.push(line);
    }
    return out.join('\n');
  }

  // Split chained commands on && and ; outside quotes
  function splitChainedCommands(input) {
    var cmds = [];
    var current = '';
    var quote = null;
    for (var i = 0; i < input.length; i++) {
      var ch = input.charAt(i);
      if (quote) {
        if (ch === quote && input.charAt(i - 1) !== '\\') {
          quote = null;
        }
        current += ch;
        continue;
      }
      if (ch === '\'' || ch === '"') {
        quote = ch;
        current += ch;
        continue;
      }
      if (ch === '&' && input.charAt(i + 1) === '&') {
        if (current.trim()) cmds.push(current.trim());
        current = '';
        i++;
        continue;
      }
      if (ch === ';') {
        if (current.trim()) cmds.push(current.trim());
        current = '';
        continue;
      }
      current += ch;
    }
    if (current.trim()) cmds.push(current.trim());
    return cmds;
  }

  // Split pipe segments outside quotes
  function splitPipeline(cmdStr) {
    var segs = [];
    var current = '';
    var quote = null;
    for (var i = 0; i < cmdStr.length; i++) {
      var ch = cmdStr.charAt(i);
      if (quote) {
        if (ch === quote && cmdStr.charAt(i - 1) !== '\\') {
          quote = null;
        }
        current += ch;
        continue;
      }
      if (ch === '\'' || ch === '"') {
        quote = ch;
        current += ch;
        continue;
      }
      if (ch === '|') {
        if (current.trim()) segs.push(current.trim());
        current = '';
        continue;
      }
      current += ch;
    }
    if (current.trim()) segs.push(current.trim());
    return segs;
  }

  function tokenizeArgs(str) {
    var tokens = [];
    var current = '';
    var quote = null;
    var hasToken = false;
    for (var i = 0; i < str.length; i++) {
      var ch = str.charAt(i);
      if (quote) {
        if (ch === quote && str.charAt(i - 1) !== '\\') {
          quote = null;
        } else {
          current += ch;
        }
        hasToken = true;
        continue;
      }
      if (ch === '\'' || ch === '"') {
        quote = ch;
        hasToken = true;
        continue;
      }
      if (/\s/.test(ch)) {
        if (hasToken) {
          tokens.push(current);
          current = '';
          hasToken = false;
        }
        continue;
      }
      current += ch;
      hasToken = true;
    }
    if (hasToken) tokens.push(current);
    return tokens;
  }

  function applyPipeFilter(text, pipeTokens) {
    if (!pipeTokens || !pipeTokens.length) return text;
    var cmd = pipeTokens[0];
    var args = pipeTokens.slice(1);
    var lines = String(text || '').split('\n');

    if (cmd === 'grep' || cmd === 'egrep') {
      var ignoreCase = false;
      var extended = cmd === 'egrep';
      var invert = false;
      var pattern = '';
      for (var i = 0; i < args.length; i++) {
        var a = args[i];
        if (a.charAt(0) === '-' && a.length > 1) {
          if (a.indexOf('i') !== -1) ignoreCase = true;
          if (a.indexOf('E') !== -1) extended = true;
          if (a.indexOf('v') !== -1) invert = true;
        } else if (!pattern) {
          pattern = a;
        }
      }
      if (!pattern) return text;
      var re = null;
      try {
        re = new RegExp(extended ? pattern : pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), ignoreCase ? 'i' : '');
      } catch (e) {
        return text;
      }
      return lines.filter(function (l) {
        var matched = re.test(l);
        return invert ? !matched : matched;
      }).join('\n');
    }

    if (cmd === 'head' || cmd === 'tail') {
      var n = 10;
      for (var j = 0; j < args.length; j++) {
        if (args[j] === '-n' && args[j + 1]) {
          n = parseInt(args[j + 1], 10) || 10;
        } else if (/^-\d+$/.test(args[j])) {
          n = parseInt(args[j].slice(1), 10) || 10;
        }
      }
      return cmd === 'head' ? lines.slice(0, n).join('\n') : lines.slice(-n).join('\n');
    }

    if (cmd === 'wc') {
      if (args.indexOf('-l') !== -1) {
        return String(text ? lines.length : 0);
      }
      return String(lines.length) + ' ' + String(String(text || '').split(/\s+/).filter(Boolean).length) + ' ' + String(String(text || '').length);
    }

    return text;
  }

  function normalizeServiceName(name) {
    if (!name) return '';
    if (state.services[name]) return name;
    var stripped = name.replace(/\.service$/, '');
    if (state.services[stripped]) return stripped;
    return name;
  }

  function getVirtualFileContent(filePath) {
    if (!filePath) return null;
    var p = filePath.replace(/^~/, '/home/admin');
    if (p === '/etc/almalinux-release' || p === '/etc/redhat-release') {
      return 'AlmaLinux release 10.3 (Mauve Lion)';
    }
    if (p === '/etc/os-release') {
      return [
        'NAME="AlmaLinux"',
        'VERSION="10.3 (Mauve Lion)"',
        'ID="almalinux"',
        'ID_LIKE="rhel centos fedora"',
        'VERSION_ID="10.3"',
        'PLATFORM_ID="platform:el10"',
        'PRETTY_NAME="AlmaLinux 10.3 (Mauve Lion)"',
        'ANSI_COLOR="0;34"',
        'LOGO="fedora-logo-icon"',
        'CPE_NAME="cpe:/o:almalinux:almalinux:10::baseos"',
        'HOME_URL="https://almalinux.org/"',
        'DOCUMENTATION_URL="https://wiki.almalinux.org/"',
        'BUG_REPORT_URL="https://bugs.almalinux.org/"',
        'ALMALINUX_MANTISBT_PROJECT="AlmaLinux-10"',
        'ALMALINUX_MANTISBT_PROJECT_VERSION="10.3"',
        'REDHAT_SUPPORT_PRODUCT="AlmaLinux"',
        'REDHAT_SUPPORT_PRODUCT_VERSION="10.3"'
      ].join('\n');
    }
    if (p === '/etc/dnf/automatic.conf') {
      return [
        '[commands]',
        'upgrade_type = default',
        'random_sleep = 0',
        'network_online_timeout = 60',
        'download_updates = yes',
        'apply_updates = no',
        'reboot = never',
        '',
        '[emitters]',
        'emit_via = stdio',
        '',
        '[email]',
        'email_from = root@alma10-lab.localdomain',
        'email_to = root',
        'email_host = localhost'
      ].join('\n');
    }
    if (p === '/etc/ssh/sshd_config.d/00-hardening.conf') {
      var kexLine = state.cryptoPolicy === 'DEFAULT:PQ'
        ? 'KexAlgorithms mlkem768x25519-sha256,sntrup761x25519-sha512@openssh.com'
        : '# Aktivujte DEFAULT:PQ pro vynucení mlkem768x25519-sha256';
      return [
        '# Drop-in s nejvyšší prioritou (abecedně před 01-* a 40-*)',
        'Port 22',
        'PermitRootLogin no',
        'PasswordAuthentication no',
        'PubkeyAuthentication yes',
        kexLine,
        'AllowUsers admin'
      ].join('\n');
    }
    if (p === '/etc/ssh/sshd_config.d/01-permitrootlogin.conf') {
      return '# Výchozí distribuční soubor\nPermitRootLogin prohibit-password';
    }
    if (p === '/etc/ssh/sshd_config.d/40-redhat-crypto-policies.conf') {
      return '# Řízeno přes update-crypto-policies (' + state.cryptoPolicy + ')\nInclude /etc/crypto-policies/back-ends/opensshserver.config';
    }
    if (p === '/etc/selinux/config') {
      return [
        '# This file controls the state of SELinux on the system.',
        'SELINUX=' + state.selinuxConfigured,
        'SELINUXTYPE=targeted'
      ].join('\n');
    }
    if (p === '/etc/crypto-policies/state/current') {
      return state.cryptoPolicy;
    }
    if (p.indexOf('/etc/NetworkManager/system-connections/') === 0 && p.slice(-13) === '.nmconnection') {
      var fname = p.slice('/etc/NetworkManager/system-connections/'.length);
      var c = null;
      for (var ci = 0; ci < state.nmConnections.length; ci++) {
        if (state.nmConnections[ci].name !== 'lo' && state.nmConnections[ci].name + '.nmconnection' === fname) {
          c = state.nmConnections[ci];
          break;
        }
      }
      if (!c && fname === 'ens192.nmconnection') {
        c = state.nmConnections[0];
      }
      if (!c) return null;
      return [
        '[connection]',
        'id=' + c.name,
        'uuid=' + c.uuid,
        'type=' + c.type,
        'interface-name=' + c.device,
        '',
        '[ipv4]',
        'method=' + c.method,
        'address1=' + c.ip + (c.gateway ? ',' + c.gateway : ''),
        'dns=' + (c.dns ? c.dns.replace(/,/g, ';') + ';' : '')
      ].join('\n');
    }
    if (p === '/var/log/leapp/leapp-report.txt') {
      return [
        'Risk Factor: low',
        'Title: ELevate preupgrade check for AlmaLinux 9 -> AlmaLinux 10',
        'Summary: System uses x86-64-v3 compatible CPU and Btrfs/XFS layout.',
        'Remediation: Review third-party repositories before running `leapp upgrade`.'
      ].join('\n');
    }
    return null;
  }

  // =========================================================================
  // COMMAND EXECUTORS
  // =========================================================================
  function execSingleCommand(rawSegment) {
    var tokens = tokenizeArgs(rawSegment);
    if (!tokens.length) return { output: '', exitCode: 0 };

    var usedSudo = false;
    if (tokens[0] === 'sudo') {
      usedSudo = true;
      tokens.shift();
      while (tokens.length && tokens[0].charAt(0) === '-') {
        if (tokens[0] === '-u' && tokens[1]) tokens.shift();
        tokens.shift();
      }
      if (!tokens.length) {
        return { output: 'usage: sudo <command> [args...]', exitCode: 1 };
      }
    }

    var cmd = tokens[0];
    var args = tokens.slice(1);

    // Clear
    if (cmd === 'clear') {
      return { output: '', exitCode: 0, clear: true };
    }

    // Help
    if (cmd === 'help') {
      return {
        exitCode: 0,
        output: [
          'AlmaLinux OS 10.3 (Mauve Lion) — Stavový terminálový simulátor',
          'Podporuje `sudo`, přepínače (-y, --now, -a, -t, -r), řetězení (&&, ;) a roury (| grep).',
          '',
          'Dostupné příkazy:',
          '  Systém & CPU:    cat, uname, arch, lscpu, /lib64/ld-linux-x86-64.so.2, hostnamectl,',
          '                   timedatectl, uptime, free, df, lsblk, btrfs, ls, pwd, whoami',
          '  DNF 4 & RPM:     dnf (--version, repolist, config-manager, install, upgrade,',
          '                   needs-restarting, history), rpm (-qa, -qi), leapp preupgrade',
          '  Služby & logy:   systemctl (status, start, stop, restart, enable --now, --failed,',
          '                   --user), journalctl, loginctl',
          '  Sítě & Firewall: nmcli, ip (addr, route), ss, firewall-cmd (--state, --list-all,',
          '                   --add-service, --add-port, --add-rich-rule, --reload)',
          '  Bezpečnost:      update-crypto-policies (--show, --set), sshd (-t, -T),',
          '                   getenforce, setenforce, sestatus, semanage, restorecon, ausearch,',
          '                   sq --version, sqv --version',
          '  Kontejnery & DB: podman (--version, ps, images, network, volume, info, run),',
          '                   valkey-cli (ping, info, set, get), nginx -t, httpd -t,',
          '                   mariadb --version, psql --version',
          '',
          'Tip: Použijte Tab pro doplňování příkazů/služeb a šipky Nahoru/Dolů pro historii.'
        ].join('\n')
      };
    }

    if (cmd === 'whoami') {
      return { exitCode: 0, output: usedSudo ? 'root' : 'admin' };
    }

    if (cmd === 'id') {
      return {
        exitCode: 0,
        output: usedSudo
          ? 'uid=0(root) gid=0(root) groups=0(root)'
          : 'uid=1000(admin) gid=1000(admin) groups=1000(admin),10(wheel)'
      };
    }

    if (cmd === 'pwd') {
      return { exitCode: 0, output: state.cwd };
    }

    if (cmd === 'echo') {
      return { exitCode: 0, output: args.join(' ') };
    }

    if (cmd === 'date') {
      return { exitCode: 0, output: 'Mon Dec 14 01:15:42 CET 2026' };
    }

    if (cmd === 'cd') {
      var target = args[0] || '/home/admin';
      if (target === '~') target = '/home/admin';
      else if (target === '..') {
        var pParts = state.cwd.split('/').filter(Boolean);
        pParts.pop();
        target = '/' + pParts.join('/');
      } else if (target.charAt(0) !== '/') {
        target = (state.cwd === '/' ? '' : state.cwd) + '/' + target;
      }
      state.cwd = target || '/';
      return { exitCode: 0, output: '' };
    }

    if (cmd === 'ls') {
      var lsLong = false;
      var lsAll = false;
      var lsPath = '';
      for (var l = 0; l < args.length; l++) {
        if (args[l].charAt(0) === '-') {
          if (args[l].indexOf('l') !== -1) lsLong = true;
          if (args[l].indexOf('a') !== -1) lsAll = true;
        } else {
          lsPath = args[l];
        }
      }
      var dir = (lsPath || state.cwd).replace(/^~/, '/home/admin').replace(/\/+$/, '') || '/';
      var entries = [];
      if (dir === '/etc/ssh/sshd_config.d') {
        entries = [
          '-rw-------. 1 root root  248 Dec 14 00:10 00-hardening.conf',
          '-rw-r--r--. 1 root root   62 Nov 16 12:00 01-permitrootlogin.conf',
          '-rw-r--r--. 1 root root   94 Nov 16 12:00 40-redhat-crypto-policies.conf',
          '-rw-r--r--. 1 root root  685 Nov 16 12:00 50-redhat.conf'
        ];
      } else if (dir === '/usr/share/containers') {
        entries = [
          '-rw-r--r--. 1 root root 19420 Nov 16 12:00 containers.conf',
          '-rw-r--r--. 1 root root   421 Nov 16 12:00 mounts.conf',
          '-rw-r--r--. 1 root root  1840 Nov 16 12:00 registries.conf',
          '-rw-r--r--. 1 root root 11240 Nov 16 12:00 seccomp.json',
          '-rw-r--r--. 1 root root  5120 Nov 16 12:00 storage.conf',
          'drwxr-xr-x. 2 root root    60 Nov 16 12:00 systemd'
        ];
      } else if (dir === '/etc/containers') {
        entries = [
          '-rw-r--r--. 1 root root  128 Nov 16 12:00 policy.json',
          'drwxr-xr-x. 2 root root   40 Nov 16 12:00 registries.conf.d',
          'drwxr-xr-x. 2 root root   24 Nov 16 12:00 systemd'
        ];
      } else if (dir === '/etc/NetworkManager/system-connections') {
        entries = state.nmConnections
          .filter(function (c) { return c.name !== 'lo'; })
          .map(function (c) {
            return '-rw-------. 1 root root  312 Dec 14 00:05 ' + c.name + '.nmconnection';
          });
      } else if (dir === '/home/admin/.config/containers/systemd') {
        var userNames = Object.keys(state.userUnits);
        entries = userNames.length
          ? userNames.map(function (u) { return '-rw-r--r--. 1 admin admin  340 Dec 14 00:12 ' + u.replace(/\.service$/, '.container'); })
          : ['# (prázdný — vložte své rootless .container soubory)'];
      } else if (dir === '/home/admin') {
        entries = [
          'drwx------. 3 admin admin  96 Nov 16 12:00 .config',
          '-rw-r--r--. 1 admin admin 141 Nov 16 12:00 .bash_profile',
          '-rw-r--r--. 1 admin admin 492 Nov 16 12:00 .bashrc',
          'drwxr-xr-x. 2 admin admin  40 Dec 14 00:00 quadlets'
        ];
      } else {
        entries = [
          'drwxr-xr-x. 2 root root  4096 Nov 16 12:00 etc',
          'drwxr-xr-x. 2 root root  4096 Nov 16 12:00 srv',
          'drwxr-xr-x. 2 root root  4096 Nov 16 12:00 usr',
          'drwxr-xr-x. 2 root root  4096 Nov 16 12:00 var'
        ];
      }
      if (!lsLong) {
        var shortNames = entries.map(function (line) {
          if (line.charAt(0) === '#') return line;
          var parts = line.split(/\s+/);
          var name = parts[parts.length - 1];
          return (!lsAll && name.charAt(0) === '.' && name !== '.') ? null : name;
        }).filter(Boolean);
        return { exitCode: 0, output: shortNames.join('  ') };
      }
      var filtered = entries.filter(function (line) {
        if (lsAll || line.charAt(0) === '#') return true;
        var parts = line.split(/\s+/);
        var name = parts[parts.length - 1];
        return name.charAt(0) !== '.';
      });
      return { exitCode: 0, output: 'total ' + (filtered.length * 4) + '\n' + filtered.join('\n') };
    }

    if (cmd === 'cat') {
      var targetFile = args[0];
      if (!targetFile) {
        return { exitCode: 1, output: 'cat: chybí cesta k souboru (např. cat /etc/almalinux-release)' };
      }
      var content = getVirtualFileContent(targetFile);
      if (content === null) {
        return { exitCode: 1, output: 'cat: ' + targetFile + ': No such file or directory' };
      }
      if (targetFile === '/etc/almalinux-release' || targetFile === '/etc/os-release') {
        state.checkedReleaseOrKernel = true;
      }
      return { exitCode: 0, output: content };
    }

    if (cmd === 'uname') {
      state.checkedReleaseOrKernel = true;
      var uFlag = args[0] || '-s';
      if (uFlag === '-r') return { exitCode: 0, output: '6.12.0-264.16.1.el10_3.x86_64' };
      if (uFlag === '-m') return { exitCode: 0, output: 'x86_64' };
      if (uFlag === '-n') return { exitCode: 0, output: state.hostname };
      if (uFlag === '-a') {
        return {
          exitCode: 0,
          output: 'Linux ' + state.hostname + ' 6.12.0-264.16.1.el10_3.x86_64 #1 SMP PREEMPT_DYNAMIC Thu Nov 12 14:22:10 UTC 2026 x86_64 GNU/Linux'
        };
      }
      return { exitCode: 0, output: 'Linux' };
    }

    if (cmd === 'arch') {
      return { exitCode: 0, output: 'x86_64' };
    }

    if (cmd === 'lscpu') {
      state.checkedCpu = true;
      return {
        exitCode: 0,
        output: [
          'Architecture:             x86_64',
          '  CPU op-mode(s):         32-bit, 64-bit',
          '  Address sizes:          48 bits physical, 48 bits virtual',
          '  Byte Order:             Little Endian',
          'CPU(s):                   4',
          '  On-line CPU(s) list:    0-3',
          'Vendor ID:                AuthenticAMD',
          '  Model name:             AMD EPYC 9354 32-Core Processor (AlmaLinux x86-64-v3)',
          '  CPU family:             25',
          '  Model:                  17',
          'Virtualization features:',
          '  Hypervisor vendor:      KVM',
          'Flags:                    fpu vme de pse tsc msr pae mce cx8 apic sep mtrr pge mca cmov pat pse36 clflush mmx fxsr sse sse2 syscall nx mmxext fxsr_opt pdpe1gb rdtscp lm constant_tsc rep_good nopl nonstop_tsc cpuid extd_apicid pni pclmulqdq ssse3 fma cx16 sse4_1 sse4_2 x2apic movbe popcnt aes xsave avx f16c rdrand hypervisor lahf_lm cmp_legacy svm cr8_legacy abm sse4a misalignsse 3dnowprefetch osvw topoext perfctr_core ssbd ibrs ibpb stibp vmmcall fsgsbase bmi1 avx2 smep bmi2 erms invpcid rdseed adx smap clflushopt clwb sha_ni xsaveopt xsavec xgetbv1 xsaves clzero',
          'ISA úroveň:               x86-64-v3 (podporováno: AVX2, BMI1, BMI2, FMA, MOVBE)'
        ].join('\n')
      };
    }

    if (cmd === '/lib64/ld-linux-x86-64.so.2') {
      state.checkedCpu = true;
      return {
        exitCode: 0,
        output: [
          'Usage: /lib64/ld-linux-x86-64.so.2 [OPTION]... EXECUTABLE-FILE [ARGS-FOR-PROGRAM...]',
          'GNU C Library (glibc 2.39) dynamic linker/loader — AlmaLinux 10.3',
          '',
          'Subdirectories of glibc-hwcaps directories, in priority order:',
          '  x86-64-v4',
          '  x86-64-v3 (supported, searched)',
          '  x86-64-v2 (supported, searched)'
        ].join('\n')
      };
    }

    if (cmd === 'hostnamectl') {
      return {
        exitCode: 0,
        output: [
          ' Static hostname: ' + state.hostname,
          '       Icon name: computer-vm',
          '         Chassis: vm',
          '      Machine ID: 9c4f1e22d7a440a29e74b5b31a8021de',
          '         Boot ID: 41a2b3c4d5e64f7890123456789abcde',
          '  Virtualization: kvm',
          'Operating System: AlmaLinux 10.3 (Mauve Lion)',
          '     CPE OS Name: cpe:/o:almalinux:almalinux:10::baseos',
          '          Kernel: Linux 6.12.0-264.16.1.el10_3.x86_64',
          '    Architecture: x86-64',
          ' Hardware Vendor: QEMU',
          '  Hardware Model: Standard PC (Q35 + ICH9, 2009)'
        ].join('\n')
      };
    }

    if (cmd === 'timedatectl') {
      return {
        exitCode: 0,
        output: [
          '               Local time: Mon 2026-12-14 01:15:42 CET',
          '           Universal time: Mon 2026-12-14 00:15:42 UTC',
          '                 RTC time: Mon 2026-12-14 00:15:42',
          '                Time zone: Europe/Prague (CET, +0100)',
          'System clock synchronized: yes',
          '              NTP service: active',
          '          RTC in local TZ: no'
        ].join('\n')
      };
    }

    if (cmd === 'uptime') {
      return { exitCode: 0, output: ' 01:15:42 up 14 days,  3:21,  1 user,  load average: 0.14, 0.18, 0.12' };
    }

    if (cmd === 'free') {
      var human = args.indexOf('-h') !== -1;
      if (human) {
        return {
          exitCode: 0,
          output: [
            '               total        used        free      shared  buff/cache   available',
            'Mem:            15Gi       2.1Gi        10Gi        24Mi       3.4Gi        13Gi',
            'Swap:          4.0Gi          0B       4.0Gi'
          ].join('\n')
        };
      }
      return {
        exitCode: 0,
        output: [
          '               total        used        free      shared  buff/cache   available',
          'Mem:        16084200     2214800    10421000       24576     3448400    13512000',
          'Swap:        4194300           0     4194300'
        ].join('\n')
      };
    }

    if (cmd === 'df') {
      var showType = args.indexOf('-Th') !== -1 || args.indexOf('-T') !== -1;
      if (showType) {
        return {
          exitCode: 0,
          output: formatTable([
            ['Filesystem', 'Type', 'Size', 'Used', 'Avail', 'Use%', 'Mounted on'],
            ['/dev/vda3', 'btrfs', '48G', '6.5G', '41G', '14%', '/'],
            ['devtmpfs', 'devtmpfs', '4.0M', '0', '4.0M', '0%', '/dev'],
            ['tmpfs', 'tmpfs', '7.7G', '0', '7.7G', '0%', '/dev/shm'],
            ['/dev/vda3', 'btrfs', '48G', '6.5G', '41G', '14%', '/home'],
            ['/dev/vda2', 'ext4', '974M', '286M', '621M', '32%', '/boot'],
            ['/dev/vda1', 'vfat', '599M', '7.2M', '592M', '2%', '/boot/efi']
          ])
        };
      }
      return {
        exitCode: 0,
        output: formatTable([
          ['Filesystem', 'Size', 'Used', 'Avail', 'Use%', 'Mounted on'],
          ['/dev/vda3', '48G', '6.5G', '41G', '14%', '/'],
          ['/dev/vda3', '48G', '6.5G', '41G', '14%', '/home'],
          ['/dev/vda2', '974M', '286M', '621M', '32%', '/boot'],
          ['/dev/vda1', '599M', '7.2M', '592M', '2%', '/boot/efi']
        ])
      };
    }

    if (cmd === 'lsblk') {
      if (args.indexOf('-f') !== -1) {
        return {
          exitCode: 0,
          output: [
            'NAME   FSTYPE FSVER LABEL          UUID                                 FSAVAIL FSUSE% MOUNTPOINTS',
            'vda',
            '├─vda1 vfat   FAT32                C1D2-E3F4                             591.8M     1% /boot/efi',
            '├─vda2 ext4   1.0                  7a2b3c4d-1122-4433-8899-aabbccddeeff  621.4M    29% /boot',
            '└─vda3 btrfs        almalinux_root 8f3a1c2e-9b4d-4e7a-81c3-5f6a2d8e9012   41.2G    14% /home',
            '                                                                                       /'
          ].join('\n')
        };
      }
      return {
        exitCode: 0,
        output: [
          'NAME   MAJ:MIN RM  SIZE RO TYPE MOUNTPOINTS',
          'vda    253:0    0   50G  0 disk',
          '├─vda1 253:1    0  600M  0 part /boot/efi',
          '├─vda2 253:2    0    1G  0 part /boot',
          '└─vda3 253:3    0 48.4G  0 part /home',
          '                                /'
        ].join('\n')
      };
    }

    if (cmd === 'btrfs') {
      var bSub = args[0] || '';
      var bAction = args[1] || '';
      if (bSub === 'subvolume' && bAction === 'list') {
        return {
          exitCode: 0,
          output: state.btrfsSubvolumes.map(function (sv) {
            return 'ID ' + sv.id + ' gen ' + sv.gen + ' top level ' + sv.top + ' path ' + sv.path;
          }).join('\n')
        };
      }
      if (bSub === 'subvolume' && bAction === 'snapshot') {
        var snapName = args[args.length - 1] || 'snap-' + Date.now();
        var nextId = 259 + state.btrfsSubvolumes.length;
        state.btrfsSubvolumes.push({ id: nextId, gen: 155, top: 5, path: snapName.replace(/^\/+/, '') });
        return { exitCode: 0, output: "Create a snapshot of '" + (args[2] || '/') + "' in '" + snapName + "'" };
      }
      if (bSub === 'filesystem' && bAction === 'show') {
        return {
          exitCode: 0,
          output: [
            "Label: 'almalinux_root'  uuid: 8f3a1c2e-9b4d-4e7a-81c3-5f6a2d8e9012",
            '\tTotal devices 1 FS bytes used 6.42GiB',
            '\tdevid    1 size 48.00GiB used 8.02GiB path /dev/vda3'
          ].join('\n')
        };
      }
      return { exitCode: 0, output: 'btrfs-progs v6.12 — Podporované příkazy: `btrfs subvolume list /`, `btrfs filesystem show`' };
    }

    // DNF 4
    if (cmd === 'dnf' || cmd === 'yum') {
      if (args.indexOf('--version') !== -1) {
        return {
          exitCode: 0,
          output: [
            '4.20.0',
            '  Installed: dnf-0:4.20.0-8.el10.noarch at Mon Nov 16 12:00:00 2026',
            '  Built    : AlmaLinux Packaging Team <packager@almalinux.org> at Nov 2026'
          ].join('\n')
        };
      }

      var dnfCleanArgs = args.filter(function (a) { return a !== '-y' && a !== '--assumeyes' && a !== '-q' && a !== '--quiet'; });
      var dSub = dnfCleanArgs[0] || '';

      if (dSub === 'repolist') {
        var showAllRepos = args.indexOf('--all') !== -1;
        var repoRows = [['repo id', 'repo name', 'status']];
        Object.keys(state.repos).forEach(function (rid) {
          var r = state.repos[rid];
          if (showAllRepos || r.enabled) {
            repoRows.push([r.id, r.name, r.enabled ? 'enabled' : 'disabled']);
          }
        });
        return { exitCode: 0, output: formatTable(repoRows) };
      }

      if (dSub === 'config-manager') {
        var enabledTarget = null;
        var disabledTarget = null;
        for (var di = 1; di < dnfCleanArgs.length; di++) {
          var arg = dnfCleanArgs[di];
          if (arg.indexOf('--set-enabled=') === 0) enabledTarget = arg.split('=')[1];
          else if (arg === '--set-enabled' && dnfCleanArgs[di + 1]) enabledTarget = dnfCleanArgs[++di];
          else if (arg.indexOf('--set-disabled=') === 0) disabledTarget = arg.split('=')[1];
          else if (arg === '--set-disabled' && dnfCleanArgs[di + 1]) disabledTarget = dnfCleanArgs[++di];
        }
        if (enabledTarget && state.repos[enabledTarget]) {
          state.repos[enabledTarget].enabled = true;
          return { exitCode: 0, output: 'Repozitář "' + enabledTarget + '" byl povolen.' };
        }
        if (disabledTarget && state.repos[disabledTarget]) {
          state.repos[disabledTarget].enabled = false;
          return { exitCode: 0, output: 'Repozitář "' + disabledTarget + '" byl zakázán.' };
        }
        return { exitCode: 1, output: 'Použití: sudo dnf config-manager --set-enabled crb' };
      }

      if (dSub === 'install') {
        var pkgs = dnfCleanArgs.slice(1).filter(function (p) { return p.charAt(0) !== '-'; });
        if (!pkgs.length) {
          return { exitCode: 1, output: 'Error: No packages specified.' };
        }
        var installedNow = [];
        var already = [];
        var unknown = [];
        for (var pi = 0; pi < pkgs.length; pi++) {
          var pn = pkgs[pi];
          if (!state.packages[pn]) {
            unknown.push(pn);
          } else if (state.packages[pn].installed) {
            already.push(pn + '-' + state.packages[pn].version + '.' + state.packages[pn].arch);
          } else {
            state.packages[pn].installed = true;
            installedNow.push(pn);
            if (pn === 'epel-release') state.repos.epel.enabled = true;
            if (pn === 'valkey') state.services.valkey.installed = true;
            if (pn === 'nginx') state.services.nginx.installed = true;
            if (pn === 'httpd') state.services.httpd.installed = true;
            if (pn === 'mariadb-server') state.services.mariadb.installed = true;
            if (pn === 'postgresql-server') state.services.postgresql.installed = true;
          }
        }
        if (unknown.length && !installedNow.length && !already.length) {
          return { exitCode: 1, output: 'No match for argument: ' + unknown.join(', ') + '\nError: Unable to find a match' };
        }
        var outLines = ['Last metadata expiration check: 0:04:18 ago on Mon Dec 14 01:11:24 2026.'];
        already.forEach(function (a) { outLines.push('Package ' + a + ' is already installed.'); });
        if (installedNow.length) {
          state.dnfHistory.push({
            id: state.dnfHistory.length + 1,
            cmd: 'install ' + installedNow.join(' '),
            date: '2026-12-14 01:15',
            action: 'Install',
            altered: installedNow.length
          });
          outLines.push('Dependencies resolved.');
          outLines.push('================================================================================');
          outLines.push(' Package            Arch       Version                  Repository        Size');
          outLines.push('================================================================================');
          outLines.push('Installing:');
          installedNow.forEach(function (n) {
            var meta = state.packages[n];
            var repo = n === 'epel-release' ? 'extras' : 'appstream';
            var repoPad = new Array(Math.max(2, 18 - repo.length)).join(' ');
            outLines.push(' ' + n + new Array(Math.max(2, 19 - n.length)).join(' ') + meta.arch + '     ' + meta.version + '          ' + repo + repoPad + '1.4 M');
          });
          outLines.push('');
          outLines.push('Transaction Summary');
          outLines.push('================================================================================');
          outLines.push('Install  ' + installedNow.length + ' Package(s)');
          outLines.push('');
          outLines.push('Running transaction check');
          outLines.push('Transaction check succeeded.');
          outLines.push('Running transaction');
          installedNow.forEach(function (n) {
            outLines.push('  Installing       : ' + n + '-' + state.packages[n].version + '.' + state.packages[n].arch + ' [RPM-GPG-KEY-AlmaLinux-10 OK]');
          });
          outLines.push('Complete!');
        } else {
          outLines.push('Nothing to do.\nComplete!');
        }
        return { exitCode: 0, output: outLines.join('\n') };
      }

      if (dSub === 'remove' || dSub === 'erase') {
        var rPkgs = dnfCleanArgs.slice(1).filter(function (p) { return p.charAt(0) !== '-'; });
        var removed = [];
        rPkgs.forEach(function (pn) {
          if (state.packages[pn] && state.packages[pn].installed) {
            state.packages[pn].installed = false;
            removed.push(pn);
          }
        });
        if (!removed.length) return { exitCode: 0, output: 'No packages marked for removal.\nNothing to do.' };
        return { exitCode: 0, output: 'Removed:\n  ' + removed.join('\n  ') + '\nComplete!' };
      }

      if (dSub === 'upgrade' || dSub === 'update') {
        var isSec = args.indexOf('--security') !== -1;
        state.dnfHistory.push({
          id: state.dnfHistory.length + 1,
          cmd: dSub + (isSec ? ' --security' : ''),
          date: '2026-12-14 01:15',
          action: 'Upgrade',
          altered: 2
        });
        return {
          exitCode: 0,
          output: [
            'Last metadata expiration check: 0:02:11 ago on Mon Dec 14 01:13:31 2026.',
            isSec ? 'Applying security errata advisories (ALSA-2026)...' : 'Dependencies resolved.',
            'Upgrading:',
            '  openssl-libs   x86_64   3.2.2-12.el10_3   baseos   2.1 M',
            '  curl           x86_64   8.9.1-4.el10_3    baseos   354 k',
            '',
            'Complete!'
          ].join('\n')
        };
      }

      if (dSub === 'needs-restarting') {
        return {
          exitCode: 0,
          output: 'No core libraries or services have been updated since boot-up.\nReboot should not be necessary.'
        };
      }

      if (dSub === 'history') {
        var hSub = dnfCleanArgs[1] || '';
        if (hSub === 'info') {
          var lastTx = state.dnfHistory[state.dnfHistory.length - 1];
          return {
            exitCode: 0,
            output: [
              'Transaction ID : ' + lastTx.id,
              'Begin time     : ' + lastTx.date,
              'User           : admin <admin>',
              'Return-Code    : Success',
              'Command Line   : ' + lastTx.cmd,
              'Packages Altered: ' + lastTx.altered
            ].join('\n')
          };
        }
        var hRows = [['ID', 'Command line', 'Date and time', 'Action(s)', 'Altered']];
        state.dnfHistory.slice().reverse().forEach(function (tx) {
          hRows.push([String(tx.id), tx.cmd, tx.date, tx.action, String(tx.altered)]);
        });
        return { exitCode: 0, output: formatTable(hRows) };
      }

      if (dSub === 'list') {
        return {
          exitCode: 0,
          output: Object.keys(state.packages).filter(function (k) { return state.packages[k].installed; })
            .map(function (k) { return k + '.' + state.packages[k].arch + '   ' + state.packages[k].version + '   @System'; })
            .join('\n')
        };
      }

      if (dSub === 'info' && dnfCleanArgs[1]) {
        var pMeta = state.packages[dnfCleanArgs[1]];
        if (!pMeta) return { exitCode: 1, output: 'Error: No matching Packages to list' };
        return {
          exitCode: 0,
          output: [
            'Name         : ' + dnfCleanArgs[1],
            'Version      : ' + pMeta.version,
            'Architecture : ' + pMeta.arch,
            'Summary      : ' + pMeta.summary,
            'License      : GPLv2+ / MIT',
            'Repository   : ' + (pMeta.installed ? '@System' : 'appstream')
          ].join('\n')
        };
      }

      if (dSub === 'search' && dnfCleanArgs[1]) {
        var term = dnfCleanArgs[1].toLowerCase();
        var matches = Object.keys(state.packages).filter(function (k) {
          return k.toLowerCase().indexOf(term) !== -1 || state.packages[k].summary.toLowerCase().indexOf(term) !== -1;
        });
        if (!matches.length) return { exitCode: 1, output: 'No matches found.' };
        return {
          exitCode: 0,
          output: '======================== Name Exactly Matched: ' + term + ' ========================\n' +
            matches.map(function (k) { return k + '.' + state.packages[k].arch + ' : ' + state.packages[k].summary; }).join('\n')
        };
      }

      return { exitCode: 0, output: 'dnf 4.20.0 — Použijte např. `dnf repolist`, `dnf install valkey`, `dnf history`.' };
    }

    if (cmd === 'rpm') {
      var rFlag = args[0] || '-qa';
      if (rFlag === '-qa') {
        return {
          exitCode: 0,
          output: Object.keys(state.packages)
            .filter(function (k) { return state.packages[k].installed; })
            .map(function (k) { return k + '-' + state.packages[k].version + '.' + state.packages[k].arch; })
            .join('\n')
        };
      }
      if ((rFlag === '-qi' || rFlag === '-q') && args[1]) {
        var rp = state.packages[args[1]];
        if (!rp || !rp.installed) return { exitCode: 1, output: 'package ' + args[1] + ' is not installed' };
        if (rFlag === '-q') return { exitCode: 0, output: args[1] + '-' + rp.version + '.' + rp.arch };
        return {
          exitCode: 0,
          output: [
            'Name        : ' + args[1],
            'Version     : ' + rp.version,
            'Architecture: ' + rp.arch,
            'Vendor      : AlmaLinux',
            'Packager    : AlmaLinux Packaging Team',
            'Signature   : RSA/SHA256, Key ID RPM-GPG-KEY-AlmaLinux-10',
            'Summary     : ' + rp.summary
          ].join('\n')
        };
      }
      return { exitCode: 0, output: 'RPM version 4.19.1.1' };
    }

    // SYSTEMCTL
    if (cmd === 'systemctl') {
      var isUser = args.indexOf('--user') !== -1;
      var hasNow = args.indexOf('--now') !== -1;
      var hasFailed = args.indexOf('--failed') !== -1;
      var sClean = args.filter(function (a) { return a !== '--user' && a !== '--now' && a !== '--no-pager' && a !== '--failed'; });
      var sAct = hasFailed && (!sClean.length || sClean[0] === 'list-units') ? '--failed' : (sClean[0] || 'list-units');
      var sUnit = sClean[1] ? normalizeServiceName(sClean[1]) : '';

      if (isUser) {
        if (sAct === 'daemon-reload') {
          return { exitCode: 0, output: 'Uživatelské systemd & Podman Quadlet jednotky přegenerovány (~/.config/containers/systemd/).' };
        }
        if (sAct === 'status') {
          var uLines = [
            '● ' + state.hostname,
            '    State: running',
            '    Units: ' + (42 + Object.keys(state.userUnits).length) + ' loaded (including Podman Quadlets)',
            '   CGroup: /user.slice/user-1000.slice/user@1000.service'
          ];
          Object.keys(state.userUnits).forEach(function (un) {
            uLines.push('           ├─' + un + ' (active/running)');
          });
          return { exitCode: 0, output: uLines.join('\n') };
        }
        if (sAct === 'enable' || sAct === 'start' || sAct === 'restart') {
          if (!sUnit) return { exitCode: 1, output: 'Chybí název uživatelské jednotky.' };
          var uName = sUnit.replace(/\.service$/, '');
          state.userUnits[uName + '.service'] = true;
          if (hasNow || sAct === 'start' || sAct === 'restart') {
            var exists = state.containers.some(function (c) { return c.names === uName; });
            if (!exists) {
              state.containers.push({
                id: '9e21b40c' + String(1000 + state.containers.length),
                image: uName.indexOf('valkey') !== -1 ? 'docker.io/valkey/valkey:8.0-alpine' : (uName.indexOf('postgres') !== -1 ? 'docker.io/library/postgres:16-alpine' : 'docker.io/library/nginx:1.26-alpine'),
                command: '"quadlet-entrypoint"',
                created: 'Just now',
                status: 'Up Less than a second',
                ports: uName.indexOf('valkey') !== -1 ? '0.0.0.0:6379->6379/tcp' : '0.0.0.0:8080->80/tcp',
                names: uName,
                running: true
              });
            }
          }
          return {
            exitCode: 0,
            output: "Created symlink /home/admin/.config/systemd/user/default.target.wants/" + uName + ".service → /home/admin/.config/containers/systemd/" + uName + ".container."
          };
        }
        return { exitCode: 0, output: 'Uživatelský systemd manager běží (Podman Quadlet ready).' };
      }

      if (sAct === 'daemon-reload') {
        return { exitCode: 0, output: '' };
      }

      if (sAct === '--failed') {
        return {
          exitCode: 0,
          output: '  UNIT LOAD ACTIVE SUB DESCRIPTION\n0 loaded units listed.'
        };
      }

      if (sAct === 'list-units') {
        var uRows = [['UNIT', 'LOAD', 'ACTIVE', 'SUB', 'DESCRIPTION']];
        Object.keys(state.services).forEach(function (k) {
          var sv = state.services[k];
          if (!sv.installed) return;
          var unitSuffix = sv.type === 'service' ? '.service' : '';
          uRows.push([
            k + unitSuffix,
            'loaded',
            sv.active ? 'active' : 'inactive',
            sv.active ? (sv.type === 'timer' ? 'waiting' : (sv.type === 'socket' ? 'listening' : 'running')) : 'dead',
            sv.desc
          ]);
        });
        return { exitCode: 0, output: formatTable(uRows) };
      }

      if (sAct === 'list-timers') {
        return {
          exitCode: 0,
          output: [
            'NEXT                        LEFT        LAST                        PASSED       UNIT                         ACTIVATES',
            'Mon 2026-12-14 02:00:00 CET 44min left  Sun 2026-12-13 02:00:00 CET 23h ago      dnf-automatic.timer          dnf-automatic.service',
            'Mon 2026-12-14 03:30:00 CET 2h left     Sun 2026-12-13 03:30:00 CET 21h ago      podman-auto-update.timer     podman-auto-update.service'
          ].join('\n')
        };
      }

      if (!sUnit || !state.services[sUnit]) {
        if (sAct === 'enable' || sAct === 'start' || sAct === 'restart') {
          var qName = (sClean[1] || 'quadlet').replace(/\.service$/, '');
          state.containers.push({
            id: '5f11a20e' + String(1000 + state.containers.length),
            image: 'quay.io/almalinuxorg/10-base:10.3',
            command: '"systemd-quadlet"',
            created: 'Just now',
            status: 'Up Less than a second',
            ports: '0.0.0.0:8080->80/tcp',
            names: qName,
            running: true
          });
          return { exitCode: 0, output: 'Jednotka ' + qName + '.service byla aktivována.' };
        }
        return { exitCode: 4, output: 'Unit ' + (sClean[1] || '') + ' could not be found.' };
      }

      var svcObj = state.services[sUnit];
      if (!svcObj.installed) {
        return { exitCode: 1, output: 'Failed to ' + sAct + ' unit: Unit file ' + sUnit + '.service does not exist. (Nainstalujte nejdříve balíček přes `sudo dnf install ' + sUnit + '`)' };
      }

      if (sAct === 'status') {
        var dot = svcObj.active ? '●' : '○';
        var activeStr = svcObj.active
          ? 'active (' + (svcObj.type === 'timer' ? 'waiting' : (svcObj.type === 'socket' ? 'listening' : 'running')) + ') since Mon 2026-12-14 00:01:12 CET'
          : 'inactive (dead)';
        return {
          exitCode: svcObj.active ? 0 : 3,
          output: [
            dot + ' ' + sUnit + (svcObj.type === 'service' ? '.service' : '') + ' - ' + svcObj.desc,
            '     Loaded: loaded (/usr/lib/systemd/system/' + sUnit + (svcObj.type === 'service' ? '.service' : '') + '; ' + (svcObj.enabled ? 'enabled' : 'disabled') + '; preset: disabled)',
            '     Active: ' + activeStr,
            svcObj.pid ? '   Main PID: ' + svcObj.pid + ' (' + sUnit + ')' : '    Trigger: n/a'
          ].join('\n')
        };
      }

      if (sAct === 'start' || sAct === 'restart' || sAct === 'reload') {
        svcObj.active = true;
        if (!svcObj.pid && svcObj.type === 'service') svcObj.pid = 2400 + Math.floor(Math.random() * 500);
        if (sUnit === 'sshd' && state.cryptoPolicy === 'DEFAULT:PQ') {
          state.sshdRestartedAfterPqc = true;
        }
        return { exitCode: 0, output: '' };
      }

      if (sAct === 'stop') {
        svcObj.active = false;
        svcObj.pid = null;
        return { exitCode: 0, output: '' };
      }

      if (sAct === 'enable') {
        svcObj.enabled = true;
        var outEnable = 'Created symlink /etc/systemd/system/multi-user.target.wants/' + sUnit + (svcObj.type === 'service' ? '.service' : '') + ' → /usr/lib/systemd/system/' + sUnit + (svcObj.type === 'service' ? '.service' : '') + '.';
        if (hasNow) {
          svcObj.active = true;
          if (!svcObj.pid && svcObj.type === 'service') svcObj.pid = 2400 + Math.floor(Math.random() * 500);
          if (sUnit === 'sshd' && state.cryptoPolicy === 'DEFAULT:PQ') {
            state.sshdRestartedAfterPqc = true;
          }
        }
        return { exitCode: 0, output: outEnable };
      }

      if (sAct === 'disable') {
        svcObj.enabled = false;
        if (hasNow) {
          svcObj.active = false;
          svcObj.pid = null;
        }
        return { exitCode: 0, output: 'Removed "/etc/systemd/system/multi-user.target.wants/' + sUnit + '.service".' };
      }

      if (sAct === 'is-active') {
        return { exitCode: svcObj.active ? 0 : 3, output: svcObj.active ? 'active' : 'inactive' };
      }
      if (sAct === 'is-enabled') {
        return { exitCode: svcObj.enabled ? 0 : 1, output: svcObj.enabled ? 'enabled' : 'disabled' };
      }

      return { exitCode: 0, output: '' };
    }

    if (cmd === 'journalctl') {
      if (args.indexOf('-p') !== -1 && args.indexOf('err') !== -1) {
        return {
          exitCode: 0,
          output: '-- No entries -- (žádné kritické chyby jádra ani služeb od posledního startu)'
        };
      }
      return {
        exitCode: 0,
        output: [
          'Dec 14 00:01:12 alma10-lab systemd[1]: Started firewalld - dynamic firewall daemon.',
          'Dec 14 00:01:13 alma10-lab NetworkManager[985]: <info> device (ens192): Activation: successful, device activated.',
          'Dec 14 00:01:14 alma10-lab sshd[1142]: Server listening on 0.0.0.0 port 22.',
          state.sshdRestartedAfterPqc
            ? 'Dec 14 01:15:10 alma10-lab sshd[2410]: OpenSSH 9.9p1 reloaded with crypto policy DEFAULT:PQ (mlkem768x25519-sha256).'
            : 'Dec 14 00:01:14 alma10-lab systemd[1]: Started OpenSSH server daemon.',
          state.services.valkey.active
            ? 'Dec 14 01:15:20 alma10-lab valkey-server[2450]: Ready to accept connections tcp (Valkey 8.0.3).'
            : 'Dec 14 00:01:15 alma10-lab systemd[1]: Reached target Multi-User System.'
        ].join('\n')
      };
    }

    if (cmd === 'loginctl') {
      if (args[0] === 'enable-linger') {
        state.lingerEnabled = true;
        return { exitCode: 0, output: 'Linger povolen pro uživatele admin (rootless Quadlety přežijí odhlášení).' };
      }
      if (args[0] === 'show-user') {
        return { exitCode: 0, output: 'Name=admin\nLinger=' + (state.lingerEnabled ? 'yes' : 'no') + '\nState=active' };
      }
      return { exitCode: 0, output: 'SESSION  UID USER  SEAT  TTY\n      1 1000 admin seat0 pts/0' };
    }

    // NETWORKING: nmcli, ip, ss
    if (cmd === 'nmcli') {
      var nSub = args[0] || 'general';
      var nAct = args[1] || '';
      if (nSub === 'device' && nAct === 'status') {
        return {
          exitCode: 0,
          output: formatTable([
            ['DEVICE', 'TYPE', 'STATE', 'CONNECTION'],
            ['ens192', 'ethernet', 'connected', state.nmConnections[0].name],
            ['lo', 'loopback', 'connected (externally)', 'lo']
          ])
        };
      }
      if (nSub === 'connection' && nAct === 'show') {
        var cRows = [['NAME', 'UUID', 'TYPE', 'DEVICE']];
        state.nmConnections.forEach(function (c) {
          cRows.push([c.name, c.uuid, c.type, c.active ? c.device : '--']);
        });
        return { exitCode: 0, output: formatTable(cRows) };
      }
      if (nSub === 'connection' && nAct === 'add') {
        var newName = 'custom-eth';
        var newDev = 'ens192';
        var newMethod = 'auto';
        var newIp = '192.168.10.55/24';
        for (var ni = 2; ni < args.length; ni++) {
          if (args[ni] === 'con-name' && args[ni + 1]) newName = args[++ni];
          else if (args[ni] === 'ifname' && args[ni + 1]) newDev = args[++ni];
          else if (args[ni] === 'ipv4.method' && args[ni + 1]) newMethod = args[++ni];
          else if (args[ni] === 'ipv4.addresses' && args[ni + 1]) newIp = args[++ni];
        }
        state.nmConnections.push({
          name: newName,
          uuid: 'a1b2c3d4-0000-4444-8888-' + String(Date.now()).slice(-12),
          type: 'ethernet',
          device: newDev,
          method: newMethod,
          ip: newIp,
          gateway: '192.168.10.1',
          dns: '1.1.1.1',
          active: true
        });
        return { exitCode: 0, output: "Connection '" + newName + "' successfully added (keyfile: /etc/NetworkManager/system-connections/" + newName + ".nmconnection)." };
      }
      if (nSub === 'connection' && nAct === 'up') {
        return { exitCode: 0, output: "Connection successfully activated (D-Bus active path: /org/freedesktop/NetworkManager/ActiveConnection/3)" };
      }
      return {
        exitCode: 0,
        output: formatTable([
          ['STATE', 'CONNECTIVITY', 'WIFI-HW', 'WIFI', 'WWAN-HW', 'WWAN', 'METERED'],
          ['connected', 'full', 'missing', 'enabled', 'missing', 'enabled', 'no']
        ])
      };
    }

    if (cmd === 'ip') {
      var ipSub = args[0] || 'addr';
      if (ipSub === 'r' || ipSub === 'route') {
        return {
          exitCode: 0,
          output: [
            'default via 192.168.10.1 dev ens192 proto static metric 100',
            '192.168.10.0/24 dev ens192 proto kernel scope link src 192.168.10.50 metric 100'
          ].join('\n')
        };
      }
      return {
        exitCode: 0,
        output: [
          '1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN group default qlen 1000',
          '    link/loopback 00:00:00:00:00:00 brd 00:00:00:00:00:00',
          '    inet 127.0.0.1/8 scope host lo',
          '2: ens192: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc fq_codel state UP group default qlen 1000',
          '    link/ether 52:54:00:ab:cd:12 brd ff:ff:ff:ff:ff:ff',
          '    inet ' + state.nmConnections[0].ip + ' brd 192.168.10.255 scope global noprefixroute ens192',
          '    inet6 fe80::5054:ff:feab:cd12/64 scope link noprefixroute'
        ].join('\n')
      };
    }

    if (cmd === 'ss') {
      var ssRows = [['Netid', 'State', 'Recv-Q', 'Send-Q', 'Local Address:Port', 'Peer Address:Port', 'Process']];
      if (state.services.sshd.active) ssRows.push(['tcp', 'LISTEN', '0', '128', '0.0.0.0:22', '0.0.0.0:*', 'users:(("sshd",pid=' + state.services.sshd.pid + ',fd=3))']);
      if (state.services['cockpit.socket'].active) ssRows.push(['tcp', 'LISTEN', '0', '4096', '*:9090', '*:*', 'users:(("systemd",pid=1,fd=58))']);
      if (state.services.valkey.active) ssRows.push(['tcp', 'LISTEN', '0', '511', '127.0.0.1:6379', '0.0.0.0:*', 'users:(("valkey-server",pid=' + state.services.valkey.pid + ',fd=6))']);
      if (state.services.nginx.active) ssRows.push(['tcp', 'LISTEN', '0', '511', '0.0.0.0:80', '0.0.0.0:*', 'users:(("nginx",pid=' + state.services.nginx.pid + ',fd=6))']);
      if (state.services.httpd.active) ssRows.push(['tcp', 'LISTEN', '0', '511', '*:80', '*:*', 'users:(("httpd",pid=' + state.services.httpd.pid + ',fd=4))']);
      if (state.services.postgresql.active) ssRows.push(['tcp', 'LISTEN', '0', '244', '127.0.0.1:5432', '0.0.0.0:*', 'users:(("postgres",pid=' + state.services.postgresql.pid + ',fd=5))']);
      if (state.services.mariadb.active) ssRows.push(['tcp', 'LISTEN', '0', '80', '*:3306', '*:*', 'users:(("mariadbd",pid=' + state.services.mariadb.pid + ',fd=21))']);
      return { exitCode: 0, output: formatTable(ssRows) };
    }

    // FIREWALLD
    if (cmd === 'firewall-cmd') {
      if (args.indexOf('--state') !== -1) {
        return { exitCode: 0, output: state.services.firewalld.active ? 'running' : 'not running' };
      }
      if (args.indexOf('--get-default-zone') !== -1) {
        return { exitCode: 0, output: state.firewall.defaultZone };
      }
      if (args.indexOf('--get-zones') !== -1) {
        return { exitCode: 0, output: Object.keys(state.firewall.zones).join(' ') };
      }
      for (var dzi = 0; dzi < args.length; dzi++) {
        var dza = args[dzi];
        var newDefaultZone = null;
        if (dza.indexOf('--set-default-zone=') === 0) {
          newDefaultZone = dza.split('=')[1];
        } else if (dza === '--set-default-zone' && args[dzi + 1]) {
          newDefaultZone = args[dzi + 1];
        }
        if (newDefaultZone) {
          if (!state.firewall.zones[newDefaultZone]) {
            return { exitCode: 112, output: "Error: INVALID_ZONE: '" + newDefaultZone + "'" };
          }
          state.firewall.defaultZone = newDefaultZone;
          return { exitCode: 0, output: 'success' };
        }
      }
      if (args.indexOf('--get-active-zones') !== -1) {
        var azOut = [];
        Object.keys(state.firewall.zones).forEach(function (zn) {
          var z = state.firewall.zones[zn];
          if (z.interfaces.length) {
            azOut.push(zn + '\n  interfaces: ' + z.interfaces.join(' '));
          }
        });
        return { exitCode: 0, output: azOut.join('\n') || state.firewall.defaultZone + '\n  interfaces: ens192' };
      }
      if (args.indexOf('--reload') !== -1) {
        Object.keys(state.firewall.zones).forEach(function (zn) {
          var z = state.firewall.zones[zn];
          z.runtimeServices = cloneArr(z.permanentServices);
          z.runtimePorts = cloneArr(z.permanentPorts);
          z.runtimeRichRules = cloneArr(z.permanentRichRules);
        });
        state.firewall.reloaded = true;
        return { exitCode: 0, output: 'success' };
      }

      var isPermanent = args.indexOf('--permanent') !== -1;
      var targetZone = state.firewall.defaultZone;
      for (var fi = 0; fi < args.length; fi++) {
        if (args[fi].indexOf('--zone=') === 0) {
          targetZone = args[fi].split('=')[1];
        } else if (args[fi] === '--zone' && args[fi + 1]) {
          targetZone = args[fi + 1];
        }
      }
      var zObj = state.firewall.zones[targetZone] || state.firewall.zones.public;
      var svcList = isPermanent ? zObj.permanentServices : zObj.runtimeServices;
      var portList = isPermanent ? zObj.permanentPorts : zObj.runtimePorts;
      var richList = isPermanent ? zObj.permanentRichRules : zObj.runtimeRichRules;

      var didMutate = false;
      for (var ai = 0; ai < args.length; ai++) {
        var fa = args[ai];
        if (fa.indexOf('--add-service=') === 0) {
          var addS = fa.split('=')[1];
          if (svcList.indexOf(addS) === -1) svcList.push(addS);
          didMutate = true;
        } else if (fa.indexOf('--remove-service=') === 0) {
          var remS = fa.split('=')[1];
          var idxS = svcList.indexOf(remS);
          if (idxS !== -1) svcList.splice(idxS, 1);
          didMutate = true;
        } else if (fa.indexOf('--add-port=') === 0) {
          var addP = fa.split('=')[1];
          if (portList.indexOf(addP) === -1) portList.push(addP);
          didMutate = true;
        } else if (fa.indexOf('--remove-port=') === 0) {
          var remP = fa.split('=')[1];
          var idxP = portList.indexOf(remP);
          if (idxP !== -1) portList.splice(idxP, 1);
          didMutate = true;
        } else if (fa.indexOf('--add-rich-rule=') === 0) {
          var rr = fa.slice('--add-rich-rule='.length);
          if (richList.indexOf(rr) === -1) richList.push(rr);
          didMutate = true;
        } else if (fa.indexOf('--remove-rich-rule=') === 0) {
          var remRr = fa.slice('--remove-rich-rule='.length);
          var idxRr = richList.indexOf(remRr);
          if (idxRr !== -1) richList.splice(idxRr, 1);
          didMutate = true;
        } else if (fa.indexOf('--change-interface=') === 0 || fa.indexOf('--add-interface=') === 0) {
          var ifc = fa.split('=')[1];
          Object.keys(state.firewall.zones).forEach(function (zn2) {
            var idxIf = state.firewall.zones[zn2].interfaces.indexOf(ifc);
            if (idxIf !== -1) state.firewall.zones[zn2].interfaces.splice(idxIf, 1);
          });
          if (zObj.interfaces.indexOf(ifc) === -1) zObj.interfaces.push(ifc);
          didMutate = true;
        }
      }

      if (didMutate) {
        if (isPermanent) state.firewall.reloaded = false;
        return { exitCode: 0, output: 'success' };
      }

      if (args.indexOf('--list-services') !== -1) {
        return { exitCode: 0, output: svcList.join(' ') };
      }
      if (args.indexOf('--list-ports') !== -1) {
        return { exitCode: 0, output: portList.join(' ') };
      }

      // --list-all or default
      return {
        exitCode: 0,
        output: [
          targetZone + (targetZone === state.firewall.defaultZone ? ' (active)' : ''),
          '  target: ' + (targetZone === 'trusted' ? 'ACCEPT' : 'default'),
          '  icmp-block-inversion: no',
          '  interfaces: ' + (zObj.interfaces.join(' ') || ''),
          '  sources: ',
          '  services: ' + svcList.join(' '),
          '  ports: ' + portList.join(' '),
          '  protocols: ',
          '  forward: yes',
          '  masquerade: no',
          '  rich rules:' + (richList.length ? '\n\t' + richList.join('\n\t') : '')
        ].join('\n')
      };
    }

    // CRYPTO POLICIES & SSHD & SEQUOIA
    if (cmd === 'update-crypto-policies') {
      if (args.indexOf('--show') !== -1 || args.length === 0) {
        state.checkedCryptoPolicy = true;
        return { exitCode: 0, output: state.cryptoPolicy };
      }
      if (args.indexOf('--is-applied') !== -1) {
        return { exitCode: 0, output: 'The configured policy is applied' };
      }
      var setIdx = args.indexOf('--set');
      if (setIdx !== -1 && args[setIdx + 1]) {
        var newPol = args[setIdx + 1].toUpperCase();
        state.cryptoPolicy = newPol;
        state.sshdRestartedAfterPqc = false;
        return {
          exitCode: 0,
          output: [
            'Setting system policy to ' + newPol,
            'Note: System-wide crypto policies are applied on application start-up.',
            'Restart affected services (např. `sudo systemctl restart sshd`) for immediate effect.'
          ].join('\n')
        };
      }
      return { exitCode: 1, output: 'Použití: update-crypto-policies --show | sudo update-crypto-policies --set DEFAULT:PQ' };
    }

    if (cmd === 'sshd') {
      if (args.indexOf('-t') !== -1) {
        return { exitCode: 0, output: '' };
      }
      if (args.indexOf('-T') !== -1) {
        var kex = state.cryptoPolicy === 'DEFAULT:PQ'
          ? 'mlkem768x25519-sha256,sntrup761x25519-sha512@openssh.com,curve25519-sha256'
          : 'sntrup761x25519-sha512@openssh.com,curve25519-sha256,ecdh-sha2-nistp256';
        return {
          exitCode: 0,
          output: [
            'port 22',
            'addressfamily any',
            'permitrootlogin no',
            'passwordauthentication no',
            'pubkeyauthentication yes',
            'kbdinteractiveauthentication no',
            'kexalgorithms ' + kex,
            'ciphers chacha20-poly1305@openssh.com,aes256-gcm@openssh.com',
            'allowusers admin'
          ].join('\n')
        };
      }
      return { exitCode: 0, output: 'OpenSSH_9.9p1, OpenSSL 3.2.2' };
    }

    if (cmd === 'sq' || cmd === 'sqv') {
      return { exitCode: 0, output: cmd + ' 1.2.0 (sequoia-openpgp 1.22.0, AlmaLinux 10 Rust PGP)' };
    }

    // SELINUX
    if (cmd === 'getenforce') {
      state.checkedSelinux = true;
      return { exitCode: 0, output: state.selinuxMode };
    }

    if (cmd === 'setenforce') {
      var val = String(args[0] || '').toLowerCase();
      if (val === '0' || val === 'permissive') {
        state.selinuxMode = 'Permissive';
        return { exitCode: 0, output: '' };
      }
      if (val === '1' || val === 'enforcing') {
        state.selinuxMode = 'Enforcing';
        return { exitCode: 0, output: '' };
      }
      return { exitCode: 1, output: 'usage:  setenforce [ Enforcing | Permissive | 1 | 0 ]' };
    }

    if (cmd === 'sestatus') {
      state.checkedSelinux = true;
      return {
        exitCode: 0,
        output: [
          'SELinux status:                 enabled',
          'SELinuxfs mount:                /sys/fs/selinux',
          'SELinux root directory:         /etc/selinux',
          'Loaded policy name:             targeted',
          'Current mode:                   ' + state.selinuxMode.toLowerCase(),
          'Mode from config file:          ' + state.selinuxConfigured,
          'Policy MLS status:              enabled',
          'Policy deny_unknown status:     allowed',
          'Memory protection checking:     actual (secure)',
          'Max kernel policy version:      33'
        ].join('\n')
      };
    }

    if (cmd === 'semanage') {
      var smSub = args[0] || '';
      if (smSub === 'port') {
        if (args.indexOf('-l') !== -1) {
          var spRows = [['SELinux Port Type', 'Proto', 'Port Number']];
          Object.keys(state.selinuxPorts).forEach(function (pt) {
            var nums = state.selinuxPorts[pt].map(function (x) { return x.split('/')[0]; }).join(', ');
            spRows.push([pt, 'tcp', nums]);
          });
          return { exitCode: 0, output: formatTable(spRows) };
        }
        if (args.indexOf('-a') !== -1 || args.indexOf('-m') !== -1) {
          var tIdx = args.indexOf('-t');
          var pIdx = args.indexOf('-p');
          var sType = tIdx !== -1 ? args[tIdx + 1] : 'http_port_t';
          var sProto = pIdx !== -1 ? args[pIdx + 1] : 'tcp';
          var sPort = args[args.length - 1];
          if (!state.selinuxPorts[sType]) state.selinuxPorts[sType] = [];
          var entry = sPort + '/' + sProto;
          if (state.selinuxPorts[sType].indexOf(entry) === -1) state.selinuxPorts[sType].push(entry);
          return { exitCode: 0, output: 'SELinux port ' + entry + ' přiřazen k typu ' + sType + '.' };
        }
      }
      if (smSub === 'fcontext') {
        if (args.indexOf('-l') !== -1) {
          return { exitCode: 0, output: state.selinuxFcontexts.join('\n') };
        }
        if (args.indexOf('-a') !== -1) {
          var fcType = args.indexOf('-t') !== -1 ? args[args.indexOf('-t') + 1] : 'httpd_sys_content_t';
          var fcSpec = args[args.length - 1];
          state.selinuxFcontexts.push(fcSpec + '          all files  system_u:object_r:' + fcType + ':s0');
          return { exitCode: 0, output: 'Trvalé pravidlo fcontext přidáno pro ' + fcSpec + ' (' + fcType + ').' };
        }
      }
      return { exitCode: 0, output: 'semanage: použijte `semanage port -l` nebo `semanage fcontext -l`.' };
    }

    if (cmd === 'restorecon') {
      var rPath = args.filter(function (a) { return a.charAt(0) !== '-'; })[0] || '/srv/www';
      return {
        exitCode: 0,
        output: 'Relabeled ' + rPath + ' from unconfined_u:object_r:default_t:s0 to system_u:object_r:httpd_sys_content_t:s0'
      };
    }

    if (cmd === 'ausearch') {
      return {
        exitCode: 0,
        output: [
          'time->Mon Dec 14 00:48:11 2026',
          'type=AVC msg=audit(1765673291.114:218): avc:  denied  { read } for  pid=1982 comm="nginx" name="index.html" dev="vda3" ino=18421 scontext=system_u:system_r:httpd_t:s0 tcontext=unconfined_u:object_r:user_home_t:s0 tclass=file permissive=0',
          '# Tip: Použijte `semanage fcontext` + `restorecon -Rv` pro přeznačení cílového adresáře.'
        ].join('\n')
      };
    }

    // PODMAN 6
    if (cmd === 'podman') {
      if (args.indexOf('--version') !== -1) {
        return { exitCode: 0, output: 'podman version 6.1.0' };
      }
      var pSub = args[0] || 'ps';
      if (pSub === 'ps') {
        state.checkedPodmanPs = true;
        var showAll = args.indexOf('-a') !== -1 || args.indexOf('--all') !== -1;
        var psRows = [['CONTAINER ID', 'IMAGE', 'COMMAND', 'CREATED', 'STATUS', 'PORTS', 'NAMES']];
        state.containers.forEach(function (c) {
          if (showAll || c.running) {
            psRows.push([c.id, c.image, c.command, c.created, c.status, c.ports, c.names]);
          }
        });
        return { exitCode: 0, output: formatTable(psRows) };
      }
      if (pSub === 'images') {
        var imgRows = [['REPOSITORY', 'TAG', 'IMAGE ID', 'CREATED', 'SIZE']];
        state.images.forEach(function (im) {
          imgRows.push([im.repo, im.tag, im.id, im.created, im.size]);
        });
        return { exitCode: 0, output: formatTable(imgRows) };
      }
      if (pSub === 'network' && args[1] === 'ls') {
        return {
          exitCode: 0,
          output: formatTable([
            ['NETWORK ID', 'NAME', 'DRIVER'],
            ['2f259bab93aa', 'podman', 'bridge']
          ])
        };
      }
      if (pSub === 'volume' && args[1] === 'ls') {
        var vRows = [['DRIVER', 'VOLUME NAME']];
        state.volumes.forEach(function (v) { vRows.push([v.driver, v.name]); });
        return { exitCode: 0, output: formatTable(vRows) };
      }
      if (pSub === 'info') {
        return {
          exitCode: 0,
          output: [
            'host:',
            '  arch: amd64',
            '  cgroupVersion: v2',
            '  os: linux',
            '  security:',
            '    rootless: true',
            '    selinuxEnabled: ' + (state.selinuxMode === 'Enforcing' ? 'true' : 'false'),
            'store:',
            '  graphDriverName: overlay',
            '  configFile: /usr/share/containers/storage.conf (vendor defaults)',
            'version:',
            '  APIVersion: 6.1.0',
            '  Version: 6.1.0'
          ].join('\n')
        };
      }
      if (pSub === 'run') {
        var cName = 'alma-container-' + (state.containers.length + 1);
        var nameIdx = args.indexOf('--name');
        if (nameIdx !== -1 && args[nameIdx + 1]) cName = args[nameIdx + 1];
        var cImg = args[args.length - 1] || 'quay.io/almalinuxorg/10-base:10.3';
        var newId = Math.random().toString(16).slice(2, 14);
        state.containers.push({
          id: newId,
          image: cImg,
          command: '"entrypoint"',
          created: 'Just now',
          status: 'Up Less than a second',
          ports: '',
          names: cName,
          running: true
        });
        return { exitCode: 0, output: newId + '4f9201a8b3c1d2e3f4a5b6c7d8e9f01234567890abcdef' };
      }
      if (pSub === 'stop' && args[1]) {
        state.containers.forEach(function (c) {
          if (c.names === args[1] || c.id.indexOf(args[1]) === 0) {
            c.running = false;
            c.status = 'Exited (0) Just now';
          }
        });
        return { exitCode: 0, output: args[1] };
      }
      return { exitCode: 0, output: 'podman 6.1.0 — Použijte `podman ps`, `podman images`, `podman info`.' };
    }

    // VALKEY 8
    if (cmd === 'valkey-cli') {
      if (!state.packages.valkey.installed) {
        return { exitCode: 127, output: 'bash: valkey-cli: command not found... (nainstalujte přes `sudo dnf install valkey`)' };
      }
      if (!state.services.valkey.active) {
        return { exitCode: 1, output: 'Could not connect to Valkey at 127.0.0.1:6379: Connection refused (spusťte `sudo systemctl enable --now valkey`)' };
      }
      var vSub = (args[0] || 'ping').toLowerCase();
      if (vSub === 'ping') {
        state.valkeyPinged = true;
        return { exitCode: 0, output: 'PONG' };
      }
      if (vSub === 'info') {
        return {
          exitCode: 0,
          output: '# Server\nvalkey_version:8.0.3\nos:Linux 6.12.0-264.16.1.el10_3.x86_64 x86_64\ntcp_port:6379\nuptime_in_seconds:142'
        };
      }
      if (vSub === 'set' && args[1]) {
        state.valkeyData[args[1]] = args.slice(2).join(' ');
        return { exitCode: 0, output: 'OK' };
      }
      if (vSub === 'get' && args[1]) {
        var valOut = state.valkeyData[args[1]];
        return { exitCode: 0, output: valOut !== undefined ? '"' + valOut + '"' : '(nil)' };
      }
      if (vSub === 'keys') {
        return { exitCode: 0, output: Object.keys(state.valkeyData).map(function (k, idx) { return (idx + 1) + ') "' + k + '"'; }).join('\n') || '(empty array)' };
      }
      return { exitCode: 0, output: 'OK' };
    }

    // WEB & DB STACK
    if (cmd === 'nginx') {
      if (args.indexOf('-v') !== -1 || args.indexOf('-V') !== -1) {
        return { exitCode: 0, output: 'nginx version: nginx/1.26.2' };
      }
      return {
        exitCode: 0,
        output: 'nginx: the configuration file /etc/nginx/nginx.conf syntax is ok\nnginx: configuration file /etc/nginx/nginx.conf test is successful'
      };
    }

    if (cmd === 'httpd') {
      if (args.indexOf('-v') !== -1 || args.indexOf('-V') !== -1) {
        return { exitCode: 0, output: 'Server version: Apache/2.4.62 (AlmaLinux)\nServer built:   Nov 10 2026 09:00:00' };
      }
      return { exitCode: 0, output: 'Syntax OK' };
    }

    if (cmd === 'mariadb') {
      return { exitCode: 0, output: 'mariadb from 10.11.11-MariaDB, client 15.2 for Linux (x86_64) using  EditLine wrapper' };
    }

    if (cmd === 'psql') {
      return { exitCode: 0, output: 'psql (PostgreSQL) 16.8' };
    }

    if (cmd === 'leapp') {
      if (args[0] === 'preupgrade') {
        return {
          exitCode: 0,
          output: [
            '==> Processing phase `configuration_phase`',
            '==> Processing phase `FactsCollection`',
            '==> Processing phase `Checks`',
            '==> Processing phase `TargetTransactionChecks`',
            '============================================================',
            '                       REPORT OVERVIEW',
            '============================================================',
            'HIGH and MEDIUM severity reports:',
            '    - Review custom third-party repositories before upgrade',
            '',
            'Debug output written to /var/log/leapp/leapp-preupgrade.log',
            'Report written to /var/log/leapp/leapp-report.txt'
          ].join('\n')
        };
      }
      return { exitCode: 0, output: 'ELevate / leapp 0.22.0 — Spusťte `sudo leapp preupgrade` pro analýzu před migrací.' };
    }

    return {
      exitCode: 127,
      output: 'bash: ' + cmd + ': command not found (napište `help` pro seznam podporovaných příkazů)'
    };
  }

  function executeCommandLine(rawInput) {
    var trimmed = String(rawInput || '').trim();
    if (!trimmed) return { output: '', exitCode: 0 };

    var chained = splitChainedCommands(trimmed);
    var combinedOutput = [];
    var lastExit = 0;
    var didClear = false;

    for (var i = 0; i < chained.length; i++) {
      var pipeline = splitPipeline(chained[i]);
      var res = execSingleCommand(pipeline[0]);
      if (res.clear) {
        didClear = true;
        combinedOutput = [];
        lastExit = 0;
        continue;
      }
      var text = res.output;
      for (var p = 1; p < pipeline.length; p++) {
        text = applyPipeFilter(text, tokenizeArgs(pipeline[p]));
      }
      if (text) combinedOutput.push(text);
      lastExit = res.exitCode;
      // Stop && chain on failure
      if (lastExit !== 0) break;
    }

    return {
      output: combinedOutput.join('\n'),
      exitCode: lastExit,
      clear: didClear
    };
  }

  // =========================================================================
  // 5 MISSIONS & PROGRESS
  // =========================================================================
  function getMissions() {
    var m1Done = state.checkedReleaseOrKernel && state.checkedCpu;
    var m2Done = state.checkedCryptoPolicy && state.cryptoPolicy === 'DEFAULT:PQ' && state.sshdRestartedAfterPqc;
    var m3Done = state.packages.valkey.installed && state.services.valkey.active && state.valkeyPinged;
    var hasHttpsOr8080 = Object.keys(state.firewall.zones).some(function (zn) {
      var z = state.firewall.zones[zn];
      return z.runtimeServices.indexOf('https') !== -1 || z.runtimePorts.indexOf('8080/tcp') !== -1;
    });
    var m4Done = hasHttpsOr8080 && state.firewall.reloaded;
    var m5Done = state.checkedSelinux && state.selinuxMode === 'Enforcing' && state.checkedPodmanPs;

    return [
      {
        id: 'mission-1',
        title: '1. Průzkum systému a CPU',
        done: m1Done,
        steps: [
          { label: 'cat /etc/almalinux-release nebo uname -r', ok: state.checkedReleaseOrKernel },
          { label: 'lscpu (ověření x86-64-v3)', ok: state.checkedCpu }
        ],
        hint: 'cat /etc/almalinux-release && lscpu'
      },
      {
        id: 'mission-2',
        title: '2. Post-kvantová kryptografie',
        done: m2Done,
        steps: [
          { label: 'update-crypto-policies --show', ok: state.checkedCryptoPolicy },
          { label: 'sudo update-crypto-policies --set DEFAULT:PQ', ok: state.cryptoPolicy === 'DEFAULT:PQ' },
          { label: 'sudo systemctl restart sshd', ok: state.sshdRestartedAfterPqc }
        ],
        hint: 'update-crypto-policies --show && sudo update-crypto-policies --set DEFAULT:PQ && sudo systemctl restart sshd'
      },
      {
        id: 'mission-3',
        title: '3. Nasazení Valkey 8 přes DNF 4',
        done: m3Done,
        steps: [
          { label: 'sudo dnf install valkey', ok: state.packages.valkey.installed },
          { label: 'sudo systemctl enable --now valkey', ok: state.services.valkey.active },
          { label: 'valkey-cli ping (PONG)', ok: state.valkeyPinged }
        ],
        hint: 'sudo dnf install valkey && sudo systemctl enable --now valkey && valkey-cli ping'
      },
      {
        id: 'mission-4',
        title: '4. Síť a Firewalld',
        done: m4Done,
        steps: [
          { label: 'Přidat https nebo 8080/tcp', ok: hasHttpsOr8080 },
          { label: 'sudo firewall-cmd --reload', ok: state.firewall.reloaded }
        ],
        hint: 'sudo firewall-cmd --permanent --add-service=https && sudo firewall-cmd --reload'
      },
      {
        id: 'mission-5',
        title: '5. Kontejnery a SELinux',
        done: m5Done,
        steps: [
          { label: 'getenforce (Enforcing)', ok: state.checkedSelinux && state.selinuxMode === 'Enforcing' },
          { label: 'podman ps', ok: state.checkedPodmanPs }
        ],
        hint: 'getenforce && podman ps'
      }
    ];
  }

  function getProgress() {
    if (!state) state = createInitialState();
    var missions = getMissions();
    var completed = 0;
    for (var i = 0; i < missions.length; i++) {
      if (missions[i].done) completed++;
    }
    return {
      completed: completed,
      total: missions.length,
      percent: Math.round((completed / missions.length) * 100),
      missions: missions
    };
  }

  // =========================================================================
  // TAB COMPLETION
  // =========================================================================
  var COMMAND_VOCAB = [
    'help', 'clear', 'whoami', 'pwd', 'ls', 'cat', 'uname', 'arch', 'lscpu',
    '/lib64/ld-linux-x86-64.so.2', 'hostnamectl', 'timedatectl', 'uptime',
    'free', 'df', 'lsblk', 'btrfs', 'dnf', 'rpm', 'systemctl', 'journalctl',
    'loginctl', 'nmcli', 'ip', 'ss', 'firewall-cmd', 'update-crypto-policies',
    'getenforce', 'setenforce', 'sestatus', 'semanage', 'restorecon', 'ausearch',
    'sq', 'sqv', 'sshd', 'podman', 'valkey-cli', 'nginx', 'httpd', 'mariadb',
    'psql', 'leapp', 'sudo'
  ];

  var SERVICE_VOCAB = [
    'sshd', 'firewalld', 'NetworkManager', 'valkey', 'nginx', 'httpd',
    'mariadb', 'postgresql', 'cockpit.socket', 'dnf-automatic.timer'
  ];

  var PKG_VOCAB = [
    'valkey', 'nginx', 'httpd', 'mod_security', 'mariadb-server',
    'postgresql-server', 'epel-release', 'cockpit', 'leapp-upgrade'
  ];

  var PATH_VOCAB = [
    '/etc/almalinux-release', '/etc/os-release', '/etc/dnf/automatic.conf',
    '/etc/ssh/sshd_config.d/00-hardening.conf', '/etc/ssh/sshd_config.d/',
    '/usr/share/containers', '/etc/containers', '/etc/selinux/config',
    '/var/log/leapp/leapp-report.txt'
  ];

  function longestCommonPrefix(arr) {
    if (!arr.length) return '';
    var prefix = arr[0];
    for (var i = 1; i < arr.length; i++) {
      while (arr[i].indexOf(prefix) !== 0) {
        prefix = prefix.slice(0, -1);
        if (!prefix) return '';
      }
    }
    return prefix;
  }

  function handleTabCompletion(inputEl) {
    var raw = inputEl.value;
    var endsWithSpace = /\s$/.test(raw);
    var parts = raw.trimStart().split(/\s+/).filter(Boolean);

    var candidates = [];
    var prefix = '';

    if (parts.length === 0 || (parts.length === 1 && !endsWithSpace)) {
      prefix = parts[0] || '';
      candidates = COMMAND_VOCAB.filter(function (c) { return c.indexOf(prefix) === 0; });
    } else if (parts[0] === 'sudo' && (parts.length === 1 || (parts.length === 2 && !endsWithSpace))) {
      prefix = parts[1] || '';
      candidates = COMMAND_VOCAB.filter(function (c) { return c !== 'sudo' && c.indexOf(prefix) === 0; });
    } else {
      var cleanParts = parts[0] === 'sudo' ? parts.slice(1) : parts;
      var baseCmd = cleanParts[0];
      prefix = endsWithSpace ? '' : cleanParts[cleanParts.length - 1];

      if (baseCmd === 'systemctl') {
        if (cleanParts.length <= 2 && prefix.indexOf('-') !== 0) {
          var sActions = ['status', 'start', 'stop', 'restart', 'enable', 'disable', 'list-units', '--failed', '--user'];
          candidates = cleanParts.length === 1 || (cleanParts.length === 2 && !endsWithSpace)
            ? sActions.filter(function (x) { return x.indexOf(prefix) === 0; })
            : SERVICE_VOCAB.filter(function (x) { return x.indexOf(prefix) === 0; });
        } else {
          candidates = SERVICE_VOCAB.filter(function (x) { return x.indexOf(prefix) === 0; });
        }
      } else if (baseCmd === 'dnf' && cleanParts.indexOf('install') !== -1) {
        candidates = PKG_VOCAB.filter(function (x) { return x.indexOf(prefix) === 0; });
      } else if (baseCmd === 'cat' || baseCmd === 'ls') {
        candidates = PATH_VOCAB.filter(function (x) { return x.indexOf(prefix) === 0; });
      } else if (baseCmd === 'firewall-cmd') {
        var fwFlags = ['--state', '--get-active-zones', '--list-all', '--permanent', '--add-service=https', '--add-port=8080/tcp', '--reload'];
        candidates = fwFlags.filter(function (x) { return x.indexOf(prefix) === 0; });
      } else if (baseCmd === 'update-crypto-policies') {
        candidates = ['--show', '--set', 'DEFAULT:PQ', 'DEFAULT', 'FUTURE'].filter(function (x) { return x.indexOf(prefix) === 0; });
      } else if (baseCmd === 'podman') {
        candidates = ['--version', 'ps', 'images', 'network', 'volume', 'info', 'run'].filter(function (x) { return x.indexOf(prefix) === 0; });
      }
    }

    if (!candidates.length) return;

    if (candidates.length === 1) {
      var replacement = candidates[0] + ' ';
      if (endsWithSpace) {
        inputEl.value = raw + replacement;
      } else {
        inputEl.value = raw.slice(0, raw.length - prefix.length) + replacement;
      }
      tabPressCount = 0;
      return;
    }

    var lcp = longestCommonPrefix(candidates);
    if (lcp.length > prefix.length) {
      if (endsWithSpace) {
        inputEl.value = raw + lcp;
      } else {
        inputEl.value = raw.slice(0, raw.length - prefix.length) + lcp;
      }
      tabPressCount = 0;
      return;
    }

    if (lastTabValue === raw) {
      tabPressCount++;
    } else {
      lastTabValue = raw;
      tabPressCount = 1;
    }

    if (tabPressCount >= 1) {
      appendLine(getPromptLabel() + ' ' + raw, true);
      appendLine(candidates.join('   '), false);
    }
  }

  // =========================================================================
  // DOM RENDERING
  // =========================================================================
  function appendLine(text, isPromptLine, isError) {
    if (!container) return;
    var body = container.querySelector('.terminal-body');
    if (!body) return;
    var lineEl = document.createElement('div');
    lineEl.className = 'terminal-line';
    if (isPromptLine) {
      var idx = text.indexOf('$');
      if (idx !== -1) {
        var promptPart = text.slice(0, idx + 1);
        var rest = text.slice(idx + 1);
        lineEl.innerHTML = '<span class="terminal-prompt">' + escapeHtml(promptPart) + '</span>' + escapeHtml(rest);
      } else {
        lineEl.textContent = text;
      }
    } else {
      if (isError) {
        lineEl.style.color = '#FDA4AF';
      }
      lineEl.textContent = text;
    }
    body.appendChild(lineEl);
    body.scrollTop = body.scrollHeight;
  }

  function appendWelcomeBanner() {
    appendLine('AlmaLinux OS 10.3 (Mauve Lion) — Interaktivní lab simulátor | Kernel 6.12 | DNF 4.20 | Podman 6.1', false);
    appendLine('Napište `help` pro přehled příkazů nebo klikněte na rychlé čipy níže. Splňte všech 5 misí vpravo.', false);
    appendLine('', false);
  }

  function updatePromptDisplay() {
    if (!container) return;
    var pEl = container.querySelector('.terminal-input-row .terminal-prompt');
    if (pEl) pEl.textContent = getPromptLabel();
  }

  function renderMissionsPanel() {
    if (!container) return;
    var panel = container.querySelector('.missions-panel');
    if (!panel) return;
    var prog = getProgress();

    var cardsHtml = '';
    for (var i = 0; i < prog.missions.length; i++) {
      var m = prog.missions[i];
      var stepsHtml = '';
      for (var s = 0; s < m.steps.length; s++) {
        var st = m.steps[s];
        stepsHtml += '<div style="font-size:0.78rem;margin-top:3px;opacity:' + (st.ok ? '1' : '0.82') + ';">' +
          (st.ok ? '✓ ' : '○ ') + '<code>' + escapeHtml(st.label) + '</code></div>';
      }
      cardsHtml += '' +
        '<div class="mission-card' + (m.done ? ' is-done' : '') + '">' +
          '<span class="mission-check" aria-hidden="true">✓</span>' +
          '<div style="flex:1;min-width:0;">' +
            '<div style="font-weight:700;font-size:0.88rem;">' + escapeHtml(m.title) + '</div>' +
            stepsHtml +
            '<div class="mission-hint">' + escapeHtml(m.hint) + '</div>' +
          '</div>' +
        '</div>';
    }

    panel.innerHTML = '' +
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">' +
        '<strong style="font-size:0.95rem;">Praktické mise</strong>' +
        '<span class="badge ' + (prog.completed === prog.total ? 'badge-teal' : 'badge-navy') + '">' +
          prog.completed + ' / ' + prog.total + ' splněno' +
        '</span>' +
      '</div>' +
      '<div class="progress-bar" aria-hidden="true">' +
        '<div class="progress-fill" style="width:' + prog.percent + '%;"></div>' +
      '</div>' +
      cardsHtml;
  }

  function renderShell() {
    if (!container) return;

    var quickCommands = [
      'cat /etc/almalinux-release',
      'lscpu',
      'dnf --version',
      'update-crypto-policies --show',
      'sudo dnf install valkey',
      'sudo systemctl enable --now valkey',
      'valkey-cli ping',
      'firewall-cmd --list-all',
      'getenforce',
      'podman ps',
      'btrfs subvolume list /',
      'help'
    ];

    var quickHtml = '';
    for (var i = 0; i < quickCommands.length; i++) {
      quickHtml += '<button type="button" class="chip-toggle" data-quick-cmd="' + escapeHtml(quickCommands[i]) + '">' +
        escapeHtml(quickCommands[i]) + '</button>';
    }

    container.innerHTML = '' +
      '<div class="terminal-layout">' +
        '<div class="terminal-window">' +
          '<div class="terminal-titlebar">' +
            '<div style="display:flex;align-items:center;gap:10px;min-width:0;">' +
              '<div class="terminal-dots" aria-hidden="true">' +
                '<span class="terminal-dot"></span>' +
                '<span class="terminal-dot"></span>' +
                '<span class="terminal-dot"></span>' +
              '</div>' +
              '<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">admin@alma10-lab — AlmaLinux 10.3 (Mauve Lion)</span>' +
            '</div>' +
            '<div style="display:flex;align-items:center;gap:6px;">' +
              '<button type="button" class="btn btn-sm btn-ghost" data-term-action="clear">Vyčistit</button>' +
              '<button type="button" class="btn btn-sm btn-secondary" data-term-action="reset">Reset</button>' +
            '</div>' +
          '</div>' +
          '<div class="terminal-body" role="log" aria-live="polite"></div>' +
          '<div class="terminal-input-row">' +
            '<span class="terminal-prompt">' + escapeHtml(getPromptLabel()) + '</span>' +
            '<input type="text" class="terminal-input" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" aria-label="Příkazový řádek terminálu" placeholder="Příkaz (Tab, ↑/↓)..." />' +
          '</div>' +
          '<div class="terminal-quickbar" aria-label="Rychlé příkazy">' +
            quickHtml +
          '</div>' +
        '</div>' +
        '<aside class="missions-panel" aria-label="Automaticky vyhodnocované mise"></aside>' +
      '</div>';

    appendWelcomeBanner();
    if (preInitLog.length) {
      for (var pi = 0; pi < preInitLog.length; pi++) {
        var entry = preInitLog[pi];
        if (entry.clear) {
          var bodyEl = container.querySelector('.terminal-body');
          if (bodyEl) bodyEl.innerHTML = '';
          continue;
        }
        appendLine(entry.promptLine, true);
        if (entry.output) {
          var preLines = entry.output.split('\n');
          for (var oi = 0; oi < preLines.length; oi++) {
            appendLine(preLines[oi], false, entry.isError);
          }
        }
      }
      preInitLog = [];
    }
    renderMissionsPanel();
  }

  function bindEvents() {
    if (!container || container.__almaTermBound) return;
    container.__almaTermBound = true;

    container.addEventListener('click', function (e) {
      var target = e.target;
      if (!target || !target.closest) return;

      var actionBtn = target.closest('[data-term-action]');
      if (actionBtn) {
        var act = actionBtn.getAttribute('data-term-action');
        if (act === 'clear') {
          var body = container.querySelector('.terminal-body');
          if (body) body.innerHTML = '';
          focusInput();
        } else if (act === 'reset') {
          reset();
        }
        return;
      }

      var quickBtn = target.closest('[data-quick-cmd]');
      if (quickBtn) {
        var qCmd = quickBtn.getAttribute('data-quick-cmd');
        runCommand(qCmd, { focus: true });
        return;
      }

      if (target.closest('.terminal-body')) {
        var sel = global.getSelection ? global.getSelection().toString() : '';
        if (!sel) {
          focusInput();
        }
      }
    });

    container.addEventListener('keydown', function (e) {
      var inputEl = container.querySelector('.terminal-input');
      if (!inputEl || e.target !== inputEl) return;

      if (e.key === 'Enter') {
        e.preventDefault();
        var cmdVal = inputEl.value;
        inputEl.value = '';
        historyIdx = -1;
        historyDraft = '';
        runCommand(cmdVal, { focus: true });
        return;
      }

      if (e.key === 'Tab') {
        e.preventDefault();
        handleTabCompletion(inputEl);
        return;
      }

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (!cmdHistory.length) return;
        if (historyIdx === -1) {
          historyDraft = inputEl.value;
          historyIdx = cmdHistory.length - 1;
        } else if (historyIdx > 0) {
          historyIdx--;
        }
        inputEl.value = cmdHistory[historyIdx];
        return;
      }

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (historyIdx === -1) return;
        if (historyIdx < cmdHistory.length - 1) {
          historyIdx++;
          inputEl.value = cmdHistory[historyIdx];
        } else {
          historyIdx = -1;
          inputEl.value = historyDraft;
        }
        return;
      }

      if (e.ctrlKey && String(e.key).toLowerCase() === 'l') {
        e.preventDefault();
        var body = container.querySelector('.terminal-body');
        if (body) body.innerHTML = '';
        return;
      }

      if (e.ctrlKey && String(e.key).toLowerCase() === 'c') {
        e.preventDefault();
        appendLine(getPromptLabel() + ' ' + inputEl.value + '^C', true);
        inputEl.value = '';
        historyIdx = -1;
      }
    });
  }

  function focusInput() {
    if (!container) return;
    var inputEl = container.querySelector('.terminal-input');
    if (inputEl && typeof inputEl.focus === 'function') {
      inputEl.focus();
    }
  }

  function getState() {
    return ensureState();
  }

  function notifyListeners() {
    var current = ensureState();
    var prog = getProgress();
    for (var i = 0; i < listeners.length; i++) {
      try {
        listeners[i](current, prog);
      } catch (err) {
        // Ignore subscriber errors
      }
    }
  }

  function subscribe(fn) {
    if (typeof fn !== 'function') return function () {};
    listeners.push(fn);
    return function () {
      var idx = listeners.indexOf(fn);
      if (idx !== -1) listeners.splice(idx, 1);
    };
  }

  // =========================================================================
  // PUBLIC API
  // =========================================================================
  function init(containerEl) {
    if (!containerEl) return;
    container = containerEl;
    ensureState();
    renderShell();
    bindEvents();

    if (pendingCommands.length) {
      var queued = pendingCommands.slice();
      pendingCommands = [];
      for (var i = 0; i < queued.length; i++) {
        runCommand(queued[i].cmd, queued[i].opts);
      }
    }
  }

  function runCommand(cmd, opts) {
    var raw = String(cmd == null ? '' : cmd).trim();
    var options = opts || {};

    ensureState();

    if (!container) {
      if (options.silent === true) {
        if (!raw) {
          return { output: '', exitCode: 0, progress: getProgress(), state: getState() };
        }
        if (options.noHistory !== true && cmdHistory[cmdHistory.length - 1] !== raw) {
          cmdHistory.push(raw);
          if (cmdHistory.length > maxHistory) cmdHistory.shift();
        }
        var silentPrompt = getPromptLabel();
        var silentRes = executeCommandLine(raw);
        if (silentRes.clear) {
          preInitLog = [{ clear: true }];
        } else {
          preInitLog.push({
            promptLine: silentPrompt + ' ' + raw,
            output: silentRes.output,
            isError: silentRes.exitCode !== 0
          });
        }
        notifyListeners();
        return {
          output: silentRes.output,
          exitCode: silentRes.exitCode,
          progress: getProgress(),
          state: getState()
        };
      }

      if (raw) {
        pendingCommands.push({ cmd: raw, opts: options });
      }
      return { queued: true, output: '', exitCode: 0, progress: getProgress(), state: getState() };
    }

    var promptBefore = getPromptLabel();
    if (!raw) {
      appendLine(promptBefore + ' ', true);
      if (options.focus !== false) focusInput();
      return { output: '', exitCode: 0, progress: getProgress(), state: getState() };
    }

    if (options.echo !== false) {
      appendLine(promptBefore + ' ' + raw, true);
    }

    if (options.noHistory !== true) {
      if (cmdHistory[cmdHistory.length - 1] !== raw) {
        cmdHistory.push(raw);
        if (cmdHistory.length > maxHistory) cmdHistory.shift();
      }
    }

    var res = executeCommandLine(raw);

    if (res.clear) {
      var body = container.querySelector('.terminal-body');
      if (body) body.innerHTML = '';
    } else if (res.output) {
      var lines = res.output.split('\n');
      for (var i = 0; i < lines.length; i++) {
        appendLine(lines[i], false, res.exitCode !== 0);
      }
    }

    updatePromptDisplay();
    renderMissionsPanel();
    notifyListeners();

    if (options.focus !== false) {
      focusInput();
    }

    return {
      output: res.output,
      exitCode: res.exitCode,
      progress: getProgress(),
      state: getState()
    };
  }

  function reset() {
    state = createInitialState();
    cmdHistory = [];
    historyIdx = -1;
    historyDraft = '';
    pendingCommands = [];
    preInitLog = [];
    if (container) {
      renderShell();
      focusInput();
    }
    notifyListeners();
  }

  global.ALMA_TERMINAL = {
    init: init,
    runCommand: runCommand,
    reset: reset,
    getProgress: getProgress,
    getState: getState,
    subscribe: subscribe,
    getMissions: function () { return getProgress().missions; }
  };
})(window);
