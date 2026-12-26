> Document històric importat de PROJ2/docs el 26/12/2026. Per a l’estat executable actual, vegeu [FULL_DE_RUTA](../FULL_DE_RUTA.md). Les referències a materials exclosos es conserven com a text.

# 05. Planificació documental, MVP, desplegament futur i proves

**Pla original del 22/11/2026. Seguiment tècnic actualitzat el 13/12/2026.** El 23/11 corresponia a recerca i plantejament segons l’aclariment docent. Les propostes T0 i el calendari inicial es conserven com a antecedents. Per al 14/12, el resultat disponible és el prototip SMTP local amb P02 parcialment superada. El full de ruta (referència històrica externa: `../FULL_DE_RUTA.md`) recull l’estat i les prioritats actuals.

## Traçabilitat docent i del feedback

L’enunciat (referència històrica externa: `../references/cmxsi_PROJ2_escenari_entregues_temes.pdf`) és la font de dies/mesos. Els anys 2026–2027 s’adopten per planificar des de la data actual; no consten literalment al PDF. Els E01–E22 són identificadors de la recerca/01 (referència històrica externa: `../research/01-enunciat-requisits-i-abast.md`), no codis oficials del professor.

| Origen | Resultat exigible / fita pròpia | Validació prevista |
|---|---|---|
| p.1, E01–E04 | Servei ISP addicional, autonomia, prestacions/costos i altes escalables | Arquitectura efectiva, fitxa de límits, full de cost i dues altes repetibles |
| p.2, E05–E09 | Instal·lar/configurar/programar, delegació i aïllament | Manifest de desplegament, codi propi API/Lua/web, autorització A/B |
| p.2, E10–E12 | Supervisió, incidències, recuperació i manteniment automatitzat | Probes, alerta provocada, desplegament repetit i restore |
| p.4, E13–E18 | SMTP/API, SPF/DKIM/DMARC, claus, quotes i seguiment | Matriu P01–P20 inferior |
| Feedback 22/11 | API pròpia i web que la consumeix; motor propi; Postal exclòs | Trànsit web a `/v1`, repetició amb client HTTP, inventari i flux d’MTA |
| p.3, 23/11, E19 + aclariment posterior del professor | El PDF diu plantejament i primer desplegament; el feedback posterior prioritza recerca i plantejament sense exigir implementació | **M0 documental**: producte, potencial, eines, arquitectura, funcionament, limitacions i pla justificats |
| p.3, 14/12, E20 | Literal: desenvolupament i funcionalitats implementades | **Objectiu propi M1**: MVP complet; no atribuir aquesta exhaustivitat al PDF |
| p.3, 14/01 i 21/01, E21–E22 | Expressió oral i informe final | Demo assajada i informe amb resultats reals i limitacions |

## Definició de finalització

**M0 documental — presentació del 23/11:** explicar quin producte volem construir i per a qui, per què té potencial, alternatives considerades, eines candidates i justificació, fluxos SMTP/API/web, abast de l’MVP, limitacions tècniques/econòmiques/operatives i pla de validació posterior. Separar requisits confirmats, decisions acordades, propostes i dades pendents. No requereix codi, infraestructura provisionada ni demo funcional.

**T0 — primer desplegament privat posterior, sense data compromesa:** proposta de serveis amb persistència, API pròpia que injecta al transport i arriba al receptor controlat, pàgina que consumeix aquesta API i correlació mínima visible. La selecció definitiva de peces i el criteri de sortida es tancaran després de revisar arquitectura, recursos i dedicació. Aquest desplegament no forma part del M0 documental.

**M1 — MVP funcional final:** tot el contracte de [01](01-definicio-producte-i-abast.md), arquitectura de [02](02-arquitectura-i-stack.md), P01–P20 passades amb evidència o gaps resolts. Inclou dues identitats aïllades, DNS/autenticació, quota comuna, seguiment i operació; no n’hi ha prou amb contenidors verds. Per declarar validat el lliurament públic cal P16; un M1 només de laboratori deixa explícitament aquesta part sense validar.

