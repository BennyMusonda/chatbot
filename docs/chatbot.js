// ======================================================
// MESSENGER AI
// MAIN CHATBOT ENGINE
// ======================================================

// ======================================================
// 1. SELECT HTML ELEMENTS
// ======================================================
const chatContainer = document.getElementById("chatContainer");
const textField = document.getElementById("textField");
const sendBtn = document.getElementById("sendBtn");
const clearChatBtn = document.getElementById("clearChatBtn");
const connectionStatus = document.getElementById("connectionStatus");
const statusText = document.getElementById("statusText");
const messageForm = document.getElementById("messageForm");
const storageBanner = document.getElementById("storageBanner");
const consentDialog = document.getElementById("consentDialog");

function readLocalValue(key) {
    try {
        return window.localStorage.getItem(key);
    } catch {
        return null;
    }
}

function writeLocalValue(key, value) {
    try {
        window.localStorage.setItem(key, value);
        return true;
    } catch {
        return false;
    }
}

function removeLocalValue(key) {
    try {
        window.localStorage.removeItem(key);
    } catch {
        // The app remains usable for this tab when browser storage is unavailable.
    }
}

const STORAGE_CONSENT_KEY = "chatStorageConsent";
const TERMS_CONSENT_KEY = "termsConsent";
const CONSENT_POLICY_VERSION = "2026-12-02-draft";

let allowChatStorage = readLocalValue(STORAGE_CONSENT_KEY) === "allowed";
let serverAiAvailable = false;
let aiStatusChecked = false;
let aiStatusCheckPromise = null;
let sessionConsentRecord = null;

// ======================================================
// 2. SPLASH SCREEN
// ======================================================
window.addEventListener("load", function () {
    const splashScreen = document.getElementById("splashScreen");

    if (!splashScreen) return;

    setTimeout(function () {
        splashScreen.classList.add("hide");
    }, 5000);
});

// ======================================================
// 3. CHAT SESSION
// ======================================================
let chatHistory = [];

// ======================================================
// 4. CHAT HISTORY STORAGE
// ======================================================
function saveChatHistory() {
    return allowChatStorage && writeLocalValue("chatHistory", JSON.stringify(chatHistory));
}

function loadChatHistory() {
    const savedHistory = allowChatStorage
        ? readLocalValue("chatHistory")
        : null;

    if (!savedHistory) {
        return;
    }

    try {
        chatHistory = JSON.parse(savedHistory);

        if (!Array.isArray(chatHistory)) {
            chatHistory = [];
            return;
        }

        chatHistory.forEach(chat => {
            if (
                chat &&
                typeof chat.message === "string" &&
                ["user", "bot"].includes(chat.sender)
            ) {
                displayMessage(
                    chat.message,
                    chat.sender,
                    chat.time
                );
            }
        });
    } catch (error) {
        console.error("Could not load chat history:", error);
        chatHistory = [];
    }
}

// ======================================================
// 5. MESSAGE DISPLAY
// ======================================================
function displayMessage(message, sender, savedTime = null) {
    const messageRow = document.createElement("div");
    messageRow.classList.add("message-row", sender);

    const messageBubble = document.createElement("div");
    messageBubble.classList.add("message-bubble");
    messageBubble.textContent = message;

    const timestamp = document.createElement("small");
    timestamp.classList.add("message-time");
    timestamp.textContent = savedTime || new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit"
    });

    messageBubble.appendChild(timestamp);
    messageRow.appendChild(messageBubble);
    chatContainer.appendChild(messageRow);
    chatContainer.scrollTop = chatContainer.scrollHeight;
}

function saveMessage(message, sender) {
    const time = new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit"
    });

    chatHistory.push({
        message: message,
        sender: sender,
        time: time
    });

    chatHistory = chatHistory.slice(-10);

    saveChatHistory();
}

