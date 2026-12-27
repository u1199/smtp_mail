# Proves FASE 1 / 1B · 27/12/2026

## Finestra cloud autoritzada · 27/12/2026

Desplegat `9457421` (mateix arbre que `e9dd324`), una única execució, esquema 2 íntegre i final success. Snapshot i comparacions de preservació superats. HTTPS públic, STARTTLS estricte, AUTH intern 235 i MAIL intern/sense AUTH 550 comprovats sense RCPT/DATA. Cap increment de quota, correu extern o restauració de dades. Certificats/credencials/DKIM idèntics; Mailpit i SSH sense reinici. [Evidència, cronologia, incidències de les sondes i límits](DESPLEGAMENT_POLITICA_2026-12-27.md).

Les seccions següents són les evidències prèvies locals/runner i la lectura cloud anterior. WAL/SHM continuen absents al cloud: el seu assaig amb escriptura pertany al runner. L’enviament positiu nou al cloud queda per a la prova manual de l’usuari.

## Consolidació 1B: evidències per entorn

**Local (Windows, Node 26.13.1):** 19/19 proves Node i 5/5 proves Python superades. La suite manté les 17 proves anteriors i afegeix la cursa de dues sessions autenticades pel mateix token (un RCPT 250, l’altre 550, un sol ús i comptador 1) i la regressió `tar` amb extracció per fitxer/stream sintètics. El compte intern antic continua fent AUTH, però MAIL és rebutjat. Sintaxi Bash de desplegador/barriera/assaig i `--plan` validats sense aplicar res. Audits `app` i `base-haraka`: zero vulnerabilitats informades.

