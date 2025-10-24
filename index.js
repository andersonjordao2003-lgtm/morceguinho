// index.js - Versão final completa (quiz, ranking, loja, tickets, anti-flood, comandos)
// Requisitos: Node 18+, discord.js v14, dotenv
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const {
  Client,
  GatewayIntentBits,
  Partials,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  PermissionsBitField,
  ActivityType
} = require('discord.js');

/* ---------------- ENV ---------------- */
const TOKEN = process.env.TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;
const GUILD_ID = process.env.GUILD_ID;
const SHOP_CHANNEL_ID = process.env.SHOP_CHANNEL_ID || null;
const RANKING_CHANNEL_ID = process.env.RANKING_CHANNEL_ID || null;
const TICKETS_CHANNEL_ID = process.env.TICKETS_CHANNEL_ID || null;
const QUIZ_CHANNEL_ID = process.env.QUIZ_CHANNEL_ID || null; // optional: if not defined, uses channel named 'geral'

if (!TOKEN) {
  console.error('TOKEN não definido no .env — pare e configure antes.');
  process.exit(1);
}

/* ---------------- CONFIG VISUAL ---------------- */
const EMOJI_BAT = '🦇';
const COLOR_GREEN = 0x00ff66;
const COLOR_WARN = 0xffcc00;
const COLOR_RED = 0xff4444;

/* ---------------- DATA ---------------- */
const DATA_FILE = path.join(__dirname, 'data.json');
if (!fs.existsSync(DATA_FILE)) {
  fs.writeFileSync(DATA_FILE, JSON.stringify({
    users: {},
    shop: {
      "1": { name: "🦇 Nitro", price: 500, stock: 5 },
      "2": { name: "🦇 Pix de 50", price: 700, stock: 3 },
      "3": { name: "🦇 Decoração de avatar", price: 300, stock: 10 },
      "4": { name: "🦇 Decoração de perfil", price: 250, stock: 10 }
    },
    settings: {
      rankingMessageId: null,
      shopMessageId: null,
      ticketsMessageId: null
    }
  }, null, 2));
}
let DATA = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
function saveData() { fs.writeFileSync(DATA_FILE, JSON.stringify(DATA, null, 2)); }
function ensureUser(id) { if (!DATA.users[id]) DATA.users[id] = { coins: 0, purchases: [] }; return DATA.users[id]; }

/* ---------------- CLIENT ---------------- */
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers
  ],
  partials: [Partials.Channel]
});

/* ---------------- TIMINGS ---------------- */
const QUIZ_INTERVAL = 30 * 60 * 1000; // 30 min
const QUIZ_RESPONSE_MS = 60 * 1000; // 60s to answer
const RANK_INTERVAL = 5 * 60 * 1000; // 5 min

