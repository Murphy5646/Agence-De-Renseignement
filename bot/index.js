import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import Database from 'better-sqlite3';
import { Client, GatewayIntentBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, REST, Routes, SlashCommandBuilder, Events, PermissionFlagsBits } from 'discord.js';
import fs from 'node:fs';
import path from 'node:path';

const required=['DISCORD_TOKEN','CLIENT_ID','GUILD_ID','CALLS_CHANNEL_ID','API_KEY'];
for(const key of required) if(!process.env[key]) { console.error('Variable manquante : '+key); process.exit(1); }
const dbFile=process.env.DATABASE_PATH||'./data/zenith.sqlite';
fs.mkdirSync(path.dirname(path.resolve(dbFile)),{recursive:true});
const db=new Database(dbFile); db.pragma('journal_mode = WAL');
db.exec(`CREATE TABLE IF NOT EXISTS mandates(
 id INTEGER PRIMARY KEY AUTOINCREMENT, reference TEXT NOT NULL UNIQUE, title TEXT NOT NULL,
 subject TEXT NOT NULL, reason TEXT NOT NULL, issuer TEXT NOT NULL, assignee TEXT DEFAULT '',
 status TEXT NOT NULL DEFAULT 'EN COURS', created_at TEXT NOT NULL, updated_at TEXT NOT NULL, closed_at TEXT DEFAULT ''
);`);
const insert=db.prepare('INSERT INTO mandates(reference,title,subject,reason,issuer,assignee,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)');
const byRef=db.prepare('SELECT * FROM mandates WHERE reference=?');
const all=db.prepare('SELECT * FROM mandates ORDER BY id DESC');
function createMandate(data){
 const n=db.prepare('SELECT COALESCE(MAX(id),0)+1 n FROM mandates').get().n;
 const ref='ZEN-'+String(n).padStart(4,'0'), now=new Date().toISOString();
 insert.run(ref,data.title,data.subject,data.reason,data.issuer,data.assignee||'',now,now);
 return byRef.get(ref);
}
const app=express(); app.use(express.json({limit:'20kb'}));
const origins=(process.env.ALLOWED_ORIGINS||'').split(',').map(s=>s.trim()).filter(Boolean);
app.use(cors({origin:(origin,cb)=>cb(null,!origin||origins.includes(origin))}));
const client=new Client({intents:[GatewayIntentBits.Guilds]});
const clean=(v,n=700)=>String(v||'').trim().slice(0,n);
app.get('/',(_req,res)=>res.sendFile(path.resolve('index.html')));
app.get('/ar-embleme.svg',(_req,res)=>res.sendFile(path.resolve('ar-embleme.svg')));
app.get('/api/status',(_req,res)=>res.json({ok:true,botReady:client.isReady(),botName:client.user?.username||'ZÉNITH BOT'}));
app.get('/api/mandates',(_req,res)=>{res.set('Cache-Control','no-store');res.json({mandates:all.all()})});
app.get('/api/mandates/:reference',(req,res)=>{const m=byRef.get(clean(req.params.reference,20).toUpperCase());if(!m)return res.status(404).json({error:'Mandat introuvable'});res.json({mandate:m})});
app.post('/api/calls',async(req,res)=>{
 const {issuer,priority,target,reference,reason,location}=req.body||{};
 if(!['Conseil O5','Directeur général','Directeur général adjoint (délégation)'].includes(issuer))return res.status(400).json({error:'Autorité mandante invalide.'});
 if(!['Normale','Haute','Prioritaire'].includes(priority))return res.status(400).json({error:'Priorité invalide.'});
 if(!clean(target,80)||!clean(reference,50)||!clean(reason,700))return res.status(400).json({error:'Champs obligatoires manquants.'});
 try{
  const channel=await client.channels.fetch(process.env.CALLS_CHANNEL_ID);if(!channel?.isTextBased())throw Error('Salon Discord introuvable.');
  const m=createMandate({title:'Appel ZÉNITH — '+clean(reference,50),subject:clean(target,80),reason:clean(reason,700)+(location?' | Secteur : '+clean(location,100):''),issuer:clean(issuer,100),assignee:''});
  const embed=new EmbedBuilder().setColor(priority==='Prioritaire'?0xb6bfc8:priority==='Haute'?0x8296aa:0x566575).setTitle('Nouvel appel ZÉNITH · '+m.reference).setDescription('**Demande RP — traitement par les membres habilités.**').addFields(
   {name:'Autorité mandante',value:clean(issuer,100),inline:true},{name:'Priorité',value:priority,inline:true},{name:'Personne concernée',value:clean(target,80)},{name:'Référence d’origine',value:clean(reference,50)},{name:'Motif',value:m.reason}
  ).setFooter({text:'ZÉNITH · Portail institutionnel RP'}).setTimestamp();
  const row=new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('zen_close:'+m.reference).setLabel('Clôturer').setStyle(ButtonStyle.Secondary));
  await channel.send({embeds:[embed],components:[row]});
  res.status(201).json({ok:true,callId:m.reference});
 }catch(e){console.error(e);res.status(503).json({error:'Transmission Discord impossible. Vérifiez le bot.'})}
});
const commands=[
 new SlashCommandBuilder().setName('mandat-creer').setDescription('Créer un mandat RP ZÉNITH').setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
 .addStringOption(o=>o.setName('titre').setDescription('Intitulé du mandat').setRequired(true).setMaxLength(120))
 .addStringOption(o=>o.setName('personne').setDescription('Personne ou service concerné').setRequired(true).setMaxLength(120))
 .addStringOption(o=>o.setName('motif').setDescription('Motif RP').setRequired(true).setMaxLength(700))
 .addStringOption(o=>o.setName('emetteur').setDescription('Autorité émettrice RP').setRequired(true).setMaxLength(120))
 .addStringOption(o=>o.setName('attribue-a').setDescription('Membre chargé du dossier').setMaxLength(120)),
 new SlashCommandBuilder().setName('mandat-liste').setDescription('Afficher les derniers mandats RP'),
 new SlashCommandBuilder().setName('mandat-cloturer').setDescription('Clôturer un mandat RP').setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
 .addStringOption(o=>o.setName('reference').setDescription('Exemple : ZEN-0001').setRequired(true).setMaxLength(20)),
 new SlashCommandBuilder().setName('zenith').setDescription('Commandes générales ZÉNITH')
 .addSubcommand(s=>s.setName('statut').setDescription('Vérifier le statut du bot'))
 .addSubcommand(s=>s.setName('aide').setDescription('Afficher les commandes'))
].map(c=>c.toJSON());
client.on(Events.InteractionCreate,async i=>{
 try{
  if(i.isChatInputCommand()){
   if(i.commandName==='mandat-creer'){
    const m=createMandate({title:i.options.getString('titre'),subject:i.options.getString('personne'),reason:i.options.getString('motif'),issuer:i.options.getString('emetteur'),assignee:i.options.getString('attribue-a')||''});
    return i.reply({content:`Mandat **${m.reference}** publié sur le registre.\n**Objet :** ${m.title}\n**Personne concernée :** ${m.subject}\n**Motif :** ${m.reason}\n**Émetteur :** ${m.issuer}\n**Attribué à :** ${m.assignee||'Non attribué'}`,allowedMentions:{parse:[]}});
   }
   if(i.commandName==='mandat-liste'){
    const rows=all.all().slice(0,10);return i.reply({ephemeral:true,content:rows.length?rows.map(m=>`**${m.reference}** — ${m.title} [${m.status}]`).join('\n'):'Aucun mandat enregistré.'});
   }
   if(i.commandName==='mandat-cloturer'){
    const ref=i.options.getString('reference').toUpperCase(),m=byRef.get(ref);if(!m)return i.reply({ephemeral:true,content:'Mandat introuvable.'});
    const now=new Date().toISOString();db.prepare("UPDATE mandates SET status='CLOS',updated_at=?,closed_at=? WHERE reference=?").run(now,now,ref);
    return i.reply({content:`Le mandat **${ref}** est clôturé. Le registre est actualisé.`});
   }
   if(i.commandName==='zenith'){
    const sub=i.options.getSubcommand();return i.reply({ephemeral:true,content:sub==='statut'?(client.isReady()?'ZÉNITH BOT : opérationnel.':'Bot indisponible.'):'Commandes : /mandat-creer, /mandat-liste, /mandat-cloturer, /zenith statut.'});
   }
  }
  if(i.isButton()&&i.customId.startsWith('zen_close:')){
   const ref=i.customId.split(':')[1],m=byRef.get(ref);if(!m)return i.reply({ephemeral:true,content:'Mandat introuvable.'});
   const roleId=process.env.DISPATCH_ROLE_ID;if(roleId&&!i.member.roles?.cache?.has(roleId))return i.reply({ephemeral:true,content:'Rôle non autorisé.'});
   const now=new Date().toISOString();db.prepare("UPDATE mandates SET status='CLOS',updated_at=?,closed_at=? WHERE reference=?").run(now,now,ref);
   const embed=EmbedBuilder.from(i.message.embeds[0]).addFields({name:'Clôture',value:'Par '+i.user.tag});
   await i.message.edit({embeds:[embed],components:[]});return i.reply({ephemeral:true,content:ref+' clôturé.'});
  }
 }catch(e){console.error(e);if(i.isRepliable()&&!i.replied)await i.reply({ephemeral:true,content:'Une erreur est survenue.'}).catch(()=>{});}
});
async function start(){
 const port=Number(process.env.SERVER_PORT||process.env.PORT||3000);
 app.listen(port,'0.0.0.0',()=>console.log('API ZÉNITH sur le port '+port));
 await client.login(process.env.DISCORD_TOKEN);
 const rest=new REST({version:'10'}).setToken(process.env.DISCORD_TOKEN);
 await rest.put(Routes.applicationGuildCommands(process.env.CLIENT_ID,process.env.GUILD_ID),{body:commands});
 console.log('Commandes Discord enregistrées.');
}
start().catch(e=>{console.error(e);process.exit(1)});