function showTypingIndicator() {
    const typingMessage = document.createElement("div");
    typingMessage.classList.add("typing-indicator");
    typingMessage.setAttribute("role", "status");
    typingMessage.setAttribute("aria-live", "polite");
    typingMessage.innerHTML = `
        Messenger AI is typing
        <span></span>
        <span></span>
        <span></span>
    `;

    chatContainer.appendChild(typingMessage);
    chatContainer.scrollTop = chatContainer.scrollHeight;

    return typingMessage;
}

// ======================================================
// 6. TEXT NORMALIZATION
// ======================================================
function normalizeMessage(message) {
    return message
        .toLowerCase()
        .replace(/[^\w\s]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

// ======================================================
// 7. GREETING AND MATH HELPERS
// ======================================================
const greetingResponses = [
    "Hello! How can I help you?",
    "Hey there! Welcome to Messenger AI.",
    "Hi! It's nice to chat with you.",
    "Hello! How is your day going?"
];

function randomGreeting() {
    const randomIndex = Math.floor(
        Math.random() * greetingResponses.length
    );

    return greetingResponses[randomIndex];
}

function convertOperator(message) {
    if (/\b(plus|add|added to|increase)\b/.test(message)) {
        return "+";
    } else if (/\b(minus|subtract|take away|decrease)\b/.test(message)) {
        return "-";
    } else if (/\b(times|multiplied by|multiply)\b/.test(message)) {
        return "*";
    } else if (/\b(divided by|divide)\b/.test(message)) {
        return "/";
    } else if (/\b(remainder|modulo)\b/.test(message)) {
        return "%";
    }

    return null;
}

function calculate(firstNumber, operator, secondNumber) {
    if (operator === "+") {
        return firstNumber + secondNumber;
    } else if (operator === "-") {
        return firstNumber - secondNumber;
    } else if (operator === "*") {
        return firstNumber * secondNumber;
    } else if (operator === "/") {
        if (secondNumber === 0) {
            return "Cannot divide by zero!";
        }

        return firstNumber / secondNumber;
    } else if (operator === "%") {
        if (secondNumber === 0) {
            return "Cannot calculate a remainder using zero!";
        }

        return firstNumber % secondNumber;
    }

    return "Invalid mathematical operation.";
}

function handleCalculation(message) {
    const numbers = message.match(/\d+(\.\d+)?/g);
    const symbolMatch = message.match(/[+\-*/%]/);
    const operator = symbolMatch
        ? symbolMatch[0]
        : convertOperator(message);

    if (!numbers || numbers.length !== 2 || !operator) {
        return "Please provide two numbers and a mathematical operator.";
    }

    const firstNumber = Number(numbers[0]);
    const secondNumber = Number(numbers[1]);
    const result = calculate(
        firstNumber,
        operator,
        secondNumber
    );

    if (typeof result === "number" && !Number.isFinite(result)) {
        return "I couldn't complete that calculation.";
    }

    return `The answer is ${result}.`;
}

function isCalculation(message) {
    const hasTwoNumbers = (message.match(/\d+(\.\d+)?/g) || []).length === 2;
    const hasSymbol = /[+\-*/%]/.test(message);
    const hasWordOperator = convertOperator(message) !== null;

    return hasTwoNumbers && (hasSymbol || hasWordOperator);
}

// ======================================================
// 8. OFFLINE KNOWLEDGE
// ======================================================
function searchKnowledge(message) {
    if (typeof knowledgeBase === "undefined") {
        return null;
    }

    const normalizedMessage = normalizeMessage(message);
    let bestMatch = null;
    let highestScore = 0;

    knowledgeBase.forEach(item => {
        let score = 0;

        item.keywords.forEach(keyword => {
            const normalizedKeyword = normalizeMessage(keyword);

            if (normalizedMessage.includes(normalizedKeyword)) {
                score += normalizedKeyword.split(" ").length;
            }
        });

        if (score > highestScore) {
            highestScore = score;
            bestMatch = item.answer;
        }
    });

    if (highestScore > 0) {
        return bestMatch;
    }

    return null;
}

// ======================================================
// 9. OFFLINE RESPONSES
// ======================================================
function offlineResponse(userMessage) {
    const message = normalizeMessage(userMessage);

    if (/\b(what time is it|tell me the time|current time)\b/.test(message)) {
        const currentTime = new Date().toLocaleTimeString();

        return `The current time is ${currentTime}.`;
    }

    if (/\b(what is today s date|what is the date today|tell me today s date|what is today)\b/.test(message)) {
        const today = new Date().toLocaleDateString("en-US", {
            year: "numeric",
            month: "long",
            day: "numeric"
        });

        return `Today's date is ${today}.`;
    }

    if (isCalculation(userMessage)) {
        return handleCalculation(userMessage);
    }

    if (/^(hello|hi|hey|good morning|good afternoon|good evening)\b/.test(message)) {
        return randomGreeting();
    }

    const knowledgeAnswer = searchKnowledge(userMessage);

    if (knowledgeAnswer !== null) {
        return knowledgeAnswer;
    }

    return null;
}

// ======================================================
// 10. AI API
// ======================================================
async function getAIResponse(userMessage, signal = undefined) {
    if (!serverAiAvailable) {
        throw new Error("AI replies are not enabled for this deployment.");
    }

    const consentRecord = readConsentRecord();

    if (consentRecord?.agePath !== "adult" || !consentRecord.termsAccepted || !consentRecord.aiProcessingAccepted) {
        throw new Error("Please confirm the age and Terms consent before using chat.");
    }

    const response = await fetch("/api/chat", {
        method: "POST",
        signal,
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            message: userMessage,
            history: chatHistory.slice(-7, -1).map(({ sender, message }) => ({
                sender,
                message: message.slice(0, 1200)
            })),
            adultConfirmed: true,
            termsAccepted: true,
            aiProcessingConsent: true
        })
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(
            data.error || "AI service is unavailable."
        );
    }

    if (!data.reply || typeof data.reply !== "string") {
        throw new Error("The AI returned an empty response.");
    }

    return data.reply;
}

// ======================================================
// 11. MESSAGE FLOW
// ======================================================
async function sendMessage() {
    const userMessage = textField.value.trim();

    if (userMessage === "") {
        return;
    }

    if (sendBtn.disabled) {
        return;
    }

    sendBtn.disabled = true;
    displayMessage(userMessage, "user");
    saveMessage(userMessage, "user");
    textField.value = "";

    const typing = showTypingIndicator();

    try {
        let response = offlineResponse(userMessage);

        if (response === null && navigator.onLine) {
            await checkAiAvailability();
        }

        if (response === null && !navigator.onLine) {
            response = "I'm currently offline. I can still answer questions from my built-in knowledge, but I cannot answer every question without an internet connection.";
        } else if (response === null && !serverAiAvailable) {
            response = "AI replies are currently unavailable. I can still answer questions from my built-in knowledge.";
        } else if (response === null && !readConsentRecord()?.aiProcessingAccepted) {
            response = "AI replies need your optional data-sharing permission. Your message stayed in this browser; built-in answers are still available.";
        } else if (response === null) {
            try {
                response = await getAIResponse(userMessage);
            } catch (error) {
                console.error("AI connection failed:", error);
            }
        }

        if (response === null || !response) {
            response = "I couldn't find a suitable answer. Please try asking in another way.";
        }

        typing.remove();
        displayMessage(response, "bot");
        saveMessage(response, "bot");
    } catch (error) {
        console.error("Chatbot error:", error);
        typing.remove();

        const errorMessage = "Sorry, something went wrong. Please try again.";
        displayMessage(errorMessage, "bot");
        saveMessage(errorMessage, "bot");
    } finally {
        sendBtn.disabled = false;
        textField.focus();
    }
}

// ======================================================
// 12. EVENT HANDLERS
// ======================================================
messageForm.addEventListener("submit", event => {
    event.preventDefault();
    sendMessage();
});

textField.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
        event.preventDefault();
        sendMessage();
    }
});

