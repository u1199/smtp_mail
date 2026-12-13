# smtp_mail — laboratori SMTP de PROJ2

`a3c1f87` és la referència de la demostració funcional. La branca `feature/lab-hardening` prepara una instal·lació separada d’Haraka i Mailpit, pendent de desplegar al servidor de la demo. L’objectiu és conservar el recorregut SMTP local i fer repetibles l’arrencada i el confinament.

## Verificació disponible

Prova local amb Node.js 22.24.0, Haraka 3.4.4 i Mailpit 1.34.1 en Windows: un missatge sintètic acceptat amb `250`, rebut i conservat en reiniciar Mailpit sobre el mateix fitxer SQLite. L’SMTP ha anunciat `SIZE 26214400`, amb AUTH i STARTTLS pendents. El desplegament complet, el confinament efectiu en Linux i la restauració de la bústia actual requereixen comprovacions al servidor. L’auditoria npm ha detectat avisos al paquet transitiu `tar` de la cadena d’eines de Haraka. Cal revisar-los abans de plantejar-ne un ús públic.

## Verificació a Linux del 13/12/2026

El servidor conserva a3c1f87. La còpia SQLite privada i una segona còpia temporal han superat integrity_check. Les set taules coincideixen amb la base en ús, amb dos missatges. Haraka ha respost 250 a EHLO i NOOP després de restringir els fitxers sensibles. Els ports de la demo escolten en totes les interfícies.

Des d’aquest checkout, com a propietari de la còpia i amb sudo interactiu, systemd, Python 3, iproute2, Haraka global 3.4.4 i Mailpit 1.34.1

```sh
bash deploy/check-isolated.sh "$HOME/impl001-backup/demo.db"
```

La unitat transitòria crea una xarxa privada i executa la prova sense privilegis. El mode --validate-copy exigeix només la interfície lo i cap ruta unicast. Obre una instantània autònoma en mode immutable, crea test.db dins del directori temporal privat i comprova les escoltes abans del missatge sintètic. Compara els identificadors abans i després del reinici del receptor temporal. No facis servir una base activa com a instantània. La prova admet una sola pàgina de missatges. El control de xarxa ha rebutjat la sessió ordinària. La prova aïllada ha passat amb dos missatges restaurats, DATA 250 i tres identificadors després del reinici temporal. El SHA-256 de la còpia original es manté.

## Preparació i tall de la demo

Amb la branca feature/impl001-validation, `sudo bash deploy.sh --prepare` ha creat els comptes i grups proj2-build, proj2-haraka i proj2-mailpit, l’aplicació a /opt/proj2-lab/haraka, la política a /etc/proj2-lab/firewall.nft i les tres unitats proj2 a /etc/systemd/system. S’han instal·lat 99 paquets locals. Les unitats estan inactives i nft només ha validat les regles. Per desfer la preparació abans del tall, comprova que les unitats estan inactives i els comptes sense processos. Retira només les tres unitats del projecte, els dos directoris nous i els comptes i grups creats, sense eliminar directoris personals. Conserva la còpia privada.

La primera preparació correspon a e40ae72. El canvi de scripts s’ha validat amb `--refresh-prepared`, que exigeix l’empremta anterior exacta, el SHA-256 agregat nou, les unitats inactives i la igualtat dels manifests, configuracions, unitats i política. Conserva el marcador original a .release.e40ae72. Aquesta transició és específica d’aquesta revisió i no autoritza actualitzacions arbitràries. El resum SHA-256 depèn dels finals de línia i de l’ordre d’expansió de deploy/* a Linux. Utilitza el paquet verificat.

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

Per al seguiment del 14/12, mostra els missatges i capçaleres que ja hi ha a Mailpit, i el resultat Swaks del 13/12. Mentre el confinament del servidor actual sigui pendent de confirmar, fes servir la transcripció i les captures com a evidència de l’enviament. La branca de treball es pot ensenyar separadament com a preparació tècnica.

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

### Migració de la instal·lació existent

El script s’atura si detecta les unitats antigues o ports ocupats. Fes la migració només després de validar-la en una instància aïllada i fora de la finestra de la demo.

1. Inventaria les unitats, els fitxers de configuració i els permisos. Guarda còpies restringides del checkout, les unitats, les configuracions efectives, la cua i els secrets necessaris per a la reversió en un directori d’administració amb permisos `0700`. La còpia Git només cobreix la configuració versionada.
2. Amb Mailpit en execució, identifica la base de dades real del procés, inventaria els identificadors i exporta els missatges en EML com a còpia addicional. Si és una base SQLite accessible, fes una còpia coherent amb l’ordre `.backup` de SQLite mentre el procés segueix viu. Comprova’n la integritat i obre la còpia en una instància aïllada amb ports diferents. Compara el recompte i els identificadors. Una còpia directa del fitxer mentre hi ha WAL actiu no garanteix consistència.
3. Si la base és temporal o no es pot verificar una còpia i una restauració, mantén el procés original i ajorna el tall. Si és recuperable, atura l’admissió de missatges i prepara una còpia final. Conserva la ubicació original i valida la nova ubicació amb el compte `proj2-mailpit` abans d’acceptar missatges. No traslladis ni reprodueixis la cua antiga sense inventari i reconciliació.
4. Si falla un bloc, atura les unitats noves, conserva les seves dades i restaura les unitats, els fitxers i l’execució originals des de la còpia verificada. Confirma la interfície via túnel i la presència dels missatges originals.

### Acceptació en Linux abans de donar el canvi per aplicat

Comprova la versió i l’usuari de cada procés, les escoltes, l’accés pel túnel i la denegació de connexions als ports del laboratori des d’un segon host autoritzat. Demostra la denegació de sortida IPv4/IPv6 amb receptors TCP controlats fora del bucle local, executant la connexió sota cadascun dels comptes de servei i comprovant els comptadors nft. Fes les comprovacions amb una ruta i un receptor prèviament confirmats. Després, executa:

```sh
swaks --server 127.0.0.1 --port 587 --from noreply@projecte.test \
  --to prova@destinacio.invalid --header 'Subject: PROJ2 - IMPL-001' \
  --body 'Prova SMTP local del laboratori.'
```

Desa la resposta final, els logs i el missatge rebut. Compara els identificadors abans i després de reiniciar només Mailpit. Executa el desplegament una segona vegada i torna a comparar-los. La persistència de missatges rebuts a Mailpit i la persistència de missatges pendents a la cua d’Haraka són comprovacions diferents.

Referències de configuració: [Mailpit 1.34.1](https://github.com/axllent/mailpit/releases/tag/v1.34.1), [opcions de Mailpit](https://mailpit.axllent.org/docs/configuration/runtime-options/) i [filtratge IP de systemd](https://www.freedesktop.org/software/systemd/man/latest/systemd.resource-control.html).
