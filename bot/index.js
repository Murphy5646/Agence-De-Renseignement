import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { Client, GatewayIntentBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, REST, Routes, SlashCommandBuilder, Events } from 'discord.js';

const required=['DISCORD_TOKEN','CLIENT_ID','GUILD_ID','CALLS_CHANNEL_ID'];
for(const key of required) if(!process.env[key]) console.error('Variable manquante : '+key);
const app=express(); app.use(express.json({limit:'20kb'}));
const origins=(process.env.ALLOWED_ORIGINS||'').split(',').map(s=>s.trim()).filter(Boolean);
app.use(cors({origin:(origin,cb)=>cb(null,!origin||origins.includes(origin))}));
const client=new Client({intents:[GatewayIntentBits.Guilds]});
// Le bot reste connecté à Discord. L'adresse web publique FadeHost sert l'API et peut se réveiller à la première visite.
app.get('/',(req,res)=>res.sendFile(process.cwd()+'/index.html'));
app.get('/ar-embleme.svg',(req,res)=>res.sendFile(process.cwd()+'/ar-embleme.svg'));
let sequence=0;
const clean=(v,n=700)=>String(v||'').trim().slice(0,n);
app.get('/api/status',(req,res)=>res.json({ok:true,botReady:client.isReady(),botName:client.user?.username||'ZÉNITH BOT'}));
app.post('/api/calls',async(req,res)=>{
 const now=Date.now(); const ip=req.headers['x-forwarded-for']||req.socket.remoteAddress||'unknown';
 const last=rate.get(ip)||0;if(now-last<15000)return res.status(429).json({error:'Veuillez patienter avant un nouvel appel.'});rate.set(ip,now);
 const {issuer,priority,target,reference,reason,location}=req.body||{};
 if(!['Conseil O5','Directeur général','Directeur général adjoint (délégation)'].includes(issuer))return res.status(400).json({error:'Autorité mandante invalide.'});
 if(!['Normale','Haute','Prioritaire'].includes(priority))return res.status(400).json({error:'Priorité invalide.'});
 if(!clean(target,80)||!clean(reference,50)||!clean(reason,700))return res.status(400).json({error:'Champs obligatoires manquants.'});
 try{
  const channel=await client.channels.fetch(process.env.CALLS_CHANNEL_ID);if(!channel?.isTextBased())throw Error('Salon Discord introuvable.');
  const id='ZEN-'+Date.now().toString(36).toUpperCase()+'-'+String(++sequence).padStart(3,'0');
  const embed=new EmbedBuilder().setColor(priority==='Prioritaire'?0xb6bfc8:priority==='Haute'?0x8296aa:0x566575).setTitle('Nouvel appel ZÉNITH · '+id).setDescription('**Demande RP — traitement par les membres habilités.**').addFields(
   {name:'Autorité mandante',value:clean(issuer,80),inline:true},{name:'Priorité',value:clean(priority,30),inline:true},{name:'Personne concernée',value:clean(target,80),inline:false},{name:'Référence du mandat',value:clean(reference,50),inline:true},{name:'Secteur RP',value:clean(location,100)||'Non précisé',inline:true},{name:'Motif',value:clean(reason,700),inline:false}
  ).setFooter({text:'ZÉNITH · Portail institutionnel RP'}).setTimestamp();
  const row=new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('zen_accept:'+id).setLabel('Prendre en charge').setStyle(ButtonStyle.Primary),new ButtonBuilder().setCustomId('zen_close:'+id).setLabel('Clôturer').setStyle(ButtonStyle.Secondary));
  await channel.send({embeds:[embed],components:[row]});
  res.status(201).json({ok:true,callId:id});
 }catch(e){console.error(e);res.status(503).json({error:'Impossible de transmettre à Discord. Vérifiez la configuration du bot.'})}
});
const rate=new Map();setInterval(()=>{const cutoff=Date.now()-60000;for(const [k,v] of rate)if(v<cutoff)rate.delete(k)},60000);
client.on(Events.InteractionCreate,async interaction=>{
 try{
  if(interaction.isChatInputCommand()&&interaction.commandName==='zenith'){
   const sub=interaction.options.getSubcommand();
   if(sub==='statut'){await interaction.reply({ephemeral:true,content:client.isReady()?'ZÉNITH BOT : opérationnel.':'Bot indisponible.'});return}
   if(sub==='aide'){await interaction.reply({ephemeral:true,content:'Le portail web permet de transmettre les appels RP. Les boutons du salon servent à prendre en charge ou clôturer une demande.'});return}
  }
  if(interaction.isButton()&&(interaction.customId.startsWith('zen_accept:')||interaction.customId.startsWith('zen_close:'))){
   const [action,id]=interaction.customId.split(':');
   const roleId=process.env.DISPATCH_ROLE_ID;
   if(roleId&&!interaction.member.roles?.cache?.has(roleId))return interaction.reply({ephemeral:true,content:'Vous ne disposez pas du rôle autorisé pour gérer les appels.'});
   const msg=interaction.message;const embed=EmbedBuilder.from(msg.embeds[0]);
   if(action==='zen_accept'){embed.addFields({name:'Prise en charge',value:'Par '+interaction.user.tag});}
   else{embed.addFields({name:'Clôture',value:'Par '+interaction.user.tag});}
   await msg.edit({embeds:[embed],components:[]});await interaction.reply({ephemeral:true,content:id+' : '+(action==='zen_accept'?'pris en charge':'clôturé')+'.'});
  }
 }catch(e){console.error(e);if(interaction.isRepliable()&&!interaction.replied)await interaction.reply({ephemeral:true,content:'Une erreur est survenue.'}).catch(()=>{})}
});
const commands=[new SlashCommandBuilder().setName('zenith').setDescription('Commandes du système ZÉNITH').addSubcommand(s=>s.setName('statut').setDescription('Vérifier le statut du bot')).addSubcommand(s=>s.setName('aide').setDescription('Afficher l’aide du système'))].map(c=>c.toJSON());
async function start(){await client.login(process.env.DISCORD_TOKEN);const rest=new REST({version:'10'}).setToken(process.env.DISCORD_TOKEN);await rest.put(Routes.applicationGuildCommands(process.env.CLIENT_ID,process.env.GUILD_ID),{body:commands});const port=process.env.SERVER_PORT||process.env.PORT||3000;app.listen(port,'0.0.0.0',()=>console.log('Site et API ZÉNITH disponibles sur le port '+port))}
start().catch(e=>{console.error(e);process.exit(1)});