clearChatBtn.addEventListener("click", () => {
    const confirmClear = confirm(
        "Are you sure you want to clear your conversation?"
    );

    if (!confirmClear) {
        return;
    }

    chatHistory = [];
    removeLocalValue("chatHistory");

    chatContainer.querySelectorAll(
        ".message-row:not(#welcomeMessage), .typing-indicator"
    ).forEach(element => {
        element.remove();
    });
});

// ======================================================
// 13. CONNECTION STATUS
// ======================================================
function updateConnectionStatus() {
    if (navigator.onLine) {
        connectionStatus.classList.remove("offline");
        connectionStatus.classList.add("online");
        statusText.textContent = serverAiAvailable
            ? "Internet and AI available"
            : "Internet available · built-in replies";
    } else {
        connectionStatus.classList.remove("online");
        connectionStatus.classList.add("offline");
        statusText.textContent = "Offline mode";
    }
}

window.addEventListener("online", updateConnectionStatus);
window.addEventListener("offline", updateConnectionStatus);
window.addEventListener("online", () => {
    aiStatusChecked = false;
    checkAiAvailability();
});

async function checkAiAvailability() {
    if (aiStatusChecked) return;
    if (aiStatusCheckPromise) return aiStatusCheckPromise;

    aiStatusCheckPromise = (async () => {
        try {
            const response = await fetch("/api/status", { cache: "no-store" });
            const status = await response.json();
            serverAiAvailable = response.ok && status.aiAvailable === true;
        } catch {
            serverAiAvailable = false;
        } finally {
            aiStatusChecked = true;
            aiStatusCheckPromise = null;
            updateConnectionStatus();
        }
    })();

    return aiStatusCheckPromise;
}

