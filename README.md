# smtp_mail — laboratori SMTP de PROJ2

## IMPL-002 · STARTTLS a Haraka 3.4.4

La branca `feature/impl002-tls` parteix de `733a2ce`. El perfil de la branca actualitza exclusivament la instal·lació migrada. Les ordres de preparació i migració originals que apareixen més avall corresponen a aquell commit.

La configuració base es conserva per comparar-la amb IMPL-001. Durant la preparació, `tls/update.sh` activa `tls` i `require_tls` a la còpia de plugins, instal·la `tls/tls.ini` i genera una CA de laboratori i un certificat ECDSA amb SAN DNS `correu.projecte.test`. La clau de la CA és de root (0600) i la del servidor només la poden llegir root i el grup de Haraka (0640). Cal renovar el certificat abans del 13/03/2027. La confiança queda limitada al client de prova. El tram xifrat és client → Haraka. Haraka lliura a Mailpit per SMTP local al bucle intern. AUTH continua absent i SIZE val 26214400.

### Actualització amb autorització individual

Utilitza el directori `desplegat` de l’export verificat. Els finals de línia del paquet original de Windows afecten les empremtes. Una extracció de Git amb altres finals de línia pot fallar. No canviïs el marcador per forçar el desplegament.

```bash
sha=4df2a65066d96d102f90708771286e9a73e74d87fd5aac379bdb6d8eee0e8e57
sudo bash deploy.sh --stage-tls "$sha"
```

La primera fase comprova el marcador d’IMPL-001, manifests, configuracions, unitats, política, escoltes i confinament. Fa una còpia SQLite en línia, desa la configuració i el marcador i prova l’enviament en una xarxa privada amb Mailpit efímer. La preparació és única. Conserva `/opt/proj2-lab/impl002/backup` al servidor.

Només després de revisar la prova i autoritzar el tall, executa una vegada

```bash
sudo bash deploy.sh --apply-tls "$sha"
```

Revalida les empremtes i els tres identificadors, comprova la cua, atura només Haraka i activa el perfil. Si falla durant el tall, restaura plugins i marcador, retira els fitxers afegits i verifica la salut d’IMPL-001. No sobreescriu la bústia viva. Un missatge ja acceptat pot persistir. La revalidació repetible és `sudo bash deploy.sh`, sense reinici ni enviament.

### Demostració al servidor

```bash
cd ~/impl002-4df2a650
ca=/opt/proj2-lab/impl002/ca.crt
sudo python3 -IB tls/check.py "$ca"
sudo openssl s_client -starttls smtp -connect 127.0.0.1:587 -servername correu.projecte.test -verify_hostname correu.projecte.test -verify_return_error -CAfile "$ca" -brief </dev/null
```

Per afegir un missatge local, executa `sudo python3 -IB tls/check.py "$ca" --send`. Busca l’assumpte aleatori IMPL-002 STARTTLS a http://127.0.0.1:8025 pel túnel existent. El validador comprova la cadena, el SAN, el nom, el rebuig en clar i les negatives de confiança. Prova TLS 1.2 i la negociació normal, i compara els identificadors i assumptes de la primera pàgina de fins a 100 missatges.

## IMPL-001 · Migració completada i verificada el 13/12/2026

Haraka 3.4.4 i Mailpit 1.34.1 funcionen amb els comptes dedicats proj2-haraka i proj2-mailpit. Ambdues unitats estan habilitades i depenen de proj2-lab-firewall, activa com a unitat estàtica. Haraka escolta a 127.0.0.1:587. Mailpit rep a 127.0.0.1:1025 i publica la interfície a 127.0.0.1:8025. Les connexions directes als tres ports des de Windows han estat rebutjades. El túnel SSH existent retorna HTTP 200 i tres missatges, un dels quals és la prova IMPL-001 local.

El primer tall va detectar que Haraka encara no acceptava connexions. La reversió va recuperar els dos originals i es va verificar pel túnel. Després de substituir la comprovació immediata per una espera limitada amb salutació 220 i NOOP 250, la segona migració va acabar amb codi 0. La primera consulta HTTP va precedir l’arrencada de Mailpit i el reintent va funcionar.

Abans de la tramesa, ambdós receptors TCP de control eren accessibles des del servidor. Els dos comptes de servei van rebre rebuig IPv4 i IPv6 amb increment de comptadors nftables i cap connexió acceptada. Es va repetir la prova després del reinici de Mailpit i després de reexecutar deploy.sh. Els receptors utilitzen adreces locals diferents del bucle local. No s’ha enviat correu extern.

