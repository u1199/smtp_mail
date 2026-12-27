# Desplegament controlat de la política comuna · 27/12/2026

**Completat amb autorització explícita de l’usuari, sense correu extern.** PR #5 fusionada a master com a `9457421d12db8a5721468e77b33a06c9940f27e0`; arbre idèntic al commit aprovat `e9dd324e9dd09af8990275801f96680212f6f72e`. [PR](https://github.com/u1199/smtp_mail/pull/5), [merge](https://github.com/u1199/smtp_mail/commit/9457421d12db8a5721468e77b33a06c9940f27e0), [CI del merge](https://github.com/u1199/smtp_mail/actions/runs/52145919832). La branca de treball es conserva.

## Revisió, precondicions i còpies

Repositori local net, head de la PR exacte, tots els checks verds i master encara a la base `21d9c71` abans de fusionar. Checkout original del servidor `/root/correu_smtp` conservat, net i a `5cb822d`; worktree anterior API/portal no substituït. Nou worktree separat `/root/correu_smtp-politica-1b-9457421`, detached a `9457421`, net i amb arbre comprovat contra `e9dd324`.

Preflight repetit: Node 22.24.0 compatible amb node-gyp/tar actualitzats; SQLite esquema 1 íntegre; serveis actius; zero clients actius sense remitent explícit i zero col·lisions reservades; ports auxiliars confinats, espai lliure suficient, certificats vàlids i renovació ja configurada amb webroot. La unitat `ssh.service` és activa però no habilitada directament: depèn de `ssh.socket`, actiu i habilitat. S’ha reconegut aquesta configuració existent, sense modificar-la.

Còpia anterior verificada i snapshot nou privat `/var/backups/proj2-api/20261227T173653Z-61424`, verificat abans de qualsevol mutació i de nou després. Inclou còpies SQLite en línia, configuració/credencials/certificats i checkpoints. Baseline privat per comparar clients, hashes, consum i fitxers sensibles; no s’han publicat dades ni empremtes de secrets. Evidència operativa privada a `/var/backups/proj2-api/window-policy-9457421/` (`apply.log`, `exit-status`, `verify.py`, `postflight.json`).

## Execució única i cronologia UTC

`deploy.sh --apply` invocat **una sola vegada**, des del worktree aprovat, a les 17:36:53 UTC. Procés desacoblat de la sessió SSH, log privat; no s’ha tornat a executar ni restaurat cap dada antiga.

| Punt | Hora UTC / resultat |
|---|---|
| Barrera i aturada API/Haraka | 17:37:03; ambdós aturats abans de canviar versions |
| Migració amb còpia privada | 17:37:07; esquema 1→2 |
| Comprovació coordinada | 17:37:08; plugins/runtime i SQLite amb els dos UID correctes |
| Arrencada Haraka i després API | 17:37:08; umask 0007 als dos |
| Salut API i validació renovacions | 17:37:10; serveis actius durant els dry-run |
| Final | 17:43:41; `complete/success`, exit 0 |
| Postflight de preservació | 17:44:12; totes les comprovacions superades |

Uns cinc segons entre aturada i arrencada dels processos, amb salut HTTP confirmada després de l’espera inicial de readiness. Una primera connexió curl a localhost encara no tenia listener; el retry previst va passar. Cap fallada funcional que requerís recuperació.

Certbot va introduir pauses aleatòries d’aproximadament 359 i 14 segons. Els dos dry-run, de `correu.laremesa.es` i `laremesa.es`, van passar sense deploy hooks ni substitució dels certificats de producció. No s’ha interromput Certbot ni repetit el desplegament per aquesta espera.

## Resultats comprovats al cloud

