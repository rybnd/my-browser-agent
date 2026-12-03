# Autonomous Browser Agent

**Hosted visual walkthrough:** [Open the browser-agent demo](https://rybnd.github.io/my-browser-agent/)

The walkthrough uses a mock order portal to visualize capability discovery, typed task artifacts, deterministic replay, and human review when a selector changes. It does not call Groq or launch Playwright; use the project setup below to run the actual engine.

This repository contains a localized, deterministic browser automation engine leveraging Playwright and the Groq LLM API. It features AI-driven capability discovery, secure artifact generation, and human-in-the-loop escalation.

## Setup Instructions
1. **Install Node.js**: Ensure Node.js is installed on your machine.
2. **Install Dependencies**: Run the following in your terminal:
   ```bash
   npm install playwright openai dotenv
   npm install -D tsx