SMTP DATA 250. Els tres identificadors, inclosos els dos originals, s’han conservat després del reinici de Mailpit. SQLite integrity_check ha retornat ok. La reexecució del desplegament ha conservat també els PID. Les vuit empremtes de la còpia privada són vàlides. STARTTLS i AUTH no s’anuncien. SIZE continua a 26214400 bytes. Els avisos de Haraka per absència dels fitxers TLS corresponen a aquesta fase. No s’ha reiniciat el servidor ni s’ha assajat la persistència d’un missatge pendent a la cua d’Haraka.

## Operació

El directori de codi actiu és /opt/proj2-lab/haraka. El checkout original a3c1f87 es conserva per a recuperació. Per repetir el desplegament utilitza el paquet verificat de la branca feature/impl001-validation amb la mateixa ordenació de fitxers i finals de línia. La migració ja s’ha aplicat. Per comprovar o repetir aquesta instal·lació utilitza `sudo bash deploy.sh` sense arguments. La prova d’aïllament següent correspon a la còpia inicial amb dos missatges.

Des d’aquest checkout, com a propietari de la còpia i amb sudo interactiu, systemd, Python 3, iproute2, Haraka global 3.4.4 i Mailpit 1.34.1

```sh
bash deploy/check-isolated.sh "$HOME/impl001-backup/demo.db"
```

La unitat transitòria crea una xarxa privada i executa la prova sense privilegis. El mode --validate-copy exigeix només la interfície lo i cap ruta unicast. Obre una instantània autònoma en mode immutable, crea test.db dins del directori temporal privat i comprova les escoltes abans del missatge sintètic. Compara els identificadors abans i després del reinici del receptor temporal. No facis servir una base activa com a instantània. La prova admet una sola pàgina de missatges. El control de xarxa ha rebutjat la sessió ordinària. La prova aïllada ha passat amb dos missatges restaurats, DATA 250 i tres identificadors després del reinici temporal. El SHA-256 de la còpia original es manté.

## Preparació i tall de la demo

Amb la branca feature/impl001-validation, `sudo bash deploy.sh --prepare` ha creat els comptes i grups proj2-build, proj2-haraka i proj2-mailpit, l’aplicació a /opt/proj2-lab/haraka, la política a /etc/proj2-lab/firewall.nft i les tres unitats proj2 a /etc/systemd/system. S’han instal·lat 99 paquets locals. Durant la preparació les unitats es van mantenir inactives i nft només va validar les regles. Per desfer la preparació abans del tall, comprova que les unitats estan inactives i els comptes sense processos. Retira només les tres unitats del projecte, els dos directoris nous i els comptes i grups creats, sense eliminar directoris personals. Conserva la còpia privada.