**Linux aïllat (Ubuntu 24.04, Node 22.24.0, runner GitHub-hosted):** [assaig verificat de 858dfad](https://github.com/u1199/smtp_mail/actions/runs/52141972763/job/161232795478), amb dades sintètiques i usuaris de servei `proj2-api` / `proj2-haraka`, sense usuaris administratius nous. `deploy/tests/linux_rehearsal.sh` refusa executar-se fora d’un runner efímer GitHub-hosted/root. No invoca `deploy.sh --apply`.

- Esquema 1→2 real amb backup/integritat, client antic, relació, hashes sintètics SMTP/API/intern i consum inicial 42 preservats.
- Instal·lació del runtime bloquejat Haraka 3.4.4 / node-gyp 13.2.0 / tar 8.0.2 en release immutable; canvi d’enllaç conservant el runtime anterior i execució del binari Haraka amb `--version`.
- Comprovació d’accés SQLite i transacció BEGIN/ROLLBACK amb els dos UID reals. WAL i SHM creats successivament per cada UID amb umask 0007: mode 0660 i grup `proj2-data`, sense chmod corrector abans d’accedir-hi des de l’altre UID. Escriptura real creuada superada.
- Barrera persistent avaluada pel gestor systemd: l’arrencada dels dos serveis es manté bloquejada mentre existeix el marcador privat, encara que els UID no el puguin llegir. Aturada completa abans de migrar; arrencada ordenada després del canvi coherent.
- Fallada sintètica posterior a l’activació, executant el trap real del desplegador: tots dos serveis aturats, `incomplete` i barrera conservats, nous intents d’arrencada bloquejats. Recuperació avançant amb els fitxers coherents, sense restaurar cap DB antiga; consum final 47 i credencials preservats.

La CI de l’executable 858dfad ha passat també els jobs Node 22/26, audits, nginx/systemd i smoke API: [execució](https://github.com/u1199/smtp_mail/actions/runs/52141972763).

La barrera de systemd s’assaja amb processos sintètics sense listeners ni egress; no és un desplegament complet de nginx/Certbot. La suite separada de CI prova Haraka real, API→Haraka, navegador i extracció local `node-gyp install --tarball` en Node 22/26. Les proves de nginx/systemd i arrencada API amb el seu sandbox també es mantenen. No s’ha assajat un reboot del cloud, ni una restauració completa del host.

**Cloud (només lectura via SSH, 27/12):** Haraka/API/nginx/Mailpit/timer actius; Node 22.24.0, Haraka 3.4.4, esquema 1 i `quick_check=ok`, journal DELETE. Un client; **zero clients actius sense remitent explícit i zero col·lisions amb el nom reservat**. Directori DB 2770 i DB 0660, grup `proj2-data`; ambdós UID tenen lectura/escriptura segons comprovació d’accés, sense executar-hi escriptures. WAL/SHM absents: la seva compatibilitat s’ha provat al runner, no al cloud. Haraka té umask 0077 actualment (la release nova l’alinea a 0007); ambdós serveis usen KillMode=control-group. Ports auxiliars confinats, sense marcador incomplet, aproximadament 93 GiB lliures i certificats dels dos noms vàlids més de set dies. Versions instal·lades encara vulnerables a l’audit: node-gyp 13.1.0 / tar 7.5.24. No s’han mostrat noms de client, remitents, hashes, secrets ni dades de correu.

El cloud compleix les precondicions observades per a una **finestra autoritzada**; no s’hi ha migrat, instal·lat, reiniciat, modificat SSH/DNS/certificats/secrets ni enviat correu. Les comprovacions s’han de repetir abans de l’actualització perquè l’estat pot canviar. La classificació Spam queda fora de 1B.

## Evidència històrica de FASE 1 (abans de consolidar)


Entorn: Windows, Node 26.13.1, SQLite integrada, OpenSSL, Bash de Git i Chromium headless. Haraka 3.4.4 real en procés fill amb STARTTLS i CA local verificada. Cada instància usa únicament `127.0.0.1`, base de dades temporal i `queue/discard` amb descart explícit abans del transport de sortida. Destinataris sintètics `example.test`; cap correu extern i cap connexió al cloud.

`cd app; npm test`: **17/17 superades, zero fallades**, amb les 11 proves del MVP i les 6 noves proves de política. La prova TLS del MVP conserva les seves negatives i valida també la nova credencial efímera. CI executa aquestes mateixes proves en Ubuntu 24.04 amb Node 22.24.0 i 26, més nginx/systemd i smoke test de permisos API. L’estat de CI s’ha de consultar al commit publicat; les execucions de GitHub són l’evidència Linux.

| Cas | Evidència local |
|---|---|
| Client A actiu | HTTP 200 real API→Haraka després de DATA i SMTP directe 250 amb descart final |
| Client B i aïllament | B continua amb quota pròpia; no pot usar envelope ni Header From d’A; `X-Client-Id` no altera política |
| Remitent aliè | API 403; SMTP MAIL 550 o rebuig final de DATA 550 |
| Suspensió | API 403 i MAIL SMTP 550 en sessió ja autenticada |
| Credencials/política en sessions obertes | Contrasenya canviada, remitent canviat, revocació API i reducció de quota impedeixen continuar |
| Quota comuna i recompte únic | API consumeix 1, SMTP consumeix 1 amb límit 2; següents API 429/RCPT 450; comptador persistent exactament 2 |
| Múltiples destinataris | Segon RCPT 550, fins i tot mantenint la primera admissió; API rebutja llistes |
| Compte intern i sense AUTH | AUTH intern preservat, però MAIL 550; connexió sense identitat també rebutjada |
| Autorització efímera | Destinatari incorrecte rebutjat; ús correcte una vegada; RSET/replay/caducitat rebutjats |
| Concurrència entre processos/canals | 5 sessions SMTP i 5 peticions HTTP amb límit 3: exactament 3 admissions, comptador 3 |
| Errors de BD | Esquema inaccessible: HTTP 503, AUTH 535, sessió oberta MAIL 450. Lock d’escriptura real: RCPT 450 i cap increment |
| Error transaccional | Trigger sintètic falla la creació d’autorització: HTTP 503 i increment desfet; petició posterior funciona |
| Abandonament després de RCPT | Reserva conservada; cap alliberament automàtic davant resultat incert |
| Migració | v1→v2, backup, repetició, reversió de taula nova i integritat; credencials i consum antic preservats |
| MVP | Validació, CLI, TLS/CA/hostname/AUTH, rate limit, errors SMTP i navegador reals preservats |

Les quatre proves Python del desplegador també han passat localment, juntament amb `bash -n` i `deploy.sh --plan` (sense aplicar). No s’han provat desplegament ni recuperació d’aquesta fase en producció. La prova no acredita DKIM, lliurament a MX públic, classificació Gmail ni capacitat comercial.

Audit local: `app` sense vulnerabilitats amb `npm audit --omit=dev`; `base-haraka` informa una dependència transitiva `tar` de severitat alta, ja present al lockfile base. No s’ha actualitzat Haraka ni el lockfile dins d’aquesta fase. Revisar-la separadament abans de desplegar.
