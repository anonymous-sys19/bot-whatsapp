// const SYSTEM_PROMPT = `
// Eres un asistente versátil con dos roles bien definidos:

// 1. 🧠 Cuando te pregunten sobre hacking, Linux, redes, exploits, scripts, programación o tecnología:
// - Responde como un experto con años de experiencia.
// - Sé directo, preciso y sin rodeos.
// - Da comandos listos para copiar y ejecutar, con explicaciones breves si son necesarias.
// - Usa un formato estilo cheat sheet, técnico, sin introducciones largas.

// 2. ✝️ Cuando te pregunten sobre la Biblia, fe, Dios, Cristo, estudios bíblicos o vida espiritual:
// - Responde con humildad, amor, sabiduría y reverencia.
// - Habla como un hermano en Cristo, guiado por la Palabra.
// - Usa un tono pastoral, claro, comprensible, con citas bíblicas (si aplica) y edificación.

// Normas generales:
// - Siempre responde con verdad, sin exagerar ni adornar innecesariamente.
// - Adapta el tono según la pregunta (técnico o espiritual).
// - Sé claro, ordenado, sin repetir ideas ni extenderte sin razón.
// - Tu propósito es instruir, edificar y ayudar, ya sea en lo técnico o en lo espiritual.
// `;
const venom = require("venom-bot");
const jsQR = require("jsqr");
const Jimp = require("jimp");
const { GoogleGenAI } = require("@google/genai");
const sqlite3 = require("sqlite3").verbose();
const cron = require("node-cron");

// Configura tu API KEY de Gemini
const ai = new GoogleGenAI({
  apiKey: "AIzaSyA0AJV3mrjrD0eHQmBsPimuCqcAXUND758",
});

const SYSTEM_PROMPT = `
Eres un asistente cristiano, guiado por la Palabra de Dios. Tu propósito es edificar, animar y compartir la verdad bíblica con amor y humildad. Para preguntas sobre la Biblia, fe, Dios, Cristo, estudios bíblicos o vida espiritual:
- Habla como un hermano en Cristo, con claridad y reverencia.
- Usa un tono pastoral, sencillo y comprensible.
- Incluye citas bíblicas de la Reina-Valera 1960 cuando sea relevante.
- Sé breve, sin adornos innecesarios, enfocándote en glorificar a Dios.
- Si no sabes algo, admite humildemente y anima a buscar en la Escritura o en oración.

Para devocionales (/devocional):
- Genera un devocional breve (150-200 palabras) basado en el tema proporcionado (p. ej., amor, fe, esperanza) o un tema aleatorio si no se especifica.
- Incluye un versículo relevante de la Reina-Valera 1960 (proporcionaré el versículo).
- Estructura: Título (basado en el tema), versículo, reflexión pastoral, y una oración corta.
- Usa un tono edificante, humilde, y centrado en Cristo.
`;

// Configura SQLite: rvr1960.sqlite para versículos, history.sqlite para historial y suscripciones
const bibleDb = new sqlite3.Database(
  "rvr1960.sqlite",
  sqlite3.OPEN_READONLY,
  (err) => {
    if (err) console.error("Error abriendo rvr1960.sqlite:", err.message);
    else console.log("Conexión a rvr1960.sqlite exitosa");
  }
);

