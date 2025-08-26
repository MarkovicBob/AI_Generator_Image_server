import mongoose from "mongoose";

const imageSchema = new mongoose.Schema({
  prompt: {
    type: String,
    required: true,
  },
  imageUrl: {
    type: String,
    required: true,
  },
  cloudinaryId: {
    type: String,
    required: true,
  },
  timestamp: {
    type: Date,
    default: Date.now,
  },
  userId: {
    type: String,
  },
  isFavorite: {
    type: Boolean,
    default: false,
  },
  revisedPrompt: {
    type: String,
  },
});

export default mongoose.model("Image", imageSchema);
