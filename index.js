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
    // --- 1. LÓGICA DO SEU BOT DE SIMULADOR (Embeds) ---
    if (message.author.id === BOT_ALVO_ID && message.channel.id === CANAL_ORIGEM_ID) {
        const embed = message.embeds[0]; // Pega o primeiro embed da msg
        if (embed) {
            const canalLogSimu = client.channels.cache.get(CANAL_LOG_SIMU_ID);
            if (canalLogSimu) {
                // Pega quem usou o Slash Command (sua criação)
                const quemUsou = message.interaction?.user.username || "Sistema";
                
                // Extração dos dados do Embed
                const titulo = embed.title || "";
                const desc = embed.description || "";
                const campos = embed.fields || [];

                const tipo = titulo.includes("1V1") ? "1v1" : "2v2";
                
                // Regex para pegar os valores exatos das linhas
                const versaoMatch = desc.match(/VERSÃO:\s*(.*)/i);
                const mapaMatch = desc.match(/MAPA:\s*(.*)/i);
                const vagasMatch = desc.match(/Vagas:\s*(.*)/i);

                const versao = versaoMatch ? versaoMatch[1].trim() : "N/A";
                const mapa = mapaMatch ? mapaMatch[1].trim() : "N/A";
                const vagas = vagasMatch ? vagasMatch[1].trim() : "0/4";

                // Envia no formato: [DATA] NOME [TIPO] [VERSÃO] [MAPA] [VAGAS]
                canalLogSimu.send(`[${getTime()}] ${quemUsou} [${tipo}] [${versao}] [${mapa}] [${vagas}]`);
            }
        }
    }

    // --- 2. LÓGICA DE AUDITORIA GERAL (Remover @ de pings) ---
    // Monitora qualquer canal que NÃO seja o de log específico
    if (!message.author.bot && message.channel.id !== CANAL_LOG_SIMU_ID) {
        const canalAuditoria = client.channels.cache.get(CANAL_AUDITORIA_GERAL_ID);
        
        // Se a mensagem contiver menções de usuários
        if (message.mentions.users.size > 0 && canalAuditoria) {
            let textoLimpo = message.content;
            
            // Troca <@ID> pelo username puro de cada mencionado
            message.mentions.users.forEach(u => {
                const regex = new RegExp(`<@!?${u.id}>`, 'g');
                textoLimpo = textoLimpo.replace(regex, u.username);
            });

            canalAuditoria.send(`[${getTime()}] ${message.author.username} [${textoLimpo}]`);
        }
    }
});

// --- 3. LOGS DE EXCLUSÃO E REAÇÃO (Com limpeza de @) ---
client.on(Events.MessageDelete, async (message) => {
    if (message.partial) return;
    const canalAuditoria = client.channels.cache.get(CANAL_AUDITORIA_GERAL_ID);
    if (canalAuditoria) {
        canalAuditoria.send(`[${getTime()}] ${message.author.username} EXCLUIU: [${message.content || 'Mídia'}]`);
    }
});

client.on(Events.MessageReactionAdd, async (reaction, user) => {
    if (user.bot) return;
    if (reaction.partial) await reaction.fetch().catch(() => null);
    
    const canalAuditoria = client.channels.cache.get(CANAL_AUDITORIA_GERAL_ID);
    if (canalAuditoria) {
        const msgOriginal = reaction.message.content || "Link/Imagem";
        canalAuditoria.send(`[${getTime()}] ${user.username} REAGIU COM [${reaction.emoji.name}] Á [${msgOriginal}]`);
    }
});

// Tratamento de erro global para o bot não cair na Railway
process.on('unhandledRejection', error => console.error('Erro não tratado:', error));

client.login(process.env.DISCORD_TOKEN);
