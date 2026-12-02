// ======================================================
// MESSENGER AI
// BACKEND SERVER
// ======================================================

// ======================================================
// 1. IMPORT REQUIRED PACKAGES
// ======================================================

import express from "express";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";
import rateLimit from "express-rate-limit";

// ======================================================
// 2. LOAD ENVIRONMENT VARIABLES
// ======================================================

dotenv.config();

// ======================================================
// 3. CREATE EXPRESS APPLICATION
// ======================================================

const app = express();
const PORT = process.env.PORT || 3000;

// ======================================================
// 4. CONFIGURE MIDDLEWARE
// ======================================================

app.use(express.json({ limit: "20kb" }));
app.use(express.static("docs"));

// ======================================================
// 5. CONFIGURE CHAT PROTECTION
// ======================================================

const chatLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    limit: 10,           // Maximum 10 requests per minute

    standardHeaders: "draft-8",
    legacyHeaders: false,

    message: {
        error: "Too many messages. Please wait a minute before trying again."
    }
});

// ======================================================
// 6. INITIALIZE GEMINI
// ======================================================

const apiKey = process.env.GEMINI_API_KEY;
// Keep Gemini disabled until its current API terms have been reviewed for this consumer-facing service.
const geminiEnabled = process.env.GEMINI_API_ENABLED === "true";
const ai = apiKey && geminiEnabled ? new GoogleGenAI({ apiKey }) : null;
const MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";

// ======================================================
// 7. CHATBOT PERSONALITY
// ======================================================

const systemInstructions = `

You are Messenger AI, a friendly AI assistant created by Benny.

Your responsibilities:

1. Answer questions clearly and accurately.
2. Help users understand programming and technology.
3. Explain difficult concepts using simple English.
4. Help with HTML, CSS, JavaScript, Node.js and databases.
5. Be respectful, friendly and conversational.
6. Avoid unnecessarily complicated explanations.
7. Admit when you do not know something.
8. Do not invent facts.
9. Use examples when explaining technical concepts.
10. Keep answers reasonably concise unless the user requests more detail.

Your name is Messenger AI.

`;

// ======================================================
// 8. HOME ROUTE
// ======================================================

app.get("/", (req, res) => {
    res.sendFile("index.html", {
        root: "docs"
    });
});

// ======================================================
// 9. CHECK AI CONNECTION
// ======================================================

app.get("/api/status", (req, res) => {
    res.json({
        server: "online",
        aiAvailable: Boolean(ai),
        model: MODEL
    });
});

// ======================================================
// 10. CHAT API ROUTE
// ======================================================

app.post("/api/chat", chatLimiter, async (req, res) => {
    try {

        if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
            return res.status(400).json({
                error: "Please provide a valid request."
            });
        }

        if (
            req.body.adultConfirmed !== true ||
            req.body.termsAccepted !== true ||
            req.body.aiProcessingConsent !== true
        ) {
            return res.status(403).json({
                error: "Age, Terms, and AI data-sharing consent are required."
            });
        }

        if (!ai) {
            return res.status(503).json({
                error: "AI replies are not enabled for this deployment."
            });
        }

        const { message, history = [] } = req.body;

        // VALIDATE MESSAGE

        if (
            typeof message !== "string" ||
            message.trim() === ""
        ) {
            return res.status(400).json({
                error: "Please provide a valid message."
            });
        }

        // LIMIT MESSAGE LENGTH

        if (message.length > 4000) {
            return res.status(400).json({
                error: "Your message is too long."
            });
        }

        // VALIDATE CONVERSATION HISTORY

        if (!Array.isArray(history)) {
            return res.status(400).json({
                error: "Invalid conversation history."
            });
        }

        // USE ONLY THE LAST 10 MESSAGES

        const recentHistory = history
            .filter(chat =>
                chat &&
                ["user", "bot"].includes(chat.sender) &&
                typeof chat.message === "string"
            )
            .slice(-6)
            .map(({ sender, message }) => ({
                sender,
                message: message.slice(0, 1200)
            }));

        if (recentHistory.length > 0) {

            const lastMessage = recentHistory[recentHistory.length - 1];

            if (
                lastMessage.sender === "user" &&
                lastMessage.message === message
            ) {
                recentHistory.pop();
            }
        }

        // PREPARE CONVERSATION

        const conversation = recentHistory.map(chat => ({
            role: chat.sender === "bot" ? "model" : "user",
            parts: [
                {
                    text: chat.message
                }
            ]
        }));

        conversation.push({
            role: "user",
            parts: [
                {
                    text: message
                }
            ]
        });

        // SEND REQUEST TO GEMINI

        const response = await ai.models.generateContent({
            model: MODEL,
            contents: conversation,
            config: {
                systemInstruction: systemInstructions,
                temperature: 0.7,
                maxOutputTokens: 1000
            }
        });

        const aiReply = response.text;

        if (!aiReply || !aiReply.trim()) {
            return res.status(502).json({
                error: "Gemini did not return a response."
            });
        }

        // RETURN AI RESPONSE

        res.json({
            reply: aiReply
        });

    } catch (error) {

        console.error("Gemini API error:", error.message);

        res.status(500).json({
            error: "Messenger AI could not generate a response. Please try again."
        });
    }
});

// ======================================================
// 11. START SERVER
// ======================================================

app.listen(PORT, () => {

    console.log("----------------------------------");
    console.log("MESSENGER AI SERVER");
    console.log("----------------------------------");
    console.log(`Server: http://localhost:${PORT}`);
    console.log(`Gemini configured: ${Boolean(ai)}`);
    console.log(`Model: ${MODEL}`);
    console.log("Rate protection: ENABLED");
    console.log("Request limit: 10 messages per minute");
    console.log("----------------------------------");

});