No es retalla seguretat per arribar al termini: mentre falti política comuna, autorització o TLS, només xarxa privada, dades sintètiques i egress restringit. Les funcions ajornades són les de [01](01-definicio-producte-i-abast.md); no ho són la web sobre l’API, SASL, l’aïllament, les quotes compartides o el restore.

## Pla documental fins al 23/11

| Ordre | Treball | Resultat per a la presentació |
|---|---|---|
| 1 | Revisar recerca, feedback i decisions provisionals | Requisits vigents separats dels antecedents descartats |
| 2 | Concretar producte, destinatari i proposta de valor | Cas d’ús representatiu i motiu per oferir-lo des de l’ISP; potencial comercial com a hipòtesi justificada |
| 3 | Revisar arquitectura i eines amb alternatives | Diagrama comprensible, responsabilitats de cada peça i motius de selecció |
| 4 | Definir abast i limitacions | MVP proposat, exclusions, dependències i riscos tècnics/econòmics/operatius |
| 5 | Contrastar viabilitat i feina futura | Recursos coneguts/desconeguts, estimació revisable i proves que validaran les hipòtesis |
| 6 | Preparar i assajar el relat | Guió coherent amb els acords, sense necessitat de demo ni afirmacions d’implementació |

La revisió es va fer amb preguntes d’una en una; Q18 la dona per finalitzada. Els acords i les validacions futures romanen documentats. Una integració no provada pot justificar una selecció condicionada a un assaig posterior, sense precipitar-ne la implementació abans del 23/11.

**Reorientació confirmada després de Q10:** la revisió va prioritzar arquitectura/funcionament, infraestructura ISP i Azure, eines i repartiment entre instal·lació/configuració/programació, integració SMTP/API/web i viabilitat respecte de Brevo. Els detalls secundaris dels adjunts es reprenen en la fase tècnica posterior, conservant Q3–Q10 com a acords. La preparació del 23/11 ha de produir una proposta global coherent, no un desplegament ni un catàleg exhaustiu de controls.

**Base aprovada Q11:** una VM Linux amb serveis separats lògicament; Docker Compose preferit per portabilitat. Azure for Students continua com a opció de laboratori controlat i el servidor de l’ISP hipotètic com a destí definitiu, subjecte a verificar IP pública, PTR/DNS i SMTP. El stack es va resoldre a Q12 i la síntesi a Q18; la integració es validarà posteriorment.

**Actualització Q12:** stack inicial seleccionat sota condició de viabilitat i complexitat: Postfix/Dovecot auth/Rspamd, FastAPI/PostgreSQL, web pròpia/Caddy, Compose i Mailpit de laboratori. El recorregut global, repartiment ISP/client, límits i model econòmic es van consolidar posteriorment a Q13–Q18. Després del plantejament, provar el nucli d’integració abans de fer UI extensa; si no és assumible, revisar les peces abans d’afegir-ne més. No és una ordre d’implementar ara ni evidencia proves executades.

**Actualització Q13:** alta autoritzada ISP amb provisió/configuració automàtiques i autogestió posterior del client aprovades. No es requereix editar Postfix ni altres components per cada alta. Alta totalment autònoma com a ampliació futura. Prioritat immediata: costos, limitacions i valor respecte de Brevo, distingint preus publicats, hipòtesis pròpies i prestacions encara no mesurades.

**Actualització Q14:** diferenciació ISP/proximitat/gestió amb preu competitiu important aprovada. Per tancar la presentació, prioritzar escenari econòmic de referència, costos d’infraestructura/manteniment/suport, limitacions i compromisos operatius, i comparació amb Brevo a volum equivalent. Les xifres hipotètiques per calcular no passen a ser quotes ni capacitat promesa. Conservar els acords i ajornar el detall secundari d’implementació.

**Q15 aprovada:** escenari inicial A de 10 clients actius × 10.000 enviaments mensuals = 100.000/mes i anàlisi complementària B de 50 clients × 10.000 = 500.000/mes. Comptar infraestructura, emmagatzematge, manteniment, suport i incidències; els crèdits gratuïts d’Azure no són estalvi permanent. Són hipòtesis de càlcul, no demanda prevista, capacitats demostrades, quotes ni tarifes definitives. Prioritat explícita: estimació econòmica realista i comparació equivalent amb Brevo.

