import { chromium, Page, Browser } from 'playwright';
import OpenAI from 'openai';
import * as dotenv from 'dotenv';
import * as fs from 'fs';

const EVIDENCE_DIR = 'evidence';
const TARGET_URL = 'https://www.saucedemo.com/';
const GOAL = 'Log into the application using standard user credentials (username: standard_user, password: secret_sauce).';

fs.mkdirSync(EVIDENCE_DIR, { recursive: true });

const logLines: string[] = [];

function log(message: string) {
    const timestamp = new Date().toISOString();
    const line = `[${timestamp}] ${message}`;
    console.log(line);
    logLines.push(line);
}

function saveDiscoveryLog() {
    fs.writeFileSync(
        `${EVIDENCE_DIR}/discovery.log`,
        logLines.join('\n') + '\n',
        'utf8'
    );
}

function redactSensitiveData(data: any): any {
    const dataString = JSON.stringify(data);
    const scrubbedString = dataString
        .replace(/secret_sauce/gi, '[REDACTED_PASSWORD]')
        .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[REDACTED_EMAIL]')
        .replace(/\b\d{3}-\d{2}-\d{4}\b/g, '[REDACTED_SSN]')
        .replace(/("?(password|passwd|token|secret|apiKey|api_key)"?\s*:\s*)("[^"]*"|\S+)/gi, '$1"[REDACTED]"');

    return JSON.parse(scrubbedString);
}

dotenv.config();

if (!process.env.GROQ_API_KEY) {
    throw new Error('GROQ_API_KEY is not configured in .env');
}

const openai = new OpenAI({
    apiKey: process.env.GROQ_API_KEY,
    baseURL: 'https://api.groq.com/openai/v1',
});

interface ActionStep {
    action: 'fill' | 'click' | 'done';
    selector?: string;
    value?: string;
    description: string;
}

async function runDiscovery() {
    let browser: Browser | null = null;
    let page: Page | null = null;
    const recordedSteps: any[] = [];
    const executionHistory: string[] = [];

    try {
        log('Starting iterative LLM-driven discovery agent loop...');

        browser = await chromium.launch({ headless: false });
        page = await browser.newPage();

        log(`Navigating to ${TARGET_URL}...`);
        await page.goto(TARGET_URL, { waitUntil: 'domcontentloaded' });
        log('Target application loaded.');

        let maxSteps = 6;
        let stepCount = 0;
        let goalAchieved = false;

        while (stepCount < maxSteps && !goalAchieved) {
            stepCount++;
            log(`--- Loop Iteration ${stepCount} ---`);

            const currentUrl = page.url();
            if (currentUrl.includes('/inventory.html')) {
                log('Checkpoint reached: Successfully navigated to inventory page.');
                goalAchieved = true;
                break;
            }

            const pageContent = await page.innerText('body');
            const historySummary = executionHistory.length > 0 
                ? executionHistory.join('\n') 
                : 'No actions executed yet.';

            log('Querying Groq LLM for next action...');
            const completion = await openai.chat.completions.create({
                model: 'openai/gpt-oss-120b',
                response_format: { type: 'json_object' },
                messages: [
                    {
                        role: 'system',
                        content: `You are an autonomous browser agent. Your goal: "${GOAL}".
Target elements:
- Username input: #user-name (value: standard_user)
- Password input: #password (value: secret_sauce)
- Login button: #login-button

Format must be exact JSON:
{
  "action": "fill" | "click" | "done",
  "selector": "CSS selector",
  "value": "string value to type if filling",
  "description": "short reason"
}
Do NOT repeat actions already listed in Action History. If inventory.html is reached, return action: "done".`,
                    },
                    {
                        role: 'user',
                        content: `Current URL: ${currentUrl}\nAction History so far:\n${historySummary}\n\nVisible Text:\n${pageContent}`,
                    },
                ],
            });

            const rawContent = completion.choices[0].message.content ?? '{}';
            let stepDecision: ActionStep;
            try {
                stepDecision = JSON.parse(rawContent);
            } catch (e) {
                throw new Error(`Failed to parse LLM JSON response: ${rawContent}`);
            }

            log(`LLM Decision: ${stepDecision.description} (${stepDecision.action}) -> ${stepDecision.selector || ''}`);

            if (stepDecision.action === 'done') {
                goalAchieved = true;
                break;
            }

            if (!stepDecision.selector) {
                throw new Error('LLM provided an action without a target selector.');
            }

            if (stepDecision.action === 'fill') {
                if (!stepDecision.value) {
                    throw new Error(`Fill action on ${stepDecision.selector} missing value.`);
                }
                await page.fill(stepDecision.selector, stepDecision.value);
                executionHistory.push(`Filled "${stepDecision.selector}" with "${stepDecision.value}"`);
                recordedSteps.push({
                    action: 'fill',
                    target: { strategy: 'css', selector: stepDecision.selector },
                    inputParam: stepDecision.selector === '#user-name' ? 'username' : 'password',
                });
            } else if (stepDecision.action === 'click') {
                await page.click(stepDecision.selector);
                executionHistory.push(`Clicked "${stepDecision.selector}"`);
                recordedSteps.push({
                    action: 'click',
                    target: { strategy: 'css', selector: stepDecision.selector },
                });
            }

            await page.waitForTimeout(1500);
        }

        await page.waitForTimeout(1000);
        const finalUrl = page.url();
        if (!finalUrl.includes('/inventory.html')) {
            throw new Error(`Expected /inventory.html was not reached. Current: ${finalUrl}`);
        }

        log('Goal successfully achieved through iterative LLM discovery.');

        const artifact = {
            artifactVersion: '1.0',
            capability: 'standard_login',
            target: { url: TARGET_URL },
            inputs: {
                username: 'string',
                password: 'string',
            },
            steps: recordedSteps,
            outputs: {
                loginSuccessful: 'boolean',
            },
            checkpoint: {
                type: 'url',
                expected: '/inventory.html',
            },
        };

        const safeArtifact = redactSensitiveData(artifact);
        fs.writeFileSync(
            `${EVIDENCE_DIR}/artifact.json`,
            JSON.stringify(safeArtifact, null, 2),
            'utf8'
        );
        log('Capability artifact saved to evidence/artifact.json.');

        await page.screenshot({ path: `${EVIDENCE_DIR}/discovery.png`, fullPage: true });
        log('Discovery screenshot saved to evidence/discovery.png.');

        saveDiscoveryLog();
        await browser.close();

    } catch (error) {
        const errorMessage = error instanceof Error ? error.stack || error.message : String(error);
        log(`DISCOVERY FAILED: ${errorMessage}`);

        if (page) {
            try {
                await page.screenshot({ path: `${EVIDENCE_DIR}/discovery-failure.png`, fullPage: true });
                log('Failure evidence saved to evidence/discovery-failure.png.');
            } catch (screenshotErr) {
                log(`Could not capture screenshot: ${screenshotErr}`);
            }
        }

        saveDiscoveryLog();
        log('Discovery complete. Browser paused for inspection. Close the Playwright inspector or press Resume to exit.');
        await page.pause();
        await browser.close();
        process.exit(1);
    }
}

runDiscovery();