// ======================================================
// 14. PRIVACY AND CONSENT CONTROLS
// ======================================================

function setStorageConsent(allowHistory) {
    allowChatStorage = allowHistory;
    writeLocalValue(STORAGE_CONSENT_KEY, allowHistory ? "allowed" : "essential");

    let historySaved = false;
    if (allowHistory) {
        historySaved = saveChatHistory();
    } else {
        removeLocalValue("chatHistory");
    }

    const storageStatus = document.getElementById("storageStatus");
    storageStatus.textContent = allowHistory && historySaved
        ? "Chat history is saved in this browser."
        : "Chat history stays in this tab only and will be cleared when the page is closed.";
    storageStatus.hidden = false;
    storageBanner.hidden = true;
}

function showStorageBanner() {
    storageBanner.hidden = false;
    document.getElementById("essentialStorageBtn").focus();
}

document.getElementById("essentialStorageBtn").addEventListener("click", () => {
    setStorageConsent(false);
});

document.getElementById("chatStorageBtn").addEventListener("click", () => {
    setStorageConsent(true);
});

document.getElementById("privacySettingsBtn").addEventListener("click", showStorageBanner);
document.getElementById("aiConsentSettingsBtn").addEventListener("click", () => {
    consentDialog.showModal();
    document.getElementById("aiProcessingConsent").focus();
});

document.getElementById("deleteDataBtn").addEventListener("click", () => {
    const confirmed = window.confirm(
        "Delete all Messenger AI data saved in this browser? This cannot remove data already sent to an AI or browser speech provider."
    );

    if (!confirmed) return;

    ["chatHistory", "userName", "userInterest", "userLearning", STORAGE_CONSENT_KEY, TERMS_CONSENT_KEY]
        .forEach(removeLocalValue);

    chatHistory = [];
    sessionConsentRecord = null;
    consentForm.reset();
    underageNotice.hidden = true;
    consentContinueBtn.disabled = false;
    chatContainer.querySelectorAll(".message-row:not(#welcomeMessage), .typing-indicator")
        .forEach(element => element.remove());
    storageBanner.hidden = false;
    consentDialog.showModal();
});