/* ---------------- QUIZ QUESTIONS (50) ---------------- */
/* Answers in lowercase */
const QUIZ_QUESTIONS = [
  { q: 'Qual é a capital da França?', a: 'paris' },
  { q: 'Em que continente fica o Brasil?', a: 'américa do sul' },
  { q: 'Qual o elemento químico com símbolo O?', a: 'oxigênio' },
  { q: 'Quem escreveu "Dom Quixote"?', a: 'miguel de cervantes' },
  { q: 'Qual planeta é conhecido como Planeta Vermelho?', a: 'marte' },
  { q: 'Quantos segundos há em uma hora?', a: '3600' },
  { q: 'Qual é o idioma oficial do Brasil?', a: 'português' },
  { q: 'Em que país está a cidade de Tóquio?', a: 'japão' },
  { q: 'Qual é o maior oceano do planeta?', a: 'oceano pacífico' },
  { q: 'Quem pintou a Mona Lisa?', a: 'leonardo da vinci' },
  { q: 'Qual o símbolo químico do ouro?', a: 'au' },
  { q: 'Qual é a moeda do Reino Unido?', a: 'libra' },
  { q: 'Quem foi o primeiro homem a pisar na Lua?', a: 'neil armstrong' },
  { q: 'Qual é a fórmula química da água?', a: 'h2o' },
  { q: 'Qual país ganhou a Copa do Mundo de 2018?', a: 'frança' },
  { q: 'Que instrumento mede a pressão atmosférica?', a: 'barômetro' },
  { q: 'Em que ano começou a Segunda Guerra Mundial?', a: '1939' },
  { q: 'Quantos minutos tem uma hora?', a: '60' },
  { q: 'Qual o maior animal terrestre?', a: 'elefante' },
  { q: 'Quem escreveu "Hamlet"?', a: 'william shakespeare' },
  { q: 'Qual é a língua mais falada do mundo?', a: 'chinês mandarim' },
  { q: 'Qual elemento tem símbolo Fe?', a: 'ferro' },
  { q: 'Qual é a capital do Japão?', a: 'tóquio' },
  { q: 'Qual é o menor estado do Brasil em área?', a: 'sergipe' },
  { q: 'Quem compôs a 9ª Sinfonia (Ode à Alegria)?', a: 'beethoven' },
  { q: 'O que significa WWW?', a: 'world wide web' },
  { q: 'Em que país está Machu Picchu?', a: 'peru' },
  { q: 'Qual é a capital da Argentina?', a: 'buenos aires' },
  { q: 'O que a fotossíntese produz essencialmente?', a: 'oxigênio' },
  { q: 'Qual é a maior cadeia de montanhas do mundo?', a: 'andes' },
  { q: 'Qual a unidade de resistência elétrica?', a: 'ohm' },
  { q: 'Quem foi o autor de "1984"?', a: 'george orwell' },
  { q: 'Quantos estados tem o Brasil?', a: '26' },
  { q: 'Qual metal é líquido à temperatura ambiente?', a: 'mercúrio' },
  { q: 'Qual é o maior país do mundo em área?', a: 'rússia' },
  { q: 'Qual é a capital da Itália?', a: 'roma' },
  { q: 'Qual planeta é o maior do sistema solar?', a: 'júpiter' },
  { q: 'Qual é a fórmula da velocidade média (v)?', a: 'distância/tempo' },
  { q: 'Quem descobriu a penicilina?', a: 'alexander fleming' },
  { q: 'Qual é o rio mais longo do mundo?', a: 'nilo' },
  { q: 'Qual é o símbolo químico do sódio?', a: 'na' },
  { q: 'Qual país tem a maior população do mundo?', a: 'china' },
  { q: 'Qual a capital da Austrália?', a: 'camberra' },
  { q: 'Quem pintou "A Noite Estrelada"?', a: 'vincent van gogh' },
  { q: 'Qual elemento tem número atômico 1?', a: 'hidrogênio' },
  { q: 'Qual é o maior deserto quente do mundo?', a: 'sahara' },
  { q: 'Qual a moeda do Japão?', a: 'iene' },
  { q: 'Em que ano o homem chegou à Lua?', a: '1969' }
];

/* ---------------- HELPERS ---------------- */
function safeReply(interaction, payload) {
  try {
    if (interaction.deferred || interaction.replied) return interaction.followUp(payload).catch(()=>{});
    return interaction.reply(payload).catch(()=>{});
  } catch (e) { /* ignore */ }
}
async function ensureTextChannelByIdOrName(guild, id, name) {
  if (id) {
    const ch = await guild.channels.fetch(id).catch(()=>null);
    if (ch && ch.isTextBased()) return ch;
  }
  const found = guild.channels.cache.find(c => c.name === name && c.isTextBased());
  if (found) return found;
  return guild.channels.create({ name, type: ChannelType.GuildText }).catch(()=>null);
}
async function ensureCategory(guild, name) {
  const found = guild.channels.cache.find(c => c.name === name && c.type === ChannelType.GuildCategory);
  if (found) return found;
  return guild.channels.create({ name, type: ChannelType.GuildCategory }).catch(()=>null);
}
async function sendLog(guild, title, description, color = COLOR_GREEN) {
  const ch = guild.channels.cache.find(c => c.name === 'logs-bot' && c.isTextBased());
  if (!ch) return;
  const emb = new EmbedBuilder().setTitle(`${EMOJI_BAT} ${title}`).setDescription(description).setColor(color).setTimestamp();
  ch.send({ embeds: [emb] }).catch(()=>{});
}

