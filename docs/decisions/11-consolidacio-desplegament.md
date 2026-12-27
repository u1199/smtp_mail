# Consolidació del desplegament · 27/12/2026

FASE 1B de la PR #5, a petició de l’usuari després de la revisió del coordinador. Manté el stack i els acords històrics; no implementa FASE 2. Canvis preparats per revisió/aprovació, encara no aplicats al cloud.

> Actualització posterior: l’usuari ha validat FASES 1/1B i autoritzat fusió/desplegament. Aplicat `9457421` el 27/12 amb èxit i preservació verificada; [evidència cloud](../DESPLEGAMENT_POLITICA_2026-12-27.md). Les mencions següents a «encara no aplicat» descriuen la preparació anterior. Cap canvi dels acords històrics ni inici de FASE 2.

## Barrera i ordre d’activació

El desplegador anterior migrava amb l’API/SMTP antics actius i reiniciava Haraka abans de l’API. 1B instal·la una condició persistent `ConditionPathExists=!/var/lib/proj2-deploy/admission-blocked` als dos serveis. La condició s’avalua al gestor systemd, que pot llegir el directori privat 0700; un `test ! -e` executat com a UID de servei dins d’aquest directori no seria un bloqueig fiable.

Amb la barrera posada, s’aturen API i Haraka, comprovant KillMode=control-group, estat aturat i MainPID=0. Això tanca sessions autenticades antigues abans de modificar esquema, permisos o versions. La release conté API, còpia de plugins i runtime SMTP instal·lat amb lockfile i sense scripts de lifecycle. El runtime anterior es conserva a `node_modules.pre-INSTANT`; un enllaç selecciona el nou. Configuració SMTP, TLS/DKIM, cua, `.env`, dades de clients i Mailpit es preserven.

Abans d’obrir: esquema 2, igualtat de les dues còpies AUTH/política, versions exactes de runtime i accés SQLite amb els dos UID. Després s’obre la barrera i s’inicia Haraka, seguit de l’API. Qualsevol error posterior al tancament torna a posar la barrera i atura tots dos; `incomplete` impedeix reexecució cega. El marcador i els drop-ins no són temporals de `/run` i continuen bloquejant un nou intent d’arrencada.

La recuperació preferida avança amb codi coherent i **manté la DB actual i les reserves**, incloses les creades abans de detectar la fallada. No restaura automàticament snapshots de dades ni reactiva el plugin antic que permetia saltar-se la política. Vegeu [procediment](../INSTALLACIO.md). Aturar Haraka també interromp temporalment el processament de la cua; no n’esborra els fitxers. No s’ha assajat aquesta interrupció amb missatges reals al cloud.

## SQLite i comptes existents

Es conserven `proj2-api`, `proj2-haraka` i grup `proj2-data`. Directori 2770; DB i WAL/SHM existents 0660; Haraka adopta umask 0007 igual que l’API. L’umask 0077 anterior no era adequat per compartir fitxers auxiliars nous. Cua i secrets TLS/DKIM mantenen els seus permisos específics.

La sonda de preactivació fixa també umask 0007: `runuser` hereta la umask 0077 del desplegador, no la configuració de la unitat. El runner arrenca igualment amb umask 0077 i prova amb els dos UID reals, tant l’obertura de transaccions com la creació de WAL/SHM per cadascun i escriptura de l’altre sense reparar permisos pel mig. Al cloud només s’han comprovat modes i accés, sense escriptura; WAL/SHM no hi existien i el journal era DELETE. No s’han creat comptes al cloud ni modificat SSH.

## Dependència tar: abast i correcció compatible

Cadena observada al lockfile i al cloud: Haraka 3.4.4 → node-gyp 13.1.0 → tar 7.5.24. L’audit reportava severitat alta, amb diversos avisos de parsing/extracció. Les vulnerabilitats requereixen que una aplicació lliuri un arxiu a tar; vegeu l’[avís de memòria](https://github.com/advisories/GHSA-9239-v992-p74f). No s’ha identificat un camí des de l’SMTP/API actual a tar: Haraka no importa node-gyp/tar al codi SMTP inspeccionat, i la dependència s’utilitza per instal·lar capçaleres de compilació. El risc instal·lat és real en operacions de manteniment que usin node-gyp; no s’equipara a una explotació SMTP demostrada.

Una substitució aïllada de tar 8 trencava el consumidor streaming de node-gyp 13.1; la regressió l’ha detectat i s’ha descartat. S’ha adoptat l’actualització oficial [node-gyp 13.2.0](https://github.com/nodejs/node-gyp/releases/tag/v13.2.0), que adapta aquesta API, amb [tar 8.0.2](https://github.com/isaacs/node-tar/releases/tag/v8.0.2), fixades per override/lockfile sense canviar Haraka. Només canvien aquestes dues versions i s’eliminen dependències que tar 8 ja no necessita. El desplegador prepara el runtime nou, no només els plugins, perquè el cloud rebi la correcció.

Audits API i SMTP sense avisos; proves SMTP i extracció sintètica per fitxer/stream. En Linux també s’executa `node-gyp install --tarball` amb arxiu local, sense descarregar capçaleres externes. Això comprova instal·lació de capçaleres, no la compilació de tots els possibles addons natius. Runtimes validats: Node 22.24.0 i 26; no fer servir versions inferiors no compatibles amb les dependències.

## Política: invariants conservats

La cursa de dos AUTH reeixits per al mateix token produeix una única admissió RCPT i un únic consum. La reserva API i la creació del token són una transacció; el consum a Haraka no incrementa quota. El compte intern antic no pot fer MAIL. Errors després del COMMIT o resultats SMTP incerts **retenen** quota; abans del COMMIT es desfà tota l’operació. No hi ha reintents automàtics ni garantia d’idempotència d’enviaments.

El preflight atura l’actualització si hi ha clients actius sense remitent explícit o col·lisió amb `proj2-admission`. No altera clients: cal revisar-los privadament i validar un remitent o acordar-ne la suspensió. La lectura del cloud no n’ha trobat cap.

[Evidències locals, Linux i cloud](../PROVES_FASE1.md). Pendent exclusivament la revisió/fusió i aprovació d’una finestra de desplegament; no es declara desplegat ni s’autoritza cap correu extern.
