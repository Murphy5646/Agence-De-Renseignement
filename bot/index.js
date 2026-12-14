import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import {
  Client, GatewayIntentBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder,
  ButtonStyle, REST, Routes, SlashCommandBuilder, Events, PermissionFlagsBits,
} from 'discord.js';

const required = ['DISCORD_TOKEN', 'CLIENT_ID', 'GUILD_ID', 'CALLS_CHANNEL_ID'];
for (const key of required) {
  if (!process.env[key]) throw new Error(`Variable d'environnement manquante : ${key}`);
}

const clean = (value, max = 700) => String(value ?? '').trim().slice(0, max);
const dbPath = process.env.DATABASE_PATH || './data/zenith.sqlite';
fs.mkdirSync(path.dirname(path.resolve(dbPath)), { recursive: true });
const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.exec(`
  CREATE TABLE IF NOT EXISTS reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    reference TEXT UNIQUE,
    category TEXT NOT NULL,
    title TEXT NOT NULL,
    author TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS mandates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    reference TEXT UNIQUE,
    title TEXT NOT NULL,
    subject TEXT NOT NULL,
    reason TEXT NOT NULL,
    issuer TEXT NOT NULL,
    assignee TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'EN COURS',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    closed_at TEXT NOT NULL DEFAULT ''
  );
`);

const allMandates = db.prepare('SELECT * FROM mandates ORDER BY id DESC');
const allReports = db.prepare('SELECT * FROM reports ORDER BY id DESC');
const findReport = db.prepare('SELECT * FROM reports WHERE reference = ?');
const createReport = db.transaction((data) => {
  const now = new Date().toISOString();
  const result = db.prepare('INSERT INTO reports (category, title, author, content, created_at) VALUES (@category, @title, @author, @content, @now)').run({ ...data, now });
  const reference = 'RPT-' + String(result.lastInsertRowid).padStart(4, '0');
  db.prepare('UPDATE reports SET reference = ? WHERE id = ?').run(reference, result.lastInsertRowid);
  return findReport.get(reference);
});
const findMandate = db.prepare('SELECT * FROM mandates WHERE reference = ?');
const createMandate = db.transaction((data) => {
  const now = new Date().toISOString();
  const result = db.prepare(`
    INSERT INTO mandates (title, subject, reason, issuer, assignee, created_at, updated_at)
    VALUES (@title, @subject, @reason, @issuer, @assignee, @now, @now)
  `).run({ ...data, now });
  const reference = 'ZEN-' + String(result.lastInsertRowid).padStart(4, '0');
  db.prepare('UPDATE mandates SET reference = ? WHERE id = ?').run(reference, result.lastInsertRowid);
  return findMandate.get(reference);
});
const closeMandate = db.prepare(`
  UPDATE mandates SET status = 'CLOS', updated_at = ?, closed_at = ?
  WHERE reference = ? AND status <> 'CLOS'
`);

async function publishMandate(mandate) {
  const channel = await client.channels.fetch(process.env.CALLS_CHANNEL_ID);
  if (!channel?.isTextBased() || typeof channel.send !== 'function') throw new Error('Salon Discord invalide ou inaccessible.');
  const embed = new EmbedBuilder().setColor(0x687887)
    .setTitle('Nouveau mandat ZÉNITH · ' + mandate.reference)
    .setDescription('Dossier fictif créé pour le jeu de rôle.')
    .addFields(
      { name: 'Intitulé', value: clean(mandate.title, 120) || 'Non renseigné' },
      { name: 'Personne concernée (RP)', value: clean(mandate.subject, 120) || 'Non renseignée', inline: true },
      { name: 'Émetteur', value: clean(mandate.issuer, 120) || 'Non renseigné', inline: true },
      { name: 'Motif RP', value: clean(mandate.reason, 700) || 'Non renseigné' },
      { name: 'Attribué à', value: clean(mandate.assignee, 120) || 'Non attribué' }
    ).setTimestamp(new Date(mandate.created_at));
  await channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
}