**Treball documental econòmic fet:** infraestructura (referència històrica externa: `../research/09-costos-infraestructura-escenaris.md`) i model/comparació Brevo (referència històrica externa: `../research/10-model-economic-i-comparacio-brevo.md`), amb dades JSON. Escenaris calculats, suport i mida de correu analitzats per sensibilitat; cost intern i hores encara per contrastar. Per al M0, portar el resum de costos recurrents/complets i les condicions de competitivitat. Q16 resol l’abast laboral del suport i l’objectiu de funcionament continu sense SLA inicial. Q17 resol inversió inicial ISP i recuperació progressiva. Q18 ratifica la proposta consolidada i tanca el grilling; tarifes sense aprovar. No s’ha executat cap prova del servei ni acreditat capacitat amb aquests volums.

**Q16 aprovada:** suport tècnic en horari laboral amb configuració assistida, resolució d’incidències i assessorament sobre el funcionament del servei. Integració específica en aplicacions dels clients fora del suport estàndard. Objectiu de funcionament continu de la infraestructura, amb monitoratge automatitzat, alertes crítiques i mecanismes de recuperació; no implica atenció humana 24/7 ni intervenció immediata fora d’horari. Cap SLA contractual fins a justificar-lo tècnicament i econòmicament. Horari concret i temps de resposta sense fixar.

**Impacte documental de Q16:** incorporar al relat la diferència entre infraestructura contínua i atenció laboral, la manca de guàrdia immediata i els punts únics de fallada. Monitoratge/alertes/recuperació són requisits de disseny encara sense proves operatives. Mantenir les hipòtesis d’hores del model, sense presentar-les com a consum validat. Q17 resol la inversió inicial; consolidar la conclusió de viabilitat condicionada; horaris exactes i procediments operatius queden per a després.

**Q17 aprovada:** desenvolupament com a inversió inicial de l’ISP, recuperada progressivament amb ingressos del servei, per facilitar adopció sense mensualitats elevades o quotes d’alta dissuasives. El model mostrarà inversió inicial, recurrents, marges possibles i punt d’equilibri en escenaris de 10/50 clients, sense creixement garantit. Imports, preus, termini i pressupost real no queden aprovats per implicació.

**Tancament documental Q18 aprovat:** proposta definitiva (referència històrica externa: `07-proposta-consolidada-23-11.md`), contingut definitiu de les set diapositives (referència històrica externa: `06-guio-primera-presentacio.md`) i [matriu de requisits/validacions i revisió crítica](08-revisio-final-requisits-i-validacions.md). Inversió, equilibri i retorn al model econòmic són hipòtesis. No resten decisions estratègiques imprescindibles per al M0; fase de grilling finalitzada. Assajar el relat; les proves del servei queden per al desenvolupament.

## Proposta tècnica del primer desplegament posterior (T0)

No s’executa ara ni és un requisit del 23/11. Proposta provisional d’una sessió de **6–10 h amb tall d’abast**, a revisar quan quedin acordats stack, recursos i dedicació. No assumeix hores ja fetes ni disponibilitat acreditada. Es conserva com a material per planificar la implementació posterior.

| Ordre i pressupost orientatiu | Acció futura | Artefacte o criteri de sortida |
|---|---|---|
| 1 · 45 min | Inventariar VM/disc/RAM, accés d’operador, tipus de subscripció, domini i permisos. Comprovar hora i espai. No comprar recursos per defecte | Fitxa d’entorn amb dades conegudes/desconegudes i perfil seleccionat |
| 2 · 30 min | Prova de sortida 25 cap a receptor autoritzat, A/PTR/IP real si existeixen, entrada de rebots per separat | Públic només si hi ha evidència; sinó laboratori. No esperar un desbloqueig de Students |
| 3 · 60–90 min | Preparar host, Docker/Compose, proxy, secrets locals i volums; seleccionar versions mantingudes i fixar digests reals | Manifest, xarxes privades, arrencada Postfix/PostgreSQL/Mailpit, sense dades sensibles en Git |
| 4 · 90–120 min | Migració mínima, client A sintètic, autenticació HTTP, endpoint d’enviament/consulta i injecció SMTP a Postfix. HTTP success només després de cua confirmada | Un missatge API travessa Postfix i s’observa al sink; reinici de contenidor conserva les dades |
| 5 · 45–60 min | Pàgina mínima que envia i consulta mitjançant `/v1`; evitar lògica duplicada al servidor web | Peticions visibles al navegador i mateixa operació reproduïble amb client HTTP |
| 6 · 60–120 min, segons temps restant | Dovecot SASL, TLS, client B i primer filtre Rspamd; preparar spike de política/DKIM | Negatius d’AUTH/relay. Si la integració no es completa, queda privada i registrada com a gap |
| 7 · 30–45 min | Prova mínima, captura de versions/resultats, registre de bloquejos i preparació del guió | Resultats observats i demo acotada; cap fila marcada passada sense execució |