/* ---------------- SHOP (main panel) ---------------- */
async function sendShopEmbed(guild) {
  const ch = await ensureTextChannelByIdOrName(guild, SHOP_CHANNEL_ID, 'loja-csi');
  if (!ch) return;
  // remove previous shop bot messages
  try {
    const msgs = await ch.messages.fetch({ limit: 50 });
    for (const m of msgs.values()) {
      if (m.author?.id === client.user.id && m.embeds.length && (m.embeds[0].title||'').includes('Loja')) {
        await m.delete().catch(()=>{});
      }
    }
  } catch(e){}

  const emb = new EmbedBuilder()
    .setTitle(`${EMOJI_BAT} Loja CSI`)
    .setDescription('🛒 **Bem-vindo à Loja CSI!**\n\nEscolha o produto desejado clicando em **Ver produtos** abaixo.')
    .setColor(COLOR_GREEN)
    .setFooter({ text: 'Desenvolvido por Shin 🦇' })
    .setTimestamp();

  const openBtn = new ButtonBuilder().setCustomId('open_products').setLabel('🟢 Ver produtos').setStyle(ButtonStyle.Success).setEmoji(EMOJI_BAT);
  const row = new ActionRowBuilder().addComponents(openBtn);
  const sent = await ch.send({ embeds: [emb], components: [row] }).catch(()=>null);
  if (sent) { DATA.settings.shopMessageId = sent.id; saveData(); console.log('Loja enviada/atualizada.'); }
}

/* ---------------- build product rows (green buttons) ---------------- */
function buildProductRows() {
  const rows = [];
  const entries = Object.entries(DATA.shop || {});
  if (!entries.length) return rows;
  let current = new ActionRowBuilder();
  for (let i=0;i<entries.length;i++){
    const [id,item] = entries[i];
    const label = `${item.name.replace(/^🦇\s*/,'')} — ${item.price} coins (${item.stock} em estoque)`;
    current.addComponents(new ButtonBuilder().setCustomId(`prod_${id}`).setLabel(label.slice(0,80)).setStyle(ButtonStyle.Success));
    if ((i+1)%5 === 0 || i === entries.length-1) { rows.push(current); current = new ActionRowBuilder(); }
  }
  return rows;
}

/* ---------------- create purchase channel & notify ---------------- */
async function createPurchaseChannel(guild, buyer, product) {
  const cat = await ensureCategory(guild, 'compras');
  const safeName = `compra-${buyer.username}`.toLowerCase().replace(/[^a-z0-9\-]/g,'-').slice(0,90);
  const ch = await guild.channels.create({
    name: `🦇-${safeName}`,
    type: ChannelType.GuildText,
    parent: cat?.id || null,
    permissionOverwrites: [
      { id: guild.roles.everyone.id, deny: [PermissionsBitField.Flags.ViewChannel] },
      { id: buyer.id, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages] },
      { id: client.user.id, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages] }
    ],
    reason: `Canal de compra para ${buyer.tag}`
  }).catch(()=>null);

  if (!ch) return null;

  const emb = new EmbedBuilder()
    .setTitle(`${EMOJI_BAT} Compra registrada com sucesso!`)
    .setDescription(`**Produto:** ${product.name}\n**Comprador:** <@${buyer.id}>\n\nAguarde, alguém da equipe irá atender.`)
    .setColor(COLOR_GREEN)
    .setThumbnail(buyer.displayAvatarURL({ dynamic: true }))
    .setFooter({ text: 'Desenvolvido por Shin 🦇' })
    .setTimestamp();

  const finalizeBtn = new ButtonBuilder().setCustomId('finalize_purchase').setLabel('Finalizar pedido').setStyle(ButtonStyle.Danger);
  await ch.send({ content: `<@${buyer.id}>`, embeds: [emb], components: [new ActionRowBuilder().addComponents(finalizeBtn)] }).catch(()=>{});
  sendLog(guild, 'Nova compra', `**${buyer.tag}** comprou **${product.name}** — canal: ${ch}`, COLOR_GREEN);
  return ch;
}
async function finalizePurchase(channel, finalizer) {
  try {
    const msgs = await channel.messages.fetch({ limit: 50 });
    let attendedBy = null;
    for (const m of msgs.values()) {
      if (m.author.bot) continue;
      const mem = await channel.guild.members.fetch(m.author.id).catch(()=>null);
      if (!mem) continue;
      if (mem.permissions.has(PermissionsBitField.Flags.ManageMessages) || mem.permissions.has(PermissionsBitField.Flags.Administrator)) { attendedBy = mem.user; break; }
    }
    sendLog(channel.guild, 'Compra finalizada', `Canal ${channel.name} finalizado por ${finalizer.tag}\nAtendido por: ${attendedBy ? attendedBy.tag : '—'}`, COLOR_GREEN);
    await channel.send({ embeds: [ new EmbedBuilder().setTitle(`${EMOJI_BAT} Finalizando`).setDescription('Fechando o canal em 10 segundos.').setColor(COLOR_GREEN) ] }).catch(()=>{});
    setTimeout(()=> channel.delete().catch(()=>{}), 10000);
  } catch (e) { console.error('finalizePurchase err', e); }
}