const client = new Client({ intents: [GatewayIntentBits.Guilds] });
const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '20kb' }));
// Autorise le portail GitHub Pages même si une ancienne valeur incorrecte
// (par exemple l'URL github.com du dépôt) est encore présente dans FadeHost.
const allowedOrigins = new Set([
  'https://murphy5646.github.io',
  ...(process.env.ALLOWED_ORIGINS || '').split(',').map(value => value.trim()).filter(Boolean)
]);
app.get('/', (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({
    service: 'ZÉNITH API',
    site: 'Site-45',
    apiReady: true,
    botReady: client.isReady(),
    status: client.isReady() ? 'online' : 'bot-offline'
  });
});

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin)) return callback(null, true);
    return callback(new Error('Origine non autorisée par CORS.'));
  },
  methods: ['GET', 'POST'],
  allowedHeaders: ['Content-Type']
}));

app.get('/api/status', (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ ok: true, apiReady: true, botReady: client.isReady(), botName: client.user?.username || 'ZÉNITH BOT' });
});
app.get('/api/mandates', (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ mandates: allMandates.all() });
});
app.get('/api/reports', (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ reports: allReports.all() });
});
app.get('/api/reports/:ref', (req, res) => {
  const report = findReport.get(clean(req.params.ref, 20).toUpperCase());
  if (!report) return res.status(404).json({ error: 'Rapport introuvable.' });
  res.json({ report });
});

app.get('/api/mandates/:ref', (req, res) => {
  const mandate = findMandate.get(clean(req.params.ref, 20).toUpperCase());
  if (!mandate) return res.status(404).json({ error: 'Mandat introuvable.' });
  res.json({ mandate });
});

app.post('/api/calls', async (req, res) => {
  const body = req.body || {};
  const issuer = clean(body.issuer, 80);
  const priority = clean(body.priority, 20);
  const target = clean(body.target, 80);
  const originReference = clean(body.reference, 50);
  const reason = clean(body.reason, 700);
  const location = clean(body.location, 100);

  if (!['Conseil O5', 'Directeur général', 'Directeur général adjoint (délégation)'].includes(issuer) ||
      !['Normale', 'Haute', 'Prioritaire'].includes(priority) ||
      !target || !originReference || !reason) {
    return res.status(400).json({ error: 'Champs invalides ou manquants.' });
  }
  if (!client.isReady()) return res.status(503).json({ error: 'Le bot Discord est hors ligne.' });

  let mandate;
  try {
    mandate = createMandate({
      title: 'Appel ZÉNITH — ' + originReference,
      subject: target,
      reason: reason + (location ? ' | Secteur RP : ' + location : ''),
      issuer,
      assignee: ''
    });
    const channel = await client.channels.fetch(process.env.CALLS_CHANNEL_ID);
    if (!channel?.isTextBased() || !channel.send) throw new Error('Salon Discord invalide ou inaccessible.');

    const embed = new EmbedBuilder()
      .setColor(priority === 'Prioritaire' ? 0xb6bfc8 : priority === 'Haute' ? 0x8296aa : 0x566575)
      .setTitle('Nouvel appel ZÉNITH · ' + mandate.reference)
      .setDescription('Demande fictive destinée au jeu de rôle.')
      .addFields(
        { name: 'Autorité', value: issuer, inline: true },
        { name: 'Priorité', value: priority, inline: true },
        { name: 'Personne concernée (RP)', value: target },
        { name: 'Référence d’origine', value: originReference },
        { name: 'Motif RP', value: reason },
        ...(location ? [{ name: 'Secteur RP', value: location }] : [])
      ).setTimestamp();

    await channel.send({
      embeds: [embed],
      components: [new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('close:' + mandate.reference)
          .setLabel('Clôturer le dossier').setStyle(ButtonStyle.Secondary)
      )],
      allowedMentions: { parse: [] }
    });
    return res.status(201).json({ ok: true, callId: mandate.reference });
  } catch (error) {
    console.error('Échec de transmission :', error);
    if (mandate) db.prepare('DELETE FROM mandates WHERE reference = ?').run(mandate.reference);
    return res.status(503).json({ error: 'Transmission Discord impossible. Aucun appel n’a été conservé.' });
  }
});