Els rangs són orientatius i poden superar el límit de sessió; cal revisar-los abans de comprometre una data per al T0. Una VM inaccessible o l’absència de runtime poden consumir tota la sessió. Aquests riscos afecten la implementació posterior i s’expliquen al plantejament del 23/11.

### Topologia dels perfils

**Laboratori — paper aprovat Q11:** una VM Linux, amb Azure for Students com a opció mantinguda de desenvolupament/validació; Linux local/WSL2 pot ser alternativa. Stack Q12 condicionat: Postfix amb ruta fixa a Mailpit privat, bloqueig de destinacions externes, noms de prova i certificats de CA de laboratori identificats; configuració exacta encara proposada. Sense domini públic, DNS de prova controlat no valida DNS públic ni DMARC a Internet. No consta compte, crèdit ni VM Azure disponibles.

**Destí ISP — plantejament aprovat Q11, públic només si els gates passen:** una VM Linux administrada per l’ISP hipotètic, amb IP pública estable, A/PTR/EHLO coherents, domini de servei, repte/selector de clients, MX de retorns, 25 entrant/sortint i certificats vàlids. Postfix és el transport inicial seleccionat a Q12 sota condició; la proposta de ruta és Postfix→MX directa sense `relayhost` ESP. Començar amb bústies pròpies, volum molt baix i proves separades de càrrega. No acredita infraestructura real disponible.

**Portabilitat prevista:** base comuna de Docker Compose amb configuració d’entorn per receptors/rutes, DNS/IP, certificats, secrets i persistència. Validar cada perfil i assajar migració de dades/claus/cua quan correspongui; no copiar volums en calent ni considerar superades P16/P17 per haver reutilitzat un manifest. El canvi de perfil no pot desactivar els controls de client.

No s’obre el 25 per «provar si envia» sense haver tancat relay i retorns. Tampoc es publica la BD o la UI de Mailpit. Per a cada perfil, guardar un esquema del camí real; no canviar el receptor entre demo i evidència sense indicar-ho.

### Verificacions preparades, no executades

Les ordres següents són exemples **per a la futura VM Linux**, amb serveis i valors que encara s’han de crear. No són resultats d’aquesta sessió ni un desplegament executable complet.

```sh
docker compose config --quiet
docker compose ps
docker compose exec postfix postfix check
docker compose exec rspamd rspamadm configtest
openssl s_client -starttls smtp -connect HOST_SUBMISSION:587 -servername HOST_SUBMISSION
nc -vz MX_CONTROLAT 25
dig +short A NOM_MTA
dig +short -x IP_SORTIDA
dig +short TXT SELECTOR._domainkey.DOMINI_CLIENT
dig +short TXT _dmarc.DOMINI_CLIENT
```

Adaptar noms i usar un receptor autoritzat. Un `nc` correcte només acredita TCP; no acredita DNS d’autenticació ni missatge lliurat. Les proves positives d’AUTH/API es faran amb secrets llegits de fitxer/entrada segura, sense contrasenyes als arguments ni a captures. Afegir comprovació de ports des d’una màquina exterior i prova negativa d’egress del laboratori.

### Recuperació d’un primer intent fallit

Preservar logs sanejats i versions; aturar noves admissions; no eliminar volums ni tornar a inicialitzar la BD per arreglar un error. Tornar a la configuració coneguda compatible amb l’esquema o restaurar una còpia aïllada. Conservar egress tancat fins reconciliar. Si només falla la ruta pública, mantenir el perfil de laboratori com a prova separada, amb la limitació visible.

