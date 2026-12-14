import "dotenv/config";
import express from "express";
import cors from "cors";
import Database from "better-sqlite3";
import { Client, GatewayIntentBits, REST, Routes, SlashCommandBuilder, EmbedBuilder } from "discord.js";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const required = ["DISCORD_TOKEN","CLIENT_ID","GUILD_ID"];
for (const key of required) if (!process.env[key]) throw new Error(`Variable d'environnement manquante : ${key}`);
const PORT = Number(process.env.PORT || process.env.SERVER_PORT || 3000);
const DB_PATH = process.env.DATABASE_PATH || "./data/zenith.sqlite";
fs.mkdirSync(path.dirname(path.resolve(DB_PATH)), {recursive:true});
const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

// Nettoyage unique des anciennes tables de la version précédente.
db.exec("CREATE TABLE IF NOT EXISTS system_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)");
const resetDone = db.prepare("SELECT value FROM system_meta WHERE key = ?").get("fresh_start_v2");
if (!resetDone) {
  db.exec("DROP TABLE IF EXISTS mandates; DROP TABLE IF EXISTS reports; DROP TABLE IF EXISTS dossiers; DROP TABLE IF EXISTS zenith_reports;");
  db.prepare("INSERT OR REPLACE INTO system_meta (key,value) VALUES (?,?)").run("fresh_start_v2", new Date().toISOString());
}
db.exec(`
CREATE TABLE IF NOT EXISTS dossiers (
 id INTEGER PRIMARY KEY AUTOINCREMENT, reference TEXT NOT NULL UNIQUE,
 title TEXT NOT NULL, person TEXT NOT NULL, reason TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'open', author_id TEXT NOT NULL,
 author_name TEXT NOT NULL, conclusion TEXT, created_at TEXT NOT NULL,
 closed_at TEXT
);
CREATE TABLE IF NOT EXISTS zenith_reports (
 id INTEGER PRIMARY KEY AUTOINCREMENT, reference TEXT NOT NULL UNIQUE,
 category TEXT NOT NULL, title TEXT NOT NULL, description TEXT NOT NULL,
 author_id TEXT NOT NULL, author_name TEXT NOT NULL, created_at TEXT NOT NULL
);
`);
const now = () => new Date().toISOString();
const ref = (prefix) => prefix + "-" + new Date().toISOString().slice(2,10).replaceAll("-","") + "-" + crypto.randomBytes(2).toString("hex").toUpperCase();
const client = new Client({intents:[GatewayIntentBits.Guilds]});
const postChannel = async (embed) => {
  const id = process.env.CALLS_CHANNEL_ID;
  if (!id) return;
  try { const channel = await client.channels.fetch(id); if (channel?.isTextBased()) await channel.send({embeds:[embed]}); }
  catch (error) { console.error("Publication salon impossible :", error.message); }
};
const safe = (value, max=900) => String(value ?? "").trim().slice(0,max);
const commands = [
 new SlashCommandBuilder().setName("zenith").setDescription("Commandes générales de l'Escouade ZÉNITH")
  .addSubcommand(s=>s.setName("aide").setDescription("Afficher les commandes disponibles"))
  .addSubcommand(s=>s.setName("statut").setDescription("Consulter l'état du bot")),
 new SlashCommandBuilder().setName("dossier").setDescription("Gestion du registre des dossiers")
  .addSubcommand(s=>s.setName("creer").setDescription("Ouvrir un nouveau dossier").addStringOption(o=>o.setName("titre").setDescription("Intitulé du dossier").setRequired(true).setMaxLength(100)).addStringOption(o=>o.setName("personne").setDescription("Personne ou service concerné").setRequired(true).setMaxLength(80)).addStringOption(o=>o.setName("motif").setDescription("Motif fictif du dossier").setRequired(true).setMaxLength(900)))
  .addSubcommand(s=>s.setName("liste").setDescription("Afficher les derniers dossiers"))
  .addSubcommand(s=>s.setName("consulter").setDescription("Consulter un dossier").addStringOption(o=>o.setName("reference").setDescription("Référence du dossier").setRequired(true)))
  .addSubcommand(s=>s.setName("cloturer").setDescription("Clôturer un dossier").addStringOption(o=>o.setName("reference").setDescription("Référence du dossier").setRequired(true)).addStringOption(o=>o.setName("conclusion").setDescription("Conclusion de clôture").setRequired(true).setMaxLength(900))),
 new SlashCommandBuilder().setName("rapport").setDescription("Gestion des rapports d'activité")
  .addSubcommand(s=>s.setName("creer").setDescription("Enregistrer un rapport").addStringOption(o=>o.setName("categorie").setDescription("Catégorie du rapport").setRequired(true).addChoices({name:"Intervention",value:"intervention"},{name:"Observation",value:"observation"},{name:"Incident",value:"incident"},{name:"Administratif",value:"administratif"})).addStringOption(o=>o.setName("titre").setDescription("Intitulé du rapport").setRequired(true).setMaxLength(100)).addStringOption(o=>o.setName("description").setDescription("Contenu fictif du rapport").setRequired(true).setMaxLength(900)))
  .addSubcommand(s=>s.setName("liste").setDescription("Afficher les derniers rapports"))
].map(c=>c.toJSON());
const rest = new REST({version:"10"}).setToken(process.env.DISCORD_TOKEN);
await rest.put(Routes.applicationGuildCommands(process.env.CLIENT_ID,process.env.GUILD_ID),{body:commands});
console.log("Commandes Discord enregistrées.");

