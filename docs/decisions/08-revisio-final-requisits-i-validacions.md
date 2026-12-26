> Document històric importat de PROJ2/docs el 26/12/2026. Per a l’estat executable actual, vegeu [FULL_DE_RUTA](../FULL_DE_RUTA.md). Les referències a materials exclosos es conserven com a text.

# Revisió crítica final, requisits i validacions pendents

> Actualització 26/12: aquesta revisió conserva els estats històrics. La cobertura actual contra el PDF rellegit és a [TANCAMENT_ACADEMIC](../TANCAMENT_ACADEMIC.md); prova real Gmail a Spam i diagnòstic a [LLIURABILITAT](../LLIURABILITAT.md).

**22/11/2026 · Revisió documental de tancament Q18.** Primera fase estratègica finalitzada. Cap prova del servei executada, cap infraestructura contractada ni capacitat demostrada. Aquesta revisió comprova coherència i cobertura del plantejament; no certifica un producte funcional o apte per comercialitzar.

## 1. Autoritat i resultat de la revisió

S’han contrastat els documents vigents 01–07, el model econòmic i la recerca històrica amb l’enunciat original (referència històrica externa: `../references/cmxsi_PROJ2_escenari_entregues_temes.pdf`), quatre pàgines extretes i inspeccionades visualment. SHA-256: `52d78af37044993998bfe0cb1620fc1cfb58b88405e49cf25cc142ee1d3525db`. El feedback de `xerrada.txt` i els aclariments/decisions explícits de l’usuari prevalen sobre propostes anteriors. Els consells de comunicació oral aportats s’han aplicat a l’ordre, densitat i separació entre diapositiva i notes.

**Resultat:** la proposta cobreix documentalment els requisits d’un servei ISP amb instal·lació, configuració i programació. La seva realització tècnica, seguretat, escalabilitat i rendibilitat continuen pendents de proves. No s’ha detectat cap decisió estratègica imprescindible que impedeixi presentar-la el 23/11. Els riscos importants són integració, abast/calendari, infraestructura pública, recursos i marge econòmic; es detallen aquí i a la diapositiva 7.

## 2. Contradiccions i ambigüitats corregides

| Troballa | Correcció final |
|---|---|
| Documents encara deien «pendent de ratificació» o demanaven continuar el grilling | Q18 registrada i fase tancada; no es plantegen noves preguntes |
| Recerca antiga recomanava Postal, API/web opcionals i desplegament el 23/11 | Avisos d’antecedent; decisions vigents prioritzen API/web pròpies, transport operat per ISP i presentació documental |
| «Contracte exacte» barrejava funcions aprovades i paràmetres proposats | Abast compromès separat de concrecions de laboratori; ratificar la proposta no aprova tots els detalls interns |
| Quota diària es descrivia com a substitució definitiva | Control compartit és requisit; bucket diari i 100/dia continuen com a proposta, sense quota comercial aprovada. 100/dia no cobreix 10.000/mes |
| Dovecot apareixia com una eina pendent d’afegir i Redis com una absència ja provada | Dovecot auth seleccionat condicionadament Q12; dependències i mòduls Rspamd sense Redis encara s’han de validar |
| Alta definida però baixa aparentment ajornada com a funció | Automatitzar baixa/suspensió i revocar accés és requisit docent; la política de cua/dades després de la baixa és una validació pendent |
| «Cost complet» podia confondre desenvolupament amb tota la inversió | Desenvolupament 5.400 €; afegint altes, inicial 5.550/6.150 €. Recuperació completa a 14 € amb 50: 23,54 mesos. Marge després d’imputació completa a 24 mesos: 5,06 €/mes |
| Perfils de servidor i volums es podien interpretar com a capacitat acreditada | Referències de pressupost, no dimensionament provat; mida mitjana, pics, cues, IOPS i filtres s’han de mesurar |
| Suport laboral podia confondre’s amb servei que s’atura fora d’horari | Objectiu de funcionament continu amb supervisió automatitzada; atenció humana laboral, sense intervenció immediata garantida ni SLA inicial |
| Registre de decisions tenia files separades per línies en blanc | Una única taula D01–D23, amb aprovacions i propostes diferenciades |

Les decisions històriques es conserven com a antecedent, sense presentar-les com a alternatives vigents seleccionades. Les notes de recerca 09–10 són evidència actual de preus/càlcul, sense acreditar execució del servei.

