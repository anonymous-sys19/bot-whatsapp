const venom = require("venom-bot");
const cron = require("node-cron");
const { bibleDb, historyDb } = require("./db");
const { handleCommand } = require("./commands");
const { sendText } = require("./utils");


// Versículo diario a las 6:00 AM (America/Costa_Rica)
cron.schedule(
    "0 6 * * *",
    () => {
        console.log("Ejecutando versículo diario...");
        bibleDb.get(
            "SELECT b.name, v.chapter, v.verse, v.text FROM verse v JOIN book b ON v.book_id = b.id ORDER BY RANDOM() LIMIT 1",
            (err, row) => {
                if (err) {
                    console.error("Error en consulta diaria:", err.message);
                    return;
                }
                if (!row) {
                    console.error("No se encontraron versículos en la consulta diaria");
                    return;
                }
                const message = `🕊 Versículo del día:\n${row.name} ${row.chapter}:${row.verse}\n${row.text}\n\nQue este versículo te bendiga, hermano. ✝️`;
                historyDb.all(
                    "SELECT chat_id FROM subscriptions WHERE active = 1",
                    (err, rows) => {
                        if (err) {
                            console.error("Error consultando suscripciones:", err.message);
                            return;
                        }
                        rows.forEach((row) => {
                            sendText(row.chat_id, message)
                            .then(() =>
                                console.log(`Versículo diario enviado a ${row.chat_id}`)
                        )
                        .catch((err) =>
                            console.error(`Error enviando a ${row.chat_id}:`, err)
                    );
                });
            }
        );
    }
);
},
{ timezone: "America/Costa_Rica" }
);

// Inicializa Venom
venom
.create({
    session: "bot-session",
    headless: true,
})
.then((client) => {
    client.onMessage(async (msg) => {
        if (!msg.body || !msg.body.startsWith("/")) return; // Ignora mensajes sin /
        await handleCommand(client, msg);
    });
})
.catch((err) => console.error("Venom Error:", err));
console.log("¡Bot conectado a tu WhatsApp. ! ✝️");
