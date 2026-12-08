import express from "express";
import cors from "cors";
import tiruriRouter from "./routes/tiruri.js";
import categoriiRouter from "./routes/categorii.js";
import authRouter from "./routes/auth.js";
import soferiRouter from "./routes/soferi.js";
import { requireAuth } from "./middleware/auth.js";

const app = express();

// CORS: browserul blochează cererile de pe :5173 către :3001
// dacă serverul nu spune explicit că le permite
app.use(cors({ origin: process.env.CORS_ORIGIN || "http://localhost:5173" }));

// Transformă corpul JSON al cererii în req.body
app.use(express.json());

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

// Înregistrare, autentificare, utilizatorul curent
app.use("/auth", authRouter);

// Tot ce e sub /tiruri cere un token valid; requireAuth pune req.user
app.use("/tiruri", requireAuth, tiruriRouter);
// Șoferii fiecărui dispecer
app.use("/soferi", requireAuth, soferiRouter);
// Tipurile de rută sunt aceleași pentru toți, deci rămân publice
app.use("/categorii", categoriiRouter);

// Rută necunoscută
app.use((req, res) => {
  res.status(404).json({ error: "Ruta nu există" });
});

// Tratare centralizată a erorilor (Express 5 trimite aici și erorile async)
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  // Cheie străină invalidă, de exemplu categorie_id inexistent
  if (err.code === "ER_NO_REFERENCED_ROW_2") {
    return res.status(400).json({ error: "Categoria nu există" });
  }
  // Rând folosit de altă tabelă, de exemplu un șofer care are tiruri alocate
  if (err.code === "ER_ROW_IS_REFERENCED_2") {
    return res.status(409).json({ error: "Nu se poate șterge: este folosit de un tir" });
  }
  // Valoare unică deja folosită, de exemplu un șofer cu același nume
  if (err.code === "ER_DUP_ENTRY") {
    return res.status(409).json({ error: "Există deja o înregistrare cu aceste date" });
  }
  console.error(err);
  const status = err.status || 500;
  res.status(status).json({ error: status === 500 ? "Eroare internă" : err.message });
});

export default app;