/* ---------------- Tickets Panel (visual tidy) ---------------- */
async function sendTicketsMessage(guild) {
  const ch = await ensureTextChannelByIdOrName(guild, TICKETS_CHANNEL_ID, 'Tickets');
  if (!ch) return;
  // remove previous ticket panel messages by bot
  try {
    const msgs = await ch.messages.fetch({ limit: 50 });
    for (const m of msgs.values()) {
      if (m.author?.id === client.user.id && m.embeds.length && (m.embeds[0].title||'').includes('Central de Tickets')) {
        await m.delete().catch(()=>{});
      }
    }
  } catch(e){}

  const emb = new EmbedBuilder()
    .setTitle(`${EMOJI_BAT} Central de Tickets`)
    .setDescription(
      '**Escolha o tipo de atendimento desejado clicando abaixo:**\n\n' +
      '💬 **Dúvidas** — Suporte geral\n' +
      '🚨 **Denúncias** — Reportar conteúdo ou usuário\n' +
      '🌟 **Ser Influencer** — Informações sobre o programa\n' +
      '📸 **Verificação Insta** — Verificação de perfil'
    )
    .setColor(COLOR_GREEN)
    .setFooter({ text: 'Desenvolvido por Shin 🦇' })
    .setTimestamp();

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('ticket_duvidas').setLabel('💬 Dúvidas').setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId('ticket_denuncias').setLabel('🚨 Denúncias').setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId('ticket_influencer').setLabel('🌟 Ser Influencer').setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId('ticket_verificacao').setLabel('📸 Verificação Insta').setStyle(ButtonStyle.Success)
  );

  const sent = await ch.send({ embeds: [emb], components: [row] }).catch(()=>null);
  if (sent) { DATA.settings.ticketsMessageId = sent.id; saveData(); console.log('Tickets panel sent.'); }
}

/* ---------------- ANTI-FLOOD ---------------- */
const floodMap = new Map();
const FLOOD_WINDOW_MS = 10000;
const FLOOD_THRESHOLD = 6;
const AFTER_WARNING_WINDOW_MS = 60000;
const CONTINUE_AFTER_WARNING_COUNT = 2;
const MUTE_MS = 30 * 60 * 1000;

client.on('messageCreate', async (message) => {
  try {
    if (!message.guild || message.author.bot) return;
    const uid = message.author.id;
    const now = Date.now();
    const st = floodMap.get(uid) || { times: [], warnedAt: null, warns: 0, afterWarn: 0, lastContent: null, seqCount: 0, lastChannel: null };

    st.times.push(now);
    st.times = st.times.filter(t => now - t <= FLOOD_WINDOW_MS);

    if (message.content && st.lastContent === message.content && st.lastChannel === message.channel.id) st.seqCount++;
    else st.seqCount = 1;
    st.lastContent = message.content;
    st.lastChannel = message.channel.id;

    if (st.warnedAt && (now - st.warnedAt) <= AFTER_WARNING_WINDOW_MS) st.afterWarn++;

    const many = st.times.length >= FLOOD_THRESHOLD;
    const rep = st.seqCount >= FLOOD_THRESHOLD;

    if (many || rep) {
      if (!st.warnedAt) {
        st.warnedAt = now; st.warns = 1; st.afterWarn = 0;
        try {
          const msgs = await message.channel.messages.fetch({ limit: 50 });
          const toDel = msgs.filter(m => m.author.id === uid && (Date.now() - m.createdTimestamp) < 14*24*60*60*1000);
          if (toDel.size) await message.channel.bulkDelete(toDel, true).catch(()=>{});
        } catch(e){}
        const emb = new EmbedBuilder().setTitle(`${EMOJI_BAT} Aviso de Flood`).setDescription(`<@${uid}>, pare de enviar mensagens repetidas! Caso continue, será silenciado por 30 minutos.`).setColor(COLOR_GREEN).setThumbnail(message.author.displayAvatarURL({ dynamic: true })).setTimestamp();
        await message.channel.send({ embeds: [emb] }).catch(()=>{});
        sendLog(message.guild, 'Aviso Flood', `Usuário ${message.author.tag} recebeu 1º aviso em <#${message.channel.id}>`, COLOR_GREEN);
      } else {
        if (st.warns < 2 && (Date.now() - st.warnedAt) <= AFTER_WARNING_WINDOW_MS) {
          st.warns++;
          const emb2 = new EmbedBuilder().setTitle(`${EMOJI_BAT} Último Aviso`).setDescription(`<@${uid}>, esta é a última advertência. Pare agora ou será silenciado.`).setColor(COLOR_GREEN).setThumbnail(message.author.displayAvatarURL({ dynamic: true })).setTimestamp();
          await message.channel.send({ embeds: [emb2] }).catch(()=>{});
          sendLog(message.guild, 'Aviso Flood Final', `Usuário ${message.author.tag} recebeu 2º aviso em <#${message.channel.id}>`, COLOR_GREEN);
        } else {
          if (st.afterWarn >= CONTINUE_AFTER_WARNING_COUNT) {
            try {
              const mem = await message.guild.members.fetch(uid);
              if (mem && mem.moderatable) {
                await mem.timeout(MUTE_MS, 'Flood repetido após avisos');
                const emb3 = new EmbedBuilder().setTitle(`${EMOJI_BAT} Castigo Aplicado`).setDescription(`Usuário ${message.author.tag} foi silenciado por 30 minutos por flood.`).setColor(COLOR_RED).setThumbnail(message.author.displayAvatarURL({ dynamic: true })).setTimestamp();
                await message.channel.send({ embeds: [emb3] }).catch(()=>{});
                sendLog(message.guild, 'Flood Punicao', `Usuário ${message.author.tag} punido em <#${message.channel.id}>`, COLOR_RED);
              } else {
                sendLog(message.guild, 'Punicao Falhou', `Não foi possível punir ${message.author.tag} - permissões.`, COLOR_RED);
              }
            } catch (e) { console.error('punish err', e); }
            st.warnedAt = null; st.warns = 0; st.afterWarn = 0; st.times = []; st.seqCount = 0;
          }
        }
      }
    }

    floodMap.set(uid, st);
  } catch (e) { console.error('messageCreate flood err', e); }
});

