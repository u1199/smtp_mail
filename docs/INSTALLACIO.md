# Instal·lació, configuració i desplegament

> FASE 1 del 27/12 encara no desplegada: cal activar conjuntament API, `auth_clients.js`, `client_policy.js` i esquema 2, assajar permisos d’escriptura de Haraka i recuperació en Linux aïllat. Els clients SMTP antics necessiten `authorized_from` explícit. El compte SMTP intern existent es conserva per AUTH diagnòstic; els missatges API usen una admissió efímera. [Condicions i reversió](decisions/10-politica-comuna-smtp-api.md). Cap `--apply` executat en aquesta fase.

## Entorn i preparació local

Node >=22.16 (provat amb 22.24.0 del cloud i 26.13.1 local), npm, OpenSSL i Bash per a les comprovacions de certificats. `node:sqlite` és experimental a Node 22. El desplegament cloud requereix Ubuntu/systemd amb Haraka ja operatiu a `/opt/proj2-lab/haraka`, SQLite a `/var/lib/proj2-haraka/clients.db` i certificat vàlid de `correu.laremesa.es`. El script substitueix l’antic desplegament destructiu: **no fa bootstrap SMTP ni elimina regles de tallafoc**. Una instal·lació des de zero encara requereix preparar aquest substrat i no està assajada.

```bash
cd app
npm ci --ignore-scripts
npx playwright install chromium
npm test
cd ..
bash -n deploy.sh
python3 -m unittest discover -s deploy/tests -v
bash deploy.sh --plan
```

Linux CI usa `npx playwright install --with-deps chromium`. Windows necessita Git Bash al camí estàndard o `BASH_PATH`. No executar el desplegament de producció sobre les dades de prova.

## Migració i clients

En cloud l’script invoca la migració amb backup root privat. Per assajar sobre una còpia controlada, configura `DB_PATH` a una ruta local i executa `node app/db.js`. La migració fa backup SQLite en línia, comprova integritat i aplica ALTER dins una transacció. La segona execució és un no-op. No hi ha `INSERT OR REPLACE`. No s’esborren clients ni relacions. La còpia automàtica per defecte és al subdirectori `backups` del DB; restringeix-lo a l’operador. El desplegament utilitza `/var/backups/proj2-api/<instant>/schema`.

El CLI és `base-haraka/plugins/alta_client.js`; s’executa des del checkout o de `/opt/proj2-api/current/`. La còpia antiga sota `/opt/proj2-lab/haraka/plugins/alta_client.js` no es desplega ni s’ha d’utilitzar perquè encara és l’eina històrica.

```bash
# Existents: autoritzar la bústia i emetre una clau nova només en un terminal privat.
sudo node /opt/proj2-api/current/base-haraka/plugins/alta_client.js sender CLIENT avisos@laremesa.es
sudo node /opt/proj2-api/current/base-haraka/plugins/alta_client.js rotate CLIENT
sudo node /opt/proj2-api/current/base-haraka/plugins/alta_client.js revoke CLIENT
sudo node /opt/proj2-api/current/base-haraka/plugins/alta_client.js suspend CLIENT
sudo node /opt/proj2-api/current/base-haraka/plugins/alta_client.js activate CLIENT
```

`create CLIENT REMITENT` requereix contrasenya SMTP de mínim 16 caràcters per stdin i imprimeix una única API key. `password CLIENT` canvia només la contrasenya, també per stdin. Executa aquestes operacions en terminal privat sense registre i amb entrada oculta, per exemple:

```bash
sudo -v
read -rs -p 'Contrasenya SMTP nova: ' smtp_password; printf '\n'
printf '%s' "$smtp_password" | sudo node /opt/proj2-api/current/base-haraka/plugins/alta_client.js create CLIENT avisos@laremesa.es
unset smtp_password
```

No passis secrets per arguments ni els enganxis a incidències, captures o transcripcions. `create` rebutja duplicats; `rotate` invalida la clau anterior sense canviar SMTP ni remitent; `revoke` revoca només API; `suspend` també impedeix noves autenticacions SMTP de client. Repetir `activate` no recupera una clau revocada. L’operador comprova control del remitent/DNS abans d’assignar-lo. El límit API es conserva a `clients.daily_limit`, enter positiu administrat localment per l’ISP, inicial 100.

