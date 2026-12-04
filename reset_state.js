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

// Cambia este valor si quieres reiniciar otra generación (ej. "gen2_johto")
const COLLECTION_NAME = "gen1_kanto";

async function setAllEstadoFalse() {
  const colRef = db.collection(COLLECTION_NAME);
  const snapshot = await colRef.get();

  if (snapshot.empty) {
    console.log(`No se encontraron documentos en "${COLLECTION_NAME}".`);
    return;
  }

  const CHUNK_SIZE = 450;
  const docs = snapshot.docs;
  let totalUpdated = 0;
  const estatus = true

  for (let i = 0; i < docs.length; i += CHUNK_SIZE) {
    const chunk = docs.slice(i, i + CHUNK_SIZE);
    const batch = db.batch();

    for (const docSnap of chunk) {
      batch.update(docSnap.ref, { estado: estatus });
    }

    await batch.commit();
    totalUpdated += chunk.length;
    console.log(`Actualizados ${totalUpdated}/${docs.length} documentos en "${COLLECTION_NAME}"...`);
  }

  console.log(`Listo: todos los documentos en "${COLLECTION_NAME}" ahora tienen estado: ${estatus}.`);
}

setAllEstadoFalse().catch((err) => {
  console.error("Error al actualizar estados en Firestore:", err);
  process.exit(1);
});