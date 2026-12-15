import "dotenv/config";
import express from "express";
import cors from "cors";
import Database from "better-sqlite3";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {Client,GatewayIntentBits,REST,Routes,SlashCommandBuilder,EmbedBuilder} from "discord.js";

const required=["DISCORD_TOKEN","CLIENT_ID","GUILD_ID","CALLS_CHANNEL_ID"];
for(const k of required) if(!process.env[k]) throw new Error(`Variable FadeHost manquante : ${k}`);

const PORT=Number(process.env.PORT||process.env.SERVER_PORT||3000), DB_PATH=process.env.DATABASE_PATH||"./data/zenith.sqlite";
const ORIGINS=(process.env.ALLOWED_ORIGINS||"https://murphy5646.github.io").split(",").map(x=>x.trim()).filter(Boolean);

fs.mkdirSync(path.dirname(path.resolve(DB_PATH)),{recursive:true});
const db=new Database(DB_PATH); db.pragma("journal_mode=WAL"); db.pragma("foreign_keys=ON");
db.exec(`
CREATE TABLE IF NOT EXISTS dossiers(id INTEGER PRIMARY KEY AUTOINCREMENT,reference TEXT UNIQUE,title TEXT NOT NULL,person TEXT NOT NULL,reason TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'open',author_id TEXT NOT NULL,author_name TEXT NOT NULL,conclusion TEXT,created_at TEXT NOT NULL,closed_at TEXT);
CREATE TABLE IF NOT EXISTS zenith_reports(id INTEGER PRIMARY KEY AUTOINCREMENT,reference TEXT UNIQUE,category TEXT NOT NULL,title TEXT NOT NULL,description TEXT NOT NULL,author_id TEXT NOT NULL,author_name TEXT NOT NULL,created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS zenith_calls(id INTEGER PRIMARY KEY AUTOINCREMENT,reference TEXT UNIQUE,call_type TEXT NOT NULL,reason TEXT NOT NULL,location TEXT NOT NULL,details TEXT NOT NULL,status TEXT NOT NULL,created_at TEXT NOT NULL);

`);
const now=()=>new Date().toISOString(), clean=(v,n=900)=>String(v??"").trim().replace(/[\u0000-\u001f\u007f]/g," ").slice(0,n);
const ref=p=>p+"-"+new Date().toISOString().slice(2,10).replaceAll("-","")+"-"+crypto.randomBytes(3).toString("hex").toUpperCase();
const client=new Client({intents:[GatewayIntentBits.Guilds,GatewayIntentBits.GuildMembers]});
async function publish(embed){const ch=await client.channels.fetch(process.env.CALLS_CHANNEL_ID);if(!ch?.isTextBased()||!ch.send)throw Error("Salon d'appels inaccessible.");await ch.send({embeds:[embed],allowedMentions:{parse:[]}});}
const commands=[
new SlashCommandBuilder().setName("zenith").setDescription("Service ZÉNITH").addSubcommand(s=>s.setName("aide").setDescription("Afficher l'aide")).addSubcommand(s=>s.setName("statut").setDescription("État du service")),
new SlashCommandBuilder().setName("dossier").setDescription("Registre des dossiers").addSubcommand(s=>s.setName("creer").setDescription("Créer un dossier").addStringOption(o=>o.setName("titre").setDescription("Intitulé").setRequired(true).setMaxLength(100)).addStringOption(o=>o.setName("personne").setDescription("Personne ou service").setRequired(true).setMaxLength(80)).addStringOption(o=>o.setName("motif").setDescription("Motif RP").setRequired(true).setMaxLength(900))).addSubcommand(s=>s.setName("liste").setDescription("Lister les dossiers")).addSubcommand(s=>s.setName("consulter").setDescription("Consulter un dossier").addStringOption(o=>o.setName("reference").setDescription("Référence").setRequired(true))).addSubcommand(s=>s.setName("cloturer").setDescription("Clôturer un dossier").addStringOption(o=>o.setName("reference").setDescription("Référence").setRequired(true)).addStringOption(o=>o.setName("conclusion").setDescription("Conclusion").setRequired(true).setMaxLength(900))),
new SlashCommandBuilder().setName("rapport").setDescription("Archives ZÉNITH").addSubcommand(s=>s.setName("creer").setDescription("Créer un rapport").addStringOption(o=>o.setName("categorie").setDescription("Catégorie").setRequired(true).addChoices({name:"Intervention",value:"intervention"},{name:"Observation",value:"observation"},{name:"Incident",value:"incident"},{name:"Administratif",value:"administratif"})).addStringOption(o=>o.setName("titre").setDescription("Intitulé").setRequired(true).setMaxLength(100)).addStringOption(o=>o.setName("description").setDescription("Compte rendu RP").setRequired(true).setMaxLength(900))).addSubcommand(s=>s.setName("liste").setDescription("Lister les rapports"))
].map(x=>x.toJSON());
const rest=new REST({version:"10"}).setToken(process.env.DISCORD_TOKEN);
await rest.put(Routes.applicationGuildCommands(process.env.CLIENT_ID,process.env.GUILD_ID),{body:commands});
const api=express();api.disable("x-powered-by");api.set("trust proxy",1);
api.use(cors({origin(o,cb){if(!o||ORIGINS.includes(o))return cb(null,true);cb(new Error("Origine refusée"));},credentials:true,methods:["GET","POST","OPTIONS"],allowedHeaders:["Content-Type"]}));
api.use(express.json({limit:"12kb"}));
const callWindows=new Map(), GLOBAL_WINDOW=[];
const RATE_WINDOW=10*60*1000, IP_LIMIT=4, GLOBAL_WINDOW_MS=60*1000, GLOBAL_LIMIT=25;
function callRateLimit(req,res,next){
 const t=Date.now(), ip=req.ip||req.socket.remoteAddress||"unknown";
 let times=(callWindows.get(ip)||[]).filter(x=>t-x<RATE_WINDOW);
 if(times.length>=IP_LIMIT){res.setHeader("Retry-After",String(Math.ceil((RATE_WINDOW-(t-times[0]))/1000)));return res.status(429).json({error:"Trop d'appels depuis cette connexion. Réessayez plus tard."});}
 while(GLOBAL_WINDOW.length&&t-GLOBAL_WINDOW[0]>=GLOBAL_WINDOW_MS)GLOBAL_WINDOW.shift();
 if(GLOBAL_WINDOW.length>=GLOBAL_LIMIT){res.setHeader("Retry-After","60");return res.status(429).json({error:"Le service reçoit trop de demandes. Réessayez dans une minute."});}
 times.push(t);callWindows.set(ip,times);GLOBAL_WINDOW.push(t);
 if(callWindows.size>5000){for(const [key,arr] of callWindows)if(!arr.length||t-arr[arr.length-1]>=RATE_WINDOW)callWindows.delete(key);}
 next();
}api.use((_q,r,n)=>{r.setHeader("Cache-Control","no-store");r.setHeader("X-Content-Type-Options","nosniff");r.setHeader("Referrer-Policy","no-referrer");n();});
api.get("/",(_q,r)=>r.json({service:"ZÉNITH API",version:"3.2.0",status:"online"}));
api.get("/health",(_q,r)=>r.json({status:"online",bot:client.isReady(),database:db.open}));
api.get("/api/status",(_q,r)=>r.json({service:"zenith-api",uptime:Math.floor(process.uptime()),bot:client.isReady(),database:db.open,at:now()}));
const addCall=db.prepare("INSERT INTO zenith_calls(reference,call_type,reason,location,details,status,created_at) VALUES(@reference,@call_type,@reason,@location,@details,'transmis',@created_at)");
api.post("/api/calls",callRateLimit,async(q,r)=>{if(q.body?.website)return r.status(400).json({error:"Demande refusée."});if(!q.body||typeof q.body!=="object"||Array.isArray(q.body))return r.status(400).json({error:"Formulaire invalide."});const d={reference:ref("ZN-APPEL"),call_type:clean(q.body?.type,20),reason:clean(q.body?.reason,300),location:clean(q.body?.location,120),details:clean(q.body?.details,700)||"Aucune précision.",created_at:now()};if(!["standard","prioritaire"].includes(d.call_type)||d.reason.length<5||!d.location)return r.status(400).json({error:"Type, motif et secteur sont obligatoires."});try{const e=new EmbedBuilder().setColor(d.call_type==="prioritaire"?0x9b7777:0x92999f).setTitle(d.call_type==="prioritaire"?"APPEL ZÉNITH — PRIORITAIRE":"APPEL ZÉNITH").setDescription("Un appel institutionnel a été transmis depuis le portail sécurisé.").addFields({name:"Référence",value:d.reference,inline:true},{name:"Nature",value:d.call_type==="prioritaire"?"Prioritaire":"Standard",inline:true},{name:"Secteur / lieu RP",value:d.location},{name:"Motif",value:d.reason},{name:"Informations complémentaires",value:d.details}).setFooter({text:"ZÉNITH • Identité de l'autorité appelante non communiquée"}).setTimestamp(new Date(d.created_at));await publish(e);addCall.run(d);r.status(201).json({ok:true,reference:d.reference});}catch(e){console.error("Appel:",e.message);r.status(503).json({error:"Le salon de transmission est indisponible. Aucun appel n'a été confirmé."});}});
const addD=db.prepare("INSERT INTO dossiers(reference,title,person,reason,author_id,author_name,created_at) VALUES(@reference,@title,@person,@reason,@author_id,@author_name,@created_at)");
const addR=db.prepare("INSERT INTO zenith_reports(reference,category,title,description,author_id,author_name,created_at) VALUES(@reference,@category,@title,@description,@author_id,@author_name,@created_at)");
const findD=db.prepare("SELECT * FROM dossiers WHERE reference=? COLLATE NOCASE");
api.use((e,_q,r,_n)=>{console.error("API:",e.message);if(e.type==="entity.too.large")return r.status(413).json({error:"Requête trop volumineuse."});if(e instanceof SyntaxError&&"body" in e)return r.status(400).json({error:"JSON invalide."});if(e.message==="Origine refusée")return r.status(403).json({error:"Origine non autorisée."});r.status(500).json({error:"Erreur interne."});});
const server=api.listen(PORT,"0.0.0.0",()=>console.log("API ZÉNITH en écoute sur "+PORT));
client.once("ready",()=>console.log("Bot connecté : "+client.user.tag));
client.on("interactionCreate",async i=>{if(!i.isChatInputCommand())return;const g=i.commandName,s=i.options.getSubcommand();try{
if(g==="zenith"&&s==="aide")return i.reply({ephemeral:true,content:"/zenith statut · /dossier creer|liste|consulter|cloturer · /rapport creer|liste"});
if(g==="zenith"&&s==="statut")return i.reply({ephemeral:true,embeds:[new EmbedBuilder().setColor(0x92999f).setTitle("État du système").addFields({name:"Bot",value:"Connecté",inline:true},{name:"Base",value:db.open?"Disponible":"Indisponible",inline:true},{name:"Latence",value:client.ws.ping+" ms",inline:true}).setTimestamp()]});
if(g==="dossier"&&s==="creer"){const d={reference:ref("ZN-DOS"),title:clean(i.options.getString("titre"),100),person:clean(i.options.getString("personne"),80),reason:clean(i.options.getString("motif")),author_id:i.user.id,author_name:i.user.username,created_at:now()};addD.run(d);await publish(new EmbedBuilder().setColor(0x92999f).setTitle("Nouveau dossier enregistré").addFields({name:"Référence",value:d.reference,inline:true},{name:"Intitulé",value:d.title},{name:"Personne / service",value:d.person},{name:"Motif",value:d.reason}).setTimestamp());return i.reply({ephemeral:true,content:"Dossier "+d.reference+" enregistré."});}
if(g==="dossier"&&s==="liste"){const a=db.prepare("SELECT reference,title,status FROM dossiers ORDER BY id DESC LIMIT 12").all();return i.reply({ephemeral:true,content:a.length?a.map(x=>x.reference+" — "+x.title+" ("+x.status+")").join("\n"):"Aucun dossier."});}
if(g==="dossier"&&s==="consulter"){const d=findD.get(clean(i.options.getString("reference"),60));return i.reply({ephemeral:true,content:d?d.reference+" — "+d.title+"\nPersonne : "+d.person+"\nMotif : "+d.reason+"\nÉtat : "+d.status:"Dossier introuvable."});}
if(g==="dossier"&&s==="cloturer"){const d=findD.get(clean(i.options.getString("reference"),60));if(!d)return i.reply({ephemeral:true,content:"Dossier introuvable."});if(d.status==="closed")return i.reply({ephemeral:true,content:"Dossier déjà clôturé."});const c=clean(i.options.getString("conclusion"));db.prepare("UPDATE dossiers SET status='closed',conclusion=?,closed_at=? WHERE reference=?").run(c,now(),d.reference);await publish(new EmbedBuilder().setColor(0x777f86).setTitle("Dossier clôturé").addFields({name:"Référence",value:d.reference},{name:"Conclusion",value:c}).setTimestamp());return i.reply({ephemeral:true,content:"Dossier "+d.reference+" clôturé."});}
if(g==="rapport"&&s==="creer"){const d={reference:ref("ZN-RAP"),category:i.options.getString("categorie"),title:clean(i.options.getString("titre"),100),description:clean(i.options.getString("description")),author_id:i.user.id,author_name:i.user.username,created_at:now()};addR.run(d);await publish(new EmbedBuilder().setColor(0x92999f).setTitle("Rapport archivé").addFields({name:"Référence",value:d.reference},{name:"Catégorie",value:d.category},{name:"Titre",value:d.title},{name:"Compte rendu",value:d.description},{name:"Rédacteur",value:d.author_name}).setTimestamp());return i.reply({ephemeral:true,content:"Rapport "+d.reference+" enregistré."});}
if(g==="rapport"&&s==="liste"){const a=db.prepare("SELECT reference,title,category FROM zenith_reports ORDER BY id DESC LIMIT 12").all();return i.reply({ephemeral:true,content:a.length?a.map(x=>x.reference+" — "+x.title+" ("+x.category+")").join("\n"):"Aucun rapport."});}
}catch(e){console.error("Commande:",e);const p={ephemeral:true,content:"Erreur de traitement. Contactez l'administration."};if(i.replied||i.deferred)await i.followUp(p).catch(()=>{});else await i.reply(p).catch(()=>{});}});
async function stop(){server.close();if(client.isReady())await client.destroy();db.close();process.exit(0);}
process.on("SIGTERM",stop);process.on("SIGINT",stop);await client.login(process.env.DISCORD_TOKEN);