const commands = [
  new SlashCommandBuilder().setName('appel-creer').setDescription('Créer un appel RP ZÉNITH')
    .addStringOption(o => o.setName('autorite').setDescription('Autorité mandante').setRequired(true).addChoices(
      { name: 'Conseil O5', value: 'Conseil O5' },
      { name: 'Directeur général', value: 'Directeur général' },
      { name: 'Directeur général adjoint (délégation)', value: 'Directeur général adjoint (délégation)' }))
    .addStringOption(o => o.setName('priorite').setDescription('Priorité de la demande').setRequired(true).addChoices(
      { name: 'Normale', value: 'Normale' }, { name: 'Haute', value: 'Haute' }, { name: 'Prioritaire', value: 'Prioritaire' }))
    .addStringOption(o => o.setName('personne').setDescription('Personne concernée (RP)').setRequired(true).setMaxLength(80))
    .addStringOption(o => o.setName('reference-origine').setDescription('Référence d’origine').setRequired(true).setMaxLength(50))
    .addStringOption(o => o.setName('motif').setDescription('Motif RP').setRequired(true).setMaxLength(700))
    .addStringOption(o => o.setName('secteur').setDescription('Installation ou secteur RP').setMaxLength(100)),
  new SlashCommandBuilder().setName('appel-liste').setDescription('Afficher les appels RP ZÉNITH'),
  new SlashCommandBuilder().setName('mandat-creer').setDescription('Créer un mandat RP ZÉNITH')
    .addStringOption(o => o.setName('titre').setDescription('Intitulé RP').setRequired(true).setMaxLength(120))
    .addStringOption(o => o.setName('personne').setDescription('Personne concernée (RP)').setRequired(true).setMaxLength(120))
    .addStringOption(o => o.setName('motif').setDescription('Motif RP').setRequired(true).setMaxLength(700))
    .addStringOption(o => o.setName('emetteur').setDescription('Autorité émettrice').setRequired(true).setMaxLength(120))
    .addStringOption(o => o.setName('attribue-a').setDescription('Membre chargé du dossier').setMaxLength(120)),
  new SlashCommandBuilder().setName('mandat-liste').setDescription('Afficher les derniers mandats RP'),
  new SlashCommandBuilder().setName('mandat-cloturer').setDescription('Clôturer un mandat RP')
    .addStringOption(o => o.setName('reference').setDescription('Référence ZEN-0001').setRequired(true).setMaxLength(20)),
  new SlashCommandBuilder().setName('appel-cloturer').setDescription('Clôturer un appel RP ZÉNITH')
    .addStringOption(o => o.setName('reference').setDescription('Référence ZEN-0001').setRequired(true).setMaxLength(20)),
  new SlashCommandBuilder().setName('rapport-creer').setDescription('Créer un rapport RP ZÉNITH')
    .addStringOption(o => o.setName('categorie').setDescription('Catégorie du rapport').setRequired(true).addChoices(
      { name: 'Compte rendu', value: 'Compte rendu' }, { name: 'Incident RP', value: 'Incident RP' },
      { name: 'Observation', value: 'Observation' }, { name: 'Administratif', value: 'Administratif' },
      { name: 'Autre', value: 'Autre' }))
    .addStringOption(o => o.setName('titre').setDescription('Titre du rapport').setRequired(true).setMaxLength(120))
    .addStringOption(o => o.setName('contenu').setDescription('Contenu du rapport RP').setRequired(true).setMaxLength(1500)),
  new SlashCommandBuilder().setName('rapport-liste').setDescription('Consulter les derniers rapports RP'),
  new SlashCommandBuilder().setName('zenith').setDescription('Commandes générales ZÉNITH')
    .addSubcommand(s => s.setName('statut').setDescription('Statut du bot'))
    .addSubcommand(s => s.setName('aide').setDescription('Liste des commandes'))
].map(command => command.toJSON());