## 3. Cobertura dels requisits del professor

Els identificadors E provenen de la matriu de recerca, no del professor. La font autoritativa és el PDF i el feedback posterior. «Cobert en disseny» no significa «implementat».

| Requisit i font | Resposta del projecte | Desenvolupament i evidència futura | Diapositiva |
|---|---|---|---|
| Valor afegit ISP, infraestructura i dependències, p.1 (E01) | Servei addicional als abonats; motor propi operat a VM ISP hipotètica; Azure només com a laboratori possible | Inventari i prova IP/PTR/DNS/25; no pressupostar infraestructura gratuïta | 1, 3 |
| Prestacions/límits i possible model de tarifes, p.1 (E02–E03) | SMTP/API/web, límits de contingut, suport i model econòmic amb inversió/recurrents/equilibri | Mesurar costos, consum, suport i demanda abans de tarifes | 2, 6, 7 |
| Creixement sense feina proporcional, p.1 (E04) | Provisió automàtica i autogestió posterior | Dues altes repetibles sense editar Postfix ni fer SQL manual; temps de suport mesurat | 4, 5 |
| Instal·lació i integració de programari existent, p.2 (E05–E06) | Linux, Docker/Compose, Postfix, Dovecot auth, Rspamd, PostgreSQL i Caddy; Mailpit de laboratori | Versions mantingudes, inventari de llicències i desplegament reproduïble | 3, 4 |
| Configuració, p.2 (E05) | SMTP/TLS/auth, xarxes, DNS i DKIM, persistència, límits i polítiques | Configuració efectiva i proves positives/negatives | 4 |
| Programació, p.2 i feedback (E05) | FastAPI, portal sobre la mateixa API, gestió de clients/dominis/credencials/consum/historial, integració i automatització | Codi propi, flux HTTP reproduïble i proves d’autorització | 4, 5 |
| Altes, baixes i configuració automatitzades, p.2 (E07) | Operacions ISP del cicle de vida, sense edició manual per client | Repetibilitat, revocació i tractament de cua/dades segons política | 4, 5 |
| Administració delegada i seguretat/aïllament, p.2 (E08–E09) | Portal client i funcions ISP separades; domini verificat i límits comuns | Proves A/B, TLS, secrets, administrador restringit i absència de relay anònim | 2, 4, 7 |
| Supervisió, incidències, recuperació i manteniment, p.2 (E10–E12) | Monitoratge/alertes, còpia i restauració previstes; actualitzacions/desplegament repetibles | Alerta provocada, actualització assajada i restore aïllat sense reenviaments antics | 4, 7 |
| SMTP i API, p.4 tema 6 (E13–E14) | Dos canals cap al mateix transport amb control coherent | Enviament per tots dos canals, mateixa identitat/quotes i cua | 2, 3, 5 |
| SPF/DKIM/DMARC, p.4 (E15) | Verificació DNS i autenticació d’enviament; DKIM alineat en la proposta de retorn ISP | DNS públic i capçaleres verificades al receptor; un TXT publicat no basta | 4, 5, 7 |
| Claus API, quotes i seguiment, p.4 (E16–E18) | Credencials revocables, ús agregat per client i cronologia | Quota concurrent SMTP/API, consulta aïllada, error temporal, rebot i estat incert | 2, 4, 5 |
| Seguiment 23/11, p.3 + aclariment explícit posterior (E19) | Recerca, eines, arquitectura, funcionament, costos i límits; sense demo obligatòria | Aquest paquet documental i exposició oral | 1–7 |
| Seguiment 14/12, oral 14/01 i informe 21/01, p.3 (E20–E22) | Informar del progrés real i replanificar segons proves | MVP complet el 14/12 és ambició pròpia sense viabilitat temporal acreditada, no exigència literal del PDF | 7 |

## 4. Separació de compromisos, ampliacions i hipòtesis

