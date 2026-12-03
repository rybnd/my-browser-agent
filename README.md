# Autonomous Browser Agent

**Hosted visual walkthrough:** [Open the browser-agent demo](https://rybnd.github.io/my-browser-agent/)

The hosted control room includes a local conversational task planner, mock storefront and order records, review-before-action mode, safe autopilot, a DOM inspector, selector-drift pause and recovery, and JSON trace export. It uses no API key and sends no data off-page; its local planner is deterministic and does not call Groq or launch Playwright. Use the project setup below to run the actual engine.

This repository contains a localized, deterministic browser automation engine leveraging Playwright and the Groq LLM API. It features AI-driven capability discovery, secure artifact generation, and human-in-the-loop escalation.

## Setup Instructions
1. **Install Node.js**: Ensure Node.js is installed on your machine.
2. **Install Dependencies**: Run the following in your terminal:
   ```bash
   npm install playwright openai dotenv
   npm install -D tsx