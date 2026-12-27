# Proves de l’increment API/portal · 26/12/2026

> 27/12: [desplegament autoritzat de la política comuna](DESPLEGAMENT_POLITICA_2026-12-27.md), completat amb èxit sense correu extern; proves, preservació, incidències i pendents separats. Les proves següents corresponen a l’increment del 26/12.

> 27/12: les proves noves de política comuna són a [PROVES_FASE1](PROVES_FASE1.md). Aquest document conserva les evidències del 26/12; no s’han repetit enviaments externs ni desplegaments.

## Prova real posterior: panell → API → Haraka → Gmail (26/12)

Evidència aportada per l’usuari, amb captures ja verificades visualment; no s’han repetit enviaments ni s’han copiat captures/secrets al repositori.

| Cas real | Observació | Conclusió i límit |
|---|---|---|
| Clau incorrecta al panell HTTPS | «API key invàlida» | Rebuig visible; 401 esperat segons contracte, sense captura HTTP aportada |
| Clau vàlida | «Missatge acceptat pel servidor SMTP» | Acceptació Haraka després de DATA; 200 esperat segons contracte, sense captura HTTP aportada |
| Missatge de `avisos@laremesa.es`, «Prova d'enviament» | Gmail el rep | Recorregut real web→API→Haraka→Gmail acreditat per la prova de l’usuari |
| Classificació | Spam; Gmail indica semblança amb missatges identificats prèviament com a spam | Recepció confirmada, entrada a safata principal no assolida; causa no determinada |
| Autenticació del missatge | Original/capçaleres no disponibles | No afirmar SPF/DKIM/DMARC PASS ni extrapolar Mail-tester 10/10 |

Inspecció nova de només lectura a les 19:51–19:54 UTC: SPF autoritza les dues IP del servidor, PTR directe/invers coherent IPv4/IPv6, DMARC `p=none`, selector DKIM `dec2026`, RSA 2048 i clau pública DNS coincident amb la derivada del servidor en dos resolutors i dos autoritatius. Signatura activada al Haraka efectiu. Detall, empremta pública, límits i accions a [LLIURABILITAT](LLIURABILITAT.md). No substitueix verificació del missatge concret.

Aquesta sessió modifica només Markdown. Comprovació local: diff sense errors d’espais i enllaços locals dels documents vigents comprovats. No es repeteixen suites de codi ja acreditades perquè no canvia cap executable; les execucions de CI que desencadeni el push es registren a GitHub. Cap correu nou, desplegament, reinici, canvi de servei/DNS o secret d’API consultat; cap credencial publicada.

## Execució local verificada

`cd app && npm test`: **11/11 superades**, cap fallada, amb Node 26.13.1 (Windows) i Node 22.24.0 (mateixa versió que cloud). `npm audit --omit=dev`: 0 vulnerabilitats conegudes en la consulta. Dependencies amb lockfile; Express 5.3.0 i Nodemailer 11.4.0. El primer rang de Nodemailer es va actualitzar abans de publicar després dels avisos d’audit; només s’utilitzen camps explícits validats.

| Cas | Resultat verificat |
|---|---|
| Migració sobre clients antics i taula relacionada | Backup íntegre anterior a ALTER, dades i relacions preservades, segona execució no modifica |
| CLI i cicle de vida API key | Duplicat rebutjat, alta nova, rotació invalida clau anterior, hash SMTP preservat, revocació |
| Clau vàlida | 200 després d’acceptació del transport de prova, envelope i From fixats pel servidor |
| Clau incorrecta | 401 sense tramesa |
| Dades incompletes, JSON invàlid, injecció, llista d’adreces, raw/extra fields | 400; cos excessiu 413 |
| Remitent aliè | 403, cap contacte SMTP |
| Client suspès, sense remitent o clau revocada | 403/403/401 |
| Excés d’enviaments concurrents | Exactament 2 acceptats de 5 amb límit 2; 3 respostes 429, persistència de quota |
| Excés de peticions | 429 incloent claus invàlides, recuperació després de la finestra simulada |
| Error o incertesa SMTP | 503 genèric, reserva conservada, cap reintent automàtic |
| Compte intern | Taula separada, secret preservat en reexecució, hash vàlid, AUTH rebutjat fora loopback/sense TLS/contrasenya incorrecta |
| SMTP real local | STARTTLS + certificat amb SAN verificat + AUTH + DATA acceptat per receptor efímer; sense sortida externa |
| Negatives TLS | CA desconeguda, nom erroni, contrasenya errònia i servidor sense STARTTLS rebutjats |
| Selecció certificat de desplegament | Nom correcte admès, nom erroni i vigència insuficient rebutjats; cobreix el cas de checkhost amb exit code 0 |
| Panell Chromium | fetch a API local amb resposta real, èxit/error visibles, camp de clau buidat, storage buit, sense desbordament mòbil |
| Exposició de fitxers | `.env` i `clients.db` retornen 404; servidor HTTP de prova lligat a 127.0.0.1 |