/* ---------------- INTERACTION HANDLER ---------------- */
client.on('interactionCreate', async (interaction) => {
  try {
    // Slash commands
    if (interaction.isChatInputCommand && interaction.isChatInputCommand()) {
      const cmd = interaction.commandName;

      // addcoins
      if (cmd === 'addcoins') {
        if (!interaction.member.permissions.has(PermissionsBitField.Flags.Administrator)) return safeReply(interaction, { content: 'Permissão negada.', ephemeral: true });
        const user = interaction.options.getUser('usuario');
        const quant = interaction.options.getInteger('quantia');
        ensureUser(user.id);
        DATA.users[user.id].coins = (DATA.users[user.id].coins || 0) + quant;
        saveData();
        sendLog(interaction.guild, 'AddCoins', `**${interaction.user.tag}** adicionou **${quant}** coins para **${user.tag}**`, COLOR_GREEN);
        return safeReply(interaction, { content: `${EMOJI_BAT} Adicionados ${quant} CSI Coins para ${user.tag}`, ephemeral: true });
      }

      // addproduto
      if (cmd === 'addproduto') {
        if (!interaction.member.permissions.has(PermissionsBitField.Flags.Administrator)) return safeReply(interaction, { content: 'Permissão negada.', ephemeral: true });
        const nome = interaction.options.getString('nome');
        const preco = interaction.options.getInteger('preco');
        const stock = interaction.options.getInteger('stock') || 1;
        const newId = String(Object.keys(DATA.shop).length + 1);
        DATA.shop[newId] = { name: `${EMOJI_BAT} ${nome}`, price: preco, stock };
        saveData();
        await sendShopEmbed(interaction.guild);
        sendLog(interaction.guild, 'Produto adicionado', `**${nome}** adicionado por ${interaction.user.tag} (${preco} CSI)`, COLOR_GREEN);
        return safeReply(interaction, { content: `${EMOJI_BAT} Produto adicionado: ${nome} — ${preco}`, ephemeral: true });
      }

      // removerproduto
      if (cmd === 'removerproduto') {
        if (!interaction.member.permissions.has(PermissionsBitField.Flags.Administrator)) return safeReply(interaction, { content: 'Permissão negada.', ephemeral: true });
        const id = interaction.options.getString('id');
        if (!DATA.shop[id]) return safeReply(interaction, { content: `${EMOJI_BAT} Produto não encontrado.`, ephemeral: true });
        const name = DATA.shop[id].name;
        delete DATA.shop[id];
        saveData();
        await sendShopEmbed(interaction.guild);
        sendLog(interaction.guild, 'Produto removido', `${name} removido por ${interaction.user.tag}`, COLOR_GREEN);
        return safeReply(interaction, { content: `${EMOJI_BAT} Produto removido: ${name}`, ephemeral: true });
      }

      // clear
      if (cmd === 'clear') {
        if (!interaction.member.permissions.has(PermissionsBitField.Flags.ManageMessages)) return safeReply(interaction, { content: 'Permissão negada.', ephemeral: true });
        const q = interaction.options.getInteger('quantia');
        const del = Math.min(q, 100);
        try {
          const msgs = await interaction.channel.messages.fetch({ limit: del });
          await interaction.channel.bulkDelete(msgs, true).catch(()=>{});
        } catch(e){}
        return safeReply(interaction, { content: `${EMOJI_BAT} ${del} mensagens removidas.`, ephemeral: true });
      }

      // saldo
      if (cmd === 'saldo') {
        ensureUser(interaction.user.id);
        const u = DATA.users[interaction.user.id];
        const emb = new EmbedBuilder().setTitle(`${EMOJI_BAT} Seu saldo`).setDescription(`🪙 Você tem **${u.coins || 0}** CSI Coins`).setColor(COLOR_GREEN);
        return safeReply(interaction, { embeds: [emb], ephemeral: true });
      }
    }

    // Buttons
    if (interaction.isButton && interaction.isButton()) {
      const id = interaction.customId;

      // open products panel (ephemeral)
      if (id === 'open_products') {
        const rows = buildProductRows();
        const emb = new EmbedBuilder().setTitle(`${EMOJI_BAT} Produtos Disponíveis`).setDescription('Clique no produto desejado para ver preço e confirmar.').setColor(COLOR_GREEN).setFooter({ text: 'Desenvolvido por Shin 🦇' });
        return safeReply(interaction, { embeds: [emb], components: rows, ephemeral: true });
      }

      // product chosen
      if (id.startsWith('prod_')) {
        const prodId = id.split('_')[1];
        const prod = DATA.shop[prodId];
        if (!prod) return safeReply(interaction, { content: 'Produto não encontrado.', ephemeral: true });
        ensureUser(interaction.user.id);
        const user = DATA.users[interaction.user.id];
        const emb = new EmbedBuilder().setTitle(`${EMOJI_BAT} Confirmação de Compra`).setDescription(`Produto: **${prod.name}**\nPreço: **${prod.price} coins**\nSeu saldo: **${user.coins || 0} coins**`).setColor(COLOR_GREEN).setFooter({ text: 'Confirme para prosseguir' });
        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId(`confirm_${prodId}`).setLabel('✅ Confirmar').setStyle(ButtonStyle.Success),
          new ButtonBuilder().setCustomId(`cancel_${prodId}`).setLabel('❌ Cancelar').setStyle(ButtonStyle.Danger)
        );
        return safeReply(interaction, { embeds: [emb], components: [row], ephemeral: true });
      }

      // cancel purchase
      if (id.startsWith('cancel_')) {
        return safeReply(interaction, { content: `${EMOJI_BAT} Compra cancelada.`, ephemeral: true });
      }

      // confirm purchase
      if (id.startsWith('confirm_')) {
        const prodId = id.split('_')[1];
        const prod = DATA.shop[prodId];
        if (!prod) return safeReply(interaction, { content: 'Produto não encontrado.', ephemeral: true });
        ensureUser(interaction.user.id);
        const user = DATA.users[interaction.user.id];
        if ((user.coins || 0) < prod.price) return safeReply(interaction, { content: `${EMOJI_BAT} Você não tem CSI Coins suficientes!`, ephemeral: true });

        user.coins -= prod.price;
        user.purchases = user.purchases || [];
        user.purchases.push({ id: prodId, name: prod.name, when: Date.now() });
        if (typeof prod.stock === 'number') prod.stock = Math.max(0, prod.stock - 1);
        saveData();

        const ch = await createPurchaseChannel(interaction.guild, interaction.user, prod);
        return safeReply(interaction, { content: `${EMOJI_BAT} Compra efetuada! Canal: ${ch}`, ephemeral: true });
      }

      // finalize purchase
      if (id === 'finalize_purchase') {
        const ch = interaction.channel;
        await safeReply(interaction, { content: `${EMOJI_BAT} Finalizando canal em 10s...`, ephemeral: true });
        setTimeout(()=> finalizePurchase(ch, interaction.user).catch(()=>{}), 10000);
      }

      // tickets buttons
      if (id.startsWith('ticket_')) {
        const tipoKey = id.split('_')[1];
        const map = { duvidas: 'Dúvidas', denuncias: 'Denúncias', influencer: 'Ser Influencer', verificacao: 'Verificação Insta' };
        const tipo = map[tipoKey] || tipoKey;
        const user = interaction.user;
        const cat = await ensureCategory(interaction.guild, 'tickets');
        const safeName = `${user.username}-${tipo}`.toLowerCase().replace(/[^a-z0-9\-]/g,'-').slice(0,90);
        const tch = await interaction.guild.channels.create({
          name: `${safeName}`,
          type: ChannelType.GuildText,
          parent: cat.id,
          permissionOverwrites: [
            { id: interaction.guild.roles.everyone.id, deny: [PermissionsBitField.Flags.ViewChannel] },
            { id: user.id, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages] },
            { id: client.user.id, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages] }
          ],
          reason: `Ticket ${tipo} - ${user.tag}`
        });

        const emb = new EmbedBuilder().setTitle(`${EMOJI_BAT} Novo Ticket — ${tipo}`).setDescription(`Olá ${user}, aguarde atendimento da equipe.\nQuando finalizado, use o botão Finalizar`).setColor(COLOR_GREEN).setThumbnail(user.displayAvatarURL({ dynamic: true }));
        const finalizeBtn = new ButtonBuilder().setCustomId('finalize_ticket').setLabel('Finalizar atendimento').setStyle(ButtonStyle.Danger);
        await tch.send({ embeds: [emb], components: [new ActionRowBuilder().addComponents(finalizeBtn)] });
        await safeReply(interaction, { content: `${EMOJI_BAT} Ticket criado: ${tch}`, ephemeral: true });
        sendLog(interaction.guild, 'Ticket criado', `Ticket ${tch.name} criado por ${user.tag} — tipo: ${tipo}`, COLOR_GREEN);
      }

      if (id === 'finalize_ticket') {
        const ch = interaction.channel;
        await safeReply(interaction, { content: `${EMOJI_BAT} Finalizando ticket em 10s...`, ephemeral: true });
        const msgs = await ch.messages.fetch({ limit: 50 });
        let attendedBy = null;
        for (const m of msgs.values()) {
          if (m.author.bot) continue;
          const mem = await ch.guild.members.fetch(m.author.id).catch(()=>null);
          if (!mem) continue;
          if (mem.permissions.has(PermissionsBitField.Flags.ManageMessages) || mem.permissions.has(PermissionsBitField.Flags.Administrator)) { attendedBy = mem.user; break; }
        }
        sendLog(ch.guild, 'Ticket finalizado', `Ticket ${ch.name} finalizado por ${interaction.user.tag}\nAtendido por: ${attendedBy ? attendedBy.tag : '—'}`, COLOR_GREEN);
        setTimeout(()=> ch.delete().catch(()=>{}), 10000);
      }
    }
  } catch (err) {
    console.error('Erro interactionCreate:', err);
    try { if (interaction && !interaction.replied) interaction.reply({ content: `${EMOJI_BAT} Erro interno.`, ephemeral: true }); } catch(e){}
  }
});