client.on(Events.InteractionCreate, async interaction => {
  try {
    if (interaction.isChatInputCommand()) {
      if (interaction.commandName === 'appel-creer') {
        const issuer = interaction.options.getString('autorite');
        const priority = interaction.options.getString('priorite');
        const target = clean(interaction.options.getString('personne'), 80);
        const originReference = clean(interaction.options.getString('reference-origine'), 50);
        const reason = clean(interaction.options.getString('motif'), 700);
        const location = clean(interaction.options.getString('secteur'), 100);
        const mandate = createMandate({
          title: 'Appel ZÉNITH — ' + originReference,
          subject: target,
          reason: reason + (location ? ' | Secteur RP : ' + location : ''),
          issuer,
          assignee: ''
        });
        try {
          const channel = await client.channels.fetch(process.env.CALLS_CHANNEL_ID);
          if (!channel?.isTextBased() || !channel.send) throw new Error('Salon Discord inaccessible.');
          const embed = new EmbedBuilder().setColor(priority === 'Prioritaire' ? 0xb6bfc8 : priority === 'Haute' ? 0x8296aa : 0x566575)
            .setTitle('Nouvel appel ZÉNITH · ' + mandate.reference)
            .setDescription('Demande fictive destinée au jeu de rôle.')
            .addFields(
              { name: 'Autorité', value: issuer, inline: true },
              { name: 'Priorité', value: priority, inline: true },
              { name: 'Personne concernée (RP)', value: target },
              { name: 'Référence d’origine', value: originReference },
              { name: 'Motif RP', value: reason },
              ...(location ? [{ name: 'Secteur RP', value: location }] : [])
            ).setTimestamp();
          await channel.send({ embeds: [embed], components: [new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('close:' + mandate.reference).setLabel('Clôturer le dossier').setStyle(ButtonStyle.Secondary)
          )], allowedMentions: { parse: [] } });
        } catch (error) {
          console.error('Publication de l’appel impossible :', error);
          db.prepare('DELETE FROM mandates WHERE reference = ?').run(mandate.reference);
          return interaction.reply({ ephemeral: true, content: 'Impossible de publier l’appel dans le salon configuré. Vérifie les permissions du bot.' });
        }
        return interaction.reply({ ephemeral: true, content: `Appel RP **${mandate.reference}** créé et transmis au salon ZÉNITH.` });
      }
      if (interaction.commandName === 'appel-liste') {
        const rows = allMandates.all().filter(m => m.title.startsWith('Appel ZÉNITH')).slice(0, 10);
        return interaction.reply({ ephemeral: true, content: rows.length
          ? rows.map(m => `**${m.reference}** — ${m.title} [${m.status}]`).join('\\n')
          : 'Aucun appel RP enregistré.' });
      }
      if (interaction.commandName === 'mandat-creer') {
        const mandate = createMandate({
          title: clean(interaction.options.getString('titre'), 120),
          subject: clean(interaction.options.getString('personne'), 120),
          reason: clean(interaction.options.getString('motif'), 700),
          issuer: clean(interaction.options.getString('emetteur'), 120),
          assignee: clean(interaction.options.getString('attribue-a'), 120)
        });
        try {
          await publishMandate(mandate);
        } catch (error) {
          console.error('Publication du mandat impossible :', error);
          db.prepare('DELETE FROM mandates WHERE reference = ?').run(mandate.reference);
          return interaction.reply({ ephemeral: true, content: 'Impossible de publier le mandat dans le salon configuré. Vérifie CALLS_CHANNEL_ID et les permissions du bot.' });
        }
        return interaction.reply({
          content: `Mandat RP **${mandate.reference}** publié dans le salon et ajouté au registre.\\n**Objet :** ${mandate.title}\\n**Personne :** ${mandate.subject}\\n**Émetteur :** ${mandate.issuer}`,
          allowedMentions: { parse: [] }
        });
      }
      if (interaction.commandName === 'mandat-liste') {
        const rows = allMandates.all().slice(0, 10);
        return interaction.reply({
          ephemeral: true,
          content: rows.length ? rows.map(m => `**${m.reference}** — ${m.title} [${m.status}]`).join('\n') : 'Aucun mandat RP.'
        });
      }
      if (interaction.commandName === 'mandat-cloturer') {
        const reference = clean(interaction.options.getString('reference'), 20).toUpperCase();
        const mandate = findMandate.get(reference);
        if (!mandate) return interaction.reply({ ephemeral: true, content: 'Mandat introuvable.' });
        if (mandate.status === 'CLOS') return interaction.reply({ ephemeral: true, content: 'Ce mandat est déjà clôturé.' });
        const now = new Date().toISOString();
        closeMandate.run(now, now, reference);
        return interaction.reply({ content: `Mandat RP **${reference}** clôturé. Le registre est actualisé.` });
      }
      if (interaction.commandName === 'appel-cloturer') {
        const reference = clean(interaction.options.getString('reference'), 20).toUpperCase();
        const mandate = findMandate.get(reference);
        if (!mandate || !mandate.title.startsWith('Appel ZÉNITH')) return interaction.reply({ ephemeral: true, content: 'Appel introuvable. Vérifie la référence.' });
        if (mandate.status === 'CLOS') return interaction.reply({ ephemeral: true, content: 'Cet appel est déjà clôturé.' });
        const now = new Date().toISOString();
        closeMandate.run(now, now, reference);
        return interaction.reply({ content: `Appel RP **${reference}** clôturé. Le registre est actualisé.` });
      }
      if (interaction.commandName === 'rapport-creer') {
        const report = createReport({
          category: interaction.options.getString('categorie'),
          title: clean(interaction.options.getString('titre'), 120),
          author: interaction.user.tag,
          content: clean(interaction.options.getString('contenu'), 1500)
        });
        const channel = await client.channels.fetch(process.env.CALLS_CHANNEL_ID);
        if (!channel?.isTextBased() || !channel.send) {
          db.prepare('DELETE FROM reports WHERE reference = ?').run(report.reference);
          return interaction.reply({ ephemeral: true, content: 'Salon de publication inaccessible. Rapport non conservé.' });
        }
        const embed = new EmbedBuilder().setColor(0x687887).setTitle('Rapport ZÉNITH · ' + report.reference)
          .setDescription('Document fictif destiné au jeu de rôle.')
          .addFields(
            { name: 'Catégorie', value: report.category, inline: true },
            { name: 'Auteur', value: report.author, inline: true },
            { name: 'Titre', value: report.title },
            { name: 'Compte rendu', value: report.content }
          ).setTimestamp(new Date(report.created_at));
        try {
          await channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
        } catch (error) {
          db.prepare('DELETE FROM reports WHERE reference = ?').run(report.reference);
          throw error;
        }
        return interaction.reply({ ephemeral: true, content: `Rapport **${report.reference}** créé, publié et archivé.` });
      }
      if (interaction.commandName === 'rapport-liste') {
        const rows = allReports.all().slice(0, 10);
        return interaction.reply({
          ephemeral: true,
          content: rows.length ? rows.map(r => `**${r.reference}** — ${r.title} (${r.category}) · ${r.author}`).join('\n') : 'Aucun rapport RP enregistré.'
        });
      }
      if (interaction.commandName === 'zenith') {
        const answer = interaction.options.getSubcommand() === 'statut'
          ? (client.isReady() ? 'Bot opérationnel.' : 'Bot indisponible.')
          : '/appel-creer · /appel-liste · /appel-cloturer · /mandat-creer · /mandat-liste · /mandat-cloturer · /rapport-creer · /rapport-liste · /zenith statut';
        return interaction.reply({ ephemeral: true, content: answer });
      }
    }

    if (interaction.isButton() && interaction.customId.startsWith('close:')) {
      const reference = clean(interaction.customId.slice(6), 20).toUpperCase();
      const mandate = findMandate.get(reference);
      if (!mandate) return interaction.reply({ ephemeral: true, content: 'Mandat introuvable.' });
      if (mandate.status === 'CLOS') return interaction.reply({ ephemeral: true, content: 'Ce mandat est déjà clôturé.' });
      const now = new Date().toISOString();
      closeMandate.run(now, now, reference);
      await interaction.message.edit({ components: [] });
      return interaction.reply({ ephemeral: true, content: reference + ' clôturé.' });
    }
  } catch (error) {
    console.error('Erreur interaction Discord :', error);
    if (interaction.isRepliable() && !interaction.replied && !interaction.deferred) {
      await interaction.reply({ ephemeral: true, content: 'Une erreur est survenue pendant le traitement.' }).catch(() => {});
    }
  }
});

async function start() {
  const port = Number(process.env.PORT || process.env.SERVER_PORT || 3000);
  app.listen(port, '0.0.0.0', () => console.log('API ZÉNITH démarrée sur le port ' + port));
  await client.login(process.env.DISCORD_TOKEN);
  console.log('Bot Discord connecté.');
  try {
    const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);
    await rest.put(Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID), { body: commands });
    console.log('Commandes slash enregistrées.');
  } catch (error) {
    console.error('Le bot est connecté, mais la mise à jour des commandes slash a échoué :', error);
  }
}
start().catch(error => {
  console.error('Démarrage impossible :', error);
  process.exit(1);
});