const consentForm = document.getElementById("consentForm");
const underageNotice = document.getElementById("underageNotice");
const consentContinueBtn = document.getElementById("consentContinueBtn");
const aiProcessingConsent = document.getElementById("aiProcessingConsent");

consentForm.querySelectorAll('input[name="agePath"]').forEach(option => {
    option.addEventListener("change", () => {
        if (!option.checked) return;
        const underage = option.value !== "adult";
        underageNotice.hidden = !underage;
        consentContinueBtn.disabled = underage;
    });
});

consentForm.addEventListener("submit", event => {
    event.preventDefault();

    if (!consentForm.reportValidity()) return;

    const agePath = consentForm.elements.agePath.value;
    if (agePath !== "adult") {
        underageNotice.hidden = false;
        return;
    }

    sessionConsentRecord = {
        acceptedAt: new Date().toISOString(),
        agePath,
        termsAccepted: true,
        aiProcessingAccepted: aiProcessingConsent.checked,
        policyVersion: CONSENT_POLICY_VERSION
    };
    writeLocalValue(TERMS_CONSENT_KEY, JSON.stringify(sessionConsentRecord));
    consentDialog.close();
});

function readConsentRecord() {
    if (sessionConsentRecord) return sessionConsentRecord;

    try {
        return JSON.parse(readLocalValue(TERMS_CONSENT_KEY) || "null");
    } catch {
        return null;
    }
}

const storedConsent = readConsentRecord();

if (storedConsent?.policyVersion === CONSENT_POLICY_VERSION && storedConsent.agePath === "adult" && storedConsent.termsAccepted) {
    document.getElementById("termsConsent").checked = true;
    consentForm.elements.agePath.value = "adult";
    aiProcessingConsent.checked = storedConsent.aiProcessingAccepted === true;
}

if (storedConsent?.policyVersion !== CONSENT_POLICY_VERSION || storedConsent.agePath !== "adult" || !storedConsent.termsAccepted) {
    consentDialog.showModal();
}

if (!readLocalValue(STORAGE_CONSENT_KEY)) {
    storageBanner.hidden = false;
}

// Keep the chat window above the on-screen keyboard on mobile browsers.
function updateViewportHeight() {
    const viewportHeight = window.visualViewport?.height || window.innerHeight;
    document.documentElement.style.setProperty("--app-height", `${viewportHeight}px`);
}

updateViewportHeight();
window.visualViewport?.addEventListener("resize", updateViewportHeight);
window.addEventListener("resize", updateViewportHeight);

consentDialog.addEventListener("cancel", event => {
    event.preventDefault();
});

// ======================================================
// 15. VOICE CHAT ENGINE
// ======================================================

// HTML ELEMENTS

const voiceScreen = document.getElementById("voiceScreen");
const voiceLaunchBtn = document.getElementById("voiceLaunchBtn");
const voiceCloseBtn = document.getElementById("voiceCloseBtn");
const voiceMuteBtn = document.getElementById("voiceMuteBtn");
const voiceMuteLabel = document.getElementById("voiceMuteLabel");
const voiceEndBtn = document.getElementById("voiceEndBtn");
const voicePreviewBtn = document.getElementById("voicePreviewBtn");

const voiceStateTitle = document.getElementById("voiceStateTitle");
const voiceStateDescription = document.getElementById("voiceStateDescription");


// BROWSER SPEECH RECOGNITION

const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;


// VOICE VARIABLES

let recognition = null;

let voiceSessionActive = false;
let microphoneMuted = false;

let isListening = false;
let isProcessingVoice = false;
let isSpeaking = false;
let activeVoiceRequestId = 0;
let voiceRequestController = null;
let activeSpeechId = 0;


// ======================================================
// 1. UPDATE VOICE SCREEN
// ======================================================