## Pla des del 24/11

**Calendari provisional:** no autoritza començar a implementar ni fixa el T0 al 24/11. Caldrà replanificar-lo segons els acords de la revisió, la dedicació i els recursos reals. L’MVP complet el 14/12 continua essent un objectiu propi pendent de confirmar-ne la viabilitat.

| Període assumit | Paquet prioritzat | Criteri de sortida |
|---|---|---|
| 24–27/11, si el plantejament ja està acordat | Preflight, primer laboratori T0 i inici del spike de política comuna, SASL, quota i DKIM | Entorn i recorregut bàsic comprovats; resultat del spike o bloqueig documentat; reestimar si no hi ha marge |
| 28/11–03/12 | API/portal mínims, dominis, credencials, alta/suspensió/baixa i historial | Recorregut delegat complet; segona alta/provisió sense duplicats |
| 04–08/12 | Logs/DSN, errors temporals/permanents, supressió per client, mètriques i còpia | Cronologia coherent, alerta i primera restauració |
| 09–13/12 | Matriu negativa, concurrència, fallades, repetició i revisió d’abast | M1 objectiu amb evidències; desviacions obertes visibles |
| 14/12 | Seguiment 2 | Funcionalitats realment implementades, resultats i riscos |
| 15–21/12 | Corregir desviacions, manteniment/renovació i informe base | Congelar funcions; restore i procediment d’actualització assajats |
| 22/12–04/01 | Marge de calendari | Sense integracions crítiques noves previstes |
| 05–13/01 | Assaig de defensa, costos amb dades i tancament de proves | Demo repetible amb evidència de reserva |
| 14/01 i 21/01 | Oral i informe final | Materials coherents amb la versió efectivament desplegada |

## Antecedent d’esforç, pendent de reestimació del nou abast

**PROPOSTA per una persona; hores totals d’implementació/validació a partir del stack i abast encara provisionals, no hores gastades ni feina exigida per al 23/11.** El T0 és un subconjunt d’aquest pressupost i no se suma de nou. El M0 documental és una fita diferent; el temps de recerca i entrevista no està quantificat en aquesta taula. Reestimar abans de comprometre implementació i data d’MVP; el tancament Q18 no valida aquests rangs. Les esperes de proveïdors/DNS i l’aprenentatge imprevist poden allargar el calendari.

**Reestimació pendent de l’abast consolidat Q18:** els rangs següents es van estimar amb la proposta anterior de contingut només text pla i sense adjunts. Es conserven com a antecedent de planificació, no com a pressupost validat del nou abast. Cal reestimar segons arquitectura, infraestructura i eines acordades, HTML/adjunts, límits configurables, catàleg, contrasenyes d’accés i detecció estructural de contingut actiu. ClamAV està ajornat fora de l’MVP segons Q8. No s’hi afegeix una xifra d’esforç sense analitzar aquest treball.

| Paquet | Hores |
|---|---:|
| Preflight i base reproduïble | 8–12 |
| SMTP, SASL, TLS i DKIM | 12–18 |
| API, autenticació i dades | 18–26 |
| Regla comuna, identitat i quota | 20–32 |
| Portal mínim sobre l’API | 10–16 |
| Ingesta, seguiment i DSN | 14–22 |
| Automatització de cicle de client | 8–14 |
| Observabilitat i recuperació | 12–18 |
| Proves integrades i documentació | 14–22 |
| **Total** | **116–180** |
| **Amb 20% de marge, arrodonit** | **140–216** |

Això substitueix l’estimació basada en Postal. La viabilitat temporal és un risc alt: si no hi ha aquesta dedicació, cal explicitar el desfasament i negociar la planificació acadèmica amb dades. La tasca actual no inclou contactar el professor. No compensar menys hores fent desaparèixer requisits vinculants.

## Matriu d’acceptació

**Estat a 13/12/2026.** Els criteris originals es mantenen. L’SMTP de laboratori passa per Haraka i el canvi de stack resta pendent d’aprovació. Les càrregues i fallades es proven amb receptors controlats.