| Categoria | Contingut | Què no podem afirmar |
|---|---|---|
| Funcionalitats compromeses com a disseny | SMTP/API/web pròpies sobre transport reutilitzat; dominis/DNS; credencials; quotes comunes; historial; alta autoritzada i provisió automàtica; administració delegada/aïllament; baixa/configuració automatitzades; supervisió i recuperació | Que existeixen, funcionen o superen proves |
| Polítiques de producte aprovades | Text/HTML, adjunts, 20 MiB MIME i 10 adjunts inicials configurables, catàleg permès i controls Q7–Q10; suport laboral i operació contínua com a objectiu; inversió inicial ISP | Absència de malware, disponibilitat contractual o retorn assegurat |
| Stack seleccionat sota condició | Postfix, Dovecot auth, Rspamd, FastAPI, PostgreSQL, HTML/CSS/JS, Caddy, Compose; Mailpit només laboratori | Compatibilitat completa provada, recursos suficients o necessitat immutable de totes les peces |
| Ampliacions futures, sense compromís d’MVP | ClamAV, alta totalment autònoma, documents amb contrasenya; webhooks, informes DMARC, retorn personalitzat, IP dedicada, alta disponibilitat i facturació automàtica | Que s’implementaran dins de les fites inicials |
| Concrecions tècniques pendents | Un destinatari, bucket diari, mecanisme Lua/HTTP i correlació, biblioteques, retenció, llindars de cua, ports addicionals i versions | Que Q18 les ha aprovat automàticament |
| Hipòtesis econòmiques i de capacitat | 10/50 clients, 10.000 enviaments per client, 30 €/h, 180 h de desenvolupament, suport 10 min/client, perfils VM, mida mitjana, preus propis hipotètics i recuperació | Demanda, capacitat, tarifa pròpia, estalvi o rendibilitat demostrats |
| Dades documentals contrastades | Requisits del PDF, documentació de les interfícies, preus públics consultats amb data i càlculs reproduïbles | Que una documentació externa substitueix una prova local |

## 5. Problemes importants i pla de validació

La darrera columna recull l’estat a 13/12/2026. Els criteris originals es mantenen com a referència.

