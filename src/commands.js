const { bibleDb, historyDb } = require("./db");
const { generateContent } = require("./ai");
const { sendText, processQR } = require("./utils");

async function handleCommand(client, msg) {
  const body = msg.body.toLowerCase();
  const media = msg.hasMedia ? await client.downloadMedia(msg) : null;

  if (body === "/start") {
    historyDb.run(
      "INSERT OR REPLACE INTO subscriptions (chat_id, active) VALUES (?, ?)",
      [msg.from, 1],
      (err) => {
        if (err) console.error("Error activando suscripción:", err.message);
        else console.log(`Suscripción activada para ${msg.from}`);
      }
    );
    const message =
      "¡Suscripción activada, hermano! Ahora recibirás un versículo diario a las 6:00 AM. Usa /help para ver más comandos. ✝️";
    historyDb.run(
      "INSERT INTO history (command, result) VALUES (?, ?)",
      [body, message],
      (err) => {
        if (err)
          console.error("Error guardando historial /start:", err.message);
      }
    );
    await sendText(client, msg.from, message);
    return;
  }

  if (body === "/stop") {
    historyDb.run(
      "INSERT OR REPLACE INTO subscriptions (chat_id, active) VALUES (?, ?)",
      [msg.from, 0],
      (err) => {
        if (err) console.error("Error desactivando suscripción:", err.message);
        else console.log(`Suscripción desactivada para ${msg.from}`);
      }
    );
    const message =
      "Suscripción desactivada. Ya no recibirás mensajes diarios. Usa /start para reactivar. ✝️";
    historyDb.run(
      "INSERT INTO history (command, result) VALUES (?, ?)",
      [body, message],
      (err) => {
        if (err) console.error("Error guardando historial /stop:", err.message);
      }
    );
    await sendText(client, msg.from, message);
    return;
  }

  historyDb.get(
    "SELECT active FROM subscriptions WHERE chat_id = ?",
    [msg.from],
    async (err, row) => {
      if (err) {
        console.error("Error verificando suscripción:", err.message);
        return;
      }
      if (!row || row.active !== 1) {
        return;
      }

      if (body.startsWith("/ask")) {
        const query = body.slice(5).trim();
        if (!query) {
          const message = "Usa /ask <pregunta sobre fe o Biblia>, hermano. ✝️";
          historyDb.run(
            "INSERT INTO history (command, result) VALUES (?, ?)",
            [body, message],
            (err) => {
              if (err)
                console.error("Error guardando historial /ask:", err.message);
            }
          );
          await sendText(client, msg.from, message);
          return;
        }
        try {
          const result = await generateContent(query);
          const message = `${result}\n\nDios te bendiga, hermano. ✝️`;
          historyDb.run(
            "INSERT INTO history (command, result) VALUES (?, ?)",
            [body, message],
            (err) => {
              if (err)
                console.error("Error guardando historial /ask:", err.message);
            }
          );
          await sendText(client, msg.from, message);
        } catch (error) {
          const message = `Lo siento, hermano, ocurrió un error: ${error.message}. Intenta de nuevo. ✝️`;
          historyDb.run(
            "INSERT INTO history (command, result) VALUES (?, ?)",
            [body, message],
            (err) => {
              if (err)
                console.error(
                  "Error guardando historial /ask error:",
                  err.message
                );
            }
          );
          await sendText(client, msg.from, message);
        }
      } else if (body === "/verse") {
        console.log("Ejecutando /verse...");
        bibleDb.get(
          "SELECT b.name, v.chapter, v.verse, v.text FROM verse v JOIN book b ON v.book_id = b.id ORDER BY RANDOM() LIMIT 1",
          async (err, row) => {
            if (err) {
              console.error("Error en consulta /verse:", err.message);
              const message = `Lo siento, hermano, no pude obtener el versículo: ${err.message}. ✝️`;
              historyDb.run(
                "INSERT INTO history (command, result) VALUES (?, ?)",
                [body, message],
                (err) => {
                  if (err)
                    console.error(
                      "Error guardando historial /verse:",
                      err.message
                    );
                }
              );
              await sendText(client, msg.from, message);
              return;
            }
            if (!row) {
              console.error("No se encontraron versículos en /verse");
              const message =
                "No se encontraron versículos en la Biblia. Revisa la base de datos, hermano. 😕";
              historyDb.run(
                "INSERT INTO history (command, result) VALUES (?, ?)",
                [body, message],
                (err) => {
                  if (err)
                    console.error(
                      "Error guardando historial /verse:",
                      err.message
                    );
                }
              );
              await sendText(client, msg.from, message);
              return;
            }
            console.log("Versículo encontrado:", row);
            const message = `🦁 ${row.name} ${row.chapter}:${row.verse}\n${row.text}\n\nQue esta Palabra te fortalezca, hermano. ✝️`;
            historyDb.run(
              "INSERT INTO history (command, result) VALUES (?, ?)",
              [body, message],
              (err) => {
                if (err)
                  console.error(
                    "Error guardando historial /verse:",
                    err.message
                  );
              }
            );
            await sendText(client, msg.from, message);
          }
        );
      } else if (body.startsWith("/devocional")) {
        const theme =
          body.slice(11).trim() ||
          ["amor", "fe", "paz", "esperanza", "perdón", "gratitud", "humildad"][
            Math.floor(Math.random() * 7)
          ];
        console.log(`Ejecutando /devocional con tema: ${theme}`);
        bibleDb.get(
          "SELECT b.name, v.chapter, v.verse, v.text FROM verse v JOIN book b ON v.book_id = b.id ORDER BY RANDOM() LIMIT 1",
          async (err, row) => {
            if (err) {
              console.error("Error en consulta /devocional:", err.message);
              const message = `Lo siento, hermano, no pude obtener un versículo: ${err.message}. ✝️`;
              historyDb.run(
                "INSERT INTO history (command, result) VALUES (?, ?)",
                [body, message],
                (err) => {
                  if (err)
                    console.error(
                      "Error guardando historial /devocional:",
                      err.message
                    );
                }
              );
              await sendText(client, msg.from, message);
              return;
            }
            if (!row) {
              console.error("No se encontraron versículos para /devocional");
              const message =
                "No se encontraron versículos en la Biblia. Revisa la base de datos, hermano. 😕";
              historyDb.run(
                "INSERT INTO history (command, result) VALUES (?, ?)",
                [body, message],
                (err) => {
                  if (err)
                    console.error(
                      "Error guardando historial /devocional:",
                      err.message
                    );
                }
              );
              await sendText(client, msg.from, message);
              return;
            }
            try {
              const result = await generateContent(
                `Genera un devocional sobre "${theme}" usando este versículo: ${row.name} ${row.chapter}:${row.verse} - ${row.text}`
              );
              const message = `📖 Devocional: ${
                theme.charAt(0).toUpperCase() + theme.slice(1)
              }\n${result}\n\nQue este devocional te acerque a Cristo, hermano. ✝️`;
              historyDb.run(
                "INSERT INTO history (command, result) VALUES (?, ?)",
                [body, message],
                (err) => {
                  if (err)
                    console.error(
                      "Error guardando historial /devocional:",
                      err.message
                    );
                }
              );
              await sendText(client, msg.from, message);
            } catch (error) {
              const message = `Lo siento, hermano, ocurrió un error: ${error.message}. Intenta de nuevo. ✝️`;
              historyDb.run(
                "INSERT INTO history (command, result) VALUES (?, ?)",
                [body, message],
                (err) => {
                  if (err)
                    console.error(
                      "Error guardando historial /devocional error:",
                      err.message
                    );
                }
              );
              await sendText(client, msg.from, message);
            }
          }
        );
      } else if (body.startsWith("/book")) {
        const args = body.slice(6).trim().split(" ");
        const bookName = args[0];
        const chapter = args[1] ? parseInt(args[1]) : null;
        const verse = args[2] ? parseInt(args[2]) : null;

        if (!bookName) {
          const message =
            "Usa /book <libro> [capítulo] [versículo], hermano. Ejemplo: /book Juan 3 16 ✝️";
          historyDb.run(
            "INSERT INTO history (command, result) VALUES (?, ?)",
            [body, message],
            (err) => {
              if (err)
                console.error("Error guardando historial /book:", err.message);
            }
          );
          await sendText(client, msg.from, message);
          return;
        }

        let query =
          "SELECT b.name, v.chapter, v.verse, v.text FROM verse v JOIN book b ON v.book_id = b.id WHERE b.name LIKE ?";
        const params = [`%${bookName}%`];

        if (chapter) {
          query += " AND v.chapter = ?";
          params.push(chapter);
        }
        if (verse) {
          query += " AND v.verse = ?";
          params.push(verse);
        }
        if (!chapter && !verse) {
          query += " ORDER BY RANDOM() LIMIT 1";
        }

        console.log(`Ejecutando /book con query: ${query}, params: ${params}`);
        bibleDb.all(query, params, async (err, rows) => {
          if (err) {
            console.error("Error en consulta /book:", err.message);
            const message = `Lo siento, hermano, no pude obtener los versículos: ${err.message}. ✝️`;
            historyDb.run(
              "INSERT INTO history (command, result) VALUES (?, ?)",
              [body, message],
              (err) => {
                if (err)
                  console.error(
                    "Error guardando historial /book:",
                    err.message
                  );
              }
            );
            await sendText(client, msg.from, message);
            return;
          }
          if (!rows || rows.length === 0) {
            console.error("No se encontraron versículos para /book");
            const message =
              "No encontré versículos para esa consulta, hermano. Revisa el libro o capítulo. 😕";
            historyDb.run(
              "INSERT INTO history (command, result) VALUES (?, ?)",
              [body, message],
              (err) => {
                if (err)
                  console.error(
                    "Error guardando historial /book:",
                    err.message
                  );
              }
            );
            await sendText(client, msg.from, message);
            return;
          }

          const message =
            rows
              .map(
                (row) =>
                  `🕊 ${row.name} ${row.chapter}:${row.verse}\n${row.text}`
              )
              .join("\n\n") + "\n\nQue esta Palabra te edifique, hermano. ✝️";
          historyDb.run(
            "INSERT INTO history (command, result) VALUES (?, ?)",
            [body, message],
            (err) => {
              if (err)
                console.error("Error guardando historial /book:", err.message);
            }
          );
          await sendText(client, msg.from, message);
        });
      } else if (body === "/help") {
        const message =
          `✝️ Comandos disponibles:\n` +
          `/start - Activa el versículo diario a las 6:00 AM\n` +
          `/stop - Desactiva el versículo diario\n` +
          `/ask <pregunta> - Pregunta sobre la Biblia o fe cristiana\n` +
          `/verse - Obtén un versículo bíblico aleatorio\n` +
          `/devocional [tema] - Genera un devocional (p. ej., amor, fe; aleatorio si no especificas)\n` +
          `/book <libro> [capítulo] [versículo] - Busca versículos (p. ej., /book Juan 3 16)\n` +
          `/history - Muestra el historial de comandos\n` +
          `/qr - Envía una imagen con QR (p. ej., con una referencia bíblica)\n` +
          `🕊 Recibirás un versículo diario a las 6:00 AM si activas /start`;
        historyDb.run(
          "INSERT INTO history (command, result) VALUES (?, ?)",
          [body, message],
          (err) => {
            if (err)
              console.error("Error guardando historial /help:", err.message);
          }
        );
        await sendText(client, msg.from, message);
      } else if (body === "/history") {
        historyDb.all(
          "SELECT command, result, timestamp FROM history ORDER BY timestamp DESC LIMIT 10",
          async (err, rows) => {
            if (err) {
              console.error("Error en consulta /history:", err.message);
              const message = `Lo siento, hermano, no pude obtener el historial de fechas: ${err.message}. ✝️`;
              historyDb.run(
                "INSERT INTO history (command, result) VALUES (?, ?)",
                [body, message],
                (err) => {
                  if (err)
                    console.error(
                      "Error guardando historial /history:",
                      err.message
                    );
                }
              );
              await sendText(client, msg.from, message);
              return;
            }
            if (!rows.length) {
              const message =
                "No hay historial, hermano. Usa /verse, /ask o /devocional para empezar. 😊";
              historyDb.run(
                "INSERT INTO history (command, result) VALUES (?, ?)",
                [body, message],
                (err) => {
                  if (err)
                    console.error(
                      "Error guardando el historial /history:",
                      err.message
                    );
                }
              );
              await sendText(client, msg.from, message);
              return;
            }
            const message = `📖 Últimos 10 comandos:\n${rows
              .map((row) => `${row.timestamp}: ${row.command}\n${row.result}`)
              .join("\n\n")}\n\nDios te bendiga, hermano. ✝️`;
            historyDb.run(
              "INSERT INTO history (command, result) VALUES (?, ?)",
              [body, message],
              (err) => {
                if (err)
                  console.error(
                    "Error guardando historial /history:",
                    err.message
                  );
              }
            );
            await sendText(client, msg.from, message);
          }
        );
      } else if (body === "/qr" && media) {
        try {
          const decodedQR = await processQR(media);
          if (decodedQR) {
            const qrContent = decodedQR.data;
            let message = `QR decodificado: ${qrContent}\n`;

            const match = qrContent.match(/^\s*(\w+)\s+(\d+):(\d+)\s*$/i);
            if (match) {
              const bookName = match[1];
              const chapter = parseInt(match[2]);
              const verse = parseInt(match[3]);
              bibleDb.get(
                "SELECT b.name, v.chapter, v.verse, v.text FROM verse v JOIN book b ON v.book_id = b.id WHERE b.name LIKE ? AND v.chapter = ?brig v.verse = ?",
                [`%${bookName}%`, chapter, verse],
                async (err, row) => {
                  if (err) {
                    console.error("Error en consulta /qr:", err.message);
                    return;
                  }
                  if (row) {
                    message += `🕊 ${row.name} ${row.chapter}:${row.verse}\n${row.text}\n\nQue esta Palabra te edifique, hermano. ✝️`;
                    historyDb.run(
                      "INSERT INTO history (command, result) VALUES (?, ?)",
                      [body, message],
                      (err) => {
                        if (err)
                          console.error(
                            "Error guardando historial /qr:",
                            err.message
                          );
                      }
                    );
                    await sendText(client, msg.from, message);
                  } else {
                    message =
                      "No encontré ese versículo en la Biblia, gracias. Intenta de nuevo, hermano. 😊";
                    historyDb.run(
                      "INSERT INTO history (command, result) VALUES (?, ?)",
                      [body, message],
                      (err) => {
                        if (err)
                          console.error(
                            "Error guardando el historial /qr:",
                            err.message
                          );
                      }
                    );
                    await sendText(client, msg.from, message);
                  }
                }
              );
            } else {
              const result = await generateContent(
                `Analiza este contenido de QR desde una perspectiva cristiana: ${qrContent}`
              );
              message = `${result}\n\nDios te bendiga, hermano. ✝️`;
              historyDb.run(
                "INSERT INTO history (command, result) VALUES (?, ?)",
                [body, message],
                (err) => {
                  if (err)
                    console.error(
                      "Error guardando historial /qr:",
                      err.message
                    );
                }
              );
              await sendText(client, msg.from, message);
            }
          } else {
            const message =
              "No se detectó un código QR en la imagen, hermano. 😕";
            historyDb.run(
              "INSERT INTO history (command, result) VALUES (?, ?)",
              [body, message],
              (err) => {
                if (err)
                  console.error("Error guardando historial /qr:", err.message);
              }
            );
            await sendText(client, msg.from, message);
          }
        } catch (error) {
          const message = `Lo siento, hermano, no pude procesar la imagen: ${error.message}. ✝️`;
          historyDb.run(
            "INSERT INTO history (command, result) VALUES (?, ?)",
            [body, message],
            (err) => {
              if (err)
                console.error("Error guardando historial /qr:", err.message);
            }
          );
          await sendText(client, msg.from, message);
        }
      } else {
        const message =
          "Usa /start, /stop, /ask, /verse, /devocional, /book, /history o /qr (con una imagen), hermano. ✝️";
        historyDb.run(
          "INSERT INTO history (command, result) VALUES (?, ?)",
          [body, message],
          (err) => {
            if (err)
              console.error(
                "Error guardando historial comando inválido:",
                err.message
              );
          }
        );
        await sendText(client, msg.from, message);
      }
    }
  );
}

module.exports = { handleCommand };