La primera preparació correspon a e40ae72. El canvi de scripts s’ha validat amb `--refresh-prepared`, que exigeix l’empremta anterior exacta, el SHA-256 agregat nou, les unitats inactives i la igualtat dels manifests, configuracions, unitats i política. Els marcadors anteriors es conserven a .release.e40ae72 i .release.de233a1. Aquesta transició és específica d’aquesta revisió i no autoritza actualitzacions arbitràries. El resum SHA-256 depèn dels finals de línia i de l’ordre d’expansió de deploy/* a Linux. Utilitza el paquet verificat.

### Migració de la demo amb dos missatges

Des del directori revisat i amb autorització del tall, `sudo bash deploy.sh --migrate` exigeix la mateixa empremta, la còpia privada ~/impl001-backup/demo.db i el manifest rollback/SHA256SUMS. La primera execució espera el descriptor 4 del Mailpit manual. Verifica els serveis i la bústia, la integritat SQLite, les empremtes i la cua abans del tall. Després atura Haraka, suspèn Mailpit i repeteix la comparació abans de substituir-lo. Si la bústia ha canviat, avorta.

Abans d’enviar el missatge local de prova, deploy/check_egress.py obre receptors TCP efímers en adreces pròpies diferents del bucle local. Confirma la connexió de control IPv4 i IPv6. Per a cada compte exigeix rebuig explícit, cap connexió acceptada i augment del comptador corresponent. No es contacta amb servidors de correu externs. La prova comprova el filtre nft per UID, independentment de la política systemd. La persistència es comprova comparant els tres identificadors després de reiniciar Mailpit.

### Reversió

En cas de fallada durant el tall, el procés intenta recuperar Haraka i, si el procés anterior ja ha sortit, inicia proj2-recovery en bucle local sobre una còpia privada independent. Conserva les dades del nou intent a /var/lib/proj2-rollback.* i retira únicament la taula pròpia creada per la migració. El verificador comprova Haraka, SMTP de Mailpit, l’API i els dos identificadors originals sense enviar correu. El codi 1 després del missatge de recuperació verificada indica migració fallida amb demo recuperada. El codi 2 amb RECOVERY INCOMPLETE requereix revisió manual. No esborreu els arxius de reversió per forçar un reintent.

## Demostració de la instal·lació existent

Des d’una màquina amb accés SSH al servidor existent, obre un túnel amb el port local lliure que vulguis. En l’exemple, el navegador ha d’obrir `http://127.0.0.1:18025`.

```sh
ssh -N -o ExitOnForwardFailure=yes -L 127.0.0.1:18025:127.0.0.1:8025 USUARI@SERVIDOR
```

A la màquina Windows de la demo, el túnel ja existent apunta a http://127.0.0.1:8025. Mostra els dos missatges originals i el missatge sintètic local.

## Desplegament del perfil nou

Requisits de l’amfitrió:

- Linux amb systemd, nftables i suport per al filtre de sortida de la família `inet`; ports locals 587, 1025 i 8025 lliures. Utilitats `ss`, `flock`, `runuser`, `useradd`, `getent` i `curl`.
- Node.js 22.24.0 i npm 10.9.9 a `/usr/bin`; Mailpit 1.34.1 a `/usr/local/bin/mailpit`. Instal·la aquests prerequisits des dels seus canals oficials i comprova les sumes dels binaris. L’script en comprova les versions abans d’actuar i instal·la Haraka 3.4.4 i les seves dependències fixades amb `npm ci`.
- Checkout revisat i de confiança. Llegeix només fitxers versionats de configuració coneguts. No necessita `.env`; si el desplegament anterior el fa servir, conserva’l fora de qualsevol còpia pública, amb permisos `0600` i propietari autoritzat.

```sh
sudo ./deploy.sh
sudo systemctl status proj2-lab-firewall proj2-mailpit proj2-haraka --no-pager
sudo nft list table inet proj2_smtp_lab
sudo ss -ltn '( sport = :587 or sport = :1025 or sport = :8025 )'
```

Haraka i Mailpit escolten només a IPv4 de bucle local. L’absència d’escolta IPv6 és deliberada. El tallafoc de sortida aplica a tots dos comptes de servei i rebutja destinacions fora del bucle local tant en IPv4 com en IPv6. Les unitats systemd també apliquen una política IP de bucle local com a segona capa. El túnel SSH continua apuntant a `127.0.0.1:8025`. El filtre nft pertany a una taula pròpia. Després de qualsevol recàrrega del tallafoc de l’amfitrió, comprova que la taula continua instal·lada abans d’admetre trànsit de prova.

Els serveis executen codi de només lectura amb comptes dedicats. Les dades de Mailpit són a `/var/lib/proj2-mailpit/mailpit.db` i la cua d’Haraka a `/var/lib/proj2-haraka/queue`. Reexecutar la mateixa revisió comprova la configuració i conserva els directoris de dades. Si falla la preparació abans de generar `.release`, revisa els recursos parcials abans de repetir-la. Si falla la salutació en la primera arrencada, el script atura els serveis nous i conserva els fitxers i l’estat per al diagnòstic.

### Controls després del desplegament

Executa `sudo python3 -B deploy/check_egress.py` des del paquet revisat per repetir els controls de sortida. Comprova l’accés pel túnel i les escoltes. La prova de migració ja ha creat un missatge local. Cada tramesa addicional altera el recompte. L’avís npm històric sobre la dependència transitiva tar queda pendent de revisió abans d’un ús públic.

Referències de configuració: [Mailpit 1.34.1](https://github.com/axllent/mailpit/releases/tag/v1.34.1), [opcions de Mailpit](https://mailpit.axllent.org/docs/configuration/runtime-options/) i [filtratge IP de systemd](https://www.freedesktop.org/software/systemd/man/latest/systemd.resource-control.html).