function updateVoiceState(title, description, animation = "") {

    voiceStateTitle.textContent = title;
    voiceStateDescription.textContent = description;

    voiceScreen.classList.remove(
        "is-speaking",
        "is-listening"
    );

    if (animation) {
        voiceScreen.classList.add(animation);
    }

}

function updateVoiceActionButton() {
    const interruptAvailable = isSpeaking || isProcessingVoice;
    const actionLabel = document.getElementById("voiceActionLabel");
    const icon = voicePreviewBtn.querySelector("i");

    actionLabel.textContent = interruptAvailable ? "Interrupt & ask" : "Start talking";
    voicePreviewBtn.setAttribute(
        "aria-label",
        interruptAvailable ? "Interrupt Messenger AI and ask a question" : "Start talking"
    );
    voicePreviewBtn.title = interruptAvailable
        ? "Stop the current reply and ask a question"
        : "Start talking";
    voicePreviewBtn.classList.toggle("is-interrupting", interruptAvailable);
    icon.className = interruptAvailable
        ? "fa-solid fa-stop"
        : "fa-solid fa-microphone";
}


// ======================================================
// 2. STOP MICROPHONE
// ======================================================

function stopListening() {

    if (recognition && isListening) {

        try {
            recognition.stop();
        } catch (error) {
            console.log("Microphone already stopped.");
        }

    }

    isListening = false;

}


// ======================================================
// 3. OPEN VOICE CHAT
// ======================================================

function openVoiceChat() {

    voiceScreen.hidden = false;

    voiceSessionActive = true;

    microphoneMuted = false;

    isListening = false;
    isProcessingVoice = false;
    isSpeaking = false;
    activeVoiceRequestId += 1;
    voiceRequestController = null;

    voiceMuteBtn.classList.remove("is-muted");

    voiceMuteBtn.querySelector("i").className =
        "fa-solid fa-microphone";

    voiceMuteLabel.textContent = "Mute";

    updateVoiceActionButton();

    updateVoiceState(
        "Ready when you are",
        "Tap the circle button to start talking."
    );

}


// ======================================================
// 4. CLOSE VOICE CHAT
// ======================================================

function closeVoiceChat() {

    voiceSessionActive = false;

    stopListening();

    activeVoiceRequestId += 1;
    voiceRequestController?.abort();
    voiceRequestController = null;
    activeSpeechId += 1;

    if (recognition) {
        recognition.abort();
        recognition = null;
    }

    window.speechSynthesis?.cancel();

    isSpeaking = false;
    isProcessingVoice = false;

    voiceScreen.hidden = true;

    voiceScreen.classList.remove(
        "is-speaking",
        "is-listening"
    );

    updateVoiceActionButton();

}


// ======================================================
// 5. SPEAK AI RESPONSE
// ======================================================

function speakResponse(message) {

    if (!("speechSynthesis" in window)) {

        updateVoiceState(
            "Response ready",
            "Your browser does not support spoken responses."
        );

        return;
    }

    // Make sure the microphone is stopped
    stopListening();

    window.speechSynthesis.cancel();

    const speech = new SpeechSynthesisUtterance(message);
    const speechId = ++activeSpeechId;

    speech.lang = "en-US";
    speech.rate = 1;
    speech.pitch = 1;

    speech.onstart = function () {

        if (speechId !== activeSpeechId) return;

        isSpeaking = true;
        updateVoiceActionButton();

        updateVoiceState(
            "Messenger AI is speaking",
            "Please wait until I finish speaking.",
            "is-speaking"
        );

    };

    speech.onend = function () {

        if (speechId !== activeSpeechId) return;

        isSpeaking = false;
        updateVoiceActionButton();

        if (!voiceSessionActive) return;

        updateVoiceState(
            "Ready when you are",
            "Tap the circle button when you want to speak again."
        );

    };

    speech.onerror = function (event) {

        if (speechId !== activeSpeechId || event.error === "canceled") return;

        console.error("Speech error:", event.error);

        isSpeaking = false;
        updateVoiceActionButton();

        if (!voiceSessionActive) return;

        updateVoiceState(
            "Response ready",
            "I couldn't play the spoken response."
        );

    };

    window.speechSynthesis.speak(speech);

}