/* ---------------- QUIZ FLOW ---------------- */
let activeQuiz = null;
async function runQuizOnce(guild) {
  try {
    const ch = await ensureTextChannelByIdOrName(guild, QUIZ_CHANNEL_ID, 'geral');
    if (!ch) return;
    const q = QUIZ_QUESTIONS[Math.floor(Math.random() * QUIZ_QUESTIONS.length)];
    activeQuiz = { answer: q.a.toLowerCase().trim(), answered: false };

    const emb = new EmbedBuilder().setTitle(`${EMOJI_BAT} Quiz CSI`).setDescription(q.q + '\n\nPrimeiro a acertar ganha **50 CSI Coins**!').setColor(COLOR_GREEN).setFooter({ text: 'Responda no chat' }).setTimestamp();
    await ch.send({ embeds: [emb] }).catch(()=>{});

    const collector = ch.createMessageCollector({ time: QUIZ_RESPONSE_MS });
    collector.on('collect', m => {
      if (m.author.bot || activeQuiz.answered) return;
      if (m.content.toLowerCase().trim() === activeQuiz.answer) {
        activeQuiz.answered = true;
        ensureUser(m.author.id);
        DATA.users[m.author.id].coins = (DATA.users[m.author.id].coins || 0) + 50;
        saveData();
        ch.send({ content: `${m.author} acertou e ganhou **50 CSI Coins** ${EMOJI_BAT}` }).catch(()=>{});
        sendLog(guild, 'Quiz - Vencedor', `**${m.author.tag}** ganhou 50 CSI Coins (${q.q})`, COLOR_GREEN);
        collector.stop();
      }
    });
    collector.on('end', ()=> activeQuiz = null);
  } catch (e) { console.error('runQuizOnce err', e); }
}

