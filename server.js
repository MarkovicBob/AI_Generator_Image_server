import OpenAI from "openai";
import chalk from "chalk";
import cors from "cors";
import express from "express";
import fs from "fs";
import path from "path";

const app = express();
const PORT = 3000;

// Initialize OpenAI client
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

app.use(cors());
app.use(express.json());

const DATA_DIR = path.resolve("./data");
const IMAGES_FILE = path.join(DATA_DIR, "images.json");

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Helper to read/write images
const readImages = () => {
  try {
    if (!fs.existsSync(IMAGES_FILE)) return [];
    const raw = fs.readFileSync(IMAGES_FILE, "utf8");
    return JSON.parse(raw || "[]");
  } catch (e) {
    console.error("Failed to read images file", e.message);
    return [];
  }
};

const writeImages = (images) => {
  try {
    fs.writeFileSync(IMAGES_FILE, JSON.stringify(images, null, 2), "utf8");
  } catch (e) {
    console.error("Failed to write images file", e.message);
  }
};

app.get("/", (req, res) => {
  res.send("AI Image Generator Server Running");
});

app.post("/generate-image", async (req, res) => {
  try {
    const {
      prompt,
      size = "1024x1024",
      quality = "standard",
      n = 1,
    } = req.body;

    if (!prompt) {
      return res.status(400).json({ error: "Prompt is required" });
    }

    console.log(chalk.yellow(`Generating image for prompt: "${prompt}"`));

    const response = await openai.images.generate({
      model: "dall-e-3",
      prompt: prompt,
      n: n,
      size: size,
      quality: quality,
    });

    const imageUrl = response.data[0].url;

    console.log(chalk.green("Image generated successfully"));

    res.json({
      success: true,
      imageUrl: imageUrl,
      prompt: prompt,
      revisedPrompt: response.data[0].revised_prompt,
    });
  } catch (error) {
    console.error(chalk.red("Error generating image:"), error.message);
    res.status(500).json({
      error: "Failed to generate image",
      details: error.message,
    });
  }
});

// Return stored images
app.get("/images", (req, res) => {
  const images = readImages();
  res.json(images);
});

// Allow frontend to save metadata about generated images
app.post("/images", (req, res) => {
  try {
    const existing = readImages();
    const payload = req.body;
    // basic validation
    if (!payload || !payload.imageUrl) {
      return res.status(400).json({ error: "Invalid image payload" });
    }
    existing.push(payload);
    // keep last 200 images
    const trimmed = existing.slice(-200);
    writeImages(trimmed);
    res.json({ success: true });
  } catch (e) {
    console.error("Failed to save image", e.message);
    res.status(500).json({ error: "Failed to save image" });
  }
});

app.listen(3000, () =>
  console.log(chalk.blue(`Server listening on port ${PORT}`))
);
