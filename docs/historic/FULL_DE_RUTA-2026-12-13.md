> Document històric importat de PROJ2/docs el 26/12/2026. Per a l’estat executable actual, vegeu [FULL_DE_RUTA](../FULL_DE_RUTA.md). Les referències a materials exclosos es conserven com a text.

# Full de ruta — Servidor SMTP transaccional

**Estat a 13/12/2026.** Haraka exigeix STARTTLS abans d’acceptar missatges de prova per a Mailpit. Per al seguiment del 14/12, la fita demostrable és aquest recorregut local. El primer desplegament privat complet (T0) i l’MVP funcional (M1) continuen pendents.

## IMPL-002 · Desplegat i verificat el 13/12/2026

[feature/impl002-tls](https://github.com/u1199/smtp_mail/tree/feature/impl002-tls) parteix de 733a2ce. Codi c5f21de, documentació 2048688. Sense merge. Empremta agregada del paquet instal·lat `4df2a65066d96d102f90708771286e9a73e74d87fd5aac379bdb6d8eee0e8e57`.

El primer entorn aïllat no podia obrir 587. Amb CAP_NET_BIND_SERVICE i només la interfície lo, la prova temporal ha passat. S’ha fet una còpia SQLite amb integritat correcta, configuració i marcador a /opt/proj2-lab/impl002/backup. Després de la confirmació interactiva s’ha reiniciat només Haraka. Aplicació i revalidació amb codi 0. La còpia de l’intent inicial també queda privada al servidor.

El client ha verificat la CA de laboratori i el SAN correu.projecte.test. El certificat caduca el 13/03/2027 a les 17:56:07 UTC. TLS 1.2 explícit i TLS 1.3 negociat amb TLS_AES_256_GCM_SHA384. La CA desconeguda i el nom incorrecte han fallat com s’esperava. MAIL FROM en clar retorna 550. DATA 250 i recepció de `IMPL-002 STARTTLS ffbadd1c225ded0c` a Mailpit. El túnel ha confirmat els tres identificadors anteriors i el nou missatge. La segona execució ha conservat els quatre.

El xifrat cobreix el tram client → Haraka. El tram Haraka → Mailpit continua en SMTP local. Comptes, escoltes de bucle local, unitats, política i controls IPv4/IPv6 verificats. AUTH absent i SIZE 26214400. Sense correu extern. No s’ha forçat una reversió ni un reinici de la màquina, ni s’ha provat un client TLS 1.1.

Evidències IMPL-002 (referència històrica externa: `evidencies/2026-12-13-IMPL-002/README.md`)

## IMPL-001 · Migració completada i verificada el 13/12/2026

Haraka 3.4.4 i Mailpit 1.34.1 funcionen amb els comptes dedicats proj2-haraka i proj2-mailpit. Ambdues unitats estan habilitades i depenen de proj2-lab-firewall, activa com a unitat estàtica. Haraka escolta a 127.0.0.1:587. Mailpit rep a 127.0.0.1:1025 i publica la interfície a 127.0.0.1:8025. Les connexions directes als tres ports des de Windows han estat rebutjades. El túnel SSH existent retorna HTTP 200 i tres missatges, un dels quals és la prova IMPL-001 local.

El primer tall va detectar que Haraka encara no acceptava connexions. La reversió va recuperar els dos originals i es va verificar pel túnel. Després de substituir la comprovació immediata per una espera limitada amb salutació 220 i NOOP 250, la segona migració va acabar amb codi 0. La primera consulta HTTP va precedir l’arrencada de Mailpit i el reintent va funcionar.

Abans de la tramesa, ambdós receptors TCP de control eren accessibles des del servidor. Els dos comptes de servei van rebre rebuig IPv4 i IPv6 amb increment de comptadors nftables i cap connexió acceptada. Es va repetir la prova després del reinici de Mailpit i després de reexecutar deploy.sh. Els receptors utilitzen adreces locals diferents del bucle local. No s’ha enviat correu extern.

SMTP DATA 250. Els tres identificadors, inclosos els dos originals, s’han conservat després del reinici de Mailpit. SQLite integrity_check ha retornat ok. La reexecució del desplegament ha conservat també els PID. Les vuit empremtes de la còpia privada són vàlides. STARTTLS i AUTH no s’anuncien. SIZE continua a 26214400 bytes. Els avisos de Haraka per absència dels fitxers TLS corresponen a aquesta fase. No s’ha reiniciat el servidor ni s’ha assajat la persistència d’un missatge pendent a la cua d’Haraka.

Resultats finals i registres (referència històrica externa: `evidencies/2026-12-13-IMPL-001/README.md`) · [Branca del laboratori](https://github.com/u1199/smtp_mail/tree/feature/impl001-validation). El checkout de la demo inicial es conserva per a la reversió. No s’ha fet merge.

## Abast de les proves

P02 continua parcial amb STARTTLS verificat fins a Haraka i lliurament local a Mailpit. P17 té evidència per als dos comptes i els tres ports del laboratori. La resta de components del producte i les rutes externes no s’han avaluat. P03 continua pendent.

El registre de la prova, les captures i la matriu P01–P20 són al seguiment de proves (referència històrica externa: `decisions/05-mvp-fites-i-proves.md#evidències-i-resultats`). L’estat V01–V12 és a la revisió de validacions (referència històrica externa: `decisions/08-revisio-final-requisits-i-validacions.md#5-problemes-importants-i-pla-de-validació`).

## Tasques immediates pendents

1. **Validar l’arrencada completa en una finestra autoritzada.** L’habilitació systemd està verificada. Queden per assajar l’arrencada de l’equip i la instal·lació des de zero.
2. **Provar la cua d’Haraka.** Assajar separadament la persistència amb un missatge pendent (P15).
3. **Implementar els controls d’admissió.** Afegir autenticació SMTP. Rebutjar el relay anònim i validar les negatives de P03. Alinear el límit MIME actual de 25 MiB amb els 20 MiB aprovats a Q5 i provar la frontera (P08).
4. **Tancar el stack i reestimar T0 i M1.** Resoldre la selecció de motor, persistència i desplegament abans de fixar l’arquitectura d’integració. Les divergències i els acords vigents consten al registre de decisions (referència històrica externa: `decisions/03-decisions-i-alternatives.md#seguiment-tècnic-del-13122026`).

## Funcionalitats pendents del producte

Base de dades, API pròpia, portal sobre l’API, quotes compartides, gestió multiclient i aïllament, dominis i verificació DNS, polítiques d’adjunts, historial i tractament de rebots, monitoratge, còpies i restauració. La ruta pública, SPF/DKIM/DMARC i la recepció en bústies externes es provaran quan es compleixin les condicions de seguretat i infraestructura de P16.