/* ---------------- RANKING (edit fixed message) ---------------- */
async function updateRankingMessage(guild) {
  try {
    const ch = await ensureTextChannelByIdOrName(guild, RANKING_CHANNEL_ID, 'Ranking');
    if (!ch) return;
    const arr = Object.entries(DATA.users).map(([id,u]) => ({ id, coins: u.coins || 0 }));
    arr.sort((a,b)=> b.coins - a.coins);
    const top = arr.slice(0,10);
    const desc = top.length ? top.map((u,i)=> `**${i+1}.** <@${u.id}> — **${u.coins}** CSI Coins`).join('\n') : 'Ainda sem dados';
    const emb = new EmbedBuilder().setTitle(`${EMOJI_BAT} Top 10 — CSI Coins`).setDescription(desc).setColor(COLOR_GREEN).setTimestamp();

    const msgId = DATA.settings.rankingMessageId;
    if (msgId) {
      const msg = await ch.messages.fetch(msgId).catch(()=>null);
      if (msg) return msg.edit({ embeds: [emb] }).catch(()=>{});
    }
    const sent = await ch.send({ embeds: [emb] }).catch(()=>null);
    if (sent) { DATA.settings.rankingMessageId = sent.id; saveData(); }
  } catch (e) { console.error('updateRankingMessage err', e); }
}