| Comprovació | Resultat i límit |
|---|---|
| Codi actiu | JS API, portal i plugins AUTH/política idèntics a l’arbre aprovat; runtime seleccionat per enllaç a la release nova |
| Runtime | Node 22.24.0, Haraka 3.4.4, node-gyp 13.2.0, tar 8.0.2 |
| SQLite | Esquema 2, `integrity_check=ok`, sense errors de claus foranes; journal DELETE |
| Preservació | Clients, configuració de quotes i hashes SMTP/API/intern idèntics al baseline; consum conservat i sense increment per les comprovacions |
| Secrets/certificats/DKIM | `.env`, certificats, claus i fitxers DKIM idèntics al baseline privat; cap credencial regenerada |
| Permisos | Directori DB 2770, DB 0660, grup `proj2-data`; API i Haraka umask 0007. WAL/SHM absents al cloud; creació/escriptura creuada ja provada només al runner Linux |
| Serveis | API, Haraka, nginx, Mailpit i certbot.timer actius/habilitats; ssh i ssh.socket actius, socket habilitat; barrera i `incomplete` absents |
| Mailpit i cua | Mateix procés i inode del DB, cap pèrdua de recomptes de taules respecte del backup; cua buida abans/després. No prova de lliurament de missatges en cua |
| SSH/original | Mateix procés SSH i accés independent conservat; checkout original sense canvis |
| HTTPS públic | Panell 200, HTTP 301, `/api/salut` 200 amb `estat:ok`; API key invàlida 401 sense tramesa |
| SMTP local real | STARTTLS amb CA/nom verificats; AUTH només després de TLS, credencial interna existent 235; MAIL del compte intern 550 i MAIL sense AUTH 550 |
| SMTP públic des de Windows | STARTTLS verificat amb Nodemailer/Node i CA/nom estrictes, sense AUTH/MAIL/RCPT/DATA; cap relaxació TLS |
| Desplegador | Snapshot verificat, estat final complet/correcte; cap recuperació ni restauració automàtica |

La sonda Python de MSYS/Windows no va poder construir la cadena amb el seu magatzem de confiança (`unable to get local issuer certificate`). No s’ha canviat cap certificat ni desactivat verificació: les sondes estrictes Node des de Windows i Python des del cloud van passar. Es registra com a limitació d’aquesta sonda, no com una comprovació TLS reeixida.

## Què queda separat o pendent

La CI del codi fusionat passa 19/19 Node i 5/5 Python en Ubuntu/Node 22 i 26, més l’assaig independent d’activació/recuperació, audits i nginx/systemd. A/B, concurrència, ús únic, quota compartida, suspensió/revocació i errors es van provar en local/runner amb SMTP real i descart; no s’han consumit quotes de clients del cloud per repetir-los. La igualtat del codi actiu i el postflight són evidència de desplegament, no una nova prova de lliurament extern.

**Pendent de prova manual per l’usuari:** acceptació d’un enviament vàlid complet panell→API→Haraka amb el token nou i recepció a una bústia controlada; SMTP AUTH d’un client final (no s’ha demanat ni canviat la seva contrasenya). DKIM/SPF/DMARC del missatge nou només es podran afirmar a partir de l’original rebut. No s’ha investigat Spam en aquesta finestra.

No s’han modificat SSH, tallafoc, DNS, credencials o contingut de certificats. No s’ha començat FASE 2: historial, contactes, grups, plantilles, enviaments múltiples i administració delegada continuen pendents, igual que els compromisos HTML/adjunts, supervisió i reconstrucció/restauració completa del host.

## Prova manual controlada

1. Obrir [el panell](https://laremesa.es/) i usar la clau API existent del client, sense compartir-la al xat ni en captures.
2. Posar una única bústia pròpia/controlada, assumpte identificable i text breu; enviar una sola vegada.
3. Anotar hora i resultat. «Acceptat» confirma acceptació SMTP, no recepció final; comprovar la bústia i conservar l’original si es vol verificar autenticació.
4. Si hi ha 503, no repetir automàticament: la reserva pot haver-se consumit i el resultat pot ser incert. Comunicar només estat/hora/error, sense secrets.
