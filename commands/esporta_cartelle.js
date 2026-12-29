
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

                // Recupera il messaggio iniziale del post
                const messaggio = await thread.fetchStarterMessage();

                const embed = messaggio?.embeds?.[0];

                if (!embed || !embed.description) {
    console.log(
        `⚠️ Cartella saltata: ${thread.name} | ID: ${thread.id} | Motivo: ${
            !embed ? 'Embed mancante' : 'Descrizione mancante'
        }`
    );

    saltate++;
    continue;
}

                const risultato = await CartellaClinica.updateOne(
                    { threadId: thread.id },
                    {
                        $set: {
                            titolo: thread.name,
                            descrizione: embed.description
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