## Configuració privada

`provision-internal.js` genera automàticament contrasenya de 48 bytes aleatoris i hash scrypt separat a `smtp_internal`. No imprimeix el secret. Crea `.env` exclusivament si no existeix; en una reexecució verifica coherència i preserva credencials. Una interrupció entre fitxer i INSERT atura la provisió següent; l’operador ha de reconciliar-los privadament, mai regenerar a cegues. Rotació interna: finestra de manteniment, aturar API, còpia privada, actualitzar fitxer i hash coordinadament, verificar SMTP i tornar a iniciar. No es proporciona una rotació automàtica que deixi els dos costats inconsistents.

| Variable | Valor/funció |
|---|---|
| `DB_PATH` | `/var/lib/proj2-haraka/clients.db` |
| `PORT` | `3000`; escolta fixada a `127.0.0.1` |
| `SMTP_HOST`, `SMTP_PORT` | `127.0.0.1`, `587` |
| `SMTP_SERVERNAME` | `correu.laremesa.es`, nom obligatori per verificar TLS |
| `SMTP_USER` | Identitat de servei interna, separada dels clients |
| `SMTP_PASSWORD` | Secret generat; mai versionat |

systemd carrega `/etc/proj2-api/.env`, directori 0700, fitxer root 0600. No cal `dotenv`. Per a desenvolupament exclusivament amb configuració privada de prova, Node permet `node --env-file=RUTA_PRIVADA app/server.js`. No activis `NODE_DEBUG`, logs de Nodemailer ni bolcats de l’entorn.

El directori de DB es gestiona des del desplegador (2770, grup `proj2-data`, fitxer 0660). Un drop-in d’Haraka afegeix el grup suplementari, buida `StateDirectory` i explicita `ReadWritePaths`: evita que l’antic `StateDirectoryMode=0700` restableixi els permisos i bloquegi l’API en reiniciar SMTP. El seu usuari/grup principal i la cua es conserven. Aquest canvi requereix el mateix únic reinici condicional que el plugin; les reexecucions sense canvis no reinicien SMTP.

## Finestra cloud (requereix aprovació explícita)

Abans del canvi: confirmar DNS A/AAAA dels dos noms, accés públic als ports 80/443, SSH de recuperació, espai lliure i revisió del commit. No crear AAAA si no hi ha IPv6 funcional. No cal enviar missatges per desplegar.

1. Obtenir la branca aprovada en un worktree separat de `/root/correu_smtp`, sense `reset --hard` ni substituir canvis del company. Fer `git fetch origin`, comprovar el commit remot i crear un worktree nou per a `feature/api-portal-cloud`; no canviar master del checkout original ni reutilitzar un directori brut.
2. Executar `sudo bash deploy.sh --check` i revisar `--plan`.
3. Executar `sudo bash deploy.sh --apply`. Verifica un snapshot privat abans de mutar runtime. **Instal·la el hook acotat d’Haraka abans dels paquets i de qualsevol invocació Certbot, inclosa `certonly`**. Instal·la nginx/Certbot si falten; crea usuari API i grup de dades; prepara release, compte intern, plugin AUTH i unitat. Reinicia Haraka només si canvia AUTH o el drop-in de permisos. Reinicia només l’API a cada release.
4. Publica HTTP-01 via webroot; reutilitza certificat web vàlid que cobreixi `laremesa.es` o n’emet un separat. Reconfigura amb `certbot reconfigure --webroot`, sense regenerar el certificat SMTP. El nou hook ja és actiu; comprova línia i canvis abans de reiniciar SMTP. Valida nginx abans de recarregar.
5. Executa dry-run de les dues línies sense `--run-deploy-hooks` i amb `--no-directory-hooks`, activa `certbot.timer`, verifica HTTPS local amb nom real i escoltes.
6. Des de Windows, verificar HTTPS públic i rebuig TCP directe a 3000/1025/8025; comprovar el panell al navegador. Si s’autoritza un enviament final, fer-ne un a una bústia controlada i registrar separadament acceptació SMTP i recepció.

