# Messenger AI

A responsive browser chatbot with built-in answers, simple calculations, optional voice input, and optional chat history stored on the current device.

## Try it

Open [`docs/index.html`](docs/index.html) in a modern browser, or use a local static web server. The live demo is available at [bennymusonda.github.io/chatbot](https://bennymusonda.github.io/chatbot/).

## Features

- Works on desktop, tablet, and mobile screens.
- Built-in answers and calculations work without an AI provider.
- Voice input uses browser speech recognition where supported.
- Chat history is saved locally only when the user opts in.
- Users can change privacy choices and delete app data saved in the current browser.

## Development

The optional Express server starts with `npm start`. AI replies are disabled by default. Never put provider credentials in browser code; review provider terms and configure server-side credentials before enabling an integration.

## Current scope

This MVP has no user accounts, checkout, paid plan, subscription management, or marketing email. AI replies are disabled by default. The policy pages describe the features currently in this repository.