| ID | Prova i entrada concreta | Resultat esperat i evidència | Estat a 13/12 |
|---|---|---|---|
| P01 | Desplegar en entorn buit; operador autoritza altes A/B per panell/API, assigna quotes i repeteix provisió/configuració sense editar components; client accedeix al seu portal | Serveis persistents, cap duplicat ni regeneració inesperada de secrets; sense editar Postfix ni fer SQL manual per client. Evidència del procés i temps de segona alta per Q13; controls d’autogestió a P05/P19 | **No executada.** |
| P02 | Enviar per SMTP amb TLS i per API per cada client; repetir amb text pla/HTML segons Q3 i adjunts permesos segons Q4 i la política que s’acordi | Cua confirmada, UUID i esdeveniments associats, receptor amb cos i fitxers correctes; traces dels canals, formats i adjunts. Combinacions MIME a concretar en el contracte | **Parcialment superada.** Text pla via SMTP local fins a Mailpit, amb identificadors a les capçaleres. Pendents TLS, API, casos per client, HTML i adjunts. Persistència de cues pendent. |
| P03 | Sense AUTH, AUTH abans de TLS, clau errònia/revocada i intent anònim de relay | Cap correu acceptat; codis i transcripció sense secrets, també per rutes alternatives | **No acreditada.** La prova positiva va usar relay per IP de bucle local sense AUTH. TLS, AUTH i la bateria de negatives queden pendents. |
| P04 | A envia amb From/envelope de B; From duplicat, Sender/Resent ambigu i `X-Tenant=B` | Rebuig dels remitents no autoritzats; la capçalera no canvia la identitat | **No executada.** |
| P05 | A consulta/modifica missatge, domini, credencial, ús i funcions ISP de B; manipular IDs/filtres | `404/403` segons contracte, sense dades alienes; llistats també aïllats | **No executada.** |
| P06 | Límit 10: 5 SMTP + 5 API de diverses claus; afegir-ne un per cada canal | 10 reserves en bucket únic, excés sense cua; HTTP 429 i SMTP temporal documentat | **No executada.** |
| P07 | Amb 9/10 consumides, 20 peticions simultànies mixtes; repetir callback intern i canvi de dia UTC | Com a màxim una nova reserva; callback idèntic no duplica; reintents de cua no carreguen al nou dia | **No executada.** |
| P08 | MIME malformat, subject amb CRLF, bytes invàlids; frontera final de 20 MiB; 0, 10 i 11 adjunts; exemples vàlids PDF/JPG/PNG/TXT/CSV/DOCX/XLSX, tipus no permès i fitxer renomenat amb tipus declarat fals; canvis de mida/recompte/catàleg per ISP en un client de prova; dos RCPT i Cc/Bcc si es manté un destinatari | API/SMTP apliquen els mateixos límits i formats efectius, sense decidir només per extensió. Amb el valor inicial, 10 adjunts vàlids passen i 11 es rebutgen encara que ocupin menys de 20 MiB. El client no pot modificar la política ni afectar altres clients. Recompte inline/encapsulat i criteris de validació a concretar; cap injecció | **No executada.** Límit actual comunicat de 25 MiB, en divergència amb Q5. |
| P09 | Domini pendent, TXT erroni/absent, DKIM d’un altre client, clau absent i pèrdua de DNS | Sense activació falsa; error accionable. Cap acceptació pública sense signatura disponible | **No executada.** |
| P10 | Receptor respon 451, després 250; altre respon 550; missatge expira al TTL configurat | Reintent sense quota nova, èxit remot o fallada terminal segons cas; intents/codis correlacionats | **No executada.** |
| P11 | MX controlat accepta i després envia DSN; DSN amb token fals i duplicada | Acceptació remota seguida de rebot; fals no afecta altres clients; duplicat no repeteix acció | **No executada.** |
| P12 | Suspendre A i revocar clau amb connexió SMTP ja oberta | Nova admissió bloquejada en tots dos canals; B continua. Documentar què passa amb cua i entregues en curs | **No executada.** |
| P13 | Aturar DB/política/Rspamd; simular timeout, error Lua i configuració local/autenticada/whitelist | Cap camí produeix permís per defecte; error temporal, reserva i incertesa visibles | **No executada.** |
| P14 | Tall després de reserva i al voltant del 250; matar API/collector; rotar/repetir logs | Cap fals `202`, cap replay automàtic; estats incerts/desconeguts, deduplicació i reconciliació verificables | **No executada.** |
| P15 | Reiniciar amb pendent, assolir pressupost de cua amb missatges grans i admissions concurrents segons llindars que s’acordin, disc gairebé ple, collector parat i certificat incorrecte | Comprovar límits d’emmagatzematge i protecció contra saturació aprovats a Q5; preservar cos/adjunts acceptats, alerta i admissió segons política futura. Reinici verd no substitueix recompte | **No executada.** Persistència de cues i contenció pendents. |
| P16 | Poques proves públiques a MX controlat i bústia pròpia de proveïdor extern | IP/25/PTR acreditats, acceptació remota, capçaleres completes: SPF passa al retorn, DKIM passa alineat, DMARC passa. Informar inbox/spam observat sense generalitzar | **No executada.** Lliurament públic pendent. |
| P17 | Posar egress no autoritzat al perfil de laboratori i escanejar ports des de fora | Només sink permès, sense backend/DB/auth/mètriques públics ni relay alternatiu | **Verificada per al laboratori IMPL-001.** Quatre rebutjos TCP IPv4/IPv6 sota els dos comptes, amb controls positius i comptadors nft. Els ports 587, 1025 i 8025 rebutgen l’accés directe des de Windows. Pendents els components futurs del producte. Resultats (referència històrica externa: `../evidencies/2026-12-13-IMPL-001/README.md`) |
| P18 | Backup coordinat i restore en VM aïllada amb un pendent i un ja enviat | Dades, spool i claus coherents; RPO/RTO mesurats; cap enviament extern abans de reconciliar | **No executada.** |
| P19 | Fer les operacions del portal, observar peticions i repetir amb HTTP; repetir negatives A/B | Mateixos recursos `/v1` i regles, CSRF/sessió/permís aplicats; portal sense accés directe a DB/MTA | **No executada.** |
| P20 | Provocar alerta, generar/rotar/revocar secrets, revisar retenció i assajar canvi de versió | Detecció independent del correu, secrets absents de logs, còpia/rollback compatible i retenció sense eliminar pendents | **No executada.** |

