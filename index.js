const { Client, GatewayIntentBits, Partials, Events } = require('discord.js');
const moment = require('moment');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMessageReactions
    ],
    partials: [Partials.Message, Partials.Channel, Partials.Reaction],
});

// CONFIGURAÇÃO DE IDs
const BOT_ALVO_ID = '1474209820767948941';
const CANAL_ORIGEM_ID = '1465842384586670254';
const CANAL_LOG_SIMU_ID = '1477368264110903468';
const CANAL_AUDITORIA_GERAL_ID = '1477361882485620901';

const getTime = () => moment().format('DD/MM/YY - HH:mm:ss');

client.once(Events.ClientReady, c => {
    console.log(`✅ Auditoria Online: ${c.user.tag}`);
});

client.on(Events.MessageCreate, async (message) => {
    // --- 1. TRAVA ANTI-LOOP ---
    // Impede o bot de logar a si mesmo ou outros bots (exceto o simulador)
    if (message.author.id === client.user.id) return;

    // --- 2. LÓGICA DO SIMULADOR (Bot Alvo) ---
    if (message.author.id === BOT_ALVO_ID && message.channel.id === CANAL_ORIGEM_ID) {
        const embed = message.embeds[0];
        if (embed) {
            const canalLogSimu = client.channels.cache.get(CANAL_LOG_SIMU_ID);
            if (canalLogSimu) {
                const quemUsou = message.interaction?.user.username || "Sistema";
                const titulo = embed.title || "";
                const desc = embed.description || "";

                const tipo = titulo.includes("1V1") ? "1v1" : "2v2";
                
                const versaoMatch = desc.match(/VERSÃO:\s*(.*)/i);
                const mapaMatch = desc.match(/MAPA:\s*(.*)/i);
                const vagasMatch = desc.match(/Vagas:\s*(.*)/i);

                const versao = versaoMatch ? versaoMatch[1].trim() : "N/A";
                const mapa = mapaMatch ? mapaMatch[1].trim() : "N/A";
                const vagas = vagasMatch ? vagasMatch[1].trim() : "0/4";

                // Await evita que mensagens rápidas "atropelem" o bot
                await canalLogSimu.send(`[${getTime()}] ${quemUsou} [${tipo}] [${versao}] [${mapa}] [${vagas}]`);
            }
        }
        return; 
    }

    // --- 3. LÓGICA DE AUDITORIA GERAL (Membros Normais) ---
    // Loga QUALQUER mensagem de membros comuns em canais que não sejam de log
    if (!message.author.bot && message.channel.id !== CANAL_LOG_SIMU_ID && message.channel.id !== CANAL_AUDITORIA_GERAL_ID) {
        const canalAuditoria = client.channels.cache.get(CANAL_AUDITORIA_GERAL_ID);
        if (canalAuditoria) {
            let conteudo = message.content || (message.attachments.size > 0 ? "Mídia/Arquivo" : "");

            // Limpa menções reais para texto puro (evita pings azuis no log)
            if (message.mentions.users.size > 0) {
                message.mentions.users.forEach(u => {
                    const regex = new RegExp(`<@!?${u.id}>`, 'g');
                    conteudo = conteudo.replace(regex, u.username);
                });
            }

            // Agora ele loga TUDO, mesmo sem @, e espera o envio terminar (await)
            await canalAuditoria.send(`[${getTime()}] ${message.author.username} [${conteudo || 'Mensagem Vazia'}]`);
        }
    }
});

// --- 4. LOGS DE EXCLUSÃO ---
client.on(Events.MessageDelete, async (message) => {
    if (message.partial) return;
    if (message.author?.bot) return;

    const canalAuditoria = client.channels.cache.get(CANAL_AUDITORIA_GERAL_ID);
    if (canalAuditoria) {
        await canalAuditoria.send(`[${getTime()}] ${message.author.username} EXCLUIU: [${message.content || 'Mídia'}]`);
    }
});

// --- 5. LOGS DE REAÇÃO ---
client.on(Events.MessageReactionAdd, async (reaction, user) => {
    if (user.bot) return;
    if (reaction.partial) await reaction.fetch().catch(() => null);
    
    const canalAuditoria = client.channels.cache.get(CANAL_AUDITORIA_GERAL_ID);
    if (canalAuditoria) {
        // Pega um pedaço da mensagem original para contexto
        const msgOriginal = reaction.message.content ? reaction.message.content.substring(0, 20) + "..." : "Link/Imagem";
        await canalAuditoria.send(`[${getTime()}] ${user.username} REAGIU COM [${reaction.emoji.name}] Á [${msgOriginal}]`);
    }
});

process.on('unhandledRejection', error => console.error('Erro detectado:', error));

client.login(process.env.DISCORD_TOKEN);
