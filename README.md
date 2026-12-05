<p align="center">
  <img src="assets/rasoiai_logo_192.png" alt="RasoiAI logo" width="120">
</p>

# RasoiAI

**Paste a YouTube recipe. Cook it your way, guided by voice.**

Built for **Build with Gemini: Pune Metro Edition** (5 December 2026)
Problem statement: Open Innovation: Real-World Voice AI with Google Gemini

| | |
|---|---|
| **Live app** | [Cloud Run URL] |
| **Demo video** | [video link] |
| **Team** | Shreyas Joshi, Shardul Raut, Shreyas Kuvalekar |

## The problem
First-time cooks in hostels and shared flats learn from YouTube, but a video is hard to cook from. They pause and rewind with oily hands, can't find ingredients like cream or scallions, and follow recipes written for full kitchens with unlimited time.

## What RasoiAI does
- **Video to recipe:** paste a YouTube cooking link and Gemini turns the video into a structured recipe with ingredients, equipment and timed steps.
- **Personalised plan:** adapts the recipe to diet, allergies, spice level, available equipment and time limit, with a visible list of every change.
- **Local ingredient swaps:** for example scallions to spring onions, cilantro to kothimbir, cream to curd.
- **Step-by-step cooking mode:** one clear step at a time, with timers.
- **Voice doubts:** ask questions out loud in English, Hindi or Marathi and get short answers based on your current step.

## How it works
```
YouTube link
   -> Gemini (video understanding) -> structured recipe JSON (validated)
   -> Gemini (personalisation with the user's profile) -> adapted plan + change list
   -> Cooking mode: step cards + timers
   -> Spoken question -> Gemini (native audio) -> short, step-aware answer
```
- **Video understanding:** Gemini reads the YouTube video directly, with no manual transcription.
- **Native audio:** spoken questions go to Gemini as audio, so mixed-language speech works without a separate speech-to-text step.
- **Structured output:** the recipe is a fixed JSON schema (steps, durations, ingredients), so the interface draws a plan instead of parsing prose.
- **Grounded answers:** doubt answers use only the recipe, the current step and the profile. Diet and allergy rules apply to every swap.

## Tech stack
[Python + Streamlit / React + Vite, fill in what you built] - Google Gemini API (Google GenAI SDK) - Google Cloud Run - GitHub

## Run locally
1. Clone the repo and open the folder.
2. Copy `.env.example` to `.env` and add your Gemini API key:
   ```
   GEMINI_API_KEY=your_key_here
   ```
3. Install and start, using the block that matches the project:

   **Python / Streamlit**
   ```bash
   pip install -r requirements.txt
   streamlit run app.py
   ```
   **Node / Vite**
   ```bash
   npm install
   npm run dev
   ```
4. Open the local address shown in the terminal. The microphone needs HTTPS or `localhost`.

## Deploy to Google Cloud Run
```bash
gcloud run deploy rasoiai --source . --region asia-south1 \
  --allow-unauthenticated --set-env-vars GEMINI_API_KEY=YOUR_KEY
```
Never commit your API key. Rotate it after the event.

## Privacy and safety
- No accounts are required, and the profile is kept for the session only. [edit if you store it]
- Allergy and diet rules are applied to every substitution.
- Audio is sent to the Gemini API to answer the question. [edit if you store audio]

## Limits
- It can misread unclear or non-recipe videos.
- Speech accuracy drops in loud kitchens, so a close microphone works best.
- It is a cooking guide, not a food-safety authority. Use your own judgement.

## What's next
Future work, not in this version: combining several videos into one meal plan, a shopping list, and more regional languages.

## Hackathon note
This prototype was built during the Build with Gemini: Pune Metro Edition build window on 5 December 2026. [Edit this line to match the official rules and your actual timeline.]
