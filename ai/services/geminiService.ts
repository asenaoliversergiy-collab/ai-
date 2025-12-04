import { GoogleGenAI } from "@google/genai";

export class GeminiService {
  private ai: GoogleGenAI;

  constructor() {
    // API Key is injected via environment variable as per instructions
    this.ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  }

  async generateSprite(prompt: string): Promise<string> {
    try {
      const model = 'gemini-3-pro-image-preview'; // High quality images
      
      const enhancedPrompt = `
        A high quality single game sprite asset of: ${prompt}.
        Style: Pixel art or vector game art (based on context), isolated on a pure white background.
        Ensure the subject is centered and fully visible. 
        Do not add shadows or effects that cut off.
        Flat design suitable for a texture atlas.
      `;

      const response = await this.ai.models.generateContent({
        model: model,
        contents: {
          parts: [{ text: enhancedPrompt }],
        },
        config: {
          imageConfig: {
            aspectRatio: "1:1",
            imageSize: "1K"
          }
        }
      });

      // Extract image
      for (const part of response.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData) {
          return `data:image/png;base64,${part.inlineData.data}`;
        }
      }
      
      throw new Error("No image generated.");
    } catch (error) {
      console.error("Gemini Sprite Generation Error:", error);
      throw error;
    }
  }
}

export const geminiService = new GeminiService();
