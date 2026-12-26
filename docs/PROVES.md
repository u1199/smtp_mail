# Proves de l’increment API/portal · 26/12/2026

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

La prova de panell usa transport injectable en memòria; la prova SMTP recorre HTTP → API → Nodemailer → `smtp-server` amb TLS i AUTH. Això no equival a un enviament complet portal → Haraka cloud → Gmail. La prova del plugin comprova el seu verificador, no tota la integració d’`auth_base` d’Haraka. No s’han reproduït les proves històriques de lliurabilitat.

`bash -n deploy.sh`, helper de certificat i hook de renovació: sintaxi validada. `bash deploy.sh --plan`: sortida revisada sense efectes. No hi ha WSL ni Docker operatius en aquest Windows; no s’ha simulat localment una instal·lació completa de paquets/systemd.

**CI Linux verificada:** [execució 51982027406](https://github.com/u1199/smtp_mail/actions/runs/51982027406), commit `8989263`, Ubuntu 24.04, Node 22.24.0 i 26: dues matrius superades. Inclou 11/11 proves en cada versió, audit, sintaxi/pla, `nginx -t` amb certificat efímer i `systemd-analyze verify`. Smoke test addicional: unitat real `proj2-api` amb usuari dedicat, `.env` root 0600 carregat per systemd i il·legible directament pel compte de servei, salut HTTP i escriptura de reserva SQLite amb permisos de grup. El receptor SMTP és absent en aquest smoke test i retorna 503 esperat després de reservar; dependència Haraka substituïda per una unitat inert. Cap connexió de correu externa.

La primera CI havia passat proves i nginx però fallava perquè setup-node no proporciona `/usr/bin/node`. L’entorn efímer del runner crea l’enllaç necessari; el camí real `/usr/bin/node` ja existeix al cloud. No s’ha modificat el camí del servei per adaptar-lo al runner. La prova no executa `deploy.sh --apply` complet ni acredita renovació ACME o funcionament amb Haraka real.

## Ajust de seguretat del desplegador (26/12)

La nova regressió reprodueix l’ordre incorrecte (hook després de `certonly`) i passa després de moure la instal·lació del hook abans de totes les invocacions Certbot i paquets. `python3 -m unittest discover -s deploy/tests -v`: 4 proves locals superades. Comproven ordre, snapshots SQLite consistents, detecció de corrupció/còpia incompleta i registre de fase/marcador davant error i SIGTERM. Les 11 proves d’API/portal continuen superades. Les dades de fixture no són dades del cloud. CI incorpora aquestes comprovacions. La recuperació no restaura dades vives automàticament.

## Pendent abans de donar per desplegat

- Aplicar la migració i el compte intern a dades cloud després de backup i aprovació.
- Integració API → Haraka real, STARTTLS i AUTH amb el certificat existent.
- Arrencada efectiva i confinament systemd, lectura de DB/journals, persistència després d’un reinici.
- HTTPS públic de `laremesa.es`, cadena/noms i política nginx en execució.
- `certbot reconfigure` i `renew --dry-run` per certificat SMTP i web; comprovar hooks i timer sense reiniciar Haraka en dry-run.
- Prova des d’Internet que 3000/1025/8025 estan tancats, incloent IPv6 si hi ha AAAA.
- Un enviament autoritzat des del panell a bústia controlada; anotar acceptació SMTP separadament de recepció.
- Restauració real, retenció, còpia externa i revisió de dependències històriques de Haraka (fora d’aquest increment).

## Procedència documental

Importats només Markdown de decisions 01–05 i 08, glossari i full de ruta anterior des de `PROJ2/docs/` i `PROJ2/GLOSSARY.md`. No s’inclouen exports, captures, PDF acadèmics, zip antic, secrets ni materials de presentació. Enllaços a material exclòs passen a referències textuals perquè no aparentin ser fitxers versionats. Els acords es mantenen com a documentació històrica; l’evolució nova consta a la decisió 09.