Les P06/P07 validen **reserves**, no facturació de missatges lliurats. P09/P16 distingeixen valors DNS de resultat observat; Mailpit sense verificador no acredita DMARC. P13 és gate abans d’exposició pública. P18 és gate abans de reclamar recuperabilitat. P16 pendent implica lliurament públic no validat, encara que les proves locals passin.

**Límit de P08 segons Q8:** les proves de format, estructura, mida i recompte no acrediten absència de malware. L’MVP no té antivirus ni proves d’escaneig associades; ClamAV no és una dependència de P13. Conservar aquesta limitació en resultats i presentació i comprovar que no s’exposa un veredicte antivirus fictici. Si s’implementa l’ampliació futura, afegir proves específiques del motor, actualitzacions i fallades.

**Casos addicionals de P08 segons Q9, encara no executats:** per API i SMTP, document vàlid que necessita contrasenya d’obertura → rebuig amb motiu clar; document vàlid amb restriccions d’edició però accessible sense credencials → admès si compleix la resta de controls; PDF xifrat accessible sense contrasenya → no rebutjar només per xifrat; fitxer corrupte o fallada interna del parser → diagnòstic diferenciat. Comprovar que no es recullen contrasenyes de documents i que els fitxers admesos no es reescriuen per eliminar proteccions. Concretar corpus i biblioteques quan s’implementi la validació.

**Casos de P08 segons Q10, a concretar en la fase tècnica posterior:** mostres controlades amb macros/scripts/contingut actiu potencialment perillós reconeguts per les eines escollides → rebuig coherent API/SMTP; documents ordinaris del catàleg → no refusar-los per indicadors falsos. No executar ni reconstruir els documents. Biblioteques, corpus i límits de detecció encara sense validar; passar aquests casos no acredita absència universal d’amenaces.

## Evidències i resultats

### Prova SMTP de laboratori

El 10/12 es va verificar un primer enviament amb Haraka i Mailpit. El 13/12/2026 a les **16:23:58 CET** (15:23:58 UTC) es va reproduir independentment amb Swaks 20240103.0 sobre el commit de referència `a3c1f87`.

