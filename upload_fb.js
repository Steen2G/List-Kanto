import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const serviceAccount = JSON.parse(
  fs.readFileSync(path.join(__dirname, "serviceAccountKey.json"), "utf-8")
);

initializeApp({
  credential: cert(serviceAccount)
});

const db = getFirestore();

// Cambia estos valores si reutilizas el script para otra generación
const JSON_FILE = "list_Kanto.json";
const COLLECTION_NAME = "gen1_kanto";

async function uploadJsonToFirestore() {
  const jsonPath = path.join(__dirname, JSON_FILE);
  const rawData = fs.readFileSync(jsonPath, "utf-8");
  const items = JSON.parse(rawData);

  if (!Array.isArray(items) || items.length === 0) {
    throw new Error("El archivo JSON debe contener un arreglo con elementos.");
  }

  const CHUNK_SIZE = 450;
  let totalUploaded = 0;

  for (let i = 0; i < items.length; i += CHUNK_SIZE) {
    const chunk = items.slice(i, i + CHUNK_SIZE);
    const batch = db.batch();

    for (const pkmn of chunk) {
      const numero = Number(pkmn.numero);
      const docId = String(numero).padStart(3, "0");
      const docRef = db.collection(COLLECTION_NAME).doc(docId);

      batch.set(
        docRef,
        {
          numero,
          nombre: String(pkmn.nombre ?? ""),
          imagen: String(pkmn.imagen ?? ""),
          estado: Boolean(pkmn.estado)
        },
        { merge: true }
      );
    }

    await batch.commit();
    totalUploaded += chunk.length;
    console.log(`Subidos ${totalUploaded}/${items.length} documentos a "${COLLECTION_NAME}"...`);
  }

  console.log("Carga completada con éxito.");
}

uploadJsonToFirestore().catch((err) => {
  console.error("Error al subir a Firestore:", err);
  process.exit(1);
});