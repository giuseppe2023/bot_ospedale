
const { SlashCommandBuilder, ChannelType } = require('discord.js');
const CartellaClinica = require('../database/models/CartellaClinica');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('esporta-cartelle')
        .setDescription('Esporta le cartelle cliniche nel database MongoDB'),

    async execute(interaction) {

        // Permesso riservato esclusivamente al proprietario
        if (interaction.user.id !== process.env.UTENTE) {
            return interaction.reply({
                content: '❌ Non hai il permesso di utilizzare questo comando.',
                ephemeral: true
            });
        }

        await interaction.deferReply({ ephemeral: true });

        try {
            const forumId = '1238230693851562055';

            const forum = await interaction.guild.channels.fetch(forumId);

            if (!forum || forum.type !== ChannelType.GuildForum) {
                return interaction.editReply('❌ Canale forum non valido.');
            }

            // Recupera i post attivi
            const attivi = await forum.threads.fetchActive();

            // Recupera i post archiviati
            const archiviati = await forum.threads.fetchArchived({
                type: 'public',
                fetchAll: true
            });

            // Unisce tutti i post senza duplicarli
            const threads = new Map();

            attivi.threads.forEach(thread => {
                threads.set(thread.id, thread);
            });

            archiviati.threads.forEach(thread => {
                threads.set(thread.id, thread);
            });

            let inserite = 0;
            let aggiornate = 0;
            let saltate = 0;

            
for (const thread of threads.values()) {

    // Recupera tutti i messaggi del post, anche oltre i primi 100
    let messaggi = [];
    let ultimoId = null;

    while (true) {
        const opzioni = { limit: 100 };

        if (ultimoId) {
            opzioni.before = ultimoId;
        }

        const pagina = await thread.messages.fetch(opzioni);

        if (pagina.size === 0) break;

        messaggi.push(...pagina.values());

        ultimoId = pagina.last().id;

        if (pagina.size < 100) break;
    }

    // Ordina i messaggi dal più vecchio al più recente
    messaggi.sort((a, b) => a.createdTimestamp - b.createdTimestamp);

    // Recupera descrizione dell'embed e contenuto dei messaggi
    const contenuti = [];

    for (const messaggio of messaggi) {

        if (messaggio.content) {
            contenuti.push(messaggio.content);
        }

        for (const embed of messaggio.embeds) {
            if (embed.description) {
                contenuti.push(embed.description);
            }
        }
    }

    const descrizione = contenuti.join('\n\n');

    if (!descrizione.trim()) {
        console.log(`Cartella senza contenuto: ${thread.name}`);
        saltate++;
        continue;
    }

    const risultato = await CartellaClinica.updateOne(
        { threadId: thread.id },
        {
            $set: {
                titolo: thread.name,
                descrizione: descrizione
            }
        },
        { upsert: true }
    );

    if (risultato.upsertedCount > 0) {
        inserite++;
    } else if (risultato.modifiedCount > 0) {
        aggiornate++;
    }
}


            await interaction.editReply({
                content:
                    `✅ **Esportazione completata!**\n\n` +
                    `📁 Nuove cartelle inserite: **${inserite}**\n` +
                    `🔄 Cartelle aggiornate: **${aggiornate}**\n` +
                    `⏭️ Post saltati: **${saltate}**\n` +
                    `📊 Totale post controllati: **${threads.size}**`
            });

        } catch (error) {
            console.error('Errore esportazione cartelle:', error);

            await interaction.editReply(
                '❌ Si è verificato un errore durante l’esportazione. Controlla la console.'
            );
        }
    }
};