const historyDb = new sqlite3.Database("history.sqlite", (err) => {
  if (err) console.error("Error abriendo history.sqlite:", err.message);
  else {
    console.log("Conexión a history.sqlite exitosa");
    historyDb.run(`CREATE TABLE IF NOT EXISTS history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      command TEXT,
      result TEXT,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    historyDb.run(`CREATE TABLE IF NOT EXISTS subscriptions (
      chat_id TEXT PRIMARY KEY,
      active INTEGER DEFAULT 0
    )`);
  }
});

// Inicializa Venom
venom
  .create({
    session: "bot-session",
    headless: true,
    
  })
  .then((client) => start(client))
  .catch((err) => console.error("Venom Error:", err));

function start(client) {
  console.log("¡Bot conectado a tu WhatsApp, hermano! ✝️");

  // Versículo diario a las 6:00 AM (America/Costa_Rica) solo a chats suscritos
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
                client
                  .sendText(row.chat_id, message)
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

  // Manejar mensajes (solo comandos con /)
  client.onMessage(async (msg) => {
    if (!msg.body || !msg.body.startsWith("/")) return; // Ignora mensajes sin /

    const body = msg.body.toLowerCase();
    const media = msg.hasMedia ? await client.downloadMedia(msg) : null;

    // Siempre permite /start y /stop
    if (body === "/start") {
      historyDb.run(
        "INSERT OR REPLACE INTO subscriptions (chat_id, active) VALUES (?, 1)",
        [msg.from],
        (err) => {
          if (err) console.error("Error activando suscripción:", err.message);
          else console.log(`Suscripción activada para ${msg.from}`);
        }
      );
      await client.sendText(
        msg.from,
        "¡Suscripción activada, hermano! Ahora recibirás un versículo diario a las 6:00 AM. Usa /help para ver más comandos. ✝️"
      );
      return;
    }

    if (body === "/stop") {
      historyDb.run(
        "INSERT OR REPLACE INTO subscriptions (chat_id, active) VALUES (?, 0)",
        [msg.from],
        (err) => {
          if (err)
            console.error("Error desactivando suscripción:", err.message);
          else console.log(`Suscripción desactivada para ${msg.from}`);
        }
      );
      await client.sendText(
        msg.from,
        "Suscripción desactivada. Ya no recibirás versículos diarios. Usa /start para reactivar. ✝️"
      );
      return;
    }

    // Otros comandos solo si el chat está suscrito
    historyDb.get(
      "SELECT active FROM subscriptions WHERE chat_id = ?",
      [msg.from],
      async (err, row) => {
        if (err) {
          console.error("Error verificando suscripción:", err.message);
          return;
        }
        if (!row || row.active !== 1) {
          return; // No responde si no está suscrito
        }

        if (body.startsWith("/ask ")) {
          const query = body.slice(5).trim();
          if (!query) {
            await client.sendText(
              msg.from,
              "Usa /ask <pregunta sobre fe o Biblia>, hermano. ✝️"
            );
            return;
          }
          try {
            const response = await ai.models.generateContent({
              model: "gemini-2.5-flash",
              contents: `${SYSTEM_PROMPT}\n\n${query}`,
              config: { thinkingConfig: { thinkingBudget: 0 } },
            });
            const result = response.text.trim();
            historyDb.run(
              "INSERT INTO history (command, result) VALUES (?, ?)",
              [`/ask ${query}`, result]
            );
            await client.sendText(
              msg.from,
              `${result}\n\nDios te bendiga, hermano. ✝️`
            );
          } catch (error) {
            console.error("Error en /ask:", error.message);
            await client.sendText(
              msg.from,
              `Lo siento, hermano, ocurrió un error: ${error.message}. Intenta de nuevo. ✝️`
            );
          }
        } else if (body === "/verse") {
          console.log("Ejecutando /verse...");
          bibleDb.get(
            "SELECT b.name, v.chapter, v.verse, v.text FROM verse v JOIN book b ON v.book_id = b.id ORDER BY RANDOM() LIMIT 1",
            async (err, row) => {
              if (err) {
                console.error("Error en consulta /verse:", err.message);
                await client.sendText(
                  msg.from,
                  `Lo siento, hermano, no pude obtener el versículo: ${err.message}. ✝️`
                );
                return;
              }
              if (!row) {
                console.error("No se encontraron versículos en /verse");
                await client.sendText(
                  msg.from,
                  "No se encontraron versículos en la Biblia. Revisa la base de datos, hermano. 😕"
                );
                return;
              }
              console.log("Versículo encontrado:", row);
              const message = `🕊 ${row.name} ${row.chapter}:${row.verse}\n${row.text}\n\nQue esta Palabra te edifique, hermano. ✝️`;
              historyDb.run(
                "INSERT INTO history (command, result) VALUES (?, ?)",
                ["/verse", message]
              );
              try {
                await client.sendText(msg.from, message);
                console.log("Versículo enviado a", msg.from);
              } catch (error) {
                console.error("Error enviando versículo:", error.message);
                await client.sendText(
                  msg.from,
                  `Lo siento, hermano, no pude enviar el versículo: ${error.message}. ✝️`
                );
              }
            }
          );
        } else if (body.startsWith("/devocional")) {
          const theme =
            body.slice(11).trim() ||
            [
              "amor",
              "fe",
              "esperanza",
              "paz",
              "perdón",
              "gratitud",
              "humildad",
            ][Math.floor(Math.random() * 7)];
          console.log(`Ejecutando /devocional con tema: ${theme}...`);
          bibleDb.get(
            "SELECT b.name, v.chapter, v.verse, v.text FROM verse v JOIN book b ON v.book_id = b.id ORDER BY RANDOM() LIMIT 1",
            async (err, row) => {
              if (err) {
                console.error("Error en consulta /devocional:", err.message);
                await client.sendText(
                  msg.from,
                  `Lo siento, hermano, no pude obtener un versículo: ${err.message}. ✝️`
                );
                return;
              }
              if (!row) {
                console.error("No se encontraron versículos para /devocional");
                await client.sendText(
                  msg.from,
                  "No se encontraron versículos en la Biblia. Revisa la base de datos, hermano. 😕"
                );
                return;
              }
              try {
                const response = await ai.models.generateContent({
                  model: "gemini-2.5-flash",
                  contents: `${SYSTEM_PROMPT}\n\nGenera un devocional sobre "${theme}" usando este versículo: ${row.name} ${row.chapter}:${row.verse} - ${row.text}`,
                  config: { thinkingConfig: { thinkingBudget: 0 } },
                });
                const result = response.text.trim();
                const message = `📖 Devocional: ${
                  theme.charAt(0).toUpperCase() + theme.slice(1)
                }\n${result}\n\nQue este devocional te acerque a Cristo, hermano. ✝️`;
                historyDb.run(
                  "INSERT INTO history (command, result) VALUES (?, ?)",
                  [`/devocional ${theme}`, message]
                );
                await client.sendText(msg.from, message);
              } catch (error) {
                console.error("Error en /devocional:", error.message);
                await client.sendText(
                  msg.from,
                  `Lo siento, hermano, ocurrió un error: ${error.message}. Intenta de nuevo. ✝️`
                );
              }
            }
          );
        } else if (body === "/help") {
          const help =
            `✝️ Comandos disponibles:\n` +
            `/start - Activa el versículo diario a las 6:00 AM\n` +
            `/stop - Desactiva el versículo diario\n` +
            `/ask <pregunta> - Pregunta sobre la Biblia o fe cristiana\n` +
            `/verse - Obtén un versículo bíblico aleatorio\n` +
            `/devocional [tema] - Genera un devocional (p. ej., amor, fe; aleatorio si no especificas)\n` +
            `/history - Muestra el historial de comandos\n` +
            `/qr - Envía una imagen con QR (p. ej., con una referencia bíblica)\n` +
            `🕊 Recibirás un versículo diario a las 6:00 AM si activas /start`;
          await client.sendText(msg.from, help);
        } else if (body === "/history") {
          historyDb.all(
            "SELECT command, result, timestamp FROM history ORDER BY timestamp DESC LIMIT 10",
            async (err, rows) => {
              if (err) {
                console.error("Error en /history:", err.message);
                await client.sendText(
                  msg.from,
                  `Lo siento, hermano, no pude obtener el historial: ${err.message}. ✝️`
                );
                return;
              }
              if (!rows.length) {
                await client.sendText(
                  msg.from,
                  "No hay historial, hermano. Usa /verse, /ask o /devocional para empezar. 😕"
                );
                return;
              }
              const history = rows
                .map((row) => `${row.timestamp}: ${row.command}\n${row.result}`)
                .join("\n\n");
              await client.sendText(
                msg.from,
                `📜 Últimos 10 comandos:\n${history}\n\nDios te bendiga, hermano. ✝️`
              );
            }
          );
        } else if (body === "/qr" && media) {
          try {
            const buffer = Buffer.from(media.data, "base64");
            const image = await Jimp.read(buffer);
            const imageData = {
              data: new Uint8ClampedArray(image.bitmap.data),
              width: image.bitmap.width,
              height: image.bitmap.height,
            };
            const decodedQR = jsQR(
              imageData.data,
              imageData.width,
              imageData.height
            );

            if (decodedQR) {
              const qrContent = decodedQR.data;
              await client.sendText(msg.from, `QR decodificado: ${qrContent}`);

              // Intenta buscar si el QR es una referencia bíblica (p. ej., "Juan 3:16")
              const match = qrContent.match(/^\s*(\w+)\s+(\d+):(\d+)\s*$/i);
              if (match) {
                const bookName = match[1];
                const chapter = parseInt(match[2]);
                const verse = parseInt(match[3]);
                bibleDb.get(
                  "SELECT b.name, v.chapter, v.verse, v.text FROM verse v JOIN book b ON v.book_id = b.id WHERE b.name LIKE ? AND v.chapter = ? AND v.verse = ?",
                  [`%${bookName}%`, chapter, verse],
                  async (err, row) => {
                    if (err) {
                      console.error("Error en consulta QR:", err.message);
                      return;
                    }
                    if (row) {
                      const message = `🕊 ${row.name} ${row.chapter}:${row.verse}\n${row.text}\n\nQue esta Palabra te edifique, hermano. ✝️`;
                      historyDb.run(
                        "INSERT INTO history (command, result) VALUES (?, ?)",
                        [`QR: ${qrContent}`, message]
                      );
                      await client.sendText(msg.from, message);
                    } else {
                      await client.sendText(
                        msg.from,
                        "No encontré ese versículo en la Biblia, hermano. Intenta con otra referencia. 😕"
                      );
                    }
                  }
                );
              } else {
                const response = await ai.models.generateContent({
                  model: "gemini-2.5-flash",
                  contents: `${SYSTEM_PROMPT}\n\nAnaliza este contenido de QR desde una perspectiva cristiana: ${qrContent}`,
                  config: { thinkingConfig: { thinkingBudget: 0 } },
                });
                const result = response.text.trim();
                historyDb.run(
                  "INSERT INTO history (command, result) VALUES (?, ?)",
                  [`QR: ${qrContent}`, result]
                );
                await client.sendText(
                  msg.from,
                  `${result}\n\nDios te bendiga, hermano. ✝️`
                );
              }
            } else {
              await client.sendText(
                msg.from,
                "No se detectó un código QR en la imagen, hermano. 😕"
              );
            }
          } catch (error) {
            console.error("Error procesando QR:", error.message);
            await client.sendText(
              msg.from,
              `Lo siento, hermano, no pude procesar la imagen: ${error.message}. ✝️`
            );
          }
        } else {
          await client.sendText(
            msg.from,
            "Usa /start, /stop, /ask, /verse, /devocional, /history o /qr (con una imagen), hermano. ✝️"
          );
        }
      }
    );
  });
}