// ======================================================
// 6. PROCESS SPOKEN MESSAGE
// ======================================================

async function processVoiceMessage(message) {

    if (
        !message ||
        isProcessingVoice ||
        !voiceSessionActive
    ) {
        return;
    }

    const requestId = ++activeVoiceRequestId;
    const requestController = new AbortController();
    voiceRequestController = requestController;
    isProcessingVoice = true;
    updateVoiceActionButton();

    // Display the user's spoken message
    displayMessage(message, "user");

    saveMessage(message, "user");

    updateVoiceState(
        "Thinking...",
        "Messenger AI is preparing your response."
    );

    try {

        // Check offline knowledge first
        let response = offlineResponse(message);

        if (response === null && navigator.onLine) {
            await checkAiAvailability();
        }

        if (requestId !== activeVoiceRequestId || !voiceSessionActive) return;

        if (response === null && !navigator.onLine) {
            response = "I'm currently offline. I can still answer from built-in knowledge.";
        } else if (response === null && !serverAiAvailable) {
            response = "AI replies are currently unavailable. I can still answer from built-in knowledge.";
        } else if (response === null && !readConsentRecord()?.aiProcessingAccepted) {
            response = "AI replies need your optional data-sharing permission. Your speech transcript stayed in this browser.";
        } else if (response === null) {
            response = await getAIResponse(message, requestController.signal);
        }

        if (requestId !== activeVoiceRequestId || !voiceSessionActive) return;

        if (!response) {

            response =
                "Sorry, I couldn't find a suitable answer. Please try again.";

        }

        // Display AI response
        displayMessage(response, "bot");

        saveMessage(response, "bot");

        // Speak the response only if voice chat is still open
        if (voiceSessionActive) {

            speakResponse(response);

        }

    } catch (error) {

        if (requestId !== activeVoiceRequestId || error.name === "AbortError") {
            return;
        }

        console.error("Voice chat error:", error);

        const errorMessage =
            "Sorry, I'm having trouble connecting. Please try again.";

        displayMessage(errorMessage, "bot");

        saveMessage(errorMessage, "bot");

        if (voiceSessionActive) {

            speakResponse(errorMessage);

        }

    } finally {

        if (requestId === activeVoiceRequestId) {
            isProcessingVoice = false;
            voiceRequestController = null;
            updateVoiceActionButton();
        }

    }

}


// ======================================================
// 7. START LISTENING
// ======================================================

