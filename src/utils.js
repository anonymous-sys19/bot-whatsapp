const jsQR = require("jsqr");
const Jimp = require("jimp");

async function sendText(client, chatId, message) {
  return client.sendText(chatId, message);
}

async function processQR(media) {
  try {
    const buffer = Buffer.from(media.data, "base64");
    const image = await Jimp.read(buffer);
    const imageData = {
      data: new Uint8ClampedArray(image.bitmap.data),
      width: image.bitmap.width,
      height: image.bitmap.height,
    };
    return jsQR(imageData.data, imageData.width, imageData.height);
  } catch (error) {
    console.error("Error procesando QR:", error.message);
    throw error;
  }
}

module.exports = { sendText, processQR };
