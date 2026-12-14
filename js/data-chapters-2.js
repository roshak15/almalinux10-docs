window.ALMA_DOCS = window.ALMA_DOCS || {};

window.ALMA_DOCS.chaptersPart2 = [
  {
    id: 'site-firewall',
    number: 5,
    category: 'Sítě a bezpečnost',
    title: 'Sítě, NetworkManager a Firewalld',
    shortTitle: 'Sítě a Firewalld',
    subtitle: 'Správa síťových rozhraní výhradně přes keyfile profily a nmcli, odstranění legacy skriptů ifcfg-rh, filtrování provozu přes Firewalld nad nftables a interakce s kontejnery.',
    readingMinutes: 15,
    level: 'Středně pokročilá',
    badges: ['NetworkManager', 'keyfile', 'Firewalld', 'nftables'],
    sections: [
      {
        id: 'ch5-nm-keyfile',
        title: 'Konec ifcfg skriptů a keyfile profily v NetworkManageru',
        blocks: [
          {
            type: 'p',
            html: 'V AlmaLinux OS 10 (stejně jako v celé rodině EL10) byly <strong>definitivně odstraněny legacy síťové skripty</strong> <code>ifcfg-rh</code> i balíček <code>network-scripts</code>. Adresář <code>/etc/sysconfig/network-scripts/</code> již není pro konfiguraci rozhraní podporován. Veškeré síťové profily nyní NetworkManager ukládá výhradně v moderním INI formátu <strong>keyfile</strong> do adresáře <code>/etc/NetworkManager/system-connections/</code> s příponou <code>.nmconnection</code>.'
          },
          {
            type: 'callout',
            variant: 'warning',
            title: 'Přísná oprávnění keyfile profilů (0600)',
            text: 'Pokud soubor .nmconnection upravujete ručně mimo nástroj nmcli, musí jej vlastnit uživatel root:root a práva musí být přesně 0600 (chmod 600). Soubory s volnějšími právy NetworkManager z bezpečnostních důvodů odmítne načíst.'
          },
          {
            type: 'table',
            headers: ['Vlastnost', 'AlmaLinux 9 (EL9)', 'AlmaLinux 10 (EL10)'],
            rows: [
              ['Výchozí formát profilů', 'keyfile (ifcfg pouze jako fallback)', 'Výhradně keyfile (.nmconnection)'],
              ['Podpora ifcfg-rh / network-scripts', 'Zastaralá, lze doinstalovat plugin', 'Úplně odstraněna ze systému'],
              ['Umístění profilů', '/etc/NetworkManager/system-connections/', '/etc/NetworkManager/system-connections/'],
              ['Doporučená správa', 'nmcli, nmtui, Cockpit', 'nmcli, nmtui, Cockpit, Ansible']
            ]
          },
          {
            type: 'code',
            title: 'Kontrola stavu zařízení a aktivních profilů přes nmcli',
            lang: 'bash',
            code: [
              '# Přehled fyzických a virtuálních síťových rozhraní',
              'nmcli device status',
              '',
              '# Seznam všech uložených keyfile profilů a jejich UUID',
              'nmcli connection show'
            ].join('\n'),
            caption: 'Základní inspekce síťové vrstvy bez nutnosti číst konfigurační soubory na disku.',
            tryCmd: 'nmcli device status'
          },
          {
            type: 'code-tabs',
            title: 'Konfigurace statické IPv4 adresy: nmcli vs. výsledný keyfile',
            tabs: [
              {
                label: 'Příkazy nmcli',
                lang: 'bash',
                code: [
                  '# Vytvoření nebo úprava statického profilu pro rozhraní ens192',
                  'sudo nmcli connection modify ens192 \\',
                  '  ipv4.method manual \\',
                  '  ipv4.addresses 10.20.1.50/24 \\',
                  '  ipv4.gateway 10.20.1.1 \\',
                  '  ipv4.dns "1.1.1.1 9.9.9.9" \\',
                  '  connection.autoconnect yes',
                  '',
                  '# Okamžité uplatnění změn bez restartu serveru',
                  'sudo nmcli connection up ens192'
                ].join('\n'),
                tryCmd: 'nmcli connection show'
              },
              {
                label: '/etc/NetworkManager/system-connections/ens192.nmconnection',
                lang: 'ini',
                code: [
                  '[connection]',
                  'id=ens192',
                  'uuid=b8f4f2a6-5f8d-419c-9b2a-22a1d84e9011',
                  'type=ethernet',
                  'interface-name=ens192',
                  'autoconnect=true',
                  '',
                  '[ethernet]',
                  '',
                  '[ipv4]',
                  'address1=10.20.1.50/24,10.20.1.1',
                  'dns=1.1.1.1;9.9.9.9;',
                  'method=manual',
                  '',
                  '[ipv6]',
                  'addr-gen-mode=default',
                  'method=auto'
                ].join('\n')
              }
            ]
          }
        ]
      },
      {
        id: 'ch5-diagnostika-site',
        title: 'Diagnostika adres, směrování a naslouchajících socketů',
        blocks: [
          {
            type: 'p',
            html: 'Pro rychlou kontrolu přidělených IPv4/IPv6 adres, směrovací tabulky a otevřených síťových portů nahrazují nástroje z balíčku <code>iproute</code> (<code>ip</code>, <code>ss</code>) dávno zastaralé příkazy <code>ifconfig</code> a <code>netstat</code>. Příkaz <code>ss -tulnp</code> čte stav socketů přímo z jádra Linux 6.12 přes netlink a běží řádově rychleji i při tisících spojení.'
          },
          {
            type: 'code-tabs',
            title: 'Inspekce síťového stacku a aktivních socketů',
            tabs: [
              {
                label: 'IP adresy (ip addr)',
                lang: 'bash',
                code: [
                  '# Kompletní přehled rozhraní a přiřazených IP adres',
                  'ip addr',
                  '',
                  '# Kompaktní výpis směrovací tabulky',
                  'ip route show'
                ].join('\n'),
                tryCmd: 'ip addr'
              },
              {
                label: 'Naslouchající porty (ss)',
                lang: 'bash',
                code: [
                  '# -t (TCP), -u (UDP), -l (listening), -n (číselné porty), -p (procesy)',
                  'ss -tulnp'
                ].join('\n'),
                tryCmd: 'ss -tulnp'
              }
            ]
          }
        ]
      },
      {
        id: 'ch5-firewalld-nftables',
        title: 'Firewalld nad nftables: zóny, služby a rich rules',
        blocks: [
          {
            type: 'p',
            html: 'V AlmaLinux OS 10 pracuje démon <code>firewalld</code> výhradně nad jaderným subsystémem <strong>nftables</strong> (<code>FirewallBackend=nftables</code> v <code>/etc/firewalld/firewalld.conf</code>). Síťová rozhraní i zdrojové podsítě se přiřazují do <strong>zón důvěryhodnosti</strong> (výchozí je zóna <code>public</code>). Každá změna se provádí buď dočasně (do restartu/reloadu), nebo s přepínačem <code>--permanent</code> do XML souborů v <code>/etc/firewalld/zones/</code>, které je následně nutné aktivovat pomocí <code>firewall-cmd --reload</code>.'
          },
          {
            type: 'table',
            headers: ['Zóna Firewalld', 'Výchozí politika příchozího provozu', 'Typické nasazení'],
            rows: [
              ['public', 'Odmítá vše kromě povolených služeb (výchozí: ssh, dhcpv6-client, cockpit)', 'Veřejné servery, WAN rozhraní, výchozí síť'],
              ['internal', 'Přísně řízený přístup pro interní LAN služby a management', 'Vnitřní správcovská síť, DB replikace'],
              ['dmz', 'Izolovaná zóna pro veřejně vystavené služby s minimem důvěry', 'Reverzní proxy Nginx, mail relay'],
              ['trusted', 'Přijímá veškerý příchozí síťový provoz bez omezení', 'Pouze izolovaná privátní propojení / VPN tunely'],
              ['drop', 'Tiše zahazuje všechny příchozí pakety bez ICMP odpovědi', 'Maximální ochrana proti skenování']
            ]
          },
          {
            type: 'steps',
            items: [
              {
                title: 'Ověření běhu služby firewalld',
                detail: 'Zkontrolujte, zda démon firewalld nad nftables aktivně běží.',
                code: 'firewall-cmd --state',
                tryCmd: 'firewall-cmd --state'
              },
              {
                title: 'Kontrola aktivních zón a rozhraní',
                detail: 'Ověřte, do jaké zóny (např. public) jsou přiřazena síťová rozhraní.',
                code: 'firewall-cmd --get-active-zones',
                tryCmd: 'firewall-cmd --get-active-zones'
              },
              {
                title: 'Výpis aktuálních pravidel zóny',
                detail: 'Zobrazte všechny povolené služby, porty, rozhraní a rich rules ve výchozí zóně.',
                code: 'firewall-cmd --list-all',
                tryCmd: 'firewall-cmd --list-all'
              },
              {
                title: 'Trvalé povolení služby HTTPS nebo vlastního portu',
                detail: 'Přepínač --permanent zapíše pravidlo na disk, ale ihned jej neaktivuje v běžícím nftables.',
                code: 'sudo firewall-cmd --permanent --add-service=https',
                tryCmd: 'sudo firewall-cmd --permanent --add-service=https'
              },
              {
                title: 'Načtení trvalé konfigurace do runtime',
                detail: 'Po každé sadě --permanent změn proveďte reload, aniž by se přerušila stávající navázaná spojení.',
                code: 'sudo firewall-cmd --reload',
                tryCmd: 'sudo firewall-cmd --reload'
              }
            ]
          },
          {
            type: 'code',
            title: 'Otevření nestandardního portu a pokročilé Rich Rule pro omezení IP',
            lang: 'bash',
            code: [
              '# Povolení aplikačního portu 8080/tcp v aktivní zóně',
              'sudo firewall-cmd --permanent --add-port=8080/tcp',
              '',
              '# Rich Rule: povolit Cockpit (9090/tcp) a PostgreSQL (5432/tcp) jen ze správcovské sítě',
              'sudo firewall-cmd --permanent --zone=public --add-rich-rule=\\',
              '  \'rule family="ipv4" source address="10.20.0.0/24" service name="cockpit" accept\'',
              '',
              '# Aktivace obou změn',
              'sudo firewall-cmd --reload'
            ].join('\n'),
            tryCmd: 'sudo firewall-cmd --permanent --add-port=8080/tcp'
          },
          {
            type: 'tool-cta',
            toolId: 'firewalld',
            title: 'Interaktivní generátor Firewalld pravidel',
            description: 'Sestavte si čisté příkazy pro zóny, služby (HTTPS, Cockpit, Valkey, PostgreSQL), vlastní porty i Rich Rules pro omezení zdrojových IP adres a ihned je otestujte v terminálu.',
            buttonLabel: 'Otevřít Firewalld generátor'
          }
        ]
      },
      {
        id: 'ch5-kontejnery-firewalld',
        title: 'Tok paketů, Firewalld a interakce s Podmanem a Dockerem',
        blocks: [
          {
            type: 'p',
            html: 'Při provozu kontejnerů na serveru s aktivním <code>firewalld</code> je zásadní rozumět tomu, kudy prochází síťový paket. Zatímco <strong>rootless Podman</strong> (používající síťový backend <code>pasta</code>) naslouchá jako běžný uživatelský proces a podléhá vstupním pravidlům zóny <code>firewalld</code>, <strong>Docker CE</strong> i některé režimy rootful kontejnerového NATu (<code>netavark</code> / <code>iptables-nft</code>) vkládají vlastní překladové řetězce před standardní vstupní zóny.'
          },
          {
            type: 'diagram',
            svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 280" width="100%" style="max-width:100%;height:auto;display:block;" role="img" aria-label="Tok síťového paketu přes Firewalld zóny do hostitelské služby a Podman Quadlet sandboxu"><title>Tok síťového paketu v AlmaLinux 10: Firewalld, Podman Quadlet a SELinux</title><defs><marker id="alma-arr-5" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#475569"/></marker><marker id="alma-arr-teal5" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#0D9488"/></marker></defs><rect x="1" y="1" width="758" height="278" rx="10" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="1.5"/><text x="20" y="26" font-family="system-ui,-apple-system,sans-serif" font-size="13" font-weight="700" fill="#0F2942">Tok síťového paketu: NetworkManager → Firewalld (nftables) → Host / Podman Quadlet + SELinux</text><rect x="18" y="48" width="132" height="176" rx="8" fill="#FFFFFF" stroke="#94A3B8" stroke-width="1.5"/><rect x="18" y="48" width="132" height="30" rx="8" fill="#0F2942"/><rect x="18" y="68" width="132" height="10" fill="#0F2942"/><text x="84" y="67" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="11" font-weight="700" fill="#FFFFFF">NIC &amp; keyfile</text><text x="84" y="100" text-anchor="middle" font-family="ui-monospace,monospace" font-size="10.5" font-weight="600" fill="#0F2942">ens192</text><text x="84" y="118" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="10" fill="#475569">NetworkManager</text><text x="84" y="133" text-anchor="middle" font-family="ui-monospace,monospace" font-size="9.5" fill="#64748B">.nmconnection</text><rect x="30" y="150" width="108" height="58" rx="6" fill="#EFF6FF" stroke="#BFDBFE"/><text x="84" y="170" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="10" font-weight="600" fill="#1E3A8A">Příchozí paket</text><text x="84" y="187" text-anchor="middle" font-family="ui-monospace,monospace" font-size="10" fill="#107BBF">TCP :443</text><text x="84" y="201" text-anchor="middle" font-family="ui-monospace,monospace" font-size="10" fill="#107BBF">TCP :8080</text><line x1="150" y1="136" x2="178" y2="136" stroke="#475569" stroke-width="2" marker-end="url(#alma-arr-5)"/><rect x="180" y="48" width="192" height="176" rx="8" fill="#FFFFFF" stroke="#107BBF" stroke-width="1.5"/><rect x="180" y="48" width="192" height="30" rx="8" fill="#107BBF"/><rect x="180" y="68" width="192" height="10" fill="#107BBF"/><text x="276" y="67" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="11" font-weight="700" fill="#FFFFFF">Firewalld (nftables)</text><text x="276" y="98" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="10.5" font-weight="700" fill="#0F2942">Zóna: public (input hook)</text><rect x="192" y="108" width="168" height="24" rx="4" fill="#ECFDF5" stroke="#A7F3D0"/><text x="276" y="124" text-anchor="middle" font-family="ui-monospace,monospace" font-size="10" fill="#065F46">--add-service=https</text><rect x="192" y="138" width="168" height="24" rx="4" fill="#ECFDF5" stroke="#A7F3D0"/><text x="276" y="154" text-anchor="middle" font-family="ui-monospace,monospace" font-size="10" fill="#065F46">--add-port=8080/tcp</text><rect x="192" y="168" width="168" height="44" rx="4" fill="#FEF3C7" stroke="#FCD34D"/><text x="276" y="185" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="9.5" font-weight="700" fill="#92400E">Pozor na NAT forward hook:</text><text x="276" y="200" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="9.5" fill="#92400E">Docker / rootful může obejít input</text><path d="M 372 100 L 400 100 L 400 80 L 418 80" fill="none" stroke="#475569" stroke-width="2" marker-end="url(#alma-arr-5)"/><path d="M 372 162 L 400 162 L 400 182 L 418 182" fill="none" stroke="#0D9488" stroke-width="2" marker-end="url(#alma-arr-teal5)"/><rect x="420" y="48" width="322" height="66" rx="8" fill="#FFFFFF" stroke="#94A3B8" stroke-width="1.5"/><rect x="420" y="48" width="110" height="66" rx="8" fill="#0F2942"/><rect x="520" y="48" width="10" height="66" fill="#0F2942"/><text x="475" y="77" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="10.5" font-weight="700" fill="#FFFFFF">Host systemd</text><text x="475" y="94" text-anchor="middle" font-family="ui-monospace,monospace" font-size="9.5" fill="#BAE6FD">httpd_t / sshd_t</text><text x="635" y="73" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="11" font-weight="700" fill="#0F2942">Nginx 1.26 / OpenSSH 9.9p1</text><text x="635" y="92" text-anchor="middle" font-family="ui-monospace,monospace" font-size="10" fill="#475569">SELinux port: http_port_t / ssh_port_t</text><rect x="420" y="128" width="322" height="104" rx="8" fill="#FFFFFF" stroke="#0D9488" stroke-width="1.5"/><rect x="420" y="128" width="322" height="28" rx="8" fill="#0D9488"/><rect x="420" y="146" width="322" height="10" fill="#0D9488"/><text x="581" y="146" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="11" font-weight="700" fill="#FFFFFF">Podman 6 Quadlet + SELinux container_t sandbox</text><rect x="432" y="166" width="144" height="54" rx="6" fill="#F0FDFA" stroke="#99F6E4"/><text x="504" y="184" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="10" font-weight="700" fill="#115E59">Quadlet (.container)</text><text x="504" y="199" text-anchor="middle" font-family="ui-monospace,monospace" font-size="9.5" fill="#0F766E">pasta (rootless)</text><text x="504" y="212" text-anchor="middle" font-family="ui-monospace,monospace" font-size="9.5" fill="#0F766E">AutoUpdate=registry</text><rect x="586" y="166" width="144" height="54" rx="6" fill="#EFF6FF" stroke="#BFDBFE"/><text x="658" y="184" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="10" font-weight="700" fill="#1E3A8A">SELinux container_t</text><text x="658" y="199" text-anchor="middle" font-family="ui-monospace,monospace" font-size="9.5" fill="#107BBF">MCS izolace procesů</text><text x="658" y="212" text-anchor="middle" font-family="ui-monospace,monospace" font-size="9.5" fill="#107BBF">Volume :Z / :z</text><text x="380" y="258" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="10.5" fill="#475569">Rootless Podman (pasta) respektuje vstupní pravidla firewalld; interní porty databází vždy važte na 127.0.0.1.</text></svg>',
            caption: 'Průchod paketu z NetworkManager rozhraní přes firewalld zóny (nftables) do hostitelské služby nebo do Podman 6 Quadlet kontejneru v SELinux sandboxu container_t.'
          },
          {
            type: 'callout',
            variant: 'danger',
            title: 'Bezpečnostní riziko: Docker a rootful kontejnery vs. Firewalld',
            text: 'Pokud v Dockeru nebo rootful kontejneru publikujete port zápisem -p 5432:5432 bez vazby na loopback, NAT pravidla zpřístupní port do vnější sítě i tehdy, když jej firewalld v zóně public neuvádí. Interní databáze a Valkey vždy publikujte jako -p 127.0.0.1:5432:5432 nebo používejte izolované interní sítě a rootless Podman.'
          }
        ]
      }
    ]
  },
  {
    id: 'bezpecnost-pqc',
    number: 6,
    category: 'Sítě a bezpečnost',
    title: 'Bezpečnost, SELinux, OpenSSH 9.9 a PQC',
    shortTitle: 'Bezpečnost a PQC',
    subtitle: 'Aktivace post-kvantové kryptografie (ML-KEM) v crypto-policies, pravidlo abecední priority drop-in souborů OpenSSH 9.9p1, správa SELinuxu v režimu Enforcing a Rust nástroje Sequoia PGP.',
    readingMinutes: 16,
    level: 'Pokročilá',
    badges: ['PQC / ML-KEM', 'OpenSSH 9.9p1', 'SELinux', 'Sequoia PGP'],
    sections: [
      {
        id: 'ch6-pqc-policies',
        title: 'Post-kvantová kryptografie (PQC) v crypto-policies',
        blocks: [
          {
            type: 'p',
            html: 'AlmaLinux OS 10 přináší systémovou připravenost na <strong>post-kvantovou kryptografii (PQC)</strong> pomocí centrálního rámce <code>crypto-policies</code>. Ten sjednocuje povolené šifry, výměnu klíčů a minimální délky podpisů napříč knihovnami OpenSSL, GnuTLS, NSS i démonem OpenSSH. Výchozí politika <code>DEFAULT</code> zajišťuje širokou kompatibilitu, zatímco modifikátor <code>:PQ</code> aktivuje standardizované hybridní PQC algoritmy (<code>ML-KEM</code>).'
          },
          {
            type: 'p',
            html: 'Hybridní výměna klíčů kombinuje klasickou eliptickou křivku X25519 s algoritmem ML-KEM-768 (v OpenSSH jako <code>mlkem768x25519-sha256</code>, v TLS 1.3 jako <code>X25519MLKEM768</code>). Tím chrání síťový provoz proti scénáři <em>Harvest Now, Decrypt Later</em> (dnešní odposlech šifrované komunikace s cílem jejího rozluštění budoucím kvantovým počítačem), aniž by oslabila stávající klasickou bezpečnost.'
          },
          {
            type: 'steps',
            items: [
              {
                title: 'Kontrola aktuální kryptografické politiky',
                detail: 'Výchozí čerstvá instalace AlmaLinux 10 používá politiku DEFAULT.',
                code: 'update-crypto-policies --show',
                tryCmd: 'update-crypto-policies --show'
              },
              {
                title: 'Aktivace hybridních PQC algoritmů (DEFAULT:PQ)',
                detail: 'Subpolitika :PQ přidá mlkem768x25519-sha256 do OpenSSH a X25519MLKEM768 do TLS knihoven.',
                code: 'sudo update-crypto-policies --set DEFAULT:PQ',
                tryCmd: 'sudo update-crypto-policies --set DEFAULT:PQ'
              },
              {
                title: 'Restart služby sshd pro načtení PQC parametrů',
                detail: 'Pro okamžité uplatnění nové politiky v OpenSSH 9.9p1 restartujte démona sshd (pro všechny ostatní služby je nejčistší restart systému).',
                code: 'sudo systemctl restart sshd',
                tryCmd: 'sudo systemctl restart sshd'
              }
            ]
          }
        ]
      },
      {
        id: 'ch6-openssh-dropin',
        title: 'OpenSSH 9.9p1 a abecední priorita /etc/ssh/sshd_config.d/',
        blocks: [
          {
            type: 'p',
            html: 'AlmaLinux 10 obsahuje <strong>OpenSSH 9.9p1</strong> s nativní podporou hybridní výměny klíčů <code>mlkem768x25519-sha256</code>. Při zabezpečování SSH přes adresář <code>/etc/ssh/sshd_config.d/</code> musíte pamatovat na zásadní chování parseru OpenSSH: <strong>konfigurační soubory se čtou abecedně a vyhrává PRVNÍ výskyt parametru!</strong>'
          },
          {
            type: 'callout',
            variant: 'danger',
            title: 'Pozor: v sshd_config.d vyhrává PRVNÍ soubor v abecedě, nikoli poslední!',
            text: 'Na rozdíl od systemd nebo sysctl zde neplatí pravidlo „poslední přepisuje předchozí“. V /etc/ssh/sshd_config.d/ leží systémové soubory 01-permitrootlogin.conf, 40-redhat-crypto-policies.conf a 50-redhat.conf. Pokud svůj hardening pojmenujete 99-hardening.conf, parametry už definované v 01-*, 40-* nebo 50-* budou tiše ignorovány! Vždy pojmenujte soubor s předponou 00-, např. 00-hardening.conf.'
          },
          {
            type: 'code',
            title: 'Kontrola abecedního pořadí drop-in souborů OpenSSH',
            lang: 'bash',
            code: [
              '# Ověřte, že 00-hardening.conf leží před 01-*, 40-* a 50-*',
              'ls -la /etc/ssh/sshd_config.d/'
            ].join('\n'),
            tryCmd: 'ls -la /etc/ssh/sshd_config.d/'
          },
          {
            type: 'code-tabs',
            title: 'Produkční hardening OpenSSH 9.9p1 a ověření efektivní konfigurace',
            tabs: [
              {
                label: '/etc/ssh/sshd_config.d/00-hardening.conf',
                lang: 'conf',
                code: [
                  '# 00-hardening.conf přebije 01-permitrootlogin.conf, 40-redhat-crypto-policies.conf i 50-redhat.conf',
                  'PermitRootLogin no',
                  'PasswordAuthentication no',
                  'KbdInteractiveAuthentication no',
                  'PubkeyAuthentication yes',
                  'AuthenticationMethods publickey',
                  'MaxAuthTries 3',
                  'X11Forwarding no',
                  'KexAlgorithms mlkem768x25519-sha256,sntrup761x25519-sha512@openssh.com,curve25519-sha256'
                ].join('\n')
              },
              {
                label: 'Validace (sshd -t / sshd -T)',
                lang: 'bash',
                code: [
                  '# Kontrola syntaxe před restartem služby',
                  'sudo sshd -t',
                  '',
                  '# Výpis výsledných vyhodnocených direktiv po sloučení všech drop-in souborů',
                  'sudo sshd -T | grep -E "permitrootlogin|passwordauthentication|kexalgorithms"',
                  '',
                  '# Bezpečný restart démona sshd',
                  'sudo systemctl restart sshd'
                ].join('\n'),
                tryCmd: 'sudo systemctl restart sshd'
              }
            ]
          },
          {
            type: 'tool-cta',
            toolId: 'network-ssh',
            title: 'Generátor nmcli profilu a OpenSSH 9.9p1 drop-in hardeningu',
            description: 'Naklikejte si síťový profil pro NetworkManager (DHCP nebo statická IPv4) a bezpečný soubor /etc/ssh/sshd_config.d/00-hardening.conf včetně PQC algoritmu mlkem768x25519-sha256.',
            buttonLabel: 'Otevřít Network & SSH generátor'
          }
        ]
      },
      {
        id: 'ch6-selinux-enforcing',
        title: 'SELinux v režimu Enforcing: porty, kontexty a diagnostika',
        blocks: [
          {
            type: 'p',
            html: 'Mandatory Access Control (MAC) prostřednictvím <strong>SELinuxu</strong> je v AlmaLinux OS 10 aktivní ve výchozím režimu <code>Enforcing</code> s politikou <code>targeted</code>. Vypnutí SELinuxu (<code>SELINUX=disabled</code>) je závažnou bezpečnostní chybou, protože odstraňuje klíčovou ochrannou vrstvu pro síťové démony i kontejnery (<code>container_t</code>). Místo vypínání nastavte správný kontext souboru, povolte nestandardní port nebo zapněte příslušný boolean.'
          },
          {
            type: 'code-tabs',
            title: 'Základní diagnostika a evidence portů SELinuxu',
            tabs: [
              {
                label: 'Aktuální režim (getenforce)',
                lang: 'bash',
                code: [
                  '# Rychlá kontrola aktuálního režimu (Enforcing / Permissive)',
                  'getenforce'
                ].join('\n'),
                tryCmd: 'getenforce'
              },
              {
                label: 'Podrobný stav (sestatus)',
                lang: 'bash',
                code: [
                  '# Detailní stav politiky (targeted), režimu a přípojných bodů',
                  'sestatus'
                ].join('\n'),
                tryCmd: 'sestatus'
              },
              {
                label: 'SELinux porty (semanage port)',
                lang: 'bash',
                code: [
                  '# Výpis všech portů registrovaných v SELinux politice',
                  'semanage port -l',
                  '',
                  '# Povolení portu 8443/tcp pro webový server (http_port_t)',
                  'sudo semanage port -a -t http_port_t -p tcp 8443'
                ].join('\n'),
                tryCmd: 'semanage port -l'
              }
            ]
          },
          {
            type: 'table',
            headers: ['Situace / chyba', 'Příčina v SELinuxu', 'Správná náprava'],
            rows: [
              ['Nginx / Apache nemůže číst /srv/www', 'Chybějící typ httpd_sys_content_t na novém adresáři', 'sudo semanage fcontext -a -t httpd_sys_content_t "/srv/www(/.*)?" && sudo restorecon -Rv /srv/www'],
              ['Nginx proxy vrací 502 při spojení na backend', 'Zakázaná odchozí síťová spojení pro httpd_t', 'sudo setsebool -P httpd_can_network_connect on'],
              ['Služba odmítá startovat na vlastním portu', 'Port není přiřazen typu dané služby', 'sudo semanage port -a -t http_port_t -p tcp 8081'],
              ['Neznámá chyba oprávnění (EACCES)', 'Blokace zachycena v auditním logu jádra', 'sudo ausearch -m avc -ts recent']
            ]
          },
          {
            type: 'callout',
            variant: 'tip',
            title: 'Dočasné ověření v režimu Permissive',
            text: 'Pokud potřebujete rychle zjistit, zda je příčinou problému skutečně SELinux, použijte příkaz sudo setenforce 0 (přepne na Permissive jen do restartu, přičemž AVC události se dál logují). Po nalezení příčiny přes ausearch -m avc -ts recent ihned vraťte sudo setenforce 1.'
          },
          {
            type: 'tool-cta',
            toolId: 'selinux-wizard',
            title: 'Diagnostik a průvodce SELinuxu',
            description: 'Vyberte konkrétní problém (nestandardní port, webroot v /srv/www, bind mount v Podmanu nebo AVC chyby v auditu) a získejte přesné příkazy semanage, restorecon a ausearch.',
            buttonLabel: 'Spustit SELinux průvodce'
          }
        ]
      },
      {
        id: 'ch6-sequoia-pgp',
        title: 'Sequoia PGP: moderní Rust nástroje sq a sqv',
        blocks: [
          {
            type: 'p',
            html: 'Vedle tradičního GnuPG (<code>gpg</code>) nabízí AlmaLinux OS 10 nativní sadu moderních OpenPGP nástrojů <strong>Sequoia PGP</strong> napsanou v paměťově bezpečném jazyce <strong>Rust</strong>. Knihovna <code>rpm-sequoia</code> již na úrovni RPM a DNF ověřuje kryptografické podpisy balíčků podle přísných moderních pravidel, zatímco nástroje <code>sq</code> a <code>sqv</code> slouží správcům a automatizaci.'
          },
          {
            type: 'list',
            ordered: false,
            items: [
              '<strong><code>sq</code></strong> — univerzální CLI nástroj s přehlednými podpříkazy pro generování klíčů, inspekci certifikátů, podepisování a šifrování bez záludností GnuPG stavové databáze.',
              '<strong><code>sqv</code></strong> — čistě bezstavový verifikátor podpisů navržený pro skripty, CI/CD pipeline a ověřování vydaných obrazů či tarballů.'
            ]
          },
          {
            type: 'code',
            title: 'Kontrola verze Sequoia PGP a bezstavové ověření podpisu přes sqv',
            lang: 'bash',
            code: [
              '# Ověření dostupnosti Rust CLI Sequoia PGP',
              'sq --version',
              '',
              '# Ověření podpisu souboru proti explicitnímu veřejnému klíči (bez importu do klíčenky)',
              'sqv --keyring AlmaLinux-10.asc CHECKSUM.asc CHECKSUM'
            ].join('\n'),
            tryCmd: 'sq --version'
          }
        ]
      }
    ]
  },
  {
    id: 'kontejnery-podman',
    number: 7,
    category: 'Kontejnery a aplikace',
    title: 'Kontejnery, Podman 6 a Quadlet',
    shortTitle: 'Podman 6 a Quadlet',
    subtitle: 'Bezdaemonový kontejnerový engine Podman 6.1.0 v AlmaLinux 10.3, přesun výchozí vendor konfigurace do /usr/share/containers, deklarativní správa přes Quadlet a SELinux izolace svazků.',
    readingMinutes: 15,
    level: 'Středně pokročilá',
    badges: ['Podman 6.1.0', 'containers-common 6.0', 'Quadlet', 'SELinux :Z'],
    sections: [
      {
        id: 'ch7-podman6-vendor',
        title: 'Podman 6.1.0 a přesun vendor konfigurace do /usr/share/containers',
        blocks: [
          {
            type: 'p',
            html: 'AlmaLinux OS 10.3 dodává kontejnerový engine <strong>Podman 6.1.0</strong> společně s balíčkem <strong><code>containers-common 6.0</code></strong>. Jednou z nejdůležitějších změn pro správce je čisté oddělení výchozích distribučních nastavení od lokálních úprav: výchozí vendor konfigurační soubory (<code>containers.conf</code>, <code>registries.conf</code>, <code>storage.conf</code>, <code>policy.json</code>, <code>seccomp.json</code>) byly <strong>přesunuty z <code>/etc/containers/</code> do <code>/usr/share/containers/</code></strong>.'
          },
          {
            type: 'callout',
            variant: 'info',
            title: 'Pravidlo přednosti konfigurace Podmanu 6',
            text: 'Soubory v /usr/share/containers/ spravuje DNF/RPM a neupravujte je. Pokud potřebujete změnit výchozí registry, síťový backend nebo úložiště, vložte svůj soubor nebo drop-in úpravu do /etc/containers/ (globálně) nebo ~/.config/containers/ (pro konkrétního uživatele) — uživatelské a administrátorské soubory v /etc/containers mají před /usr/share/containers vždy přednost.'
          },
          {
            type: 'code',
            title: 'Ověření verze Podman 6.1.0',
            lang: 'bash',
            code: [
              '# Verze kontejnerového enginu (v AlmaLinux 10.3: podman version 6.1.0)',
              'podman --version'
            ].join('\n'),
            archNote: {
              v3: 'Výchozí obrazy AlmaLinux 10 x86_64 jsou optimalizovány pro x86-64-v3. Od verze 10.2 lze navíc spouštět 32bitové i686 kontejnery pomocí --platform linux/386.',
              v2: 'Na starším hardwaru s buildem x86_64_v2 spouštějte nativní kontejnery kompatibilní s x86-64-v2 nebo legacy 32bitové obrazy přes --platform linux/386.'
            },
            tryCmd: 'podman --version'
          },
          {
            type: 'code',
            title: 'Inspekce výchozí vendor konfigurace containers-common 6.0',
            lang: 'bash',
            code: [
              '# Výchozí distribuční konfigurace přesunutá z /etc/containers/',
              'ls /usr/share/containers'
            ].join('\n'),
            caption: 'Vlastní změny zapisujte do /etc/containers/ nebo ~/.config/containers/, nikoli do /usr/share/containers/.',
            tryCmd: 'ls /usr/share/containers'
          },
          {
            type: 'code-tabs',
            title: 'Běžná inspekce kontejnerů, obrazů a sítí',
            tabs: [
              {
                label: 'Běžící (podman ps)',
                lang: 'bash',
                code: [
                  '# Přehled aktivně běžících kontejnerů',
                  'podman ps'
                ].join('\n'),
                tryCmd: 'podman ps'
              },
              {
                label: 'Všechny (podman ps -a)',
                lang: 'bash',
                code: [
                  '# Všechny kontejnery včetně zastavených a ukončených',
                  'podman ps -a'
                ].join('\n'),
                tryCmd: 'podman ps -a'
              },
              {
                label: 'Obrazy (podman images)',
                lang: 'bash',
                code: [
                  '# Lokálně stažené OCI obrazy',
                  'podman images'
                ].join('\n'),
                tryCmd: 'podman images'
              },
              {
                label: 'Sítě (podman network ls)',
                lang: 'bash',
                code: [
                  '# Kontejnerové sítě spravované přes Netavark',
                  'podman network ls'
                ].join('\n'),
                tryCmd: 'podman network ls'
              }
            ]
          }
        ]
      },
      {
        id: 'ch7-quadlet-systemd',
        title: 'Quadlet: nativní orchestrace kontejnerů pod systemd',
        blocks: [
          {
            type: 'p',
            html: 'Příkaz <code>podman generate systemd</code> je v Podmanu 6 definitivně minulostí. Standardním způsobem provozu trvalých kontejnerů na AlmaLinux OS 10 je <strong>Quadlet</strong> — deklarativní INI soubory s příponou <code>.container</code> (případně <code>.network</code>, <code>.volume</code>, <code>.pod</code> či <code>.kube</code>), které generátor <code>podman-system-generator</code> automaticky překládá na plnohodnotné jednotky <code>systemd</code>.'
          },
          {
            type: 'table',
            headers: ['Režim nasazení', 'Adresář pro jednotky', 'Správa přes systemd', 'Poznámka k provozu'],
            rows: [
              ['Rootless (doporučeno)', '~/.config/containers/systemd/', 'systemctl --user daemon-reload / start', 'Vyžaduje loginctl enable-linger <uživatel> pro běh po odhlášení a po bootu'],
              ['Systémový (Rootful)', '/etc/containers/systemd/', 'sudo systemctl daemon-reload / start', 'Nutné pro přímou vazbu na porty < 1024 bez úpravy sysctl']
            ]
          },
          {
            type: 'code-tabs',
            title: 'Ukázka deklarativních souborů Quadlet (.container)',
            tabs: [
              {
                label: 'Rootless Valkey (~/.config/containers/systemd/valkey.container)',
                lang: 'ini',
                code: [
                  '[Unit]',
                  'Description=Valkey 8 Cache Container',
                  'After=network-online.target',
                  '',
                  '[Container]',
                  'Image=quay.io/almalinuxorg/valkey:8',
                  'ContainerName=valkey-cache',
                  'PublishPort=127.0.0.1:6379:6379',
                  'Volume=%h/.local/share/valkey-data:/data:Z',
                  'AutoUpdate=registry',
                  '',
                  '[Service]',
                  'Restart=always',
                  '',
                  '[Install]',
                  'WantedBy=default.target'
                ].join('\n')
              },
              {
                label: 'Systémový Nginx (/etc/containers/systemd/nginx.container)',
                lang: 'ini',
                code: [
                  '[Unit]',
                  'Description=Nginx 1.26 Reverse Proxy',
                  'Wants=network-online.target',
                  'After=network-online.target',
                  '',
                  '[Container]',
                  'Image=docker.io/library/nginx:1.26',
                  'PublishPort=80:80',
                  'PublishPort=443:443',
                  'Volume=/srv/nginx/conf.d:/etc/nginx/conf.d:ro,Z',
                  'AutoUpdate=registry',
                  '',
                  '[Service]',
                  'Restart=always',
                  '',
                  '[Install]',
                  'WantedBy=multi-user.target'
                ].join('\n')
              }
            ]
          },
          {
            type: 'steps',
            items: [
              {
                title: 'Povolení linger režimu pro rootless uživatele',
                detail: 'Zajistí, že uživatelská instance systemd startuje ihned po zapnutí serveru a kontejnery se nevypnou po odhlášení z SSH.',
                code: 'sudo loginctl enable-linger $USER'
              },
              {
                title: 'Vygenerování systemd jednotky z Quadlet definice',
                detail: 'Quadlet jednotky jsou dynamicky generované — po uložení souboru .container vždy spusťte daemon-reload (nikoli systemctl enable).',
                code: 'systemctl --user daemon-reload'
              },
              {
                title: 'Spuštění a ověření stavu služby',
                detail: 'Generovaná jednotka nese název souboru s příponou .service (např. valkey.service).',
                code: 'systemctl --user start valkey.service && systemctl --user status',
                tryCmd: 'systemctl --user status'
              }
            ]
          },
          {
            type: 'tool-cta',
            toolId: 'quadlet',
            title: 'Generátor Podman 6 Quadlet jednotek',
            description: 'Vytvořte si hotový soubor .container pro Nginx, Valkey 8, PostgreSQL 16 nebo vlastní obraz včetně rootless/system režimu, SELinux :Z/:z svazků a příkazů systemd.',
            buttonLabel: 'Otevřít Quadlet generátor'
          }
        ]
      },
      {
        id: 'ch7-selinux-volumes',
        title: 'SELinux sandbox container_t a přepínače :Z vs. :z',
        blocks: [
          {
            type: 'p',
            html: 'Každý kontejner pod Podmanem běží v AlmaLinux OS 10 izolován v doméně SELinuxu <code>container_t</code> s unikátní kategorií MCS (Multi-Category Security). Pokud do kontejneru připojíte adresář z hostitele (bind mount), kontejner jej v režimu <code>Enforcing</code> nesmí číst ani do něj zapisovat, dokud adresář nedostane kontext <code>container_file_t</code> pomocí přípony <code>:Z</code> nebo <code>:z</code>.'
          },
          {
            type: 'list',
            ordered: false,
            items: [
              '<strong><code>:Z</code> (velké Z — privátní svazek)</strong> — nastaví soukromou kombinaci <code>container_file_t</code> a unikátní MCS kategorie výhradně pro tento jeden kontejner. Výchozí a nejbezpečnější volba pro data aplikací a databází.',
              '<strong><code>:z</code> (malé z — sdílený svazek)</strong> — nastaví sdílený kontext <code>container_file_t</code> bez exkluzivní MCS kategorie, takže stejný adresář může souběžně číst více kontejnerů.'
            ]
          },
          {
            type: 'diagram',
            svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 280" width="100%" style="max-width:100%;height:auto;display:block;" role="img" aria-label="Architektura Podman 6 Quadlet a SELinux izolace container_t"><title>Podman 6.1.0 Quadlet, /usr/share/containers a SELinux container_t</title><defs><marker id="alma-arr-7" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#475569"/></marker></defs><rect x="1" y="1" width="758" height="278" rx="10" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="1.5"/><text x="20" y="26" font-family="system-ui,-apple-system,sans-serif" font-size="13" font-weight="700" fill="#0F2942">Podman 6.1.0 &amp; Quadlet: Konfigurační hierarchie a SELinux izolace svazků</text><rect x="20" y="48" width="214" height="184" rx="8" fill="#FFFFFF" stroke="#94A3B8" stroke-width="1.5"/><rect x="20" y="48" width="214" height="28" rx="8" fill="#0F2942"/><rect x="20" y="66" width="214" height="10" fill="#0F2942"/><text x="127" y="66" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="11" font-weight="700" fill="#FFFFFF">1. Konfigurace (containers 6.0)</text><rect x="32" y="88" width="190" height="58" rx="6" fill="#F1F5F9" stroke="#CBD5E1"/><text x="127" y="106" text-anchor="middle" font-family="ui-monospace,monospace" font-size="10" font-weight="700" fill="#334155">/usr/share/containers/</text><text x="127" y="122" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="9.5" fill="#475569">Výchozí vendor soubory (RPM)</text><text x="127" y="136" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="9.5" fill="#64748B">Neupravovat ručně</text><rect x="32" y="158" width="190" height="62" rx="6" fill="#EFF6FF" stroke="#93C5FD"/><text x="127" y="176" text-anchor="middle" font-family="ui-monospace,monospace" font-size="10" font-weight="700" fill="#1E3A8A">/etc/containers/</text><text x="127" y="192" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="9.5" fill="#1D4ED8">Lokální přepisy (mají přednost)</text><text x="127" y="207" text-anchor="middle" font-family="ui-monospace,monospace" font-size="9.5" fill="#475569">+ ~/.config/containers/</text><line x1="234" y1="140" x2="262" y2="140" stroke="#475569" stroke-width="2" marker-end="url(#alma-arr-7)"/><rect x="264" y="48" width="224" height="184" rx="8" fill="#FFFFFF" stroke="#107BBF" stroke-width="1.5"/><rect x="264" y="48" width="224" height="28" rx="8" fill="#107BBF"/><rect x="264" y="66" width="224" height="10" fill="#107BBF"/><text x="376" y="66" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="11" font-weight="700" fill="#FFFFFF">2. Quadlet &amp; systemd</text><rect x="276" y="88" width="200" height="46" rx="6" fill="#F0FDFA" stroke="#5EEAD4"/><text x="376" y="106" text-anchor="middle" font-family="ui-monospace,monospace" font-size="9.5" font-weight="700" fill="#0F766E">~/.config/containers/systemd/</text><text x="376" y="122" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="9.5" fill="#115E59">Rootless + enable-linger</text><rect x="276" y="142" width="200" height="40" rx="6" fill="#EFF6FF" stroke="#BFDBFE"/><text x="376" y="159" text-anchor="middle" font-family="ui-monospace,monospace" font-size="9.5" font-weight="700" fill="#1E3A8A">/etc/containers/systemd/</text><text x="376" y="173" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="9.5" fill="#3B82F6">Systémové (rootful) jednotky</text><text x="376" y="204" text-anchor="middle" font-family="ui-monospace,monospace" font-size="9.5" font-weight="600" fill="#0F2942">podman-system-generator</text><text x="376" y="219" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="9.5" fill="#475569">daemon-reload → *.service</text><line x1="488" y1="140" x2="516" y2="140" stroke="#475569" stroke-width="2" marker-end="url(#alma-arr-7)"/><rect x="518" y="48" width="222" height="184" rx="8" fill="#FFFFFF" stroke="#0D9488" stroke-width="1.5"/><rect x="518" y="48" width="222" height="28" rx="8" fill="#0D9488"/><rect x="518" y="66" width="222" height="10" fill="#0D9488"/><text x="629" y="66" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="11" font-weight="700" fill="#FFFFFF">3. SELinux sandbox (Enforcing)</text><rect x="530" y="88" width="198" height="42" rx="6" fill="#ECFDF5" stroke="#6EE7B7"/><text x="629" y="105" text-anchor="middle" font-family="ui-monospace,monospace" font-size="10" font-weight="700" fill="#065F46">Proces: container_t</text><text x="629" y="121" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="9.5" fill="#047857">Unikátní MCS kategorie c10,c245</text><rect x="530" y="138" width="198" height="40" rx="6" fill="#EFF6FF" stroke="#93C5FD"/><text x="629" y="155" text-anchor="middle" font-family="ui-monospace,monospace" font-size="10" font-weight="700" fill="#1E3A8A">Volume=...:/data:Z</text><text x="629" y="170" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="9.5" fill="#1D4ED8">Privátní kontext (1 kontejner)</text><rect x="530" y="185" width="198" height="36" rx="6" fill="#FEF3C7" stroke="#FCD34D"/><text x="629" y="201" text-anchor="middle" font-family="ui-monospace,monospace" font-size="10" font-weight="700" fill="#92400E">Volume=...:/shared:z</text><text x="629" y="214" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="9.5" fill="#B45309">Sdílený mezi více kontejnery</text><text x="380" y="258" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="10.5" fill="#475569">Nikdy nepřipojujte systémové cesty (/, /etc, ~/) s :Z nebo :z — přepsaly by SELinux štítky hostitelského OS.</text></svg>',
            caption: 'Oddělení výchozí konfigurace v /usr/share/containers, deklarativní generování Quadlet jednotek a SELinux izolace container_t se svazky :Z a :z.'
          },
          {
            type: 'callout',
            variant: 'danger',
            title: 'Nikdy nepoužívejte :Z na systémové adresáře ani domovský kořen ~/',
            text: 'Přípona :Z či :z přeznačí (relabeluje) všechny soubory v připojeném adresáři na container_file_t. Pokud takto omylem připojíte /etc, /var nebo svůj kořen /home/admin, přerušíte SELinux kontexty pro SSH klíče i systémové služby. Vždy vytvářejte vyhrazené podadresáře, např. ~/.local/share/app-data nebo /srv/containers/app.'
          }
        ]
      }
    ]
  },
  {
    id: 'web-db-stack',
    number: 8,
    category: 'Kontejnery a aplikace',
    title: 'Webový a databázový stack v AlmaLinux 10',
    shortTitle: 'Web & DB stack',
    subtitle: 'Přehled aplikací v repozitářích AlmaLinux 10 (DNF 4 bez modulárních streamů): Nginx 1.26, Apache HTTPD 2.4, ModSecurity 2.9.14 s OWASP CRS 4.22.0, Valkey 8.0, PostgreSQL 16, MariaDB 10.11, MySQL 8.4 a runtimes.',
    readingMinutes: 14,
    level: 'Středně pokročilá',
    badges: ['Nginx 1.26', 'ModSecurity 2.9.14', 'Valkey 8.0', 'PostgreSQL 16', 'DNF 4'],
    sections: [
      {
        id: 'ch8-stack-prehled',
        title: 'Ploché repozitáře DNF 4 a verze aplikačního stacku',
        blocks: [
          {
            type: 'p',
            html: 'Stejně jako v předchozích kapitolách platí klíčové pravidlo: AlmaLinux OS 10 používá prověřený správce balíčků <strong>DNF 4</strong> (<code>dnf 4.20.0</code>, nikoli DNF 5 z Fedory) a oproti řadám 8 a 9 byly <strong>zrušeny modulární streamy (<code>dnf module</code>)</strong>. Každá hlavní komponenta má v repozitářích <code>AppStream</code>, <code>CRB</code> (od AlmaLinux 10.3 zapnutém ve výchozím stavu) a <code>EPEL 10</code> jedinou čistě udržovanou verzi.'
          },
          {
            type: 'table',
            headers: ['Komponenta', 'Verze v AlmaLinux 10', 'Balíček / služba systemd', 'Poznámka'],
            rows: [
              ['Apache HTTPD', '2.4', 'httpd / httpd.service', 'Výchozí event MPM + PHP-FPM'],
              ['Nginx', '1.26', 'nginx / nginx.service', 'TLS 1.3 s PQC X25519MLKEM768 při DEFAULT:PQ'],
              ['ModSecurity + CRS', '2.9.14 + OWASP CRS 4.22.0', 'mod_security, mod_security_crs', 'Aktualizovaná pravidla WAF v AlmaLinux 10.3'],
              ['Valkey', '8.0', 'valkey / valkey.service', 'Open-source náhrada za Redis (klient valkey-cli)'],
              ['PostgreSQL', '16', 'postgresql-server / postgresql.service', 'SCRAM-SHA-256 autentizace, port 5432'],
              ['MariaDB', '10.11 (LTS)', 'mariadb-server / mariadb.service', 'Port 3306, kompatibilní klient mariadb'],
              ['MySQL', '8.4 (LTS)', 'mysql-server / mysqld.service', 'Dlouhodobá větev MySQL, port 3306'],
              ['PHP', '8.3', 'php, php-fpm / php-fpm.service', 'Komunikace přes FastCGI socket'],
              ['Python / Node.js', 'Python 3.12 / Node.js 22', 'python3, nodejs', 'Aktivní LTS runtimes v AppStream']
            ]
          },
          {
            type: 'code-tabs',
            title: 'Ověření verze DNF 4 a aktivních repozitářů',
            tabs: [
              {
                label: 'Verze DNF 4 (dnf --version)',
                lang: 'bash',
                code: [
                  '# AlmaLinux 10 používá DNF 4 (dnf 4.20.0), nikoli DNF 5',
                  'dnf --version'
                ].join('\n'),
                tryCmd: 'dnf --version'
              },
              {
                label: 'Repozitáře (dnf repolist)',
                lang: 'bash',
                code: [
                  '# Přehled aktivních repozitářů (baseos, appstream, crb, extras)',
                  'dnf repolist'
                ].join('\n'),
                tryCmd: 'dnf repolist'
              }
            ]
          }
        ]
      },
      {
        id: 'ch8-nginx-httpd-waf',
        title: 'Nginx 1.26, Apache HTTPD 2.4 a ModSecurity 2.9.14 (OWASP CRS 4.22.0)',
        blocks: [
          {
            type: 'p',
            html: 'Pro reverzní proxy a TLS terminaci je k dispozici <strong>Nginx 1.26</strong>, zatímco <strong>Apache HTTPD 2.4</strong> zůstává standardem pro tradiční modulární weby a aplikace s <code>.htaccess</code>. Pro ochranu před webovými útoky (SQL injection, XSS, LFI) dodává AlmaLinux 10.3 aplikační firewall <strong>ModSecurity 2.9.14</strong> s aktualizovanou sadou pravidel <strong>OWASP Core Rule Set (CRS) 4.22.0</strong>.'
          },
          {
            type: 'code-tabs',
            title: 'Konfigurace Nginx 1.26 reverzní proxy a validace WAF',
            tabs: [
              {
                label: '/etc/nginx/conf.d/app-proxy.conf',
                lang: 'conf',
                code: [
                  'server {',
                  '    listen 443 ssl;',
                  '    http2 on;',
                  '    server_name app.example.cz;',
                  '',
                  '    ssl_certificate     /etc/pki/tls/certs/app.crt;',
                  '    ssl_certificate_key /etc/pki/tls/private/app.key;',
                  '    ssl_protocols       TLSv1.3;',
                  '',
                  '    location / {',
                  '        proxy_pass http://127.0.0.1:8080;',
                  '        proxy_set_header Host $host;',
                  '        proxy_set_header X-Real-IP $remote_addr;',
                  '        proxy_set_header X-Forwarded-Proto $scheme;',
                  '    }',
                  '}'
                ].join('\n')
              },
              {
                label: 'Test konfigurace a SELinux proxy',
                lang: 'bash',
                code: [
                  '# Povolení odchozího proxy spojení v SELinuxu (nutné pro proxy_pass na 127.0.0.1:8080)',
                  'sudo setsebool -P httpd_can_network_connect on',
                  '',
                  '# Kontrola syntaxe Nginx před reloadem',
                  'nginx -t',
                  '',
                  '# Kontrola konfigurace Apache HTTPD + ModSecurity',
                  'sudo httpd -t'
                ].join('\n'),
                tryCmd: 'nginx -t'
              }
            ]
          },
          {
            type: 'callout',
            variant: 'tip',
            title: 'Bezpečné nasazení OWASP CRS 4.22.0',
            text: 'Nově aktivovaný WAF ModSecurity 2.9.14 spusťte nejprve s direktivou SecRuleEngine DetectionOnly v /etc/httpd/conf.d/mod_security.conf. Po 48 hodinách zkontrolujte auditní logy na falešně pozitivní shody u legitimních API požadavků a teprve poté přepněte na SecRuleEngine On.'
          }
        ]
      },
      {
        id: 'ch8-valkey8',
        title: 'Valkey 8.0: plnohodnotná náhrada Redisu',
        blocks: [
          {
            type: 'p',
            html: 'Kvůli licenční změně Redisu přešel AlmaLinux OS 10 na otevřený projekt <strong>Valkey 8.0</strong> pod záštitou Linux Foundation. Balíček nese název <code>valkey</code>, služba se jmenuje <code>valkey.service</code> a interaktivní klient je <code>valkey-cli</code>. Protokol RESP, datové struktury i port <code>6379/tcp</code> zůstávají zpětně kompatibilní s klienty napsanými pro Redis.'
          },
          {
            type: 'steps',
            items: [
              {
                title: 'Instalace Valkey 8.0 přes DNF 4',
                detail: 'Nainstalujte server i nástroj valkey-cli z repozitáře AppStream.',
                code: 'sudo dnf install valkey',
                tryCmd: 'sudo dnf install valkey'
              },
              {
                title: 'Povolení a spuštění služby valkey.service',
                detail: 'Nastavte automatický start po bootu a démona rovnou spusťte.',
                code: 'sudo systemctl enable --now valkey',
                tryCmd: 'sudo systemctl enable --now valkey'
              },
              {
                title: 'Ověření odezvy přes valkey-cli',
                detail: 'Funkční instance okamžitě odpoví PONG.',
                code: 'valkey-cli ping',
                tryCmd: 'valkey-cli ping'
              }
            ]
          },
          {
            type: 'code',
            title: 'Základní zabezpečení /etc/valkey/valkey.conf',
            lang: 'conf',
            code: [
              '# Naslouchat pouze na lokálním rozhraní, pokud není vyžadován síťový cluster',
              'bind 127.0.0.1 -::1',
              'protected-mode yes',
              'port 6379',
              '',
              '# Paměťový limit pro produkční cache',
              'maxmemory 1gb',
              'maxmemory-policy allkeys-lru'
            ].join('\n')
          }
        ]
      },
      {
        id: 'ch8-db-runtimes',
        title: 'PostgreSQL 16, MariaDB 10.11, MySQL 8.4 a runtimes',
        blocks: [
          {
            type: 'p',
            html: 'Pro relační databáze nabízí AlmaLinux 10 tři jasně profilované varianty: <strong>PostgreSQL 16</strong> (výchozí volba pro nové projekty a GIS/JSONB zátěž), <strong>MariaDB 10.11 LTS</strong> a <strong>MySQL 8.4 LTS</strong>. Aplikační vrstva staví na <strong>PHP 8.3</strong> (<code>php-fpm</code>), <strong>Pythonu 3.12</strong> a <strong>Node.js 22 LTS</strong>.'
          },
          {
            type: 'code-tabs',
            title: 'Inicializace databází a kontrola verzí stacku',
            tabs: [
              {
                label: 'PostgreSQL 16',
                lang: 'bash',
                code: [
                  'sudo dnf install -y postgresql-server',
                  'sudo postgresql-setup --initdb',
                  'sudo systemctl enable --now postgresql',
                  'psql --version'
                ].join('\n'),
                tryCmd: 'psql --version'
              },
              {
                label: 'MariaDB 10.11 & MySQL 8.4',
                lang: 'bash',
                code: [
                  '# MariaDB 10.11 LTS',
                  'sudo dnf install -y mariadb-server',
                  'sudo systemctl enable --now mariadb',
                  'mariadb --version',
                  '',
                  '# Alternativa: MySQL 8.4 LTS (nelze instalovat současně s MariaDB)',
                  '# sudo dnf install -y mysql-server && sudo systemctl enable --now mysqld'
                ].join('\n'),
                tryCmd: 'mariadb --version'
              },
              {
                label: 'PHP 8.3, Python 3.12 & Node.js 22',
                lang: 'bash',
                code: [
                  'sudo dnf install -y php-fpm python3 nodejs',
                  'sudo systemctl enable --now php-fpm',
                  'php -v && python3 --version && node -v'
                ].join('\n')
              }
            ]
          },
          {
            type: 'callout',
            variant: 'warning',
            title: 'Firewalld a vystavení databází v kontejnerech',
            text: 'Nikdy neotevírejte porty 5432 (PostgreSQL), 3306 (MariaDB/MySQL) ani 6379 (Valkey) do zóny public. Pokud databázi nebo Valkey spouštíte v Dockeru či rootful Podmanu, vždy uveďte vazbu na loopback (-p 127.0.0.1:5432:5432), protože přímá NAT pravidla kontejnerového enginu mohou obejít vstupní filtry firewalld.'
          }
        ]
      }
    ]
  }
];