/* ---------------- READY (setup) ---------------- */
client.once('ready', async () => {
  console.log(`🦇 Bot online como ${client.user.tag}`);
  client.user.setPresence({
    activities: [{ name: 'Online | monitorando os sedutores', type: ActivityType.Watching }],
    status: 'online'
  });

  // pick guild
  let guild = null;
  if (GUILD_ID) guild = client.guilds.cache.get(GUILD_ID) || await client.guilds.fetch(GUILD_ID).catch(()=>null);
  if (!guild) guild = client.guilds.cache.first();
  if (!guild) { console.error('Guild not found'); return; }

  // ensure channels/panels
  await sendShopEmbed(guild);
  await sendTicketsMessage(guild);
  await updateRankingMessage(guild);

  // schedule intervals
  setInterval(()=> runQuizOnce(guild).catch(()=>{}), QUIZ_INTERVAL);
  setInterval(()=> updateRankingMessage(guild).catch(()=>{}), RANK_INTERVAL);

  // run once at startup
  runQuizOnce(guild).catch(()=>{});
  updateRankingMessage(guild).catch(()=>{});

  // register slash commands for guild (if CLIENT_ID & GUILD_ID provided)
  (async function registerSlashCommands() {
    try {
      if (!CLIENT_ID || !GUILD_ID) return console.log('CLIENT_ID or GUILD_ID not set — skipping slash registration.');
      const rest = new (require('@discordjs/rest').REST)({ version: '10' }).setToken(TOKEN);
      const { Routes } = require('discord-api-types/v10');
      const commands = [
        {
          name: 'addcoins', description: 'Adiciona CSI Coins a um usuário (admin)',
          options: [{ name: 'usuario', type: 6, description: 'Usuário', required: true }, { name: 'quantia', type: 4, description: 'Quantidade', required: true }]
        },
        {
          name: 'addproduto', description: 'Adiciona produto à loja (admin)',
          options: [{ name: 'nome', type: 3, description: 'Nome', required: true }, { name: 'preco', type: 4, description: 'Preço', required: true }, { name: 'stock', type: 4, description: 'Estoque', required: false }]
        },
        { name: 'removerproduto', description: 'Remove produto (admin)', options: [{ name: 'id', type: 3, description: 'ID do produto', required: true }] },
        { name: 'clear', description: 'Apaga mensagens (admin)', options: [{ name: 'quantia', type: 4, description: 'Quantidade', required: true }] },
        { name: 'saldo', description: 'Mostra seu saldo' }
      ];
      await rest.put(Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID), { body: commands });
      console.log('✅ Comandos slash registrados.');
    } catch (e) { console.error('Erro registrando slash cmds:', e); }
  })();

  console.log('✅ Setup completo. Tarefas agendadas.');
});

/* ---------------- LOGIN ---------------- */
client.login(TOKEN);
