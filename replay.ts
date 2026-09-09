import { chromium } from 'playwright';
import * as fs from 'fs';

async function runReplayWithHITL() {
    if (!fs.existsSync('artifact.json')) {
        console.error("No artifact.json found! Run discovery first.");
        return;
    }

    const artifactData = fs.readFileSync('artifact.json', 'utf8');
    const artifact = JSON.parse(artifactData);

    console.log(`Replaying goal: ${artifact.goal}`);
    console.log(`Loading URL: ${artifact.url}`);

    const browser = await chromium.launch({ headless: false });
    const page = await browser.newPage();
    await page.goto(artifact.url);

    try {
        console.log("Executing deterministic steps...");
        
        // Attempting standard execution
        await page.fill('#user-name', 'standard_user');
        await page.fill('#password', 'secret_sauce');
        await page.click('#login-button');

        console.log("Deterministic replay completed successfully!");
        
        // Keep the browser open so you can inspect the final state
        console.log("Replay finished. Close the inspector to exit.");
        await page.pause();
    } catch (error) {
        console.error("\n[!] Execution failed! Escalating to Human-in-the-Loop...");
        console.error(`Error details: ${error instanceof Error ? error.message : error}`);
        console.log("\nPausing browser for manual human intervention. Please fix the state and close the inspector when done.");
        
        // Human-in-the-loop escalation fallback
        await page.pause();
    } finally {
        await browser.close();
    }
}

runReplayWithHITL();