| ID / prioritat | Problema o limitació | Com es validarà i conseqüència si falla | Estat a 13/12 |
|---|---|---|---|
| V01 · Crítica abans d’exposició | La política comuna i l’autenticació Postfix/Dovecot/Rspamd/FastAPI són una integració pròpia encara incerta. L’API de política i la BD poden impedir noves admissions dels dos canals | Prototip privat: SMTP/API, remitent aliè, revocació, concurrència, caiguda/timeout i inexistència de rutes alternatives. Sense permís per defecte. Reconsiderar peces segons Q12 si és desproporcionat | Oberta. SMTP local provat amb Haraka. TLS, AUTH i política comuna SMTP/API pendents. |
| V02 · Alta per calendari | Abast ampli: API/web, SMTP, adjunts, parsers, DNS, quotes, esdeveniments i operació. El rang antic 116–180 h era anterior a HTML/adjunts; 180 h és només hipòtesi econòmica | Reestimar tasques i dedicació després d’un assaig d’integració; no prometre tot l’MVP el 14/12 ni retallar seguretat per arribar-hi | Oberta. Prototip SMTP disponible per al 14/12. T0, M1 i estimació pendents de revisar. |
| V03 · Crítica per Internet | Azure Students no es pressuposta apte per TCP/25 públic; servidor ISP no inventariat. IP nova/compartida implica reputació i abús comuns | Preflight de la VM real, A/PTR/EHLO, 25 entrant/sortint, condicions d’ús i prova a receptor propi. Si no passa, mantenir laboratori; cap equivalència Mailpit/Internet | Oberta. Laboratori físic inventariat. Ruta pública sense acreditar i confinament de sortida pendent (P16/P17). |
| V04 · Alta | Emmagatzematge, pics i processament d’adjunts poden dominar cost i disponibilitat. DOCX/XLSX són contenidors; mida externa petita no acota descompressió o temps de parser | Limitar espai/admissió i recursos d’anàlisi, provar fitxers malformats i concurrència sense executar documents. No donar una política de macros per detector exhaustiu ni antivirus | Oberta. Recursos del laboratori inventariats. Límit MIME de 25 MiB discrepant de Q5. Cua, càrrega i adjunts pendents. |
| V05 · Crítica abans de servei real | Un client pot perjudicar la reputació compartida; les quotes de laboratori no defineixen un producte comercial | Validar alta controlada, dominis, límits per client/canals, alertes i suspensió; política clara de retorns. Reestimar volum i suport abans de comprometre plans | Oberta. Dominis, quotes, suspensió i controls per client pendents. |
| V06 · Alta | Resultat SMTP incert i reintents del productor poden duplicar correu; idempotència pública ajornada | Diferenciar acceptació local/remota/rebot, provar resposta perduda i reconciliació, mostrar estat incert; mai prometre exactament un lliurament ni lectura | Oberta. Un cas positiu correlacionat. Resposta perduda, reintents i reconciliació pendents. |
| V07 · Crítica abans de dades reals | Volum persistent o còpia existent no són recuperació provada; restaurar spool antic pot reenviar correu | Restore aïllat amb cua, BD, claus i traces coordinades; recuperar sense egress fins reconciliar. RPO/RTO i política de retenció són objectius a mesurar | Oberta. Persistència de cua, còpia coordinada i restauració pendents. |
| V08 · Alta | Baixa, revocació i supressió de dades no són la mateixa operació; correu ja acceptat pot estar en trànsit | Automatitzar baixa d’accés i definir conservació/tractament de pendents, logs i còpies. No esborrar dades/cua sense política ni presentar revocació com a retirada de correu lliurat | Oberta. Baixa, revocació i retenció pendents. |
| V09 · Alta | Seguretat del portal/administració, secrets SMTP interns i claus DKIM: el risc va més enllà de l’adjunt | Aïllament A/B, sessions/CSRF, permisos d’operador, accés de gestió restringit, secrets fora de logs/repositori i revocació. Revisió de dades/contractes abans de clients reals; no afirmar compliment jurídic per disseny | Oberta. Accés d’operació per SSH/Tailscale comunicat. Haraka com a root i seguretat de portal, secrets i aïllament pendents. |
| V10 · Alta per negoci | Marge fràgil i cap demanda demostrada. A 14 € i 50 clients, després de tota la imputació a 24 mesos només 5,06 €/mes al model; qualsevol desviació pot eliminar-lo | Mesurar temps, recursos i costos corporatius; contrastar interès i disposició a pagar. Revisar caixa i retorn amb creixement gradual, baixes i incidències; sense assumir escala garantida | Oberta. Sense mesures noves de costos, suport o demanda. |
| V11 · Alta per operació | Monitoratge/alerta no garanteix resposta ni recuperació fora d’horari, especialment si falla tota la VM | Provar detecció d’avaria total amb observació fora del domini de fallada i recepció d’alerta; documentar intervenció laboral i automatismes segurs. Pressupostar recursos externs si cal; sense guàrdia implícita | Oberta. Monitoratge, alertes externes i resposta a fallades pendents. |
| V12 · Mitjana abans de desplegar | Versions, imatges, dependències Rspamd, llicències i TLS no fixats ni integrats | Seleccionar versions mantingudes, dependències necessàries i configuració real, validar actualització i còpies; no afegir Redis o altres eines sense demostrar necessitat | Oberta. Versions del prototip inventariades. TLS, fixació de versions, automatització de Mailpit i assaig d’actualització pendents. |

V01/V03/V05/V07/V09 són condicions abans d’exposició o dades reals; V02 afecta el compromís de calendari. P02 queda parcialment superada. P03 i P17 continuen sense acreditar. Els resultats i els casos pendents de P01–P20 es detallen al [seguiment de proves](05-mvp-fites-i-proves.md#matriu-dacceptació).

## 6. Dictamen per al 23/11

La fase documental es pot tancar amb una presentació defensable. No cal prendre més decisions secundàries ni desplegar un servei per cobrir aquesta fita. Cal explicar expressament que el projecte és una proposta amb potencial i hipòtesis traçables, amb viabilitat encara pendent de validació.

Els problemes importants no s’oculten: integració comuna, esforç/calendari, infraestructura/reputació, recuperació i marge econòmic. Cap es resol només aprovant un document. Primer pas futur: laboratori privat per reduir aquests riscos abans d’ampliar interfície o exposar el servei.

Fonts tècniques de contrast: [Azure SMTP](https://learn.microsoft.com/en-us/troubleshoot/azure/virtual-network/troubleshoot-outbound-smtp-connectivity), [Rspamd DKIM](https://docs.rspamd.com/modules/dkim_signing/), [DMARC RFC 9989](https://www.rfc-editor.org/rfc/rfc9989.html), i referències de [arquitectura](02-arquitectura-i-stack.md), [riscos](04-riscos-limitacions-i-costos.md) i model econòmic (referència històrica externa: `../research/10-model-economic-i-comparacio-brevo.md`). Fonts dels requisits: PDF local p.1–4 i aclariment docent comunicat per l’usuari.
