import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import {
  Client, GatewayIntentBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder,
  ButtonStyle, REST, Routes, SlashCommandBuilder, Events, PermissionFlagsBits,
  ModalBuilder, TextInputBuilder, TextInputStyle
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
  CREATE TABLE IF NOT EXISTS members (
    user_id TEXT PRIMARY KEY,
    grade TEXT NOT NULL,
    updated_by TEXT NOT NULL,
    updated_at TEXT NOT NULL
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
    site: 'Site-22',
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
  new SlashCommandBuilder().setName('mandat-creer').setDescription('Créer un mandat RP ZÉNITH')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addStringOption(o => o.setName('titre').setDescription('Intitulé RP').setRequired(true).setMaxLength(120))
    .addStringOption(o => o.setName('personne').setDescription('Personne concernée (RP)').setRequired(true).setMaxLength(120))
    .addStringOption(o => o.setName('motif').setDescription('Motif RP').setRequired(true).setMaxLength(700))
    .addStringOption(o => o.setName('emetteur').setDescription('Autorité émettrice').setRequired(true).setMaxLength(120))
    .addStringOption(o => o.setName('attribue-a').setDescription('Membre chargé du dossier').setMaxLength(120)),
  new SlashCommandBuilder().setName('mandat-liste').setDescription('Afficher les derniers mandats RP')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
  new SlashCommandBuilder().setName('mandat-cloturer').setDescription('Clôturer un mandat RP')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addStringOption(o => o.setName('reference').setDescription('Référence ZEN-0001').setRequired(true).setMaxLength(20)),
  new SlashCommandBuilder().setName('appel-cloturer').setDescription('Clôturer un appel RP ZÉNITH')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addStringOption(o => o.setName('reference').setDescription('Référence ZEN-0001').setRequired(true).setMaxLength(20)),
  new SlashCommandBuilder().setName('rapport-creer').setDescription('Créer un rapport RP ZÉNITH')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addStringOption(o => o.setName('categorie').setDescription('Catégorie du rapport').setRequired(true).addChoices(
      { name: 'Compte rendu', value: 'Compte rendu' }, { name: 'Incident RP', value: 'Incident RP' },
      { name: 'Observation', value: 'Observation' }, { name: 'Administratif', value: 'Administratif' },
      { name: 'Autre', value: 'Autre' }))
    .addStringOption(o => o.setName('titre').setDescription('Titre du rapport').setRequired(true).setMaxLength(120))
    .addStringOption(o => o.setName('contenu').setDescription('Contenu du rapport RP').setRequired(true).setMaxLength(1500)),
  new SlashCommandBuilder().setName('rapport-liste').setDescription('Consulter les derniers rapports RP')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
  new SlashCommandBuilder().setName('zenith').setDescription('Commandes générales ZÉNITH')
    .addSubcommand(s => s.setName('panel').setDescription('Ouvrir le centre de gestion administrateur'))
    .addSubcommand(s => s.setName('statut').setDescription('Statut du bot'))
    .addSubcommand(s => s.setName('aide').setDescription('Liste des commandes'))
].map(command => command.toJSON());

client.on(Events.InteractionCreate, async interaction => {
  try {
    if (interaction.isChatInputCommand()) {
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
      if (interaction.commandName === 'zenith' && interaction.options.getSubcommand() === 'panel') {
        if (interaction.user.id !== '1321096321599410218') {
          return interaction.reply({ ephemeral: true, content: 'Accès refusé. Ce centre de gestion est réservé à l’administrateur ZÉNITH.' });
        }
        const open = db.prepare("SELECT COUNT(*) AS n FROM mandates WHERE status <> 'CLOS'").get().n;
        const total = db.prepare('SELECT COUNT(*) AS n FROM mandates').get().n;
        const reports = db.prepare('SELECT COUNT(*) AS n FROM reports').get().n;
        const embed = new EmbedBuilder().setColor(0x687887)
          .setTitle('ZÉNITH · CENTRE DE GESTION')
          .setDescription('**Panneau administrateur**\\nGestion centralisée des dossiers RP directement depuis Discord.')
          .addFields(
            { name: 'Appels / mandats ouverts', value: String(open), inline: true },
            { name: 'Dossiers enregistrés', value: String(total), inline: true },
            { name: 'Rapports archivés', value: String(reports), inline: true },
            { name: 'Accès', value: 'Administrateur autorisé', inline: true },
            { name: 'Hiérarchie', value: '19 grades militaires · sans spécialisation', inline: true }
          ).setFooter({ text: 'ZÉNITH · Interface privée administrateur' }).setTimestamp();
        const rows = [
          new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('zpanel:calls').setLabel('Appels ouverts').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('zpanel:mandates').setLabel('Mandats').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('zpanel:reports').setLabel('Rapports').setStyle(ButtonStyle.Secondary)
          ),
          new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('zpanel:newreport').setLabel('Créer un rapport').setStyle(ButtonStyle.Primary),
            new ButtonBuilder().setCustomId('zpanel:grade').setLabel('Attribuer un grade').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('zpanel:refresh').setLabel('Actualiser').setStyle(ButtonStyle.Secondary)
          )
        ];
        return interaction.reply({ ephemeral: true, embeds: [embed], components: rows });
      }
        const answer = interaction.options.getSubcommand() === 'statut'
          ? (client.isReady() ? 'Bot opérationnel.' : 'Bot indisponible.')
          : '/mandat-creer · /mandat-liste · /mandat-cloturer · /appel-cloturer · /rapport-creer · /rapport-liste · /zenith statut';
        return interaction.reply({ ephemeral: true, content: answer });
      }
    }

    if (interaction.isButton() && interaction.customId.startsWith('zpanel:')) {
      if (interaction.user.id !== '1321096321599410218') {
        return interaction.reply({ ephemeral: true, content: 'Accès refusé.' });
      }
      const action = interaction.customId.split(':')[1];
      if (action === 'newreport') {
        const modal = new ModalBuilder().setCustomId('zpanel:reportmodal').setTitle('Nouveau rapport ZÉNITH');
        const category = new TextInputBuilder().setCustomId('category').setLabel('Catégorie').setStyle(TextInputStyle.Short).setMaxLength(40).setRequired(true).setPlaceholder('Compte rendu / Incident RP / Observation');
        const title = new TextInputBuilder().setCustomId('title').setLabel('Titre du rapport').setStyle(TextInputStyle.Short).setMaxLength(120).setRequired(true);
        const content = new TextInputBuilder().setCustomId('content').setLabel('Compte rendu RP').setStyle(TextInputStyle.Paragraph).setMaxLength(1500).setRequired(true);
        modal.addComponents(
          new ActionRowBuilder().addComponents(category),
          new ActionRowBuilder().addComponents(title),
          new ActionRowBuilder().addComponents(content)
        );
        return interaction.showModal(modal);
      }
      if (action === 'grade') {
        const modal = new ModalBuilder().setCustomId('zpanel:grademodal').setTitle('Attribuer un grade');
        const user = new TextInputBuilder().setCustomId('userid').setLabel('Identifiant Discord du membre').setStyle(TextInputStyle.Short).setMaxLength(25).setRequired(true);
        const grade = new TextInputBuilder().setCustomId('grade').setLabel('Grade exact').setStyle(TextInputStyle.Short).setMaxLength(40).setRequired(true).setPlaceholder('Ex. Capitaine');
        modal.addComponents(new ActionRowBuilder().addComponents(user), new ActionRowBuilder().addComponents(grade));
        return interaction.showModal(modal);
      }
      if (action === 'refresh') {
        const open = db.prepare("SELECT COUNT(*) AS n FROM mandates WHERE status <> 'CLOS'").get().n;
        const total = db.prepare('SELECT COUNT(*) AS n FROM mandates').get().n;
        const reports = db.prepare('SELECT COUNT(*) AS n FROM reports').get().n;
        const embed = new EmbedBuilder().setColor(0x687887).setTitle('ZÉNITH · CENTRE DE GESTION')
          .setDescription('**Panneau administrateur actualisé.**')
          .addFields(
            { name: 'Dossiers ouverts', value: String(open), inline: true },
            { name: 'Mandats total', value: String(total), inline: true },
            { name: 'Rapports', value: String(reports), inline: true }
          ).setTimestamp();
        return interaction.update({ embeds: [embed] });
      }
      if (action === 'calls') {
        const rows = db.prepare("SELECT reference,title,subject,status,created_at FROM mandates WHERE status <> 'CLOS' ORDER BY id DESC LIMIT 10").all();
        const embed = new EmbedBuilder().setColor(0x687887).setTitle('ZÉNITH · APPELS OUVERTS')
          .setDescription(rows.length ? rows.map(m => `**${m.reference}** · ${m.title}\\nPersonne RP : ${m.subject} · ${m.status}`).join('\\n\\n') : 'Aucun appel ouvert.');
        const components = rows.slice(0, 5).map(m => new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId('zpanel:close:' + m.reference).setLabel('Clôturer ' + m.reference).setStyle(ButtonStyle.Secondary)
        ));
        return interaction.reply({ ephemeral: true, embeds: [embed], components });
      }
      if (action === 'close') {
        const reference = clean(interaction.customId.split(':')[2], 20).toUpperCase();
        const mandate = findMandate.get(reference);
        if (!mandate) return interaction.reply({ ephemeral: true, content: 'Dossier introuvable.' });
        if (mandate.status === 'CLOS') return interaction.reply({ ephemeral: true, content: 'Dossier déjà clôturé.' });
        const now = new Date().toISOString();
        closeMandate.run(now, now, reference);
        return interaction.reply({ ephemeral: true, content: 'Dossier ' + reference + ' clôturé et archivé.' });
      }
      if (action === 'mandates') {
        const rows = allMandates.all().slice(0, 12);
        const embed = new EmbedBuilder().setColor(0x687887).setTitle('ZÉNITH · REGISTRE DES MANDATS')
          .setDescription(rows.length ? rows.map(m => `**${m.reference}** · ${m.title} · ${m.status}\\nResponsable : ${m.assignee || 'Non attribué'}`).join('\\n\\n') : 'Aucun mandat enregistré.');
        return interaction.reply({ ephemeral: true, embeds: [embed] });
      }
      if (action === 'reports') {
        const rows = allReports.all().slice(0, 10);
        const embed = new EmbedBuilder().setColor(0x687887).setTitle('ZÉNITH · RAPPORTS ARCHIVÉS')
          .setDescription(rows.length ? rows.map(r => `**${r.reference}** · ${r.title} · ${r.category}\\nAuteur : ${r.author}`).join('\\n\\n') : 'Aucun rapport enregistré.');
        return interaction.reply({ ephemeral: true, embeds: [embed] });
      }
    }

    if (interaction.isModalSubmit() && interaction.customId === 'zpanel:reportmodal') {
      if (interaction.user.id !== '1321096321599410218') return interaction.reply({ ephemeral: true, content: 'Accès refusé.' });
      const category = clean(interaction.fields.getTextInputValue('category'), 40);
      const title = clean(interaction.fields.getTextInputValue('title'), 120);
      const content = clean(interaction.fields.getTextInputValue('content'), 1500);
      const report = createReport({ category, title, author: interaction.user.tag, content });
      const channel = await client.channels.fetch(process.env.CALLS_CHANNEL_ID);
      if (!channel?.isTextBased() || !channel.send) return interaction.reply({ ephemeral: true, content: 'Rapport archivé, mais salon de publication inaccessible.' });
      const embed = new EmbedBuilder().setColor(0x687887).setTitle('Rapport ZÉNITH · ' + report.reference)
        .addFields(
          { name: 'Catégorie', value: report.category },
          { name: 'Titre', value: report.title },
          { name: 'Auteur', value: report.author },
          { name: 'Compte rendu RP', value: report.content }
        ).setTimestamp(new Date(report.created_at));
      await channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
      return interaction.reply({ ephemeral: true, content: 'Rapport ' + report.reference + ' créé, publié et archivé.' });
    }

    if (interaction.isModalSubmit() && interaction.customId === 'zpanel:grademodal') {
      if (interaction.user.id !== '1321096321599410218') return interaction.reply({ ephemeral: true, content: 'Accès refusé.' });
      const grades = ['Général d’armée','Général de corps d’armée','Général de division','Général de brigade','Colonel','Lieutenant-colonel','Commandant','Capitaine','Lieutenant','Sous-lieutenant','Aspirant','Major','Adjudant-chef','Adjudant','Sergent-chef','Sergent','Caporal-chef','Caporal','Soldat'];
      const userId = clean(interaction.fields.getTextInputValue('userid'), 25);
      const grade = clean(interaction.fields.getTextInputValue('grade'), 40);
      if (!/^\d{17,20}$/.test(userId) || !grades.includes(grade)) {
        return interaction.reply({ ephemeral: true, content: 'Identifiant Discord ou grade invalide. Utilise un des 19 grades officiels.' });
      }
      db.prepare('INSERT INTO members (user_id,grade,updated_by,updated_at) VALUES (?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET grade=excluded.grade,updated_by=excluded.updated_by,updated_at=excluded.updated_at')
        .run(userId, grade, interaction.user.id, new Date().toISOString());
      return interaction.reply({ ephemeral: true, content: 'Grade **' + grade + '** attribué au membre <@' + userId + '>.' });
    }

    if (interaction.isButton() && interaction.customId.startsWith('close:')) {
      if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
        return interaction.reply({ ephemeral: true, content: 'Permission Discord « Gérer le serveur » requise.' });
      }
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
