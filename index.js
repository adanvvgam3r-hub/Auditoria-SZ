const { Client, GatewayIntentBits, Partials } = require('discord.js');
const moment = require('moment');

// Configuração do Client com Partials para mensagens antigas e Intents para ler conteúdo
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMessageReactions
  ],
  partials: [Partials.Message, Partials.Channel, Partials.Reaction],
});

// IDs dos Canais
const ORIGEM_ID = '1452821186898821227';
const DESTINO_ID = '1477361882485620901';

// Função para formatar a data idêntica ao seu exemplo
const getTime = () => moment().format('DD/MM/YY - HH:mm:ss');

client.once('ready', () => {
    console.log(`Auditoria iniciada como: ${client.user.tag}`);
});

// 1. EVENTO: MENSAGEM ENVIADA
client.on('messageCreate', async (message) => {
    // Ignora bots e mensagens fora do canal de origem
    if (message.author.bot || message.channel.id !== ORIGEM_ID) return;

    const canalDestino = client.channels.cache.get(DESTINO_ID);
    if (canalDestino) {
        const autor = message.author.username; // Pega o nome (ex: "al")
        const conteudo = message.content || "Mídia/Arquivo";
        // Formato: [DATA - HORA] NOME [CONTEUDO]
        canalDestino.send(`[${getTime()}] ${autor} [${conteudo}]`);
    }
});

// 2. EVENTO: MENSAGEM EXCLUÍDA
client.on('messageDelete', async (message) => {
    if (message.channel.id !== ORIGEM_ID) return;
    
    const canalDestino = client.channels.cache.get(DESTINO_ID);
    if (canalDestino) {
        const autor = message.author ? message.author.username : "Usuário Desconhecido";
        const conteudo = message.content || "Mídia";
        // Formato: [DATA - HORA] NOME EXCLUIU: [CONTEUDO]
        canalDestino.send(`[${getTime()}] ${autor} EXCLUIU: [${conteudo}]`);
    }
});

// 3. EVENTO: REAÇÃO ADICIONADA
client.on('messageReactionAdd', async (reaction, user) => {
    // Ignora se quem reagiu foi um bot ou se é fora do canal de origem
    if (user.bot || reaction.message.channel.id !== ORIGEM_ID) return;
    
    // Força o bot a ler os dados se a mensagem for antiga (Partials)
    if (reaction.partial) {
        try {
            await reaction.fetch();
        } catch (error) {
            console.error('Erro ao buscar reação:', error);
            return;
        }
    }
    
    const canalDestino = client.channels.cache.get(DESTINO_ID);
    if (canalDestino) {
        const conteudoOriginal = reaction.message.content || "Link/Imagem";
        // Formato: [DATA - HORA] NOME REAGIU COM [EMOJI] Á [CONTEUDO]
        canalDestino.send(`[${getTime()}] ${user.username} REAGIU COM [${reaction.emoji.name}] Á [${conteudoOriginal}]`);
    }
});

// Login usando a variável de ambiente do Railway
client.login(process.env.DISCORD_TOKEN);