const insertDossier=db.prepare("INSERT INTO dossiers(reference,title,person,reason,author_id,author_name,created_at) VALUES(@reference,@title,@person,@reason,@author_id,@author_name,@created_at)");
const insertReport=db.prepare("INSERT INTO zenith_reports(reference,category,title,description,author_id,author_name,created_at) VALUES(@reference,@category,@title,@description,@author_id,@author_name,@created_at)");
const findDossier=db.prepare("SELECT * FROM dossiers WHERE reference=? COLLATE NOCASE");
const listDossiers=db.prepare("SELECT reference,title,person,status,created_at FROM dossiers ORDER BY id DESC LIMIT 50");
const listReports=db.prepare("SELECT reference,category,title,description,author_name AS author,created_at FROM zenith_reports ORDER BY id DESC LIMIT 50");
const api=express();
api.disable("x-powered-by");
const origins=(process.env.ALLOWED_ORIGINS||"https://murphy5646.github.io").split(",").map(x=>x.trim()).filter(Boolean);
api.use(cors({origin:(origin,cb)=>!origin||origins.includes(origin)?cb(null,true):cb(new Error("Origine non autorisée")),methods:["GET"]}));
api.use(express.json({limit:"16kb"}));
api.get("/",(_req,res)=>res.json({service:"ZÉNITH API",version:"2.0",status:"online"}));
api.get("/api/status",(_req,res)=>res.json({service:"zenith-api",uptime:Math.floor(process.uptime()),bot:{ready:client.isReady(),tag:client.user?.tag||null},database:db.open,at:now()}));
api.get("/api/dossiers",(_req,res)=>res.json({items:listDossiers.all()}));
api.get("/api/dossiers/:reference",(req,res)=>{const d=findDossier.get(safe(req.params.reference,50));if(!d)return res.status(404).json({error:"Dossier introuvable"});res.json({item:d});});
api.get("/api/rapports",(_req,res)=>res.json({items:listReports.all()}));
api.use((err,_req,res,_next)=>{console.error(err.message);res.status(500).json({error:"Erreur interne"});});
api.listen(PORT,"0.0.0.0",()=>console.log(`API ZÉNITH en écoute sur ${PORT}`));