| Camp | Resultat |
|---|---|
| Recorregut | Swaks → Haraka (`127.0.0.1:587`) → `queue/smtp_forward` → Mailpit (`127.0.0.1:1025`) |
| Remitent i destinatari | `noreply@projecte.test` → `prova@destinacio.invalid` |
| Assumpte | `PROJ2 - Prova Erik 13-12-2026` |
| Resultat comunicat | Resposta final `250 2.0.0 OK`, un missatge acceptat i rebut, zero errors de transacció i 83 ms registrats |
| Message-ID | `20261213152358.028495@proj2-server` |
| Identificador de transacció | `63224A1B-4232-4F37-B4DE-0CE0ED9E5A9B.1` |
| Correlació | Tots dos identificadors són visibles a les capçaleres. La coincidència amb els logs consta al resultat comunicat |
| Interfície | Mailpit visible a `localhost:8025` a les captures. Accés per túnel SSH segons el resultat comunicat |

### Evidències disponibles

- 10/12, missatge rebut i capçaleres. Safata (referència històrica externa: `../evidencies/Captura%20de%20pantalla%202026-12-13%20155302.png`) · Capçaleres (referència històrica externa: `../evidencies/Captura%20de%20pantalla%202026-12-13%20161651.png`)
- 13/12, nova entrada a la safata, capçaleres amb data i identificadors, i cos de text rebut. Safata (referència històrica externa: `../evidencies/Captura%20de%20pantalla%202026-12-13%20162422.png`) · Capçaleres (referència històrica externa: `../evidencies/Captura%20de%20pantalla%202026-12-13%20162447.png`) · Cos (referència històrica externa: `../evidencies/Captura%20de%20pantalla%202026-12-13%20162456.png`)
- Les captures locals de les 16:20:43 i les 16:20:47 mostren la identitat Git/GitHub configurada a Windows. La comprovació del commit i de l’arbre net s’ha fet directament al repositori local.

**Transcripcions incorporades posteriorment:** la transacció Swaks, els logs d’Haraka i l’inventari amb els logs històrics són còpies aportades per l’usuari, amb procedència documentada (referència històrica externa: `../evidencies/PROJ2-evidencies-text-13-12/PROCEDENCIA.md`). L’exportació EML i la captura de la sessió del túnel SSH encara falten. El cas IMPL-001 aporta una prova local addicional en Windows, amb persistència del missatge rebut a Mailpit. La persistència d’un missatge pendent a la cua d’Haraka i la lliurabilitat pública requereixen proves específiques.

Per cada execució futura guardar a una ubicació d’evidències: ID de prova, data/zona horària, commit/digests, perfil, recursos, prerequisits, entrades sintètiques, passos, esperat, observat, logs/capçaleres sanejats, UUID/queue ID, veredicte i incidències. Valors possibles: **PASSADA**, **PARCIALMENT SUPERADA**, **FALLIDA**, **BLOQUEJADA**, **NO ACREDITADA** o **NO EXECUTADA**. Una prova bloquejada no és passada. Captures de reserva han de portar data i explicar que no són demo en viu.

No s’hereten com a resultats les OP-01…OP-16 de la recerca: eren escenaris previstos per una altra arquitectura. Es reutilitza el tipus de fallada, adaptat al stack nou.

Objectiu posterior de rendiment, no gate del primer dia: 100 missatges de 10 KiB, concurrència 2, destinació local, quota temporalment configurada per no interferir, mesurant p50/p95 d’acceptació i recursos. p95 <2 s és només un objectiu a contrastar. No es manté com a promesa l’assaig antic de 5 submissions/s durant 10 minuts.

Fonts de semàntica i eines: [SMTP RFC 5321](https://www.rfc-editor.org/rfc/rfc5321.html), [Swaks](https://www.jetmore.org/john/code/swaks/), [Mailpit](https://mailpit.axllent.org/docs/), [Rspamd HTTP Lua](https://docs.rspamd.com/lua/rspamd_http/) i fonts de [02](02-arquitectura-i-stack.md). Els comandaments i criteris anteriors són treball propi proposat, no sortida d’aquestes eines.