La prova de panell usa transport injectable en memòria; la prova SMTP recorre HTTP → API → Nodemailer → `smtp-server` amb TLS i AUTH. Això, per si sol, no equival a un enviament complet portal → Haraka cloud → Gmail; la prova real posterior es registra separadament més avall. La prova del plugin comprova el seu verificador, no tota la integració d’`auth_base` d’Haraka. No s’han reproduït les proves històriques de lliurabilitat.

`bash -n deploy.sh`, helper de certificat i hook de renovació: sintaxi validada. `bash deploy.sh --plan`: sortida revisada sense efectes. No hi ha WSL ni Docker operatius en aquest Windows; no s’ha simulat localment una instal·lació completa de paquets/systemd.

**CI Linux verificada:** [execució 51982027406](https://github.com/u1199/smtp_mail/actions/runs/51982027406), commit `8989263`, Ubuntu 24.04, Node 22.24.0 i 26: dues matrius superades. Inclou 11/11 proves en cada versió, audit, sintaxi/pla, `nginx -t` amb certificat efímer i `systemd-analyze verify`. Smoke test addicional: unitat real `proj2-api` amb usuari dedicat, `.env` root 0600 carregat per systemd i il·legible directament pel compte de servei, salut HTTP i escriptura de reserva SQLite amb permisos de grup. El receptor SMTP és absent en aquest smoke test i retorna 503 esperat després de reservar; dependència Haraka substituïda per una unitat inert. Cap connexió de correu externa.

La primera CI havia passat proves i nginx però fallava perquè setup-node no proporciona `/usr/bin/node`. L’entorn efímer del runner crea l’enllaç necessari; el camí real `/usr/bin/node` ja existeix al cloud. No s’ha modificat el camí del servei per adaptar-lo al runner. La prova no executa `deploy.sh --apply` complet ni acredita renovació ACME o funcionament amb Haraka real.

## Ajust de seguretat del desplegador (26/12)

La nova regressió reprodueix l’ordre incorrecte (hook després de `certonly`) i passa després de moure la instal·lació del hook abans de totes les invocacions Certbot i paquets. `python3 -m unittest discover -s deploy/tests -v`: 4 proves locals superades. Comproven ordre, snapshots SQLite consistents, detecció de corrupció/còpia incompleta i registre de fase/marcador davant error i SIGTERM. Les 11 proves d’API/portal continuen superades. Les dades de fixture no són dades del cloud. CI incorpora aquestes comprovacions. La recuperació no restaura dades vives automàticament.

[CI de l’ajust 1df4ac8](https://github.com/u1199/smtp_mail/actions/runs/51990205623): superada en Node 22.24.0 i 26, amb les quatre proves noves, onze proves API/portal, audit, nginx, unitats i smoke test de permisos.

## Precondicions cloud verificades sense desplegar (26/12)

- Worktree separat `/root/correu_smtp-api-portal`, branca `feature/api-portal-cloud`, desplegador `1df4ac8`. `bash /root/correu_smtp-api-portal/deploy.sh --check` ha retornat 0. No s’ha executat el desplegador antic de master. Checkout original conservat a `5cb822d`, sense sobreescriure canvis.
- DNS comprovat des del servidor i Windows: A dels dos noms coincideix amb IPv4 del servidor; AAAA de `correu.laremesa.es` coincideix amb la seva IPv6 global. `laremesa.es` no té AAAA en les consultes efectuades.
- Uns 93 GiB lliures. DB de clients `quick_check=ok`. Haraka i Mailpit actius; receptors Mailpit només a loopback. SMTP 587 i SSH 22 accessibles des de Windows. Ports 80/443 encara sense nginx; 3000/1025/8025 no accessibles des de Windows. UFW inactiu, cap regla nft/input; no s’han alterat tallafocs. La disponibilitat HTTP-01 externa només es podrà provar quan s’autoritzi nginx; no acredita el tallafoc del proveïdor ni connectivitat externa IPv6.
- Certificat SMTP existent: únicament SAN `correu.laremesa.es`, vàlid fins 25/03/2027; certificat i hook no modificats. Renovació actual encara `standalone`; `certbot.service` inactiu durant la preparació i timer actiu. No s’ha executat cap emissió, reconfiguració ni dry-run Certbot.
- Accés root verificat amb sessions SSH independents, sense multiplexació. `sshd -t` correcte; `ssh.socket` actiu i habilitat (la unitat `ssh.service` és activa i s’activa per socket). No s’ha modificat SSH ni s’ha comprovat una consola de rescat del proveïdor.
- Snapshot privat `/var/backups/proj2-api/preflight-20261226T183138Z`: clients i Mailpit amb còpia SQLite en línia, configuració SMTP/DKIM/AUTH, unitats i Let's Encrypt complet. Checksums, lectura d’arxiu i integritat de les dues còpies verificats; directori 0700, fitxers 0600. 158.357 bytes en aquell instant. La cua activa queda intacta, sense prometre còpia coherent en un instant; no és backup extern del host.
- Empremtes d’AUTH, hook de renovació i unitat SMTP iguals abans/després de `--check`. Haraka conserva PID 24609 i instant d’arrencada del 26/12 a les 00:02:32 CET. Cap reinici, canvi de servei públic, correu extern, `--apply` o merge. El futur `--apply` farà un snapshot fresc abans de qualsevol canvi.

## Desplegament controlat de 04592a4 (26/12)

Autorització explícita de l’usuari per a **una execució** de `sudo bash /root/correu_smtp-api-portal/deploy.sh --apply`. Precondicions immediates: worktree net a `04592a4329cf3e1f4907a73a55d2ef0d07bfdd9e`, Haraka actiu, SSH independent i configuració SSH vàlida, cap marcador incomplet. No s’ha repetit `--apply`, restaurat dades, fusionat master ni enviat correu extern.

Snapshot nou `/var/backups/proj2-api/20261226T183845Z-50382`: creació i verificació completades **abans** dels canvis de serveis; checksums, arxiu i integritat de clients/Mailpit revalidats després. Codi instal·lat a `/opt/proj2-api/releases/20261226T183845Z-50382`, enllaçat per `current`. Log operatiu privat `/var/log/proj2-deploy/apply-20261226T183845Z.log`; no publicar-lo sense redacció.

| Comprovació real | Resultat |
|---|---|
| Fases del desplegador | Últim checkpoint `complete/success`, 26/12/2026 18:46:04 UTC; missatge final de desplegament present al log privat |
| Marcador i comprovació posterior | `/var/lib/proj2-deploy/incomplete` absent; `deploy.sh --check` posterior retorna 0 |
| Haraka / Mailpit / API / nginx / certbot.timer | Actius i habilitats; cap reinici automàtic per fallada (`NRestarts=0`) |
| SMTP existent | Haraka reiniciat per activar AUTH/permisos, PID 51190 des de 19:38:57 CET; Mailpit conserva PID 24627 i arrencada de 00:02:32 CET |
| Clients | Client anterior i hash SMTP exactament iguals al snapshot, actiu; `integrity_check=ok`. No s’han emès API keys de client ni assignat remitent |
| Missatges i configuració | Dump lògic de Mailpit igual al snapshot. Sis fitxers TLS/DKIM comparats byte a byte amb l’arxiu anterior, idèntics. Cua original mantinguda, sense esborrar-la ni restaurar-la |
| HTTPS des de Windows | `/` i `/api/salut` 200, salut `estat=ok`; formulari present. HTTP redirigeix 301 a HTTPS |
| Negatives públiques | POST sense clau vàlida → 401; `/.env` i `/clients.db` → 404; sense enviar cap missatge |
| Certificat web | Let's Encrypt, SAN `laremesa.es`, vigent fins 26/03/2027 17:40:35 UTC; nom/cadena verificats des de Windows i Linux |
| Certificat SMTP | SAN `correu.laremesa.es`, vigent fins 25/03/2027 21:35:40 UTC; certificat i clau anteriors preservats |
| Renovació | Dues línies amb `authenticator=webroot`, `/var/www/proj2-acme`; dos resums `all simulated renewals succeeded`. Dry-runs sense directory hooks ni deploy hooks |
| Escoltes i ports públics IPv4 | 22/80/443/587 accessibles. 3000/1025/8025 no accessibles des de Windows; aquests tres listeners només a 127.0.0.1. nginx també escolta a IPv6 80/443 |
| Secrets i cua | Compte API sense lectura directa de `.env` root 0600 ni de la cua. SQLite no és una ruta pública |
| Tallafoc | UFW continua inactiu, zero regles nft, igual que abans; cap canvi de política |
| SMTP intern real | Nodemailer `verify()` amb compte intern: connexió, STARTTLS amb verificació de CA/nom i AUTH correctes; no s’ha executat MAIL FROM, RCPT TO ni DATA |
| SMTP públic real | Connexió des de Windows, EHLO, STARTTLS TLS 1.3, certificat/nom verificats pel magatzem Windows, AUTH anunciat, QUIT. No s’hi ha enviat contrasenya de client ni missatge |
| Registres | Cap error detectat de permisos/SQLite, fatal/uncaught o error crític nginx. Avisos esperats de `node:sqlite` experimental a Node 22 i un avortament TLS associat al client Python descrit més avall |

Incidències observades i límits:

- Certbot ha introduït esperes aleatòries d’aproximadament 140 i 251 segons en els dry-runs; s’ha esperat sense interrompre ni repetir operacions.
- Python/MSYS a Windows ha rebut `CERTIFICATE_VERIFY_FAILED: unable to get local issuer certificate` a STARTTLS. Windows natiu (`SslStream`, sense callback d’excepció) i Nodemailer al cloud han verificat el certificat amb confiança i nom correctes. No s’ha desactivat verificació TLS ni modificat el certificat SMTP per aquesta incidència de compatibilitat del client.
- El canal SSH de captura ha quedat obert després de finalitzar el procés remot. S’han confirmat el checkpoint final, l’absència del procés desplegador/marcador i el missatge final del log per una connexió independent abans de tancar els clients temporals. El codi de sortida del client SSH tancat no s’utilitza com a prova del resultat de `--apply`.
- La contrasenya SMTP antiga no s’ha proporcionat: se’n verifica preservació del hash/activació, i AUTH complet amb el compte intern. No s’atribueix una prova positiva d’AUTH públic amb aquella contrasenya ni lliurament de missatges.

## Pendents després del desplegament

- Autoritzar un remitent del client i emetre-li una API key per canal privat; després, només amb permís, un enviament des del panell a bústia controlada.
- Prova opcional amb la contrasenya SMTP del client antic, introduïda privadament i sense enviar missatges.
- No s’ha forçat un reinici del host: arrencada efectiva després de reboot i persistència de missatges pendents continuen sense assajar.
- No s’ha provat connectivitat IPv6 des d’una xarxa externa; no hi ha AAAA de `laremesa.es` en les consultes efectuades. Mailpit/API no tenen listener IPv6 públic.
- Restauració real, retenció, còpia externa i revisió de dependències històriques de Haraka (fora d’aquest increment).

## Procedència documental

Importats només Markdown de decisions 01–05 i 08, glossari i full de ruta anterior des de `PROJ2/docs/` i `PROJ2/GLOSSARY.md`. No s’inclouen exports, captures, PDF acadèmics, zip antic, secrets ni materials de presentació. Enllaços a material exclòs passen a referències textuals perquè no aparentin ser fitxers versionats. Els acords es mantenen com a documentació històrica; l’evolució nova consta a la decisió 09.