function startListening() {

    // Prevent listening during processing or speech
    if (
        !voiceSessionActive ||
        microphoneMuted ||
        isProcessingVoice ||
        isSpeaking ||
        isListening
    ) {
        return;
    }

    // Check browser support
    if (!SpeechRecognition) {

        updateVoiceState(
            "Not supported",
            "Please use Google Chrome or Microsoft Edge."
        );

        return;
    }

    // Stop any previous speech
    window.speechSynthesis?.cancel();

    recognition = new SpeechRecognition();

    recognition.lang = "en-US";

    recognition.continuous = false;

    recognition.interimResults = false;

    recognition.maxAlternatives = 1;


    // MICROPHONE STARTED

    recognition.onstart = function () {

        isListening = true;

        updateVoiceState(
            "Listening...",
            "I'm listening. Go ahead and speak.",
            "is-listening"
        );

    };


    // SPEECH DETECTED

    recognition.onresult = function (event) {

        const spokenMessage =
            event.results[0][0].transcript.trim();

        // Immediately stop listening before processing
        stopListening();

        if (spokenMessage) {

            processVoiceMessage(spokenMessage);

        }

    };


    // MICROPHONE ERROR

    recognition.onerror = function (event) {

        console.error("Microphone error:", event.error);

        isListening = false;

        if (!voiceSessionActive) return;

        if (event.error === "not-allowed") {

            updateVoiceState(
                "Microphone access denied",
                "Please allow microphone access in your browser."
            );

        } else if (event.error === "no-speech") {

            updateVoiceState(
                "No speech detected",
                "Tap the circle button and try speaking again."
            );

        } else {

            updateVoiceState(
                "Something went wrong",
                "Please try starting the microphone again."
            );

        }

    };


    // MICROPHONE STOPPED

    recognition.onend = function () {

        isListening = false;

        if (!voiceSessionActive) return;

        // Do not change the state while AI is processing or speaking
        if (isProcessingVoice || isSpeaking) return;

        updateVoiceState(
            "Ready when you are",
            "Tap the circle button when you want to speak again."
        );

    };


    // START RECOGNITION

    try {

        recognition.start();

    } catch (error) {

        console.error("Could not start microphone:", error);

        isListening = false;

        updateVoiceState(
            "Microphone unavailable",
            "Please try again in a moment."
        );

    }

}

function interruptAndAsk() {
    activeSpeechId += 1;
    window.speechSynthesis?.cancel();

    activeVoiceRequestId += 1;
    voiceRequestController?.abort();
    voiceRequestController = null;
    isSpeaking = false;
    isProcessingVoice = false;

    if (microphoneMuted) {
        updateVoiceActionButton();
        updateVoiceState(
            "Reply stopped",
            "Unmute your microphone, then tap Start talking to ask a question."
        );
        return;
    }

    updateVoiceState(
        "Interrupted",
        "Go ahead. I'm listening.",
        "is-listening"
    );
    updateVoiceActionButton();
    startListening();
}


// ======================================================
// 8. BUTTON EVENTS
// ======================================================

// Open voice chat

if (voiceLaunchBtn) {

    voiceLaunchBtn.addEventListener("click", openVoiceChat);

}


// Close voice chat

if (voiceCloseBtn) {

    voiceCloseBtn.addEventListener("click", closeVoiceChat);

}


// End voice chat

if (voiceEndBtn) {

    voiceEndBtn.addEventListener("click", closeVoiceChat);

}


// Start talking button

if (voicePreviewBtn) {

    voicePreviewBtn.addEventListener("click", function () {

        if (isSpeaking || isProcessingVoice) {
            interruptAndAsk();
            return;
        }

        if (microphoneMuted) {

            updateVoiceState(
                "Microphone muted",
                "Unmute your microphone before speaking."
            );

            return;

        }

        startListening();

    });

}


// ======================================================
// 9. MUTE MICROPHONE
// ======================================================

if (voiceMuteBtn) {

    voiceMuteBtn.addEventListener("click", function () {

        microphoneMuted = !microphoneMuted;

        if (microphoneMuted) {

            stopListening();

            voiceMuteBtn.classList.add("is-muted");

            voiceMuteBtn.querySelector("i").className =
                "fa-solid fa-microphone-slash";

            voiceMuteLabel.textContent = "Unmute";
            voiceMuteBtn.setAttribute("aria-label", "Unmute microphone");

            updateVoiceState(
                "Microphone muted",
                "Your microphone is currently turned off."
            );

        } else {

            voiceMuteBtn.classList.remove("is-muted");

            voiceMuteBtn.querySelector("i").className =
                "fa-solid fa-microphone";

            voiceMuteLabel.textContent = "Mute";
            voiceMuteBtn.setAttribute("aria-label", "Mute microphone");

            updateVoiceState(
                "Ready when you are",
                "Tap the circle button to start talking."
            );

        }

    });

}


// ======================================================
// 16. STARTUP
// ======================================================
loadChatHistory();
updateConnectionStatus();
checkAiAvailability();