window.ALMA_DOCS.cheatsheet = [
  // 1. Systém & jádro (6)
  {
    id: 'sys-release',
    category: 'Systém & jádro',
    title: 'Verze AlmaLinux OS 10',
    cmd: 'cat /etc/almalinux-release',
    desc: 'Vypíše přesnou verzi distribuce a kódové označení vydání (např. AlmaLinux release 10.3 (Mauve Lion)).',
    tryCmd: 'cat /etc/almalinux-release',
    tags: ['verze', 'release', 'mauve lion', 'os']
  },
  {
    id: 'sys-kernel',
    category: 'Systém & jádro',
    title: 'Aktivní verze linuxového jádra',
    cmd: 'uname -r',
    desc: 'Zobrazí verzi běžícího jádra řady Linux 6.12 (včetně architektury x86_64 nebo x86_64_v2).',
    tryCmd: 'uname -r',
    tags: ['kernel', 'jádro', '6.12', 'uname']
  },
  {
    id: 'sys-free',
    category: 'Systém & jádro',
    title: 'Využití operační paměti a swapu',
    cmd: 'free -h',
    desc: 'Čitelný přehled volné RAM, bufferů, page cache a odkládacího prostoru.',
    tryCmd: 'free -h',
    tags: ['ram', 'paměť', 'swap', 'free']
  },
  {
    id: 'sys-df',
    category: 'Systém & jádro',
    title: 'Obsazenost disků a typ souborového systému',
    cmd: 'df -Th',
    desc: 'Vypíše připojené svazky včetně typu souborového systému (btrfs, xfs) a volného místa.',
    tryCmd: 'df -Th',
    tags: ['disk', 'df', 'btrfs', 'xfs', 'místo']
  },
  {
    id: 'sys-ld-abi',
    category: 'Systém & jádro',
    title: 'Ověření podpory x86-64-v3 na CPU',
    cmd: '/lib64/ld-linux-x86-64.so.2 --help | grep -A4 "Subdirectories"',
    desc: 'Dynamický linker glibc 2.39 ukáže, které mikroarchitekturní úrovně (x86-64-v2, x86-64-v3) procesor podporuje.',
    tags: ['cpu', 'x86-64-v3', 'x86-64-v2', 'abi', 'glibc']
  },
  {
    id: 'sys-hostnamectl',
    category: 'Systém & jádro',
    title: 'Nastavení FQDN názvu serveru',
    cmd: 'sudo hostnamectl set-hostname web01.example.cz',
    desc: 'Trvale nastaví statický hostname systému a aktualizuje /etc/hostname.',
    tags: ['hostname', 'fqdn', 'hostnamectl']
  },

  // 2. DNF 4 & RPM (6)
  {
    id: 'dnf-version',
    category: 'DNF 4 & RPM',
    title: 'Verze správce balíčků DNF 4',
    cmd: 'dnf --version',
    desc: 'Ověří verzi DNF 4 (4.20.0) a RPM — AlmaLinux 10 nepoužívá DNF 5.',
    tryCmd: 'dnf --version',
    tags: ['dnf', 'dnf4', 'verze', 'rpm']
  },
  {
    id: 'dnf-repolist',
    category: 'DNF 4 & RPM',
    title: 'Seznam aktivních repozitářů',
    cmd: 'dnf repolist',
    desc: 'Zobrazí povolené zdroje balíčků (baseos, appstream, crb, extras, epel).',
    tryCmd: 'dnf repolist',
    tags: ['repo', 'repolist', 'crb', 'appstream']
  },
  {
    id: 'dnf-install-valkey',
    category: 'DNF 4 & RPM',
    title: 'Instalace Valkey 8.0 přes DNF 4',
    cmd: 'sudo dnf install valkey',
    desc: 'Nainstaluje open-source in-memory cache server Valkey 8.0 a klienta valkey-cli.',
    tryCmd: 'sudo dnf install valkey',
    tags: ['valkey', 'redis', 'instalace', 'dnf']
  },
  {
    id: 'dnf-enable-crb',
    category: 'DNF 4 & RPM',
    title: 'Zapnutí CRB repozitáře (pro 10.0–10.2)',
    cmd: 'sudo dnf config-manager --set-enabled crb',
    desc: 'Povolí repozitář CodeReady Builder potřebný pro vývojové balíčky a EPEL 10 (od 10.3 je zapnutý výchozím stavem).',
    tags: ['crb', 'epel', 'repozitář']
  },
  {
    id: 'dnf-security',
    category: 'DNF 4 & RPM',
    title: 'Instalace pouze bezpečnostních záplat',
    cmd: 'sudo dnf upgrade --security',
    desc: 'Aplikuje výhradně bezpečnostní aktualizace bez funkčních povýšení ostatních balíčků.',
    tags: ['security', 'záplaty', 'cve', 'upgrade']
  },
  {
    id: 'dnf-needs-restarting',
    category: 'DNF 4 & RPM',
    title: 'Kontrola nutnosti restartu po aktualizaci',
    cmd: 'sudo dnf needs-restarting -r',
    desc: 'Ověří, zda aktualizace jádra, glibc nebo systemd vyžadují plný restart serveru.',
    tags: ['restart', 'reboot', 'kernel', 'údržba']
  },

  // 3. Služby & logy (7)
  {
    id: 'svc-failed',
    category: 'Služby & logy',
    title: 'Výpis selhaných systemd služeb',
    cmd: 'systemctl --failed',
    desc: 'Okamžitě ukáže všechny jednotky systemd, které skončily v chybovém stavu.',
    tryCmd: 'systemctl --failed',
    tags: ['systemd', 'failed', 'chyba', 'služby']
  },
  {
    id: 'svc-restart-sshd',
    category: 'Služby & logy',
    title: 'Restart OpenSSH démona',
    cmd: 'sudo systemctl restart sshd',
    desc: 'Aplikuje změny z /etc/ssh/sshd_config.d/ a nové kryptografické politiky na SSH server.',
    tryCmd: 'sudo systemctl restart sshd',
    tags: ['sshd', 'ssh', 'restart', 'systemd']
  },
  {
    id: 'svc-enable-valkey',
    category: 'Služby & logy',
    title: 'Povolení a start Valkey 8.0',
    cmd: 'sudo systemctl enable --now valkey',
    desc: 'Zapne automatický start služby valkey.service po bootu a ihned ji spustí.',
    tryCmd: 'sudo systemctl enable --now valkey',
    tags: ['valkey', 'systemd', 'enable']
  },
  {
    id: 'svc-valkey-ping',
    category: 'Služby & logy',
    title: 'Test dostupnosti Valkey serveru',
    cmd: 'valkey-cli ping',
    desc: 'Ověří, že lokální instance Valkey 8.0 naslouchá a odpovídá PONG.',
    tryCmd: 'valkey-cli ping',
    tags: ['valkey', 'ping', 'test', 'cache']
  },
  {
    id: 'svc-nginx-test',
    category: 'Služby & logy',
    title: 'Validace syntaxe Nginx 1.26',
    cmd: 'nginx -t',
    desc: 'Otestuje konfigurační soubory v /etc/nginx/ před bezpečným reloadem služby.',
    tryCmd: 'nginx -t',
    tags: ['nginx', 'syntaxe', 'test', 'web']
  },
  {
    id: 'svc-user-status',
    category: 'Služby & logy',
    title: 'Stav uživatelských systemd služeb',
    cmd: 'systemctl --user status',
    desc: 'Zobrazí strom běžících rootless služeb a Quadlet kontejnerů aktuálního uživatele.',
    tryCmd: 'systemctl --user status',
    tags: ['quadlet', 'rootless', 'systemd', 'user']
  },
  {
    id: 'svc-journal-err',
    category: 'Služby & logy',
    title: 'Chybové logy od posledního startu',
    cmd: 'journalctl -b -p err',
    desc: 'Filtruje záznamy žurnálu s prioritou error a vyšší od aktuálního bootu systému.',
    tags: ['journalctl', 'logy', 'chyby', 'boot']
  },

  // 4. Sítě & nmcli (6)
  {
    id: 'net-device-status',
    category: 'Sítě & nmcli',
    title: 'Stav síťových zařízení NetworkManager',
    cmd: 'nmcli device status',
    desc: 'Vypíše všechna fyzická i virtuální rozhraní a přiřazené aktivní profily.',
    tryCmd: 'nmcli device status',
    tags: ['nmcli', 'rozhraní', 'síť', 'networkmanager']
  },
  {
    id: 'net-connection-show',
    category: 'Sítě & nmcli',
    title: 'Přehled keyfile profilů připojení',
    cmd: 'nmcli connection show',
    desc: 'Zobrazí všechny uložené keyfile profily z /etc/NetworkManager/system-connections/.',
    tryCmd: 'nmcli connection show',
    tags: ['nmcli', 'keyfile', 'profil']
  },
  {
    id: 'net-ip-addr',
    category: 'Sítě & nmcli',
    title: 'Výpis IPv4 a IPv6 adres',
    cmd: 'ip addr',
    desc: 'Zobrazí aktuálně přidělené IP adresy, masky a stavy linky na všech rozhraních.',
    tryCmd: 'ip addr',
    tags: ['ip', 'ipv4', 'ipv6', 'síť']
  },
  {
    id: 'net-ss-tulnp',
    category: 'Sítě & nmcli',
    title: 'Seznam naslouchajících TCP/UDP portů',
    cmd: 'ss -tulnp',
    desc: 'Ukáže všechny otevřené naslouchající sockety, IP vazby (0.0.0.0 vs 127.0.0.1) a procesy.',
    tryCmd: 'ss -tulnp',
    tags: ['ss', 'porty', 'sockety', 'diagnostika']
  },
  {
    id: 'net-static-add',
    category: 'Sítě & nmcli',
    title: 'Vytvoření statického keyfile profilu',
    cmd: 'sudo nmcli con add type ethernet ifname ens192 con-name prod-lan ipv4.method manual ipv4.addresses 10.20.1.50/24 ipv4.gateway 10.20.1.1 ipv4.dns "1.1.1.1"',
    desc: 'Vytvoří nový keyfile profil v /etc/NetworkManager/system-connections/ bez zastaralých ifcfg skriptů.',
    tags: ['nmcli', 'statická ip', 'keyfile']
  },
  {
    id: 'net-keyfile-ls',
    category: 'Sítě & nmcli',
    title: 'Kontrola oprávnění .nmconnection souborů',
    cmd: 'sudo ls -la /etc/NetworkManager/system-connections/',
    desc: 'Ověří vlastnictví root:root a práva 0600 u všech uložených keyfile profilů.',
    tags: ['keyfile', 'nmconnection', 'oprávnění']
  },

  // 5. Firewalld (6)
  {
    id: 'fw-state',
    category: 'Firewalld',
    title: 'Kontrola běhu služby firewalld',
    cmd: 'firewall-cmd --state',
    desc: 'Vrátí stav running nebo not running pro aktivní firewall nad nftables.',
    tryCmd: 'firewall-cmd --state',
    tags: ['firewalld', 'stav', 'nftables']
  },
  {
    id: 'fw-active-zones',
    category: 'Firewalld',
    title: 'Aktivní zóny a přiřazená rozhraní',
    cmd: 'firewall-cmd --get-active-zones',
    desc: 'Ukáže mapování síťových rozhraní a zdrojových sítí do zón (např. public, internal).',
    tryCmd: 'firewall-cmd --get-active-zones',
    tags: ['firewalld', 'zóny', 'rozhraní']
  },
  {
    id: 'fw-list-all',
    category: 'Firewalld',
    title: 'Kompletní pravidla výchozí zóny',
    cmd: 'firewall-cmd --list-all',
    desc: 'Vypíše povolené služby, porty, rich rules a cíle výchozí zóny firewalld.',
    tryCmd: 'firewall-cmd --list-all',
    tags: ['firewalld', 'pravidla', 'porty', 'služby']
  },
  {
    id: 'fw-add-https',
    category: 'Firewalld',
    title: 'Trvalé povolení služby HTTPS',
    cmd: 'sudo firewall-cmd --permanent --add-service=https',
    desc: 'Přidá protokol HTTPS (443/tcp) do trvalé konfigurace výchozí zóny.',
    tryCmd: 'sudo firewall-cmd --permanent --add-service=https',
    tags: ['firewalld', 'https', '443', 'permanent']
  },
  {
    id: 'fw-add-port-8080',
    category: 'Firewalld',
    title: 'Trvalé otevření portu 8080/tcp',
    cmd: 'sudo firewall-cmd --permanent --add-port=8080/tcp',
    desc: 'Povolí příchozí TCP spojení na aplikační port 8080 v trvalé konfiguraci.',
    tryCmd: 'sudo firewall-cmd --permanent --add-port=8080/tcp',
    tags: ['firewalld', '8080', 'port', 'tcp']
  },
  {
    id: 'fw-reload',
    category: 'Firewalld',
    title: 'Aplikace trvalých pravidel firewalld',
    cmd: 'sudo firewall-cmd --reload',
    desc: 'Přenačte trvalá pravidla do běžícího nftables bez přerušení aktivních spojení.',
    tryCmd: 'sudo firewall-cmd --reload',
    tags: ['firewalld', 'reload', 'nftables']
  },

  // 6. SELinux & PQC (8)
  {
    id: 'sec-pqc-show',
    category: 'SELinux & PQC',
    title: 'Zobrazení aktuální crypto politiky',
    cmd: 'update-crypto-policies --show',
    desc: 'Ukáže aktivní systémovou kryptografickou politiku (např. DEFAULT nebo DEFAULT:PQ).',
    tryCmd: 'update-crypto-policies --show',
    tags: ['pqc', 'crypto-policies', 'kryptografie']
  },
  {
    id: 'sec-pqc-set',
    category: 'SELinux & PQC',
    title: 'Zapnutí hybridní PQC politiky DEFAULT:PQ',
    cmd: 'sudo update-crypto-policies --set DEFAULT:PQ',
    desc: 'Aktivuje post-kvantové hybridní algoritmy ML-KEM (mlkem768x25519-sha256, X25519MLKEM768).',
    tryCmd: 'sudo update-crypto-policies --set DEFAULT:PQ',
    tags: ['pqc', 'ml-kem', 'post-kvantová', 'default:pq']
  },
  {
    id: 'sec-sshd-dropin',
    category: 'SELinux & PQC',
    title: 'Abecední výpis OpenSSH drop-in souborů',
    cmd: 'ls -la /etc/ssh/sshd_config.d/',
    desc: 'Zobrazí prioritu načítání SSH drop-in konfigurací — vyhrává první výskyt (00-hardening.conf přebije 01-*, 40-* i 50-*).',
    tryCmd: 'ls -la /etc/ssh/sshd_config.d/',
    tags: ['openssh', 'sshd', '00-hardening', 'priorita']
  },
  {
    id: 'sec-getenforce',
    category: 'SELinux & PQC',
    title: 'Rychlá kontrola režimu SELinuxu',
    cmd: 'getenforce',
    desc: 'Vypíše aktuální stav vymáhání SELinux politiky (Enforcing, Permissive nebo Disabled).',
    tryCmd: 'getenforce',
    tags: ['selinux', 'enforcing', 'getenforce']
  },
  {
    id: 'sec-sestatus',
    category: 'SELinux & PQC',
    title: 'Podrobný stav SELinuxu a politiky',
    cmd: 'sestatus',
    desc: 'Zobrazí aktivní politiku (targeted), kořenový adresář i aktuální a nakonfigurovaný režim.',
    tryCmd: 'sestatus',
    tags: ['selinux', 'sestatus', 'targeted']
  },
  {
    id: 'sec-semanage-port',
    category: 'SELinux & PQC',
    title: 'Výpis SELinux portových štítků',
    cmd: 'semanage port -l',
    desc: 'Zobrazí mapování síťových portů na typy procesů (např. http_port_t, ssh_port_t).',
    tryCmd: 'semanage port -l',
    tags: ['selinux', 'semanage', 'porty']
  },
  {
    id: 'sec-sq-version',
    category: 'SELinux & PQC',
    title: 'Verze Rust nástroje Sequoia PGP',
    cmd: 'sq --version',
    desc: 'Ověří verzi moderního Rust OpenPGP nástroje sq, který v AlmaLinux 10 doplňuje GnuPG.',
    tryCmd: 'sq --version',
    tags: ['sequoia', 'pgp', 'rust', 'sq']
  },
  {
    id: 'sec-ausearch-avc',
    category: 'SELinux & PQC',
    title: 'Hledání zamítnutých přístupů SELinux AVC',
    cmd: 'sudo ausearch -m avc -ts recent',
    desc: 'Vypíše nedávné zamítnuté operace z auditního démona pro přesnou diagnostiku SELinuxu.',
    tags: ['selinux', 'avc', 'audit', 'ausearch']
  },

  // 7. Podman & Quadlet (7)
  {
    id: 'pod-version',
    category: 'Podman & Quadlet',
    title: 'Verze enginu Podman 6',
    cmd: 'podman --version',
    desc: 'Ověří verzi daemonless kontejnerového enginu (Podman 6.1.0 v AlmaLinux 10.3).',
    tryCmd: 'podman --version',
    tags: ['podman', 'podman6', 'verze']
  },
  {
    id: 'pod-ps',
    category: 'Podman & Quadlet',
    title: 'Přehled běžících kontejnerů',
    cmd: 'podman ps',
    desc: 'Zobrazí aktuálně spuštěné kontejnery, jejich mapované porty a dobu běhu.',
    tryCmd: 'podman ps',
    tags: ['podman', 'kontejnery', 'ps']
  },
  {
    id: 'pod-ps-a',
    category: 'Podman & Quadlet',
    title: 'Všechny kontejnery včetně zastavených',
    cmd: 'podman ps -a',
    desc: 'Vypíše i ukončené nebo havarované kontejnery včetně návratového kódu.',
    tryCmd: 'podman ps -a',
    tags: ['podman', 'kontejnery', 'diagnostika']
  },
  {
    id: 'pod-images',
    category: 'Podman & Quadlet',
    title: 'Seznam stažených OCI obrazů',
    cmd: 'podman images',
    desc: 'Ukáže lokální kontejnerové obrazy v úložišti uživatele nebo systému.',
    tryCmd: 'podman images',
    tags: ['podman', 'obrazy', 'oci']
  },
  {
    id: 'pod-network-ls',
    category: 'Podman & Quadlet',
    title: 'Přehled sítí Podmanu (Netavark)',
    cmd: 'podman network ls',
    desc: 'Zobrazí definované kontejnerové sítě pro komunikaci mezi službami a Quadlety.',
    tryCmd: 'podman network ls',
    tags: ['podman', 'síť', 'netavark']
  },
  {
    id: 'pod-vendor-containers',
    category: 'Podman & Quadlet',
    title: 'Výpis výchozí konfigurace containers-common 6',
    cmd: 'ls /usr/share/containers',
    desc: 'Zobrazí vendor výchozí soubory přesunuté v Podman 6 / AlmaLinux 10.3 z /etc/containers do /usr/share/containers.',
    tryCmd: 'ls /usr/share/containers',
    tags: ['containers-common', 'konfigurace', 'podman6']
  },
  {
    id: 'pod-enable-linger',
    category: 'Podman & Quadlet',
    title: 'Trvalý běh rootless Quadlet služeb',
    cmd: 'sudo loginctl enable-linger $USER',
    desc: 'Povolí uživatelskému systemd běžet na pozadí i po odhlášení a po restartu serveru.',
    tags: ['quadlet', 'linger', 'rootless', 'systemd']
  },

  // 8. Disky & Btrfs (6)
  {
    id: 'disk-btrfs-subvol',
    category: 'Disky & Btrfs',
    title: 'Výpis Btrfs subsvazků na kořenu',
    cmd: 'btrfs subvolume list /',
    desc: 'Zobrazí všechny Btrfs subsvazky (např. @, @home, @var, snapshoty) na souborovém systému /.',
    tryCmd: 'btrfs subvolume list /',
    tags: ['btrfs', 'subvolume', 'disky']
  },
  {
    id: 'disk-btrfs-show',
    category: 'Disky & Btrfs',
    title: 'Stav a UUID Btrfs svazků',
    cmd: 'sudo btrfs filesystem show',
    desc: 'Vypíše celkovou kapacitu, alokované bloky a zařízení jednotlivých Btrfs svazků.',
    tags: ['btrfs', 'uuid', 'disky']
  },
  {
    id: 'disk-btrfs-snap',
    category: 'Disky & Btrfs',
    title: 'Vytvoření read-only Btrfs snapshotu',
    cmd: 'sudo btrfs subvolume snapshot -r /home /snapshots/home-backup',
    desc: 'Okamžitý CoW snapshot subsvazku jen pro čtení před rizikovou změnou či migrací.',
    tags: ['btrfs', 'snapshot', 'záloha']
  },
  {
    id: 'disk-btrfs-scrub',
    category: 'Disky & Btrfs',
    title: 'Kontrola integrity dat Btrfs (scrub)',
    cmd: 'sudo btrfs scrub start /',
    desc: 'Ověří kontrolní součty všech dat a metadat na Btrfs za plného běhu systému.',
    tags: ['btrfs', 'scrub', 'integrita']
  },
  {
    id: 'disk-lsblk',
    category: 'Disky & Btrfs',
    title: 'Strom blokových zařízení a UUID',
    cmd: 'lsblk -f',
    desc: 'Přehled disků, oddílů, LVM svazků, souborových systémů a přípojných bodů.',
    tags: ['lsblk', 'oddíly', 'uuid', 'lvm']
  },
  {
    id: 'disk-findmnt',
    category: 'Disky & Btrfs',
    title: 'Přehled připojených Btrfs a XFS oddílů',
    cmd: 'findmnt -t btrfs,xfs',
    desc: 'Zobrazí přesné volby připojení (např. compress=zstd, subvol=@) aktivních oddílů.',
    tags: ['findmnt', 'mount', 'btrfs', 'xfs']
  },

  // 9. ELevate & údržba (6)
  {
    id: 'elev-preupgrade',
    category: 'ELevate & údržba',
    title: 'Analýza před migrací ELevate / Leapp',
    cmd: 'sudo leapp preupgrade',
    desc: 'Provede neinvazivní kontrolu kompatibility před přechodem 8→9 nebo 9→10 a zapíše /var/log/leapp/leapp-report.txt.',
    tags: ['elevate', 'leapp', 'migrace', 'preupgrade']
  },
  {
    id: 'elev-upgrade',
    category: 'ELevate & údržba',
    title: 'Spuštění in-place migrace přes Leapp',
    cmd: 'sudo leapp upgrade',
    desc: 'Po vyřešení inhibitorů stáhne balíčky nové řady a připraví initramfs pro restartovou migraci.',
    tags: ['elevate', 'leapp', 'upgrade', 'migrace']
  },
  {
    id: 'elev-cockpit',
    category: 'ELevate & údržba',
    title: 'Aktivace webové konzole Cockpit',
    cmd: 'sudo systemctl enable --now cockpit.socket',
    desc: 'Spustí lehké socket-activated webové rozhraní na portu 9090 pro správu sítí, disků i Podmanu.',
    tags: ['cockpit', 'web', 'správa', '9090']
  },
  {
    id: 'elev-mariadb-ver',
    category: 'ELevate & údržba',
    title: 'Kontrola verze MariaDB 10.11',
    cmd: 'mariadb --version',
    desc: 'Ověří nainstalovanou verzi databázového klienta/serveru MariaDB 10.11 LTS.',
    tryCmd: 'mariadb --version',
    tags: ['mariadb', 'databáze', 'verze', 'sql']
  },
  {
    id: 'elev-psql-ver',
    category: 'ELevate & údržba',
    title: 'Kontrola verze PostgreSQL 16',
    cmd: 'psql --version',
    desc: 'Ověří verzi klienta a nástrojů PostgreSQL 16 v AlmaLinux OS 10.',
    tryCmd: 'psql --version',
    tags: ['postgresql', 'psql', 'databáze', 'verze']
  },
  {
    id: 'elev-dnf-auto',
    category: 'ELevate & údržba',
    title: 'Kontrola automatických aktualizací dnf-automatic',
    cmd: 'sudo systemctl status dnf-automatic.timer',
    desc: 'Ověří stav plánovače bezobslužného stahování či instalace aktualizací podle /etc/dnf/automatic.conf.',
    tags: ['dnf-automatic', 'timer', 'aktualizace', 'údržba']
  }
];
