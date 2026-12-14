import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { Client, GatewayIntentBits, EmbedBuilder, REST, Routes, SlashCommandBuilder, Events } from 'discord.js';

const required=['DISCORD_TOKEN','CLIENT_ID','GUILD_ID','CALLS_CHANNEL_ID'];
for(const key of required) if(!process.env[key]) throw new Error('Variable manquante : '+key);
const clean=(v,n=1000)=>String(v??'').trim().slice(0,n);
const dbPath=process.env.DATABASE_PATH||'./data/zenith.sqlite';
fs.mkdirSync(path.dirname(path.resolve(dbPath)),{recursive:true});
const db=new Database(dbPath);db.pragma('journal_mode = WAL');
db.exec('CREATE TABLE IF NOT EXISTS system_meta (key TEXT PRIMARY KEY,value TEXT NOT NULL)');
const resetDone=db.prepare("SELECT value FROM system_meta WHERE key='fresh_start_v1'").get();
if(!resetDone){
  db.exec('DROP TABLE IF EXISTS mandates; DROP TABLE IF EXISTS reports; DROP TABLE IF EXISTS dossiers; DROP TABLE IF EXISTS zenith_reports;');
  db.prepare("INSERT INTO system_meta(key,value) VALUES('fresh_start_v1','done')").run();
}
db.exec(`
CREATE TABLE IF NOT EXISTS dossiers(id INTEGER PRIMARY KEY AUTOINCREMENT,reference TEXT UNIQUE,title TEXT NOT NULL,subject TEXT NOT NULL,summary TEXT NOT NULL,owner TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'OUVERT',created_at TEXT NOT NULL,updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS zenith_reports(id INTEGER PRIMARY KEY AUTOINCREMENT,reference TEXT UNIQUE,category TEXT NOT NULL,title TEXT NOT NULL,author TEXT NOT NULL,content TEXT NOT NULL,created_at TEXT NOT NULL);
`);
const allDossiers=db.prepare('SELECT * FROM dossiers ORDER BY id DESC');
const findDossier=db.prepare('SELECT * FROM dossiers WHERE reference=?');
const createDossier=db.transaction(x=>{const now=new Date().toISOString();const r=db.prepare('INSERT INTO dossiers(title,subject,summary,owner,created_at,updated_at) VALUES(@title,@subject,@summary,@owner,@now,@now)').run({...x,now});const ref='ZN-'+String(r.lastInsertRowid).padStart(4,'0');db.prepare('UPDATE dossiers SET reference=? WHERE id=?').run(ref,r.lastInsertRowid);return findDossier.get(ref)});
const closeDossier=db.prepare("UPDATE dossiers SET status='CLOS',updated_at=? WHERE reference=? AND status='OUVERT'");
const allReports=db.prepare('SELECT * FROM zenith_reports ORDER BY id DESC');
const createReport=db.transaction(x=>{const now=new Date().toISOString();const r=db.prepare('INSERT INTO zenith_reports(category,title,author,content,created_at) VALUES(@category,@title,@author,@content,@now)').run({...x,now});const ref='RPT-'+String(r.lastInsertRowid).padStart(4,'0');return db.prepare('UPDATE zenith_reports SET reference=? WHERE id=?').run(ref,r.lastInsertRowid),db.prepare('SELECT * FROM zenith_reports WHERE reference=?').get(ref)});
const client=new Client({intents:[GatewayIntentBits.Guilds]});
const app=express();app.disable('x-powered-by');app.use(express.json({limit:'15kb'}));
const origins=new Set(['https://murphy5646.github.io',...(process.env.ALLOWED_ORIGINS||'').split(',').map(x=>x.trim()).filter(Boolean)]);
app.use(cors({origin(o,cb){if(!o||origins.has(o))return cb(null,true);cb(new Error('Origine non autorisée'))},methods:['GET','POST'],allowedHeaders:['Content-Type']}));
app.get('/',(_q,s)=>s.json({service:'ZENITH',apiReady:true,botReady:client.isReady()}));
app.get('/api/status',(_q,s)=>s.json({ok:true,apiReady:true,botReady:client.isReady(),databaseReady:true}));
app.get('/api/dossiers',(_q,s)=>s.json({dossiers:allDossiers.all()}));
app.get('/api/dossiers/:ref',(q,s)=>{const d=findDossier.get(clean(q.params.ref,20).toUpperCase());if(!d)return s.status(404).json({error:'Dossier introuvable'});s.json({dossier:d})});
app.get('/api/rapports',(_q,s)=>s.json({rapports:allReports.all()}));
const commands=[
new SlashCommandBuilder().setName('zenith').setDescription('Centre de commande ZÉNITH').addSubcommand(s=>s.setName('aide').setDescription('Afficher les commandes disponibles')).addSubcommand(s=>s.setName('statut').setDescription('État des services')),
new SlashCommandBuilder().setName('dossier-creer').setDescription('Créer un dossier roleplay').addStringOption(o=>o.setName('titre').setDescription('Intitulé du dossier').setRequired(true).setMaxLength(120)).addStringOption(o=>o.setName('personne').setDescription('Personne concernée dans le RP').setRequired(true).setMaxLength(100)).addStringOption(o=>o.setName('resume').setDescription('Résumé administratif fictif').setRequired(true).setMaxLength(900)).addStringOption(o=>o.setName('responsable').setDescription('Responsable du dossier').setRequired(true).setMaxLength(100)),
new SlashCommandBuilder().setName('dossier-liste').setDescription('Afficher les derniers dossiers'),
new SlashCommandBuilder().setName('dossier-consulter').setDescription('Consulter un dossier').addStringOption(o=>o.setName('reference').setDescription('Référence ZN-0001').setRequired(true).setMaxLength(20)),
new SlashCommandBuilder().setName('dossier-cloturer').setDescription('Clôturer un dossier').addStringOption(o=>o.setName('reference').setDescription('Référence du dossier').setRequired(true).setMaxLength(20)),
new SlashCommandBuilder().setName('rapport-creer').setDescription('Archiver un rapport roleplay').addStringOption(o=>o.setName('categorie').setDescription('Catégorie').setRequired(true).addChoices({name:'Compte rendu',value:'Compte rendu'},{name:'Administratif',value:'Administratif'},{name:'Observation RP',value:'Observation RP'},{name:'Autre',value:'Autre'})).addStringOption(o=>o.setName('titre').setDescription('Titre').setRequired(true).setMaxLength(120)).addStringOption(o=>o.setName('contenu').setDescription('Contenu fictif').setRequired(true).setMaxLength(1500)),
new SlashCommandBuilder().setName('rapport-liste').setDescription('Consulter les rapports archivés')
].map(x=>x.toJSON());
async function post(title,fields,color=0x8493a0){const channel=await client.channels.fetch(process.env.CALLS_CHANNEL_ID);if(!channel?.isTextBased()||!channel.send)throw Error('Salon configuré inaccessible');await channel.send({embeds:[new EmbedBuilder().setColor(color).setTitle(title).addFields(fields).setFooter({text:'ZÉNITH · DOCUMENT ROLEPLAY'}).setTimestamp()],allowedMentions:{parse:[]}})}
client.on(Events.InteractionCreate,async i=>{if(!i.isChatInputCommand())return;try{
if(i.commandName==='zenith'){const sub=i.options.getSubcommand();return i.reply({ephemeral:true,content:sub==='statut'?'API : active\nBot : opérationnel\nBase : connectée':'/zenith aide\n/zenith statut\n/dossier-creer\n/dossier-liste\n/dossier-consulter\n/dossier-cloturer\n/rapport-creer\n/rapport-liste'})}
if(i.commandName==='dossier-creer'){const d=createDossier({title:clean(i.options.getString('titre'),120),subject:clean(i.options.getString('personne'),100),summary:clean(i.options.getString('resume'),900),owner:clean(i.options.getString('responsable'),100)});try{await post('Nouveau dossier · '+d.reference,[{name:'Intitulé',value:d.title},{name:'Personne concernée (RP)',value:d.subject},{name:'Résumé',value:d.summary},{name:'Responsable',value:d.owner}])}catch(e){db.prepare('DELETE FROM dossiers WHERE reference=?').run(d.reference);throw e}return i.reply({ephemeral:true,content:'Dossier **'+d.reference+'** créé et transmis au salon configuré.'})}
if(i.commandName==='dossier-liste'){const rows=allDossiers.all().slice(0,12);return i.reply({ephemeral:true,content:rows.length?rows.map(x=>'**'+x.reference+'** · '+x.title+' ['+x.status+']').join('\n'):'Aucun dossier enregistré.'})}
if(i.commandName==='dossier-consulter'){const ref=clean(i.options.getString('reference'),20).toUpperCase();const d=findDossier.get(ref);return i.reply({ephemeral:true,content:d?'**'+d.reference+' — '+d.title+'**\nStatut : '+d.status+'\nPersonne RP : '+d.subject+'\nResponsable : '+d.owner+'\nRésumé : '+d.summary:'Dossier introuvable.'})}
if(i.commandName==='dossier-cloturer'){const ref=clean(i.options.getString('reference'),20).toUpperCase();const d=findDossier.get(ref);if(!d)return i.reply({ephemeral:true,content:'Dossier introuvable.'});if(d.status==='CLOS')return i.reply({ephemeral:true,content:'Ce dossier est déjà clos.'});closeDossier.run(new Date().toISOString(),ref);return i.reply({content:'Dossier **'+ref+'** clôturé.'})}
if(i.commandName==='rapport-creer'){const r=createReport({category:i.options.getString('categorie'),title:clean(i.options.getString('titre'),120),author:i.user.username,content:clean(i.options.getString('contenu'),1500)});try{await post('Rapport archivé · '+r.reference,[{name:'Catégorie',value:r.category},{name:'Titre',value:r.title},{name:'Auteur',value:r.author},{name:'Contenu',value:r.content}])}catch(e){db.prepare('DELETE FROM zenith_reports WHERE reference=?').run(r.reference);throw e}return i.reply({ephemeral:true,content:'Rapport **'+r.reference+'** archivé et publié.'})}
if(i.commandName==='rapport-liste'){const rows=allReports.all().slice(0,12);return i.reply({ephemeral:true,content:rows.length?rows.map(x=>'**'+x.reference+'** · '+x.title+' ('+x.category+')').join('\n'):'Aucun rapport archivé.'})}
}catch(e){console.error(e);if(!i.replied)await i.reply({ephemeral:true,content:'Opération impossible : vérifie que le salon configuré est accessible au bot.'}).catch(()=>{})}});
async function start(){app.listen(Number(process.env.PORT||process.env.SERVER_PORT||3000),'0.0.0.0',()=>console.log('API ZÉNITH active'));await client.login(process.env.DISCORD_TOKEN);const rest=new REST({version:'10'}).setToken(process.env.DISCORD_TOKEN);await rest.put(Routes.applicationGuildCommands(process.env.CLIENT_ID,process.env.GUILD_ID),{body:commands});console.log('Commandes ZÉNITH enregistrées.')}
start().catch(e=>{console.error('Démarrage impossible',e);process.exit(1)});