import Image from "./models/Image.js";
import OpenAI from "openai";
import chalk from "chalk";
import cloudinary from "./config/cloudinary.js";
import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import mongoose from "mongoose";

dotenv.config();

const app = express();
const PORT = 3000;

// Initialize OpenAI client
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Connect to MongoDB
mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => console.log(chalk.green("Connected to MongoDB")))
  .catch((err) => console.error(chalk.red("MongoDB connection error:", err)));

app.use(cors());
app.use(express.json());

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

    // Download the image from DALL-E
    const imageResponse = await fetch(imageUrl);
    const arrayBuffer = await imageResponse.arrayBuffer();
    const buffer = Buffer.from(new Uint8Array(arrayBuffer));

    // Upload to Cloudinary
    const cloudinaryResponse = await new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder: "ai-generated-images",
        },
        (error, result) => {
          if (error) reject(error);
          else resolve(result);
        }
      );

      uploadStream.end(buffer);
    });

    // Save to MongoDB
    const newImage = new Image({
      prompt: prompt,
      imageUrl: cloudinaryResponse.secure_url,
      cloudinaryId: cloudinaryResponse.public_id,
      timestamp: new Date(),
      revisedPrompt: response.data[0].revised_prompt,
    });

    await newImage.save();

    console.log(chalk.green("Image generated and saved successfully"));

    res.json({
      success: true,
      imageUrl: cloudinaryResponse.secure_url,
      prompt: prompt,
      revisedPrompt: response.data[0].revised_prompt,
      id: newImage._id,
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
app.get("/images", async (req, res) => {
  try {
    const images = await Image.find().sort({ timestamp: -1 }).limit(200);
    res.json(images);
  } catch (error) {
    console.error("Error fetching images:", error);
    res.status(500).json({ error: "Failed to fetch images" });
  }
});

// Toggle favorite status
app.post("/images/:id/favorite", async (req, res) => {
  try {
    const image = await Image.findById(req.params.id);
    if (!image) {
      return res.status(404).json({ error: "Image not found" });
    }

    image.isFavorite = !image.isFavorite;
    await image.save();

    res.json({ success: true, isFavorite: image.isFavorite });
  } catch (error) {
    console.error("Error toggling favorite:", error);
    res.status(500).json({ error: "Failed to toggle favorite status" });
  }
});

// Delete image
app.delete("/images/:id", async (req, res) => {
  try {
    const image = await Image.findById(req.params.id);
    if (!image) {
      return res.status(404).json({ error: "Image not found" });
    }

    // Delete from Cloudinary
    await cloudinary.uploader.destroy(image.cloudinaryId);

    // Delete from MongoDB
    await image.deleteOne();

    res.json({ success: true });
  } catch (error) {
    console.error("Error deleting image:", error);
    res.status(500).json({ error: "Failed to delete image" });
  }
});

app.listen(PORT, () =>
  console.log(chalk.blue(`Server listening on port ${PORT}`))
);