No es modifiquen SPF/DKIM/DMARC, la cua, el magatzem de Mailpit ni les claus privades SMTP. No es canvien regles de xarxa: comprovar explícitament el tallafoc del proveïdor. El compte intern només pot fer AUTH per loopback. La publicació del portal permet peticions des d’Internet; la quota API no limita l’SMTP directe dels clients.

## Supervisió i recuperació

`GET /api/salut` comprova accés a l’esquema SQLite; és salut bàsica, no comprova cua, espai ni lliurament. Revisar `systemctl status proj2-api nginx proj2-haraka certbot.timer`, escoltes i resultat de renovació. No hi ha alertes ni plataforma de mètriques desplegada en aquest increment.

Els backups queden a `/var/backups/proj2-api/<instant>` (root 0700). `deploy/snapshot.py create RUTA_NOVA` crea còpies SQLite **en línia** de clients i Mailpit, i arxiva la configuració nginx, `/etc/letsencrypt` complet (certificats, claus i estat ACME), secrets API si existien, unitats/drop-in i configuració Haraka/DKIM/AUTH. Inclou permisos originals, estat enabled/active dels serveis i enllaç de release anterior. Manifest amb SHA-256, lectura de l’arxiu i `integrity_check` de cada còpia validats abans d’activar res. Fitxers 0600; no mostrar ni exportar-ne el contingut a GitHub.

La cua activa no es modifica ni s’atura: aquest snapshot no promet una còpia coherent en un instant de la cua SMTP. Mailpit sí que té còpia consistent del seu DB. Cal mantenir la cua original per a la recuperació d’aquest increment. Retenció, backup extern i recuperació del host complet continuen pendents.

Un checkpoint privat `state.json` registra cada fase abans de tocar-la. Errors, SIGINT i SIGTERM marquen la fase fallida; `/var/lib/proj2-deploy/incomplete` bloqueja nous `--apply` i fa fallar `--check` fins que l’operador hagi revisat i resolt l’estat. Això també cobreix una fallada de la verificació final. SIGKILL o pèrdua d’alimentació deixen el marcador i l’última fase registrada. Un error durant el backup, abans de canviar el runtime, no activa aquest marcador. Els enllaços temporals de release tenen noms únics per intent. **No es fa rollback automàtic de dades, secrets, certificats o serveis**: podria destruir canvis posteriors o restaurar `standalone` mentre nginx ocupa 80.

```bash
sudo python3 deploy/snapshot.py verify /var/backups/proj2-api/INSTANT
sudo python3 deploy/snapshot.py plan /var/backups/proj2-api/INSTANT
```

La primera ordre verifica el snapshot; la segona mostra fase i passos de recuperació sense aplicar-los. Abans d’extreure res, consultar el manifest i seleccionar només els fitxers afectats de `config.tar.gz`; no extreure tot `/etc` sobre una instal·lació viva. Després de recuperar i verificar serveis, l’operador pot retirar únicament el marcador `incomplete`, conservant el snapshot i el seu historial. Una reexecució no pot resoldre’l de manera implícita.

Recuperació amb una segona sessió SSH oberta: aturar `proj2-api`; recuperar l’enllaç `current` anterior i la unitat API des del backup si existien (o deixar l’API aturada a la primera instal·lació); restaurar el plugin AUTH anterior només si el canvi ha causat la incidència i reiniciar Haraka una vegada; restaurar els fitxers nginx afectats, retirar només els dos enllaços `proj2-*` nous si abans no existien, executar `nginx -t` abans de recarregar. Reconciliar renovació, webroot i hooks: **no restaurar l’antic hook incondicional ni `standalone` amb nginx ocupant 80**. No esborrar certificats emesos ni dades noves. Les columnes additives són compatibles amb el plugin antic: no cal restaurar SQLite per tornar a l’SMTP anterior. Cap ordre de recuperació forma part de `--check`.

Si cal restaurar DB per corrupció, aturar tots els escriptors (API i qualsevol alta administrativa; revisar accés SMTP), fer una còpia privada de l’estat actual, validar la integritat de la instantània i restaurar-la amb permisos `proj2-haraka:proj2-data` 0660; reconciliar compte intern i `.env` abans d’arrencar. Això pot perdre canvis posteriors: decisió expressa de l’operador. No substituir mai la cua ni el DB de Mailpit. Recuperació descrita però encara no assajada al cloud.
