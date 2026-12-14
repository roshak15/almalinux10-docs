window.ALMA_DOCS = window.ALMA_DOCS || {};

window.ALMA_DOCS.chaptersPart1 = [
  {
    id: 'uvod',
    number: 1,
    category: 'Základy a nasazení',
    title: 'Úvod do AlmaLinux OS 10',
    shortTitle: 'Úvod a novinky',
    subtitle: 'Enterprise Linux nové generace: ABI kompatibilita s RHEL 10.3, architektury x86-64-v3 i x86_64_v2, nativní Btrfs, výchozí frame pointers a desetiletý životní cyklus.',
    readingMinutes: 10,
    level: 'Začátečník',
    badges: ['AlmaLinux 10.3 Mauve Lion', 'Kernel 6.12 LTS', 'ABI RHEL 10'],
    sections: [
      {
        id: 'uvod-prehled',
        title: 'Co přináší řada AlmaLinux OS 10',
        blocks: [
          {
            type: 'p',
            html: '<strong>AlmaLinux OS 10</strong> zahájil novou generaci podnikové linuxové distribuce vydáním verze <strong>10.0 „Purple Lion“</strong> dne 27. května 2025. Aktuální bodové vydání <strong>10.3 „Mauve Lion“</strong> z 16. listopadu 2026 navazuje plnou binární kompatibilitou (ABI) s <strong>Red Hat Enterprise Linux 10.3</strong>, přináší jádro Linux 6.12 LTS (<code>6.12.0-264.16.1.el10_3</code> včetně desítek bezpečnostních oprav nad rámec upstreamu) a doplňuje klíčové funkce, které komunita i správci datových center postrádali.'
          },
          {
            type: 'p',
            html: 'Oproti starším řadám 8 a 9 dochází v desítkové větvi k zásadní modernizaci celého základního stacku: výchozí platformou pro <code>x86_64</code> se stává mikroarchitektura <code>x86-64-v3</code>, správa sítí opouští historické skripty <code>ifcfg-rh</code> ve prospěch profilů <em>keyfile</em>, grafické prostředí <strong>GNOME 47</strong> běží čistě na protokolu Wayland bez X.Org serveru a systém sází na post-kvantovou kryptografii i přísnější izolaci služeb.'
          },
          {
            type: 'table',
            headers: ['Milník / parametr', 'Hodnota v AlmaLinux OS 10', 'Poznámka pro provoz'],
            rows: [
              ['První vydání řady', '10.0 „Purple Lion“ (27. 5. 2025)', 'Přechod na jádro 6.12 a výchozí baseline x86-64-v3'],
              ['Aktuální vydání', '10.3 „Mauve Lion“ (16. 11. 2026)', 'Jádro 6.12.0-264.16.1.el10_3, CRB zapnutý ve výchozím stavu, GCC Toolset 16'],
              ['Plná podpora (Active Support)', 'Do 31. 5. 2030', 'Pravidelná bodová vydání, hardwarová podpora a funkční aktualizace'],
              ['Bezpečnostní podpora (Security)', 'Do 31. 5. 2035', 'Kritické bezpečnostní záplaty a vybrané opravy po dobu celkem 10 let'],
              ['Podpisový GPG klíč', 'RPM-GPG-KEY-AlmaLinux-10', 'Ověření všech RPM balíčků a instalačních ISO obrazů'],
              ['Kompatibilita', '1:1 ABI kompatibilní s RHEL 10', 'Aplikace a certifikovaný software pro RHEL 10 běží bez rekompilace']
            ]
          },
          {
            type: 'code-tabs',
            title: 'Základní identifikace systému v terminálu',
            tabs: [
              {
                label: 'Verze distribuce',
                lang: 'bash',
                code: '# Ověření přesného vydání a kódového názvu\ncat /etc/almalinux-release\n\n# Očekávaný výstup:\n# AlmaLinux release 10.3 (Mauve Lion)',
                tryCmd: 'cat /etc/almalinux-release'
              },
              {
                label: 'Metadata os-release',
                lang: 'bash',
                code: '# Strojově čitelné identifikátory systému\ncat /etc/os-release',
                tryCmd: 'cat /etc/os-release'
              },
              {
                label: 'Verze jádra',
                lang: 'bash',
                code: '# Výpis běžící verze linuxového jádra\nuname -r\n\n# Příklad výstupu v 10.3:\n# 6.12.0-264.16.1.el10_3.x86_64',
                tryCmd: 'uname -r'
              }
            ]
          },
          {
            type: 'callout',
            variant: 'info',
            title: 'Plná ABI kompatibilita bez licenčního uzamčení',
            text: 'AlmaLinux OS 10 je zcela zdarma bez nutnosti registrace či předplatného. Z pohledu binárního rozhraní sdílí stejné verze glibc, OpenSSL i systémových knihoven jako RHEL 10, takže komerční balíčky i kontejnery určené pro ekosystém EL10 fungují přímo.'
          }
        ]
      },
      {
        id: 'uvod-architektura',
        title: 'Vrstvená architektura a klíčové komponenty',
        blocks: [
          {
            type: 'p',
            html: 'Následující schéma znázorňuje provázání hardwarové a jaderné vrstvy, základních systémových knihoven, správy balíčků a běhového prostředí v <strong>AlmaLinux OS 10.3</strong> spolu s rozšířeními, která distribuce udržuje nad rámec upstreamu.'
          },
          {
            type: 'diagram',
            svg: '<svg viewBox="0 0 760 320" width="100%" role="img" aria-label="Vrstvená architektura AlmaLinux OS 10.3" style="display:block;width:100%;height:auto;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,sans-serif;"><text x="16" y="21" font-size="13" font-weight="700" fill="currentColor">Vrstvená architektura AlmaLinux OS 10.3 (Mauve Lion)</text><rect x="16" y="36" width="516" height="58" rx="8" fill="#0D9488"/><text x="32" y="57" font-size="13" font-weight="700" fill="#FFFFFF">Aplikační vrstva a kontejnery (User Space)</text><text x="32" y="77" font-size="11" fill="#ECFDF5">Podman 6.1 (Quadlet, pasta) · Python 3.12 · Node.js 22 · GCC 14 / Toolset 16 · Valkey 8</text><rect x="16" y="104" width="516" height="58" rx="8" fill="#107BBF"/><text x="32" y="125" font-size="13" font-weight="700" fill="#FFFFFF">Správa systému, balíčků a bezpečnosti</text><text x="32" y="145" font-size="11" fill="#EFF6FF">DNF 4.20 (ploché repozitáře) · systemd 257 (cgroups v2) · nftables · SELinux · DEFAULT:PQ</text><rect x="16" y="172" width="516" height="58" rx="8" fill="#153E63"/><text x="32" y="193" font-size="13" font-weight="700" fill="#FFFFFF">Základní knihovny, kryptografie a uživatelské rozhraní</text><text x="32" y="213" font-size="11" fill="#DBEAFE">glibc 2.39 · OpenSSH 9.9p1 · Sequoia PGP (sq/sqv) · GNOME 47 (čistě Wayland)</text><rect x="16" y="240" width="516" height="64" rx="8" fill="#0F2942"/><text x="32" y="262" font-size="13" font-weight="700" fill="#FFFFFF">Jádro Linux 6.12 LTS a hardwarové platformy</text><text x="32" y="282" font-size="11" fill="#CBD5E1">6.12.0-264.16.1.el10_3 (+36 CVE oprav) · Btrfs &amp; XFS · x86-64-v3 / v2 · aarch64 · ppc64le · s390x</text><line x1="532" y1="65" x2="548" y2="65" stroke="#0D9488" stroke-width="2" stroke-dasharray="3,2"/><line x1="532" y1="133" x2="548" y2="133" stroke="#107BBF" stroke-width="2" stroke-dasharray="3,2"/><line x1="532" y1="201" x2="548" y2="201" stroke="#38BDF8" stroke-width="2" stroke-dasharray="3,2"/><line x1="532" y1="272" x2="548" y2="272" stroke="#38BDF8" stroke-width="2" stroke-dasharray="3,2"/><rect x="548" y="36" width="196" height="268" rx="8" fill="#0F2942" stroke="#107BBF" stroke-width="1.5"/><text x="562" y="57" font-size="12" font-weight="700" fill="#5EEAD4">Unikátní v AlmaLinux 10</text><line x1="562" y1="67" x2="730" y2="67" stroke="#1E3A5F" stroke-width="1"/><text x="562" y="88" font-size="11.5" font-weight="700" fill="#FFFFFF">x86_64_v2 + EPEL 10 v2</text><text x="562" y="103" font-size="10" fill="#CBD5E1">Plný build pro starší CPU</text><text x="562" y="128" font-size="11.5" font-weight="700" fill="#FFFFFF">Nativní Btrfs &amp; boot</text><text x="562" y="143" font-size="10" fill="#CBD5E1">Snapshoty i kořen z Btrfs</text><text x="562" y="168" font-size="11.5" font-weight="700" fill="#FFFFFF">Frame pointers v jádru</text><text x="562" y="183" font-size="10" fill="#CBD5E1">Živé profilování perf / eBPF</text><text x="562" y="208" font-size="11.5" font-weight="700" fill="#FFFFFF">i686 userspace &amp; SPICE</text><text x="562" y="223" font-size="10" fill="#CBD5E1">32bit CI, KVM na IBM POWER</text><text x="562" y="248" font-size="11.5" font-weight="700" fill="#FFFFFF">CRB od 10.3 &amp; PCI ID</text><text x="562" y="263" font-size="10" fill="#CBD5E1">Starší RAID/NIC + RPM Firefox</text><line x1="562" y1="277" x2="730" y2="277" stroke="#1E3A5F" stroke-width="1"/><text x="562" y="294" font-size="9.5" font-weight="600" fill="#93C5FD">Klíč: RPM-GPG-KEY-AlmaLinux-10</text></svg>',
            caption: 'Čtyřvrstvá architektura AlmaLinux OS 10.3 a přehled rozšíření oproti RHEL 10'
          },
          {
            type: 'p',
            html: 'Výchozí systémové nástroje a vývojářské jazyky jsou sjednoceny tak, aby dlouhodobě udržely stabilní ABI a zároveň nabídly moderní bezpečnostní i překladačové technologie:'
          },
          {
            type: 'table',
            headers: ['Komponenta', 'Verze v AlmaLinux 10', 'Význam a poznámky'],
            rows: [
              ['Linuxové jádro', '6.12 LTS (6.12.0-264.16.1.el10_3)', 'Dlouhodobá podpora, výchozí frame pointers, nativní Btrfs a cgroups v2'],
              ['Správce balíčků', 'DNF 4 (dnf 4.20.0)', 'Rychlé řešení závislostí bez DNF 5 a bez složitých DNF module streams'],
              ['Systémová knihovna C', 'glibc 2.39', 'Kompatibilní se sadou instrukcí x86-64-v3 (případně x86_64_v2 buildu)'],
              ['Překladače C/C++', 'GCC 14.2/14.4 (+ GCC Toolset 16 v 10.3)', 'Moderní optimalizace a C++23/26 podpora přes paralelní toolset'],
              ['Skriptovací a aplikační stack', 'Python 3.12, Node.js 22, Ruby 3.3, PHP 8.3', 'Ploché AppStream balíčky bez modularity; snadná správa verzí'],
              ['Správa kódu a SSH', 'Git 2.47, OpenSSH 9.9p1', 'Drop-in priorita v sshd_config.d a připravenost na hybridní PQC výměnu klíčů'],
              ['Desktopové prostředí', 'GNOME 47 (čistě Wayland)', 'Bez X.Org serveru; Firefox a Thunderbird nadále jako klasické RPM balíčky']
            ]
          }
        ]
      },
      {
        id: 'uvod-rozdily',
        title: 'AlmaLinux 10 vs. RHEL 10 a AlmaLinux 9',
        blocks: [
          {
            type: 'p',
            html: 'AlmaLinux OS 10 zachovává stoprocentní kompatibilitu s RHEL 10 pro uživatelské aplikace, ale v několika praktických oblastech záměrně vychází vstříc správcům staršího i moderního hardwaru, kontejnerových pipeline a výkonnostní diagnostiky:'
          },
          {
            type: 'list',
            items: [
              'Samostatná architektura x86_64_v2 pro servery a VPS bez instrukcí AVX2/BMI2, doplněná o vlastní překompilovaný repozitář EPEL 10 pro v2.',
              'Nativní podpora souborového systému Btrfs v jádře, nástrojích i instalátoru Anaconda, včetně možnosti přímého bootování z Btrfs oddílu.',
              '32bitový userspace i686 (od verze 10.2) pro CI běhy, starší 32bitové binárky a kontejnery se spouštěčem --platform linux/386 (bez 32bitového jádra či instalátoru).',
              'Frame pointers zapnuté ve výchozím stavu v jádře i systémových knihovnách, což umožňuje okamžité živé profilování produkčních zátěží přes perf a eBPF.',
              'Repozitář CRB (CodeReady Builder) zapnutý od verze 10.3 ve výchozím stavu; u vydání 10.0–10.2 stačí jediný příkaz dnf config-manager --set-enabled crb.',
              'Obnovená podpora protokolu SPICE (server i klient), virtualizace KVM na architektuře IBM POWER (ppc64le), klasické RPM balíčky pro Firefox a Thunderbird a vrácená PCI ID pro starší RAID/HBA/NIC řadiče (aacraid, hpsa, megaraid_sas, mpt3sas, mlx4_core a další).'
            ]
          },
          {
            type: 'comparison'
          }
        ]
      },
      {
        id: 'uvod-cpu-overeni',
        title: 'Ověření CPU instrukční sady (x86-64-v3 vs. x86_64_v2)',
        blocks: [
          {
            type: 'p',
            html: 'Výchozí sestavení AlmaLinux OS 10 pro <code>x86_64</code> je kompilováno pro úroveň <strong>x86-64-v3</strong>, která vyžaduje procesory zhruba od generace Intel Haswell (2013) nebo AMD Excavator (2015) s podporou instrukcí <code>AVX2</code>, <code>BMI1</code>, <code>BMI2</code>, <code>FMA</code>, <code>LZCNT</code> a <code>MOVBE</code>. Starší procesory (např. Intel Xeon Nehalem/Ivy Bridge) nebo virtualizované VPS se skrytými CPU příznaky pak obslouží oficiální sestavení <strong>x86_64_v2</strong>.'
          },
          {
            type: 'code',
            title: 'Kontrola modelu CPU a podporovaných instrukcí',
            lang: 'bash',
            code: '# Přehled modelu procesoru, jader a vlajek instrukcí\nlscpu',
            caption: 'Hledejte ve výpisu vlajky avx2, bmi1, bmi2 a fma pro ověření kompatibility s x86-64-v3.',
            tryCmd: 'lscpu',
            archNote: {
              v3: 'Pro výchozí větev x86_64 (v3) musí mít CPU příznaky avx2, bmi1, bmi2 a fma. Pokud chybí, instalátor nebo systém po spuštění okamžitě skončí s chybou CPU úrovně.',
              v2: 'Na buildu x86_64_v2 postačují instrukce úrovně v2 (sse4_2, popcnt, ssse3). Jde o ideální volbu pro starší Xeon servery nebo konzervativní KVM/VMware hosty.'
            }
          },
          {
            type: 'code',
            title: 'Přesné ověření podporované x86-64 úrovně přes dynamický linker',
            lang: 'bash',
            code: '# Dynamický linker glibc vypíše podporované úrovně CPU pro tento hardware\n/lib64/ld-linux-x86-64.so.2 --help',
            caption: 'Sekce "Subdirectories of glibc-hwcaps directories" ukáže řádky x86-64-v2, x86-64-v3 nebo x86-64-v4 se stavem "(supported, searched)".',
            tryCmd: '/lib64/ld-linux-x86-64.so.2 --help',
            archNote: {
              v3: 'Na kompatibilním hostiteli uvidíte u x86-64-v3 označení "(supported, searched)".',
              v2: 'Pokud dynamický linker hlásí pouze x86-64-v2 jako supported, nasaďte ISO i repozitáře větve x86_64_v2.'
            }
          },
          {
            type: 'callout',
            variant: 'tip',
            title: 'Virtualizovaná prostředí a CPU typ v hypervizoru',
            text: 'U virtuálních strojů v Proxmox VE, KVM nebo VMware zkontrolujte profil procesoru. Pokud hostitel podporuje AVX2, ale VM má nastavený obecný model „kvm64“ nebo „qemu64“, procesor se navenek tváří pouze jako x86-64-v1/v2. Přepnutím na „host“ nebo „x86-64-v3“ získáte nativní podporu výchozího buildu.'
          }
        ]
      }
    ]
  },

  {
    id: 'instalace-migrace',
    number: 2,
    category: 'Základy a nasazení',
    title: 'Instalace, Btrfs a migrace ELevate',
    shortTitle: 'Instalace a migrace',
    subtitle: 'Instalační obrazy pro pět architektur, rozložení nativního Btrfs včetně bootování a bezpečný přechod z AlmaLinux 9 na 10 přes ELevate.',
    readingMinutes: 12,
    level: 'Středně pokročilý',
    badges: ['Btrfs Boot', 'ELevate / Leapp', 'x86_64 & x86_64_v2'],
    sections: [
      {
        id: 'instalace-varianty',
        title: 'Instalační obrazy, architektury a ověření podpisu',
        blocks: [
          {
            type: 'p',
            html: 'AlmaLinux OS 10.3 nabízí instalační ISO obrazy (<code>boot</code>, <code>minimal</code>, <code>dvd</code>) i cloudové a kontejnerové obrazy pro pět hardwarových platforem a navíc uživatelské balíčky <code>i686</code> pro běh 32bitového softwaru.'
          },
          {
            type: 'table',
            headers: ['Architektura', 'Cílový hardware', 'Specifika v AlmaLinux OS 10'],
            rows: [
              ['x86_64 (v3)', 'Moderní Intel/AMD (Haswell / Excavator a novější)', 'Výchozí sestavení kompilované s x86-64-v3 optimalizacemi'],
              ['x86_64_v2', 'Starší x86-64 servery a VM bez AVX2/BMI2', 'Samostatné ISO, vlastní repozitáře a plně překompilovaný EPEL 10 v2'],
              ['aarch64', '64bitové ARM servery, Ampere, Apple Silicon VM', 'Plná podpora ServerReady / UEFI i kontejnerových obrazů'],
              ['ppc64le', 'IBM POWER9 / Power10 (Little Endian)', 'AlmaLinux 10 obnovuje plnou podporu KVM virtualizace na POWER'],
              ['s390x', 'IBM Z a LinuxONE mainframe systémy', 'Podniková platforma s plnou podporou kryptografických akcelerátorů'],
              ['i686 (userspace)', 'Pouze uživatelský prostor na x86_64 / v2', 'Od verze 10.2 pro CI a kontejnery --platform linux/386 (bez 32bit jádra)']
            ]
          },
          {
            type: 'code',
            title: 'Stažený ISO obraz a ověření kontrolního součtu i GPG podpisu',
            lang: 'bash',
            code: '# Import veřejného podpisového klíče AlmaLinux OS 10\ncurl -fsSLO https://repo.almalinux.org/almalinux/RPM-GPG-KEY-AlmaLinux-10\ngpg --import RPM-GPG-KEY-AlmaLinux-10\n\n# Stažení souboru CHECKSUM a ověření integrity obrazu\ncurl -fsSLO https://repo.almalinux.org/almalinux/10.3/isos/x86_64/CHECKSUM\ngpg --verify CHECKSUM\nsha256sum -c CHECKSUM --ignore-missing',
            caption: 'Před zápisem na USB nebo nahráním do hypervizoru vždy ověřte podpis souboru CHECKSUM klíčem RPM-GPG-KEY-AlmaLinux-10.',
            archNote: {
              v3: 'Pro standardní x86-64-v3 stahujte obrazy z cesty .../10.3/isos/x86_64/ (např. AlmaLinux-10.3-x86_64-minimal.iso).',
              v2: 'Pro starší CPU bez AVX2 použijte adresář .../10.3/isos/x86_64_v2/ (např. AlmaLinux-10.3-x86_64_v2-minimal.iso).'
            }
          },
          {
            type: 'callout',
            variant: 'info',
            title: 'Rozšířená podpora starších RAID, HBA a síťových karet',
            text: 'Na rozdíl od RHEL 10 vrátila komunita AlmaLinuxu do jádra 6.12 desítky odstraněných PCI ID pro řadiče v ovladačích aacraid, hpsa, megaraid_sas, mpt3sas, qla2xxx, lpfc, be2iscsi či mlx4_core. Starší podnikové servery tak bez problémů nainstalujete bez neoficiálních kmod balíčků.'
          }
        ]
      },
      {
        id: 'instalace-btrfs',
        title: 'Nativní Btrfs a bootování z Btrfs svazku',
        blocks: [
          {
            type: 'p',
            html: 'Jednou z nejvýznamnějších odlišností AlmaLinux OS 10 je <strong>plnohodnotná podpora souborového systému Btrfs</strong> přímo v distribučním jádře, instalátoru Anaconda i zavaděči GRUB. Systém dokáže přímo <strong>bootovat z Btrfs oddílu</strong>, využívat transparentní kompresi <code>zstd</code> a vytvářet okamžité atomické snapshoty před aktualizacemi či migrací.'
          },
          {
            type: 'table',
            headers: ['Doporučený subsvazek', 'Přípojný bod', 'Účel a chování při snapshotu'],
            rows: [
              ['root (nebo @)', '/', 'Kořenový systém; snapshot před aktualizací umožní návrat do předchozího stavu'],
              ['home (nebo @home)', '/home', 'Uživatelská data oddělená od případného rollbacku kořenového subsvazku'],
              ['var_log (nebo @var_log)', '/var/log', 'Logy zůstanou zachovány i po návratu kořenového snapshotu pro následnou analýzu'],
              ['.snapshots', '/.snapshots', 'Centrální úložiště read-only i read-write snapshotů mimo hlavní strom']
            ]
          },
          {
            type: 'code-tabs',
            title: 'Inspekce Btrfs subsvazků a svazků na běžícím systému',
            tabs: [
              {
                label: 'Seznam subsvazků',
                lang: 'bash',
                code: '# Výpis všech subsvazků v kořenovém Btrfs filesystému\nbtrfs subvolume list /',
                tryCmd: 'btrfs subvolume list /'
              },
              {
                label: 'Přehled Btrfs oddílů',
                lang: 'bash',
                code: '# Zobrazení UUID, velikosti a zařízení v Btrfs svazku\nbtrfs filesystem show',
                tryCmd: 'btrfs filesystem show'
              },
              {
                label: 'Vytvoření snapshotu',
                lang: 'bash',
                code: '# Rychlý read-only snapshot kořenového subsvazku před úpravami\nsudo mkdir -p /.snapshots\nsudo btrfs subvolume snapshot -r / /.snapshots/pre-upgrade-$(date +%F)'
              }
            ]
          },
          {
            type: 'callout',
            variant: 'warning',
            title: 'Databáze a obrazy virtuálních strojů na Btrfs',
            text: 'Mechanismus Copy-on-Write (CoW) může způsobovat fragmentaci u souborů s intenzivními náhodnými přepisy (např. PostgreSQL nebo qcow2 disky). U těchto adresářů buď použijte samostatný XFS oddíl, nebo před zápisem dat vypněte CoW příkazem chattr +C na prázdném adresáři.'
          }
        ]
      },
      {
        id: 'migrace-elevate',
        title: 'In-place migrace z AlmaLinux 9 na 10 přes ELevate',
        blocks: [
          {
            type: 'p',
            html: 'Projekt <strong>AlmaLinux ELevate</strong> (postavený na rámci <code>leapp</code>) umožňuje plynulý upgrade běžícího serveru mezi hlavními verzemi (<code>8 → 9</code> a <code>9 → 10</code>) bez čisté přeinstalace. Větev ELevate Stable podporuje také přechod z AlmaLinux 9 na <strong>AlmaLinux 10 x86_64_v2</strong> i plně offline migraci z instalačního ISO obrazu pomocí parametru <code>--iso</code>.'
          },
          {
            type: 'steps',
            items: [
              {
                title: 'Záloha a aktualizace stávajícího AlmaLinux 9',
                detail: 'Ujistěte se, že máte čerstvou zálohu nebo Btrfs/VM snapshot a systém AlmaLinux 9 je plně aktualizovaný a restartovaný na nejnovější jádro.',
                code: 'sudo dnf update -y && sudo reboot'
              },
              {
                title: 'Instalace repozitáře ELevate a migračních dat',
                detail: 'Nainstalujte balíček <code>elevate-release</code> a následně <code>leapp-upgrade</code> společně s datovým balíčkem pro cílovou architekturu (<code>leapp-data-almalinux</code> pro v3, nebo <code>leapp-data-almalinux-x86_64_v2</code> pro starší CPU).',
                code: 'sudo dnf install -y https://repo.almalinux.org/elevate/elevate-release-latest-el9.noarch.rpm\nsudo dnf install -y leapp-upgrade leapp-data-almalinux'
              },
              {
                title: 'Předmigrační analýza bez zásahu do systému',
                detail: 'Příkaz <code>leapp preupgrade</code> pouze analyzuje systém, neinstaluje žádné RPM balíčky a zapíše detailní nálezy i doporučení do souboru <code>/var/log/leapp/leapp-report.txt</code>.',
                code: 'sudo leapp preupgrade',
                tryCmd: 'sudo leapp preupgrade'
              },
              {
                title: 'Vyřešení inhibitorů a potvrzení answerfile',
                detail: 'Prostudujte položky označené jako Inhibitor v <code>/var/log/leapp/leapp-report.txt</code> (typicky repozitáře třetích stran, zastaralá SSH nastavení nebo síťové ifcfg profily) a zapište odpovědi přes <code>leapp answer</code>.',
                code: 'sudo less /var/log/leapp/leapp-report.txt\n# Příklad potvrzení dotazu v answerfile:\n# sudo leapp answer --section <sekce>.confirm=True'
              },
              {
                title: 'Stažení balíčků a spuštění samotné migrace',
                detail: 'Jakmile preupgrade projde bez inhibitorů, spusťte upgrade. Po dokončení přípravy systém restartujte; GRUB automaticky nastartuje do dočasného prostředí <code>ELevate-Upgrade-Initramfs</code>.',
                code: 'sudo leapp upgrade\nsudo reboot'
              },
              {
                title: 'Kontrola po přechodu na AlmaLinux 10',
                detail: 'Po automatickém druhém restartu ověřte verzi systému, jádra a odstraňte případné zbytkové <code>el9</code> balíčky či dočasný adresář <code>/etc/leapp/files/rootfs</code>.',
                code: 'cat /etc/almalinux-release && uname -r\nrpm -qa | grep "\\.el9"',
                tryCmd: 'cat /etc/almalinux-release'
              }
            ]
          },
          {
            type: 'code',
            title: 'Výběr migračních dat podle architektury procesoru',
            lang: 'bash',
            code: '# Pro moderní x86-64-v3 hardware:\nsudo dnf install -y leapp-upgrade leapp-data-almalinux\n\n# Pro starší CPU (x86_64_v2):\nsudo dnf install -y leapp-upgrade leapp-data-almalinux-x86_64_v2',
            caption: 'Stabilní ELevate podporuje migraci na standardní x86_64 (v3) i na x86_64_v2 větev.',
            archNote: {
              v3: 'Použijte standardní balíček leapp-data-almalinux. Leapp nejprve sám ověří podporu x86-64-v3 instrukcí.',
              v2: 'Použijte balíček leapp-data-almalinux-x86_64_v2, který přepne cílové repozitáře i jádro na sestavení x86_64_v2.'
            }
          },
          {
            type: 'code',
            title: 'Offline / air-gapped migrace pomocí instalačního ISO (--iso)',
            lang: 'bash',
            code: '# Pro servery bez přístupu k internetu předejte lokální DVD ISO obraz\nsudo leapp preupgrade --iso /root/AlmaLinux-10.3-x86_64-dvd.iso\nsudo leapp upgrade --iso /root/AlmaLinux-10.3-x86_64-dvd.iso\nsudo reboot',
            caption: 'Parametr --iso umožňuje kompletní kontrolu i upgrade v izolovaných (air-gapped) sítích bez připojení k online zrcadlům.'
          },
          {
            type: 'callout',
            variant: 'danger',
            title: 'Nikdy neobcházejte CPU inhibitor pro x86-64-v3',
            text: 'Pokud leapp preupgrade nahlásí nekompatibilitu s x86-64-v3, nevynucujte migraci na standardní x86_64 větev — systém po restartu havaruje při spouštění binárek (illegal instruction). V takovém případě vždy zvolte leapp-data-almalinux-x86_64_v2.'
          }
        ]
      }
    ]
  },

  {
    id: 'balicky-dnf',
    number: 3,
    category: 'Správa systému',
    title: 'Správa balíčků, repozitáře a DNF 4',
    shortTitle: 'Balíčky a DNF 4',
    subtitle: 'DNF 4.20.0 a ploché repozitáře bez module streams, výchozí CRB od verze 10.3, EPEL 10 (včetně x86_64_v2), i686 userspace a automatizace přes dnf-automatic.',
    readingMinutes: 11,
    level: 'Středně pokročilý',
    badges: ['DNF 4.20.0', 'Ploché repozitáře', 'CRB & EPEL 10'],
    sections: [
      {
        id: 'dnf4-vs-dnf5',
        title: 'Proč AlmaLinux 10 zůstává u DNF 4 (4.20.0) a plochých repozitářů',
        blocks: [
          {
            type: 'p',
            html: 'Častým omylem při přechodu z návodů pro Fedoru je předpoklad, že Enterprise Linux 10 přešel na DNF 5. Ve skutečnosti <strong>AlmaLinux OS 10 (včetně 10.3) i RHEL 10 nadále používají DNF 4 (<code>dnf 4.20.0</code>)</strong>. Veškeré pluginy, skripty, syntaxe <code>dnf config-manager</code> i jednotky <code>dnf-automatic</code> tak zůstávají plně zachovány.'
          },
          {
            type: 'p',
            html: 'Zásadní zjednodušení však nastalo v architektuře repozitářů: <strong>v řadě EL10 zmizely DNF module streams</strong>. Repozitáře jsou nyní zcela ploché — namísto přepínání proudů přes <code>dnf module enable</code> instalujete přímo pojmenované balíčky nebo paralelní sady nástrojů (např. <code>gcc-toolset-16</code>).'
          },
          {
            type: 'code',
            title: 'Ověření verze DNF 4 na AlmaLinux 10',
            lang: 'bash',
            code: '# Kontrola přesného sestavení správce balíčků DNF\ndnf --version\n\n# V AlmaLinux 10.3 odpovídá verzi 4.20.0 (nikoli DNF 5)',
            tryCmd: 'dnf --version'
          },
          {
            type: 'callout',
            variant: 'warning',
            title: 'Návody pro Fedora DNF 5 se na AlmaLinux 10 nevztahují',
            text: 'DNF 5 (a balíček dnf5-automatic) je součástí Fedory, nikoli AlmaLinux OS 10. Na AlmaLinuxu vždy používejte standardní příkaz dnf, konfigurační soubor /etc/dnf/dnf.conf a časovače dnf-automatic.timer.'
          }
        ]
      },
      {
        id: 'dnf-repozitare',
        title: 'BaseOS, AppStream, CRB, EPEL 10 a i686 userspace',
        blocks: [
          {
            type: 'p',
            html: 'Softwarová základna AlmaLinux 10 je rozdělena do přehledných plochých repozitářů. Důležitou novinkou v <strong>AlmaLinux 10.3</strong> je, že repozitář <strong>CRB (CodeReady Builder) je zapnutý již ve výchozím stavu</strong>; na dřívějších instalacích 10.0–10.2 jej stačí povolit ručně.'
          },
          {
            type: 'table',
            headers: ['ID repozitáře', 'Obsah a určení', 'Výchozí stav v 10.3'],
            rows: [
              ['baseos', 'Jádro, systemd, glibc, dnf, síťové a základní nástroje OS', 'Zapnutý'],
              ['appstream', 'Uživatelské aplikace, databáze, runtime (Python, Node.js, PHP), Firefox/Thunderbird RPM', 'Zapnutý'],
              ['crb', 'Vývojové hlavičkové soubory (-devel) a knihovny vyžadované pro kompilaci i balíčky z EPEL', 'Zapnutý (v 10.0–10.2 vypnutý)'],
              ['extras', 'Doplňkové balíčky údržby distribuce a konfigurační RPM (např. epel-release)', 'Zapnutý'],
              ['epel', 'Tisíce komunitních balíčků pro EL10 (včetně překompilovaného EPEL 10 pro x86_64_v2)', 'Po instalaci epel-release']
            ]
          },
          {
            type: 'code-tabs',
            title: 'Správa repozitářů CRB a EPEL 10',
            tabs: [
              {
                label: 'Aktivní repozitáře',
                lang: 'bash',
                code: '# Výpis aktuálně zapnutých repozitářů\ndnf repolist',
                tryCmd: 'dnf repolist'
              },
              {
                label: 'Zapnutí CRB (10.0–10.2)',
                lang: 'bash',
                code: '# Na systémech 10.0 až 10.2 povolte CRB před instalací EPEL\nsudo dnf config-manager --set-enabled crb',
                tryCmd: 'sudo dnf config-manager --set-enabled crb'
              },
              {
                label: 'Instalace EPEL 10',
                lang: 'bash',
                code: '# Instalace rozšiřujícího komunitního repozitáře EPEL 10\nsudo dnf install epel-release',
                tryCmd: 'sudo dnf install epel-release'
              }
            ]
          },
          {
            type: 'code',
            title: 'Instalace EPEL 10 a ohled na architekturu v3 / v2',
            lang: 'bash',
            code: '# Ověření podpory CRB a přidání EPEL 10\nsudo dnf config-manager --set-enabled crb\nsudo dnf install -y epel-release\nsudo dnf makecache',
            caption: 'EPEL 10 vyžaduje zapnutý repozitář CRB kvůli závislostem vývojových a pomocných knihoven.',
            tryCmd: 'sudo dnf install epel-release',
            archNote: {
              v3: 'Na výchozí platformě x86_64 (v3) se balíček epel-release napojí přímo na oficiální zrcadla Fedora EPEL 10.',
              v2: 'AlmaLinux kompiluje a hostuje vlastní variantu EPEL 10 pro x86_64_v2 — balíček epel-release ze systému x86_64_v2 automaticky směřuje na v2 zrcadla.'
            }
          },
          {
            type: 'p',
            html: 'Od vydání <strong>10.2</strong> navíc AlmaLinux nabízí <strong>32bitové balíčky <code>i686</code> v uživatelském prostoru</strong> (bez 32bitového jádra). Díky tomu můžete na 64bitovém hostiteli spouštět starší 32bitové aplikace nebo provozovat 32bitové CI kontejnery pomocí <code>podman run --platform linux/386</code>. Také prohlížeč <strong>Firefox</strong> a klient <strong>Thunderbird</strong> zůstávají v repozitářích jako klasické RPM balíčky bez nutnosti nasazovat Flatpak.'
          }
        ]
      },
      {
        id: 'dnf-operace',
        title: 'Bezpečnostní záplaty, restarty a historie transakcí',
        blocks: [
          {
            type: 'p',
            html: 'Při správě produkčních serverů se vyplatí oddělovat rutinní instalaci bezpečnostních oprav od větších aktualizací, pravidelně ověřovat potřebu restartu po výměně jádra nebo <code>glibc</code> a využívat transakční historii DNF pro rychlou diagnostiku či návrat změn.'
          },
          {
            type: 'code-tabs',
            title: 'Bezpečnostní údržba a audit transakcí v DNF 4',
            tabs: [
              {
                label: 'Bezpečnostní záplaty',
                lang: 'bash',
                code: '# Aplikace pouze bezpečnostních aktualizací (errata)\nsudo dnf upgrade --security',
                tryCmd: 'sudo dnf upgrade --security'
              },
              {
                label: 'Nutnost restartu',
                lang: 'bash',
                code: '# Ověření, zda aktualizace jádra/glibc vyžaduje reboot\nsudo dnf needs-restarting -r\n\n# Pro kontrolu pouze běžících služeb použijte přepínač -s:\n# sudo dnf needs-restarting -s',
                tryCmd: 'sudo dnf needs-restarting -r'
              },
              {
                label: 'Historie transakcí',
                lang: 'bash',
                code: '# Detail poslední provedené DNF transakce (včetně seznamu RPM)\ndnf history info last\n\n# Vrácení konkrétní transakce ID 12:\n# sudo dnf history undo 12',
                tryCmd: 'dnf history info last'
              }
            ]
          },
          {
            type: 'callout',
            variant: 'tip',
            title: 'Návratové kódy příkazu dnf needs-restarting -r',
            text: 'Příkaz dnf needs-restarting -r vrací návratový kód 1, pokud je vyžadován restart systému (aktualizace linuxového jádra, glibc, systemd či dbus), a kód 0, pokud restart není nutný. Snadno jej tak zapojíte do Ansible playbooků nebo vlastních údržbových skriptů.'
          }
        ]
      },
      {
        id: 'dnf-automatic',
        title: 'Automatické aktualizace pomocí dnf-automatic',
        blocks: [
          {
            type: 'p',
            html: 'Balíček <code>dnf-automatic</code> automatizuje stahování nebo instalaci aktualizací prostřednictvím systemd časovačů. Hlavní konfigurace sídlí v <code>/etc/dnf/automatic.conf</code>. <strong>Pozor na výchozí chování:</strong> po instalaci jsou volby nastaveny na <code>apply_updates = no</code> a <code>reboot = never</code> — výchozí časovač tedy aktualizace pouze stáhne do mezipaměti, aniž by je sám nainstaloval.'
          },
          {
            type: 'list',
            items: [
              'dnf-automatic.timer — řídí se striktně parametry download_updates a apply_updates v souboru /etc/dnf/automatic.conf.',
              'dnf-automatic-download.timer — vždy pouze stáhne dostupné RPM balíčky bez jejich instalace.',
              'dnf-automatic-install.timer — stáhne a rovnou nainstaluje aktualizace dle upgrade_type (default nebo security).',
              'dnf-automatic-notifyonly.timer — balíčky nestahuje ani neinstaluje, pouze odešle hlášení přes emit_via (např. stdio nebo email).'
            ]
          },
          {
            type: 'code',
            title: 'Ukázková konfigurace /etc/dnf/automatic.conf (bezpečnostní záplaty)',
            lang: 'ini',
            code: '[commands]\n# Výchozí stav po instalaci je upgrade_type = default, apply_updates = no, reboot = never\nupgrade_type = security\nrandom_sleep = 300\ndownload_updates = yes\napply_updates = yes\nreboot = never\n\n[emitters]\nemit_via = stdio\n\n[base]\ndebuglevel = 1',
            caption: 'Pro automatické nasazování bezpečnostních oprav nastavte upgrade_type = security a apply_updates = yes.',
            tryCmd: 'cat /etc/dnf/automatic.conf'
          },
          {
            type: 'steps',
            items: [
              {
                title: 'Instalace balíčku dnf-automatic',
                detail: 'Nainstalujte balíček z repozitáře BaseOS (na AlmaLinux 10 se stále jmenuje <code>dnf-automatic</code>).',
                code: 'sudo dnf install -y dnf-automatic'
              },
              {
                title: 'Úprava /etc/dnf/automatic.conf',
                detail: 'Nastavte <code>upgrade_type = security</code> a <code>apply_updates = yes</code>, pokud chcete, aby server bezpečnostní opravy aplikoval samostatně bez ručního zásahu.'
              },
              {
                title: 'Povolení a ověření časovače',
                detail: 'Aktivujte hlavní časovač <code>dnf-automatic.timer</code> (spouští se denně kolem 06:00 s náhodným zpožděním) a zkontrolujte jeho stav.',
                code: 'sudo systemctl enable --now dnf-automatic.timer\nsudo systemctl status dnf-automatic.timer',
                tryCmd: 'sudo systemctl status dnf-automatic.timer'
              }
            ]
          }
        ]
      }
    ]
  },

  {
    id: 'systemd-sluzby',
    number: 4,
    category: 'Správa systému',
    title: 'Služby, systemd 257 a žurnálování',
    shortTitle: 'Služby a systemd',
    subtitle: 'Řízení jednotek přes systemctl, cgroups v2, neinvazivní drop-in úpravy konfigurací, vlastní systemd časovače, webová konzole Cockpit a diagnostika přes journalctl.',
    readingMinutes: 10,
    level: 'Středně pokročilý',
    badges: ['systemd 257', 'cgroups v2', 'journalctl & Cockpit'],
    sections: [
      {
        id: 'systemd-zaklady',
        title: 'Správa služeb, cgroups v2 a webová konzole Cockpit',
        blocks: [
          {
            type: 'p',
            html: 'AlmaLinux OS 10.3 staví inicializaci systému na verzi <strong>systemd 257</strong>. Ta zajišťuje paralelní start služeb, čisté řízení prostředků výhradně přes <strong>cgroups v2</strong> a aktivaci služeb na vyžádání prostřednictvím socketových jednotek — typickým příkladem je webová správcovská konzole <strong>Cockpit</strong> naslouchající na portu <code>9090</code>.'
          },
          {
            type: 'table',
            headers: ['Typ jednotky', 'Přípona', 'Účel v systému AlmaLinux 10'],
            rows: [
              ['Služba (Service)', '.service', 'Spouštění a dohled nad démony (sshd, valkey, nginx, postgresql)'],
              ['Socket', '.socket', 'Aktivace služby až při prvním síťovém nebo IPC připojení (např. cockpit.socket)'],
              ['Časovač (Timer)', '.timer', 'Plánované úlohy s logováním v journald a ochranou proti souběhu (náhrada cronu)'],
              ['Cíl (Target)', '.target', 'Logické seskupení jednotek (multi-user.target, graphical.target)'],
              ['Přípojný bod (Mount)', '.mount', 'Správa připojení souborových systémů včetně Btrfs svazků']
            ]
          },
          {
            type: 'code-tabs',
            title: 'Aktivace Cockpitu a kontrola selhaných jednotek',
            tabs: [
              {
                label: 'Povolení Cockpitu',
                lang: 'bash',
                code: '# Aktivace socketu webové konzole Cockpit (port 9090)\nsudo systemctl enable --now cockpit.socket',
                tryCmd: 'sudo systemctl enable --now cockpit.socket'
              },
              {
                label: 'Selhané služby',
                lang: 'bash',
                code: '# Okamžitý přehled všech jednotek ve stavu failed\nsystemctl --failed',
                tryCmd: 'systemctl --failed'
              }
            ]
          },
          {
            type: 'callout',
            variant: 'info',
            title: 'Konec cgroups v1 v řadě EL10',
            text: 'Jádro 6.12 a systemd 257 v AlmaLinux OS 10 podporují výhradně unifikovanou hierarchii cgroups v2. Starší jádrové parametry pro návrat k cgroups v1 (např. systemd.unified_cgroup_hierarchy=0) již nejsou podporovány; moderní JVM, Podman 6 i systemd limity pracují nativně s v2.'
          }
        ]
      },
      {
        id: 'systemd-dropin',
        title: 'Bezpečné úpravy jednotek přes drop-in soubory',
        blocks: [
          {
            type: 'p',
            html: 'Soubory jednotek v adresáři <code>/usr/lib/systemd/system/</code> spravuje balíčkovací systém RPM — přímé ruční zásahy by při příští aktualizaci zmizely. Všechny vlastní změny proto vkládejte do <strong>drop-in konfigurací</strong> v <code>/etc/systemd/system/&lt;jednotka&gt;.d/*.conf</code> (příkazem <code>sudo systemctl edit &lt;jednotka&gt;</code>).'
          },
          {
            type: 'code',
            title: '/etc/systemd/system/nginx.service.d/override.conf',
            lang: 'ini',
            code: '[Service]\n# Zvýšení limitu otevřených souborových deskriptorů\nLimitNOFILE=65536\n\n# Automatický restart při pádu služby\nRestart=on-failure\nRestartSec=5s\n\n# Zpřísnění izolace služby\nNoNewPrivileges=yes\nPrivateTmp=yes',
            caption: 'Po uložení drop-in souboru vždy načtěte konfiguraci příkazem sudo systemctl daemon-reload (příkaz systemctl edit to provede automaticky).'
          },
          {
            type: 'callout',
            variant: 'tip',
            title: 'Přepsání direktivy ExecStart v drop-in souboru',
            text: 'Pokud v drop-in souboru měníte parametr ExecStart, musíte před novou hodnotu vložit prázdný řádek ExecStart= (aby systemd nejprve vymazal původní definici z /usr/lib/systemd/system/), jinak by služba nahlásila chybu vícenásobného příkazu.'
          }
        ]
      },
      {
        id: 'systemd-timery',
        title: 'Plánování úloh pomocí systemd časovačů (.timer)',
        blocks: [
          {
            type: 'p',
            html: 'Oproti klasickému <code>cron</code> démonu nabízejí <strong>systemd časovače</strong> přesné zachycení výstupu v <code>journald</code>, snadnou aplikaci paměťových či CPU limitů (<code>MemoryMax</code>, <code>CPUQuota</code>), náhodné rozložení zátěže (<code>RandomizedDelaySec</code>) i dohnání zmeškaného běhu po vypnutí serveru (<code>Persistent=true</code>).'
          },
          {
            type: 'code-tabs',
            title: 'Párová definice vlastní údržbové úlohy (Btrfs snapshot)',
            tabs: [
              {
                label: 'btrfs-snap.service',
                lang: 'ini',
                code: '[Unit]\nDescription=Denní read-only snapshot kořenového Btrfs svazku\n\n[Service]\nType=oneshot\nExecStart=/usr/sbin/btrfs subvolume snapshot -r / /.snapshots/daily-latest'
              },
              {
                label: 'btrfs-snap.timer',
                lang: 'ini',
                code: '[Unit]\nDescription=Spouštění denního Btrfs snapshotu ve 03:15\n\n[Timer]\nOnCalendar=*-*-* 03:15:00\nRandomizedDelaySec=15m\nPersistent=true\n\n[Install]\nWantedBy=timers.target'
              },
              {
                label: 'Aktivace a kontrola',
                lang: 'bash',
                code: 'sudo systemctl daemon-reload\nsudo systemctl enable --now btrfs-snap.timer\nsystemctl list-timers --all'
              }
            ]
          }
        ]
      },
      {
        id: 'systemd-journalctl',
        title: 'Diagnostika a správa žurnálu přes journalctl',
        blocks: [
          {
            type: 'p',
            html: 'Služba <code>systemd-journald</code> sbírá strukturované záznamy z jádra, počátečního ramdisku i uživatelských služeb. Pro trvalé uložení záznamů mezi restarty slouží adresář <code>/var/log/journal</code>; velikost žurnálu lze omezit v <code>/etc/systemd/journald.conf</code> parametrem <code>SystemMaxUse=</code>.'
          },
          {
            type: 'code',
            title: 'Rychlé filtrování chyb aktuálního startu systému',
            lang: 'bash',
            code: '# Všechny zprávy s prioritou err (3) a vyšší od posledního bootu\njournalctl -b -p err',
            caption: 'Nejrychlejší výchozí příkaz pro zjištění příčiny chyb po restartu nebo nasazení nové služby.',
            tryCmd: 'journalctl -b -p err'
          },
          {
            type: 'code-tabs',
            title: 'Praktické filtry a údržba diskového prostoru žurnálu',
            tabs: [
              {
                label: 'Minulý boot a služba',
                lang: 'bash',
                code: '# Logy z předchozího startu systému (-b -1)\njournalctl -b -1 -p warning\n\n# Živé sledování konkrétní služby v reálném čase\njournalctl -u sshd -f'
              },
              {
                label: 'Časové okno a jádro',
                lang: 'bash',
                code: '# Záznamy za poslední hodinu\njournalctl --since "1 hour ago"\n\n# Pouze zprávy linuxového jádra\njournalctl -k -b'
              },
              {
                label: 'Úklid a velikost',
                lang: 'bash',
                code: '# Kontrola místa zabraného žurnálem\njournalctl --disk-usage\n\n# Ořezání starých záznamů na maximálně 500 MB\nsudo journalctl --vacuum-size=500M'
              }
            ]
          },
          {
            type: 'table',
            headers: ['Priorita (-p)', 'Kód', 'Význam při diagnostice'],
            rows: [
              ['emerg / alert / crit', '0 – 2', 'Kritická selhání jádra, souborového systému nebo nedostupnost systému'],
              ['err', '3', 'Chyby služeb, neúspěšné starty jednotek a chyby I/O'],
              ['warning', '4', 'Varování (zastaralé volby, blížící se limity, dočasné síťové výpadky)'],
              ['notice / info', '5 – 6', 'Běžný provozní stav, starty a zastavení démonů'],
              ['debug', '7', 'Podrobné ladicí informace zapínané dočasně při řešení problémů']
            ]
          }
        ]
      }
    ]
  }
];