client.once("ready",()=>console.log(`Bot connecté : ${client.user.tag}`));
client.on("interactionCreate",async interaction=>{
 if(!interaction.isChatInputCommand())return;
 const group=interaction.commandName, sub=interaction.options.getSubcommand();
 try {
  if(group==="zenith"){
   if(sub==="aide") return interaction.reply({ephemeral:true,embeds:[new EmbedBuilder().setColor(0x9eb3c5).setTitle("Aide — ZÉNITH").setDescription("**/zenith statut** — état du bot\n**/dossier creer** — ouvrir un dossier\n**/dossier liste** — consulter le registre\n**/dossier consulter** — afficher un dossier\n**/dossier cloturer** — clôturer un dossier\n**/rapport creer** — enregistrer un rapport\n**/rapport liste** — consulter les archives").setFooter({text:"Environnement fictif de jeu de rôle"})]});
   return interaction.reply({ephemeral:true,embeds:[new EmbedBuilder().setColor(client.isReady()?0x75b99a:0xc9a66c).setTitle("État du système").addFields({name:"Bot",value:client.isReady()?"Connecté":"En attente",inline:true},{name:"Base",value:db.open?"Disponible":"Indisponible",inline:true},{name:"Latence",value:`${client.ws.ping} ms`,inline:true}).setTimestamp()]});
  }
  if(group==="dossier"&&sub==="creer"){
   const data={reference:ref("ZN"),title:safe(interaction.options.getString("titre"),100),person:safe(interaction.options.getString("personne"),80),reason:safe(interaction.options.getString("motif"),900),author_id:interaction.user.id,author_name:interaction.user.username,created_at:now()};
   insertDossier.run(data);
   await postChannel(new EmbedBuilder().setColor(0x9eb3c5).setTitle("Nouveau dossier enregistré").addFields({name:"Référence",value:data.reference,inline:true},{name:"Intitulé",value:data.title,inline:true},{name:"Personne / service",value:data.person},{name:"Motif",value:data.reason}).setFooter({text:"ZÉNITH • Registre des dossiers"}).setTimestamp());
   return interaction.reply({ephemeral:true,content:`Dossier **${data.reference}** créé et enregistré.`});
  }
  if(group==="dossier"&&sub==="liste"){
   const rows=listDossiers.all().slice(0,12);
   return interaction.reply({ephemeral:true,embeds:[new EmbedBuilder().setColor(0x9eb3c5).setTitle("Registre des dossiers").setDescription(rows.length?rows.map(d=>`**${d.reference}** — ${d.title} (${d.status==="open"?"Ouvert":"Clôturé"})`).join("\n"):"Aucun dossier enregistré.")]});
  }
  if(group==="dossier"&&sub==="consulter"){
   const d=findDossier.get(safe(interaction.options.getString("reference"),50));
   if(!d)return interaction.reply({ephemeral:true,content:"Aucun dossier ne correspond à cette référence."});
   return interaction.reply({ephemeral:true,embeds:[new EmbedBuilder().setColor(0x9eb3c5).setTitle(d.title).addFields({name:"Référence",value:d.reference,inline:true},{name:"État",value:d.status==="open"?"Ouvert":"Clôturé",inline:true},{name:"Personne / service",value:d.person},{name:"Motif",value:d.reason},{name:"Créé par",value:d.author_name},{name:"Conclusion",value:d.conclusion||"Aucune"}).setTimestamp(new Date(d.created_at))]});
  }
  if(group==="dossier"&&sub==="cloturer"){
   const reference=safe(interaction.options.getString("reference"),50), conclusion=safe(interaction.options.getString("conclusion"),900), d=findDossier.get(reference);
   if(!d)return interaction.reply({ephemeral:true,content:"Aucun dossier ne correspond à cette référence."});
   if(d.status==="closed")return interaction.reply({ephemeral:true,content:"Ce dossier est déjà clôturé."});
   db.prepare("UPDATE dossiers SET status='closed',conclusion=?,closed_at=? WHERE reference=?").run(conclusion,now(),d.reference);
   await postChannel(new EmbedBuilder().setColor(0x7d8b99).setTitle("Dossier clôturé").addFields({name:"Référence",value:d.reference,inline:true},{name:"Intitulé",value:d.title},{name:"Conclusion",value:conclusion}).setFooter({text:"ZÉNITH • Registre des dossiers"}).setTimestamp());
   return interaction.reply({ephemeral:true,content:`Le dossier **${d.reference}** a été clôturé.`});
  }
  if(group==="rapport"&&sub==="creer"){
   const data={reference:ref("RP"),category:interaction.options.getString("categorie"),title:safe(interaction.options.getString("titre"),100),description:safe(interaction.options.getString("description"),900),author_id:interaction.user.id,author_name:interaction.user.username,created_at:now()};
   insertReport.run(data);
   await postChannel(new EmbedBuilder().setColor(0x9eb3c5).setTitle("Nouveau rapport archivé").addFields({name:"Référence",value:data.reference,inline:true},{name:"Catégorie",value:data.category,inline:true},{name:"Intitulé",value:data.title},{name:"Compte rendu",value:data.description},{name:"Rédacteur",value:data.author_name}).setFooter({text:"ZÉNITH • Archives"}).setTimestamp());
   return interaction.reply({ephemeral:true,content:`Rapport **${data.reference}** enregistré.`});
  }
  if(group==="rapport"&&sub==="liste"){
   const rows=listReports.all().slice(0,12);
   return interaction.reply({ephemeral:true,embeds:[new EmbedBuilder().setColor(0x9eb3c5).setTitle("Archives des rapports").setDescription(rows.length?rows.map(r=>`**${r.reference}** — ${r.title} (${r.category})`).join("\n"):"Aucun rapport enregistré.")]});
  }
 } catch(error) {
  console.error("Commande échouée :",error);
  const payload={ephemeral:true,content:"Une erreur est survenue pendant le traitement. Réessayez ou contactez l'administrateur du serveur."};
  if(interaction.replied||interaction.deferred) await interaction.followUp(payload).catch(()=>{}); else await interaction.reply(payload).catch(()=>{});
 }
});
process.on("SIGTERM",()=>{db.close();client.destroy();process.exit(0);});
process.on("SIGINT",()=>{db.close();client.destroy();process.exit(0);});
await client.login(process.env.DISCORD_TOKEN);