window.ALMA_DOCS.comparisonRows = [
  {
    category: 'Systém & jádro',
    feature: 'Linuxové jádro',
    alma9: '5.14 LTS (el9)',
    alma10: '6.12 LTS (6.12.0-264.16.1.el10_3 + 36 CVE oprav navíc)',
    rhel10: '6.12 LTS (el10_3)',
    highlight: true
  },
  {
    category: 'Systém & jádro',
    feature: 'Souborový systém Btrfs',
    alma9: 'Nepodporováno (pouze XFS / ext4)',
    alma10: 'Plná nativní podpora včetně bootování z Btrfs oddílu',
    rhel10: 'Odstraněno / nepodporováno',
    highlight: true
  },
  {
    category: 'Systém & jádro',
    feature: 'Frame pointers (živé profilování)',
    alma9: 'Vypnuto ve výchozím stavu',
    alma10: 'Zapnuto ve výchozím stavu (okamžité perf / eBPF)',
    rhel10: 'Vypnuto ve výchozím stavu',
    highlight: true
  },
  {
    category: 'Systém & jádro',
    feature: 'Systémové knihovny & runtime',
    alma9: 'glibc 2.34, Python 3.9, GCC 11',
    alma10: 'glibc 2.39, Python 3.12, GCC 14.2/14.4 (+ Toolset 16 v 10.3)',
    rhel10: 'glibc 2.39, Python 3.12, GCC 14 (+ Toolset 16)',
    highlight: false
  },
  {
    category: 'Systém & jádro',
    feature: 'Grafické rozhraní (Desktop)',
    alma9: 'GNOME 40 (Wayland i X.Org)',
    alma10: 'GNOME 47 (čistě Wayland bez X.Org serveru)',
    rhel10: 'GNOME 47 (čistě Wayland bez X.Org serveru)',
    highlight: false
  },
  {
    category: 'Hardware & architektury',
    feature: 'Výchozí x86_64 instrukční sada',
    alma9: 'x86-64-v2 (SSE4.2, POPCNT)',
    alma10: 'x86-64-v3 (AVX2, BMI2, FMA)',
    rhel10: 'x86-64-v3 (AVX2, BMI2, FMA)',
    highlight: false
  },
  {
    category: 'Hardware & architektury',
    feature: 'Podpora starších CPU (x86_64_v2)',
    alma9: 'Součást výchozí architektury',
    alma10: 'Samostatné sestavení x86_64_v2 + překompilovaný EPEL 10 v2',
    rhel10: 'Nepodporováno (pouze x86-64-v3)',
    highlight: true
  },
  {
    category: 'Hardware & architektury',
    feature: '32bitový userspace (i686)',
    alma9: 'Klasické multilib RPM balíčky',
    alma10: 'Userspace i686 od 10.2 (CI a --platform linux/386, bez 32bit jádra)',
    rhel10: 'Odstraněno',
    highlight: true
  },
  {
    category: 'Hardware & architektury',
    feature: 'Starší RAID, HBA a síťové řadiče',
    alma9: 'Většina starších PCI ID zachována',
    alma10: 'Vrácená PCI ID (aacraid, hpsa, megaraid_sas, mpt3sas, mlx4_core aj.)',
    rhel10: 'Odstraněno z jádra',
    highlight: true
  },
  {
    category: 'Hardware & architektury',
    feature: 'SPICE a KVM na IBM POWER',
    alma9: 'SPICE odstraněno, KVM na POWER omezeno',
    alma10: 'SPICE (klient i server) a KVM na ppc64le plně obnoveny',
    rhel10: 'Bez SPICE a bez KVM na IBM POWER',
    highlight: true
  },
  {
    category: 'Správa & nástroje',
    feature: 'Správce balíčků a modularita',
    alma9: 'DNF 4.14 (včetně DNF module streams)',
    alma10: 'DNF 4 (4.20.0) – ploché repozitáře bez DNF 5 a bez module streams',
    rhel10: 'DNF 4 (4.20) – ploché repozitáře bez module streams',
    highlight: false
  },
  {
    category: 'Správa & nástroje',
    feature: 'Repozitář CRB (CodeReady Builder)',
    alma9: 'Vypnutý ve výchozím stavu',
    alma10: 'Zapnutý od 10.3 ve výchozím stavu (u 10.0–10.2 přes config-manager)',
    rhel10: 'Vypnutý (vyžaduje subscription-manager)',
    highlight: true
  },
  {
    category: 'Správa & nástroje',
    feature: 'Firefox a Thunderbird',
    alma9: 'Klasické RPM balíčky',
    alma10: 'Klasické RPM balíčky přímo v AppStream',
    rhel10: 'Odstraněno z RPM (pouze Flatpak)',
    highlight: true
  },
  {
    category: 'Správa & nástroje',
    feature: 'Profily NetworkManageru',
    alma9: 'Keyfile i starší skripty ifcfg-rh',
    alma10: 'Výhradně keyfile (/etc/NetworkManager/system-connections/), bez ifcfg',
    rhel10: 'Výhradně keyfile profily, bez ifcfg-rh',
    highlight: false
  },
  {
    category: 'Správa & nástroje',
    feature: 'In-place migrace (ELevate / Leapp)',
    alma9: 'ELevate 7 → 8 → 9',
    alma10: 'ELevate 9 → 10 (včetně x86_64_v2 a offline --iso)',
    rhel10: 'Leapp (pouze x86-64-v3 se subskripcí)',
    highlight: true
  },
  {
    category: 'Bezpečnost & životní cyklus',
    feature: 'Post-kvantová kryptografie & SSH',
    alma9: 'DEFAULT (bez PQC), OpenSSH 8.7',
    alma10: 'DEFAULT:PQ (hybridní ML-KEM / X25519MLKEM768), OpenSSH 9.9p1',
    rhel10: 'DEFAULT:PQ (hybridní PQC), OpenSSH 9.9p1',
    highlight: false
  },
  {
    category: 'Bezpečnost & životní cyklus',
    feature: 'ModSecurity WAF & Sequoia PGP',
    alma9: 'ModSecurity přes CRB/EPEL, GnuPG',
    alma10: 'ModSecurity 2.9.14 + OWASP CRS 4.22 (10.3) a Rust nástroje sq / sqv',
    rhel10: 'Bez ModSecurity v AppStream, Sequoia PGP',
    highlight: true
  },
  {
    category: 'Bezpečnost & životní cyklus',
    feature: 'Kontejnery a cgroups',
    alma9: 'Podman 4/5 (CNI i Netavark), cgroups v2',
    alma10: 'Podman 6.1 (SQLite, Netavark + pasta, bez CNI), výhradně cgroups v2',
    rhel10: 'Podman 5/6, výhradně cgroups v2',
    highlight: false
  },
  {
    category: 'Bezpečnost & životní cyklus',
    feature: 'Délka životního cyklu',
    alma9: 'Plná do 31. 5. 2027, bezpečnostní do 31. 5. 2032',
    alma10: 'Plná do 31. 5. 2030, bezpečnostní do 31. 5. 2035',
    rhel10: 'Plná 5 let (2030), bezpečnostní 10 let (2035)',
    highlight: false
  },
  {
    category: 'Bezpečnost & životní cyklus',
    feature: 'Podpisový klíč a licenční model',
    alma9: 'RPM-GPG-KEY-AlmaLinux-9, zdarma bez registrace',
    alma10: 'RPM-GPG-KEY-AlmaLinux-10, 1:1 ABI kompatibilní, zdarma',
    rhel10: 'Komerční subskripce Red Hat + RHSM',
    highlight: true
  }
];
